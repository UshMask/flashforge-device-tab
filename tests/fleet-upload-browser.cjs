// Use the real page with two simulated 5Ms. All file transfers are intercepted.
const {chromium} = require('playwright');
const {spawn} = require('node:child_process');
const {createInterface} = require('node:readline');
const {once} = require('node:events');
const path = require('node:path');
const assert = require('node:assert/strict');

async function main() {
  const simulator = spawn('python', ['-B', path.join(__dirname, 'camera_simulator.py')], {
    stdio:['pipe', 'pipe', 'inherit']
  });
  let browser;
  try {
    const lines = createInterface({input:simulator.stdout});
    const [line] = await Promise.race([once(lines, 'line'), once(simulator, 'exit').then(() => {
      throw Error('Simulator closed before startup');
    })]);
    const {panel} = JSON.parse(line);
    const pageUrl = new URL('/flashforge/', panel);
    const html = await (await fetch(pageUrl)).text();
    const a = '127.0.0.1', b = '127.0.0.2';
    const transfers = [], errors = [], catalogs = [];
    let readingDelay = 0, profile = {key:'one',host:''};
    let printers = [{host:a,name:'Printer A',code:''}, {host:b,name:'Printer B',code:''}];
    browser = await chromium.launch({channel:'chrome',headless:true});
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== pageUrl.origin) return route.abort();
      const host = url.searchParams.get('printer') || printers[0].host;
      const routeName = url.pathname.split('/').pop();
      if (!routeName) {
        const body = html.replace('name="default-printer" content="' + a + '"',
          'name="default-printer" content="' + printers[0].host + '"');
        const meta = JSON.stringify({hosts:printers.map(p=>p.host),profile:profile.key,destination:profile.host});
        return route.fulfill({contentType:'text/html; charset=utf-8',
          body:body.replace(/name="monitor-context" content="[^"]*"/,
            'name="monitor-context" content="'+meta.replaceAll('"','&quot;')+'"')});
      }
      if (routeName === 'settings') {
        const saving = request.method() === 'POST';
        if (saving) printers = request.postDataJSON().printers;
        return route.fulfill({json:{printers,endpoint:printers[0].host,moved:saving,
          placement:'flashforge',savedPlacement:'flashforge'}});
      }
      if (routeName === 'status') return route.fulfill({json:{
        state:'READY',status:'Ready',active:false,observedAt:Date.now()/1000 - readingDelay,
        temperatures:{nozzle:24,bed:24},info:{model:'Adventurer 5M'},fileCatalogRevision:2
      }});
      if (routeName === 'telemetry') return route.fulfill({json:{
        temperatures:[],language:'en',profile,printers:printers.map(p => ({...p,current:host===p.host,
          state:'READY',status:'Ready',printing:false,observedAt:Date.now()/1000}))
      }});
      if (routeName === 'files') {
        catalogs.push(host);
        return route.fulfill({json:{files:[],revision:2,
          printOptions:{printer:host,family:'5m',upload:true,http:true,slots:[]}}});
      }
      if (routeName === 'upload-file') {
        transfers.push([request.method(),url.searchParams.get('printer'),url.searchParams.get('name')]);
        return route.fulfill({status:409,json:{error:'Intercepted by test'}});
      }
      if (routeName === 'action') errors.push('Unexpected print action');
      return route.fulfill({status:404,json:{}});
    });
    await page.goto(pageUrl.href);
    await page.waitForFunction(host => document.querySelector('#devicePicker').value === host, a);
    await page.locator('#uploadFile:not([hidden])').waitFor({state:'attached'});
    await page.locator('#settingsButton').click();
    await page.locator('#settingsPrintersTab').click();
    await page.locator('#settingsSave:enabled').waitFor();
    await page.locator('#bulk summary').click();
    const editor = page.locator('#printersText');
    // The native details toggle is dispatched asynchronously, after the click.
    await page.waitForFunction(() => document.querySelector('#printersText').value.includes('Printer B'));
    await editor.fill((await editor.inputValue()).split('\n').reverse().join('\n'));
    await Promise.all([page.waitForEvent('load'),page.locator('#settingsSave').click()]);
    await page.waitForFunction(host => document.querySelector('#devicePicker').value === host, b);
    // Keep a 5M confirmation open across fresh, delayed and recovered polls.
    await page.waitForFunction(host => printOptions?.printer === host && statusAvailable, b);
    await page.evaluate(() => openPrint({id:'a'.repeat(32), name:'stored.gcode'}));
    const print = page.locator('#confirmPrint');
    await page.locator('#confirmPrint:enabled').waitFor();
    readingDelay = 60;
    await page.evaluate(() => updateStatus());
    await page.locator('#confirmPrint:disabled').waitFor();
    assert.match(await page.locator('#printSlotHint').textContent(), /Readings delayed/);
    readingDelay = 0;
    await page.evaluate(() => updateStatus());
    await page.locator('#confirmPrint:enabled').waitFor();
    assert.equal(await print.isEnabled(), true);
    assert.equal(await page.locator('#printSlotHint').isHidden(), true);
    await page.locator('#dismissPrint').click();
    if (!await page.locator('#files-section').evaluate(node => node.open))
      await page.locator('#files-section summary').click();
    await page.locator('#uploadFile').click();
    assert.equal(await page.locator('#uploadFilePrinter').textContent(), 'Printer B (' + b + ')');
    await page.locator('#uploadFileInput').setInputFiles({
      name:'review.gcode',mimeType:'text/plain',buffer:Buffer.from('; simulated test')
    });
    // A changed catalog must never take over an already open file dialog.
    await page.evaluate(host => {printOptions.printer = host;}, a);
    await page.locator('#confirmUploadFile').click();
    await page.locator('#uploadFileMessage').filter({hasText:'Check the selected printer.'}).waitFor();
    assert.deepEqual(transfers, []);
    await page.evaluate(host => {printOptions.printer = host;}, b);
    await page.locator('#confirmUploadFile').click();
    await page.getByText('Intercepted by test').waitFor();
    assert.equal(catalogs[0], a);
    assert.equal(catalogs.at(-1), b);
    assert.deepEqual(transfers, [['POST', b, 'review.gcode']]);
    const current = host => page.waitForFunction(host=>document.querySelector('#devicePicker').value===host && statusAvailable,host);
    await page.evaluate(()=>localStorage.setItem('ff-display-settings', JSON.stringify({monitorLayout:'camera'})));
    profile={key:'two',host:a};
    await page.goto(pageUrl.href);
    await current(a);
    await page.locator('#job #devicePicker').waitFor();
    assert.equal(await page.locator('nav #devicePicker').count(),0);
    await page.selectOption('#job #devicePicker',b);
    await current(b);
    await page.evaluate(()=>updateTools());
    assert.equal(await page.inputValue('#devicePicker'),b);
    await page.click('#jobFiles');
    assert.match(await page.innerText('#catalogPrinter'),/Printer B/);
    await page.keyboard.press('Escape');
    profile={key:'three',host:a};
    await current(a);
    await page.click('#settingsButton');
    await page.click('#settingsPrintersTab');
    await page.uncheck('#followProfile');
    await page.click('#settingsSave');
    await page.waitForFunction(()=>display.followProfile===false);
    profile={key:'four',host:b};
    await page.goto(pageUrl.href);
    await current(a);
    assert.deepEqual(errors, []);
    console.log('PASS: reordered fleet, catalog and upload dialog target the same printer.');
  } finally {
    simulator.stdin.end();
    if (browser) await browser.close();
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;});
