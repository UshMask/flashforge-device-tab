// Run with Playwright on NODE_PATH and an installed Chrome: node tests/camera-browser.cjs
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const { once } = require('node:events');
const { createHash } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

async function chooseLayout(page, layout, theme) {
  await page.locator('#settingsButton').click();
  await page.locator('#settingsAppearanceTab').click();
  if (!await page.locator('#compatibility').evaluate(el=>el.open)) await page.locator('#compatibility summary').click();
  await page.locator(`[name="displayMonitorLayout"][value="${layout}"]`).check();
  await page.locator('#displayTheme').selectOption(theme);
  await page.locator('#settingsSave:enabled').click();
  await page.waitForFunction(mode => document.documentElement.dataset.monitorLayout === mode
    && !document.querySelector('#settingsButton').closest('[inert]') && !document.querySelector('dialog[open]'), layout);
}

async function checkSetup(browser, panel) {
  const page = await browser.newPage({viewport:{width:360,height:720}});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const host = new URL(panel).hostname;
  const secondHost = '192.168.10.22';
  let printers = [], savedPlacement = 'device';
  await page.route('**/settings', route => {
    if (route.request().method() === 'POST') {
      const payload = route.request().postDataJSON();
      if (payload.printers) printers = payload.printers;
      if (payload.placement) savedPlacement = payload.placement;
    }
    return route.fulfill({json:{printers,endpoint:printers[0]?.host || '',placement:'device',
      savedPlacement,setupHost:host,placementBackupMissing:savedPlacement==='flashforge'}});
  });
  await page.route('**/test-printer*', route => {
    const data = route.request().postDataJSON();
    if (data.host === host && (!data.code || !data.serial))
      return route.fulfill({status:400,json:{error:'Check the serial number and CheckCode.'}});
    return route.fulfill({json:{model:data.host === host ? 'Creator 5 Pro' : 'Adventurer 5M',
      transport:data.host === host ? 'HTTP' : 'TCP'}});
  });
  try {
    const setup = new URL('/setup/?wizard=1', panel).href;
    await page.goto(setup);
    const fields = page.locator('#setupPrinterFields');
    const code = fields.locator('[data-key="code"]');
    await fields.locator('[data-key="host"]').waitFor();
    assert.ok(await code.isHidden());
    await fields.getByRole('button',{name:'Check connection'}).click();
    await fields.getByRole('button',{name:'Enter CheckCode'}).click();
    await code.fill('test-code');
    await fields.locator('[data-key="serial"]').fill('TEST-SERIAL');
    await fields.getByRole('button',{name:'Check connection'}).click();
    await page.locator('#setupNext:enabled').click();
    await page.locator('[name="setupPlacement"][value="device"]').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator('#setupSave').click();
    await page.locator('#setupCamera').click();
    await page.locator('#cameraSettings[open]').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-monitor-layout'), 'camera');
    await page.locator('#cameraStart').click();
    await page.waitForFunction(() => document.getElementById('cameraStatus').textContent === 'Camera frame received.');
    await page.locator('#cameraSettingsClose').click();
    await page.locator('#settingsButton').click();
    await page.locator('#settingsPrintersTab').click();
    await page.locator('#addPrinter:enabled').click();
    const additional = page.locator('#printerFields .printer-fields').last();
    await additional.locator('[data-key="host"]').fill(secondHost);
    await additional.getByRole('button',{name:'Check connection'}).click();
    await additional.getByRole('button',{name:'Enter CheckCode'}).waitFor();
    await page.locator('#settingsSave').click();
    await page.locator('#settingsDialog').waitFor({state:'hidden'});
    assert.deepEqual(printers.map(printer => printer.host),[host,secondHost]);
    await page.locator('#settingsButton').click();
    await page.locator('#settingsPrintersTab').click();
    const first = page.locator('#printerFields .printer-fields').first();
    const savedPrinters = JSON.stringify(printers);
    assert.equal(await first.locator('[data-key="code"]').inputValue(),'test-code');
    await first.locator('[data-key="host"]').fill(secondHost);
    for (const key of ['code','serial'])
      assert.equal(await first.locator('[data-key="'+key+'"]').inputValue(),'');
    await page.locator('#settingsSave').click();
    await page.locator('#settingsSaveStatus').filter({hasText:'already in the list'}).waitFor();
    await first.locator('[data-key="host"]').fill('192.168.10.33');
    await page.locator('#settingsSave').click();
    await page.locator('#settingsSaveStatus').filter({hasText:'Check connection'}).waitFor();
    assert.equal(JSON.stringify(printers),savedPrinters);
    await page.locator('#settingsCancel').click();
    await page.locator('#settingsButton').click();
    await page.locator('#settingsPrintersTab').click();
    await page.locator('#runWizard:enabled').click();
    await page.locator('#setupTarget').selectOption('1');
    assert.equal(await fields.locator('[data-key="host"]').inputValue(),secondHost);
    await page.locator('#setupTarget').selectOption('-1');
    await fields.locator('[data-key="host"]').fill(secondHost);
    await fields.getByRole('button',{name:'Check connection'}).click();
    await page.locator('#setupNext:enabled').click();
    await page.locator('#setupSave').click();
    await page.getByText(/already in the list/).waitFor();
    assert.equal(printers.length,2);
    await page.locator('#setupCancel').click();
    assert.ok(await page.locator('#settingsDialog').isVisible());
    await page.locator('#runWizard').click();
    await page.locator('#setupTarget').selectOption('1');
    await fields.locator('[data-key="name"]').fill('Second');
    printers.push({host:'192.168.10.99',name:'Concurrent'});
    await fields.getByRole('button',{name:'Check connection'}).click();
    await page.locator('#setupNext:enabled').click();
    await page.locator('#setupSave').click();
    await page.getByText(/printer list changed/).waitFor();
    assert.equal(printers.length,3);
    printers.pop();
    await page.locator('#setupBack').click();
    await fields.getByRole('button',{name:'Check connection'}).click();
    await page.locator('#setupNext:enabled').click();
    await page.locator('#setupSave').click();
    await page.locator('#setupCompleteStep').waitFor();
    assert.deepEqual(printers.map(printer => printer.host),[host,secondHost]);
    assert.equal(printers[1].name,'Second');
    assert.ok(await page.locator('#setupCamera').isVisible());
    await page.goto(setup);
    await page.locator('#openSetupPlacement').click();
    await page.locator('[name="setupPlacement"][value="flashforge"]').check();
    await page.locator('#setupSave').click();
    await page.locator('#setupCompleteStep').waitFor();
    assert.match(await page.locator('#setupCompleteHint').textContent(),/Restart OrcaSlicer/);
    assert.match(await page.locator('#setupCompleteHint').textContent(),/Startup backup unavailable/);
    assert.deepEqual(printers.map(printer => printer.host),[host,secondHost]);
    assert.deepEqual(errors,[]);
  } finally {
    await page.close();
  }
}

async function checkLayout(browser, panel) {
  const page = await browser.newPage({colorScheme:'light',hasTouch:true,userAgent:'BBL-Slicer/v2.5.1 (dark) BBL-Language/en'});
  await page.addInitScript(() => {
    const key = 'ff-display-settings';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({density:'compact',tallJobCard:false}));
  });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  // Keep the 5M state changes local to this page. Never issue commands to a printer.
  let state = 'READY';
  await page.route('**/status', route => {
    const active = state !== 'READY';
    return route.fulfill({json:{state,active,status:active ? 'Printing' : 'Ready',observedAt:Date.now()/1000,
      file:active ? 'Bracket.3mf' : '',percent:active ? 72 : null,remaining:active ? 1020 : null,
      nozzle:214,nozzleTarget:215,bed:59,bedTarget:60,fan:80,speed:100,info:{model:'Adventurer 5M'},
      manual:{groups:['motion'],allowed:active ? [] : ['home'],description:active ? 'Locked' : 'Ready'}}});
  });
  await page.route('**/action*', route => {errors.push('Unexpected command'); return route.abort();});
  await page.route('**/native', route => route.fulfill({json:{url:'http://127.0.0.1/native-page'}}));
  const sampleStamp = Date.now() - 15000;
  await page.route('**/telemetry', route => route.fulfill({json:{language:'en',temperatures:[
    {t:sampleStamp-5000,nozzle:213,bed:58},
    {t:sampleStamp,nozzle:214.25,nozzleTarget:215,bed:59,bedTarget:60},
  ]}}));
  await page.goto(panel);
  const root = page.locator('html');
  const manual = page.locator('#manualPanel');
  const open = id => page.locator('#'+id).evaluate(node => node.open);
  // <details> dispatches toggle asynchronously. Wait for the real handler to
  // save this layout's preference before a navigation or state transition.
  const waitForPanel = (id, expanded) => page.waitForFunction(([id, expanded]) =>
    document.getElementById(id).open === expanded &&
    (display.monitorLayout==='camera' ? monitorPrefs()[panelKey(id)] : localStorage.getItem(panelKey(id))) === (expanded ? 'open' : 'closed'), [id, expanded]);
  await manual.waitFor();
  assert.equal(await root.getAttribute('data-monitor-layout'), 'classic');
  assert.equal(await root.getAttribute('data-density'), null);
  assert.equal(await page.locator('#jobPanel').evaluate(node => getComputedStyle(node).minBlockSize), '210px');
  assert.equal(await root.getAttribute('data-theme'), 'dark');
  await page.locator('#files-section summary').click();
  await waitForPanel('files-section', false);
  await page.evaluate(()=>saveMonitorPrefs({adaptive:false}));
  await chooseLayout(page, 'camera', 'light');
  assert.equal(await root.getAttribute('data-density'), null);
  assert.equal(await root.getAttribute('data-theme'), 'light');
  assert.equal(await open('files-section'), false);
  assert.equal(await open('temperaturesPanel'), false);
  assert.equal(await open('manualPanel'), true);
  assert.ok(await page.locator('#camera').isHidden());
  assert.ok(await page.locator('#printerTools > #nativePage').isVisible());
  assert.equal(await page.locator('#nativePage').getAttribute('href'), 'http://127.0.0.1/native-page');
  const transition = async next => {
    state = next;
    await page.evaluate(() => updateStatus());
    await page.waitForFunction(value => lastJobData?.state === value, next);
  };
  await transition('PRINTING');
  await manual.locator('summary').click();
  assert.equal(await open('manualPanel'), false);
  assert.ok(await page.locator('#manualBody').evaluate(node => node.inert));
  assert.ok(await page.locator('#remaining').textContent().then(s => s.includes('17')));
  await transition('PAUSED');
  assert.equal(await open('manualPanel'), false);
  await transition('READY');
  assert.equal(await open('manualPanel'), true);
  await manual.locator('summary').click();
  await waitForPanel('manualPanel', false);
  await page.route('**/fixture-camera', route => route.fulfill({path:path.join(__dirname,'camera-frame.jpg'),contentType:'image/jpeg'}));
  await page.locator('#settingsButton').click();
  await page.locator('#settingsPrintersTab').click();
  await page.locator('#settingsCamera').click();
  await page.selectOption('#cameraMode','custom');
  await page.locator('#cameraUrl').fill(new URL('/fixture-camera',panel).href);
  await page.locator('#cameraOnPrint').check();
  await page.locator('#cameraSettingsClose').click();
  await page.locator('#settingsCancel').click();
  await transition('PRINTING');
  await page.locator('#cameraImage').waitFor({state:'visible',timeout:4000});
  await transition('READY');
  assert.ok(await page.locator('#cameraImage').isHidden());
  assert.equal(await open('manualPanel'), false);
  await page.setViewportSize({width:320,height:680});
  const nozzleTrend = page.locator('#singleNozzle .reading-trend-button');
  const bedTrend = page.locator('#bedReading .reading-trend-button');
  await nozzleTrend.press('Enter');
  await page.locator('#nozzlePlot').waitFor();
  assert.equal(await nozzleTrend.getAttribute('aria-expanded'), 'true');
  await page.locator('#readingsRange').selectOption('5');
  const chart = page.locator('#nozzlePlot');
  await chart.scrollIntoViewIfNeeded();
  const point = await chart.evaluate((canvas, stamp) => {
    const rect = canvas.getBoundingClientRect();
    return {x:rect.x + 41 + (rect.width-57) * (1-(chartEnd-stamp)/chartDuration()), y:rect.y+50};
  }, sampleStamp);
  await page.touchscreen.tap(point.x, point.y);
  assert.match(await page.locator('#nozzleSample').textContent(), /\d{1,2}:\d{2}:\d{2}.*214\.25 °C.*215 °C/);
  assert.doesNotMatch(await page.locator('#nozzleSample').textContent(), /59 °C/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await bedTrend.click();
  assert.ok(await chart.isVisible());
  assert.ok(await page.locator('#bedPlot').isVisible());
  assert.equal(await page.inputValue('#readingsRange'),'5');
  await page.locator('#bedPlot').press('End');
  assert.match(await page.innerText('#bedSample'), /59 °C/);
  await nozzleTrend.click();
  assert.equal(await nozzleTrend.getAttribute('aria-expanded'), 'false');
  assert.ok(await page.locator('#bedPlot').isVisible());
  await page.reload();
  await manual.waitFor();
  assert.equal(await root.getAttribute('data-monitor-layout'), 'camera');
  assert.equal(await root.getAttribute('data-theme'), 'light');
  assert.equal(await open('manualPanel'), false);
  assert.ok(await page.locator('#temperaturesPanel').isHidden());
  assert.ok(await page.locator('#nozzlePlot').isHidden());
  assert.ok(await page.locator('#bedPlot').isVisible());
  await page.setViewportSize({width:1280,height:720});
  await chooseLayout(page, 'classic', 'orca');
  assert.ok(await nozzleTrend.isHidden());
  assert.equal(await open('files-section'), false);
  assert.equal(await open('manualPanel'), true);
  assert.equal(await root.getAttribute('data-theme'), 'dark');
  assert.ok(await page.locator('#jobPanel #job').isVisible());
  assert.equal(await page.locator('#printerDetails #nativePage').count(), 1);
  await page.locator('#settingsButton').click();
  await page.locator('#settingsAppearanceTab').click();
  await page.locator('#importSettings:enabled').waitFor();
  let alertAttempts = 0;
  await page.route('**/notifications', route => {
    if (route.request().method() !== 'POST') return route.continue();
    return ++alertAttempts === 1 ? route.fulfill({status:409,json:{error:'Fixture failure'}})
      : route.fulfill({json:{}});
  });
  const imported = {version:1,display:{monitorLayout:'camera',theme:'light',chartRange:15},
    cameras:'printing',placement:'device',alerts:{paused:true},printers:[{host:'192.0.2.1'}]};
  await page.locator('#preferencesFile').setInputFiles({name:'prefs.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify(imported))});
  await page.waitForFunction(()=>document.querySelector('#displayTheme').value === 'light');
  await page.locator('#settingsSave').click();
  await page.locator('#settingsSaveStatus').filter({hasText:/Already saved.*Appearance.*Fixture failure/}).waitFor();
  assert.equal(await root.getAttribute('data-theme'),'light');
  await page.locator('#settingsSave:enabled').click();
  await page.locator('#settingsDialog').waitFor({state:'hidden'});
  assert.equal(alertAttempts,2);
  assert.equal(await root.getAttribute('data-monitor-layout'),'camera');
  assert.equal(await page.locator('#chartRange').inputValue(),'15');
  await page.locator('#settingsButton').click();
  await page.locator('#settingsPrintersTab').click();
  await page.locator('#followProfile').uncheck();
  await page.locator('#settingsAppearanceTab').click();
  assert.equal(await page.locator('#compatibility').evaluate(el=>el.open),false);
  await page.locator('#resetDisplay').click();
  assert.equal(await page.locator('#followProfile').isChecked(),false);
  assert.ok(await page.locator('[name=displayCardSize][value=auto]').isChecked());
  assert.ok(await page.locator('[name=displayMonitorLayout][value=camera]').isChecked());
  await page.locator('#settingsCancel').click();
  assert.equal(await root.getAttribute('data-monitor-layout'),'camera');
  assert.deepEqual(errors, []);
  await page.close();
}

async function checkFleetAndHistory(browser, urls) {
  const page = await browser.newPage({viewport:{width:1487,height:1058}});
  const errors = [], previews = [], catalogs = [];
  page.setDefaultTimeout(9000);
  page.on('pageerror', err => errors.push(err.message));
  const a = '127.0.0.1', b = '192.0.2.90', archived = '192.0.2.91';
  const stamp = Math.floor(Date.now()/1000);
  const stats = {jobs:2,seconds:3600,successRate:50};
  const job = {started:stamp-2000,elapsed:100,file:'Part.3mf',result:'complete'};
  const printers = [
    {host:a,name:'Printer A',current:true,printing:true,status:'Printing',state:'PRINTING',
     file:'Part.3mf',percent:72,remaining:1020,layer:92,layerTotal:128,nozzle:212,bed:60,speed:100,
     cameraUrl:urls.direct},
    {host:b,name:'Printer B',device:'c'.repeat(64),printing:false,status:'Ready',state:'READY',nozzle:24,bed:22}
  ];
  await page.route('**/telemetry', route => route.fulfill({json:{language:'en',temperatures:[],
    printers:printers.map(p=>({...p,observedAt:Date.now()/1000}))}}));
  await page.route('**/history', route => route.fulfill({json:{stats,printers:[
    {host:a,name:'Printer A',stats,jobs:[{...job,filament:25.8},{...job,started:stamp-2100,result:'error',file:'Doubled.3mf'}]},
    {host:b,name:'Printer B',stats,jobs:[{...job,started:stamp-2200,filament:14.5}]},
    {host:archived,name:'Retired',stats,jobs:[{...job,device:'c'.repeat(64),started:stamp-2300,result:'unknown',file:'=HYPERLINK("example").3mf',
      events:[[stamp-2300,'Printing started'],[stamp-2200,'Connection lost']]}]}
  ]}}));
  await page.route(/\/files(\?|$)/, route => {
    const host = new URL(route.request().url()).searchParams.get('printer') || a;
    catalogs.push(host);
    return route.fulfill({json:{files:[{id:host===a?'first':'second',name:'Part.3mf'},
      {id:'dup1',name:'Doubled.3mf'},{id:'dup2',name:'Doubled.3mf'}],printOptions:{printer:host,slots:[]}}});
  });
  await page.route('**/preview/**', route => {
    const url = new URL(route.request().url());
    if (url.searchParams.has('printer')) previews.push([url.searchParams.get('printer'),url.pathname.split('/').pop()]);
    return route.fulfill({path:path.join(__dirname,'camera-frame.jpg'),contentType:'image/jpeg'});
  });
  await page.route('**/action*', route => {errors.push('Unexpected command'); return route.abort();});
  await page.goto(urls.panel+'#history');
  const rows = page.locator('#historyRows tr');
  await rows.first().waitFor();
  await page.locator('#historyPrinter option').nth(3).waitFor({state:'attached'});
  assert.equal(await rows.first().locator('td').count(),4);
  assert.equal(await page.locator('.history-thumbnail').count(),0);
  await chooseLayout(page,'camera','light');
  await rows.nth(2).locator('.history-thumbnail img').waitFor();
  await rows.first().locator('.history-thumbnail img').waitFor();
  assert.equal(await rows.first().locator('td').count(),5);
  assert.match(await rows.first().locator('td').nth(3).textContent(),/25\.8/);
  assert.equal(await rows.nth(1).locator('td').nth(3).textContent(),'—');
  assert.ok(!catalogs.includes(archived));
  assert.deepEqual(previews.sort(),[[a,'first'],[b,'second']]);
  assert.equal(await page.locator('#statSuccess').textContent(),'67 %');
  await page.locator('#unknownJobs').check();
  assert.equal(await rows.count(),1);
  assert.equal(await page.locator('#statSuccess').textContent(),'—');
  assert.equal(await page.locator('#statJobs').textContent(),'1');
  await rows.first().locator('button').click();
  await page.locator('#infoExtras .event-log').getByText('Connection lost').waitFor();
  assert.equal(await page.locator('#infoExtras button').count(),0);
  await page.locator('#closeInfo').click();
  const [csv] = await Promise.all([page.waitForEvent('download'),page.locator('#historyExport').click()]);
  const csvText=await readFile(await csv.path(),'utf8');
  assert.ok(csvText.includes("'=HYPERLINK") && !csvText.includes('Part.3mf'));
  await page.locator('#unknownJobs').uncheck();
  await page.locator('#historyPeriod').selectOption('custom');
  await page.locator('#historyFrom').fill('2099-01-01');
  await page.locator('#historyFrom').dispatchEvent('change');
  assert.equal(await rows.count(),0);
  await page.locator('#historyPeriod').selectOption('7');
  assert.equal(await rows.count(),4);
  await page.locator('#historyPeriod').selectOption('all');
  await page.locator('#settingsButton').click();
  await page.locator('#settingsAppearanceTab').click();
  const [prefs]=await Promise.all([page.waitForEvent('download'),page.locator('#exportSettings').click()]);
  const exported=JSON.parse(await readFile(await prefs.path(),'utf8'));
  assert.deepEqual(Object.keys(exported).sort(),['alerts','cameras','display','placement','version']);
  assert.ok(!JSON.stringify(exported).includes('127.0.0.1'));
  await page.locator('#settingsCancel').click();
  await page.locator('#failedJobs').check();
  assert.equal(await rows.count(),1);
  assert.equal(await page.locator('#statSuccess').textContent(),'0 %');
  assert.equal(await rows.first().getAttribute('data-result'),'error');
  await page.locator('#failedJobs').uncheck();
  await page.locator('#historyPrinter').selectOption(b);
  await rows.first().locator('.history-thumbnail img').waitFor();
  assert.equal(await rows.count(),1);
  await rows.first().locator('button').click();
  await page.getByText(/Estimated material.*14\.5/).waitFor();
  await page.locator('#infoExtras').getByText('Find in printer files').waitFor();
  await page.locator('#closeInfo').click();
  await page.locator('#includeOlder').check();
  assert.equal(await rows.count(),2);
  assert.equal(await page.evaluate(() => historyPrinterMatches('192.0.2.90',{device:'b'.repeat(64)})),false);
  await page.locator('#includeOlder').uncheck();
  const palette = () => page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return ['bg','panel','header','text','muted','line','track','blue','ok','warn','danger','bed-series']
      .map(key => style.getPropertyValue('--' + key).trim());
  });
  await chooseLayout(page,'classic','dark');
  const classicDark = await palette();
  assert.equal(await rows.first().locator('td').count(),4);
  assert.equal(await page.locator('#historyPrinter').inputValue(),b);
  await page.locator('#fleetToggle').click();
  const first = page.locator('#jobsList li').first();
  await first.locator('[data-stream]').waitFor();
  const classic = (await first.locator('.jobs-camera').boundingBox()).width;
  assert.ok(await first.locator('.fleet-readings').isHidden());
  await chooseLayout(page,'camera','dark');
  const modernDark = await palette();
  assert.notDeepEqual(modernDark,classicDark);
  assert.equal(modernDark[0],'#1e2022');
  await first.locator('.fleet-readings').waitFor();
  assert.match(await first.locator('[data-nozzle]').textContent(),/212/);
  assert.match(await first.locator('[data-eta]').textContent(),/17/);
  assert.ok((await first.locator('.jobs-camera').boundingBox()).width > classic * 1.5);
  await page.locator('[data-fleet-filter="active"]').click();
  assert.equal(await page.locator('#jobsList li').count(),1);
  await page.locator('[data-fleet-filter="all"]').click();
  for (const width of [1024,740,375,320]) {
    await page.setViewportSize({width,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),'fleet overflow '+width);
  }
  await page.locator('#historyTab').click();
  await rows.first().waitFor();
  assert.deepEqual(await palette(),modernDark,'Modern history and fleet share one palette');
  assert.equal(await rows.first().locator('td').count(),5);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),'history overflow');
  assert.deepEqual(errors,[]);
  await page.close();
}

async function main() {
  const fixture = spawn('python', ['-B', path.join(__dirname, 'camera_simulator.py')], {
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  let browser;
  try {
    const lines = createInterface({input: fixture.stdout});
    const [line] = await Promise.race([once(lines, 'line'), once(fixture, 'exit').then(() => {
      throw Error('Camera simulator exited before startup');
    })]);
    const urls = JSON.parse(line);
    browser = await chromium.launch({channel:'chrome', headless:true});
    await checkLayout(browser, urls.panel);
    if (process.env.FF_LAYOUT_ONLY) {
      await checkSetup(browser, urls.panel);
      await checkFleetAndHistory(browser, urls);
      console.log('PASS: shared layout, themes, fleet cameras, history previews, weights, native page and printing lock.');
      return;
    }
    const context = await browser.newContext({colorScheme:'dark',viewport:{width:1024,height:800}});
    const stats = async () => (await fetch(urls.stats)).json();
    const waitForClose = async () => {
      for (let i = 0; i < 60; i++) {
        if ((await stats()).events.at(-1) === 'close') return;
        await new Promise(resolve => setTimeout(resolve,100));
      }
      throw Error('Camera did not close');
    };
    const page = await context.newPage();
    let activeJobToken;
    let monitorPreviewCalls = 0;
    await page.route(url => url.pathname.includes('/preview/') && !url.searchParams.has('printer'), route => {
      if (++monitorPreviewCalls === 1) return route.fulfill({status:404});
      return route.continue();
    });
    let previewCatalogCalls = 0;
    let previewImageCalls = 0;
    await page.route('**/files?printer=192.0.2.52', route => {
      if (++previewCatalogCalls === 1) return route.abort();
      if (previewCatalogCalls === 2) return route.fulfill({status:502});
      return route.fulfill({json:{files:[{id:'preview-fixture',name:'Cable guide.3mf'}]}});
    });
    await page.route('**/preview/preview-fixture?printer=192.0.2.52', route => {
      if (++previewImageCalls === 1) return route.fulfill({status:503});
      if (previewImageCalls === 2) return route.fulfill({status:404});
      return route.fulfill({path:path.join(__dirname,'camera-frame.jpg'),contentType:'image/jpeg'});
    });
    // Both simulated remote printers use a separate loopback camera.
    await page.addInitScript(url => {
      for (const [host, suffix] of [['192.0.2.51',''],['192.0.2.53','?idle=1']]) {
        const key = 'flashforge-device-tab-camera-/' + host + '/';
        localStorage.setItem(key+'-mode','custom');
        localStorage.setItem(key,url+suffix);
      }
    }, urls.direct);
    await page.route('**/telemetry', async route => {
      const response = await route.fetch();
      const telemetry = await response.json();
      if (telemetry.printers[0]?.printing) {
        activeJobToken = telemetry.printers[0].jobToken;
        telemetry.printers.push(
          {host:'192.0.2.51', name:'AD5X', state:'PAUSED', status:'Paused', percent:38, layer:19, layerTotal:50,
           printing:true, observedAt:Date.now()/1000, file:'Badge holder.3mf', cameraUrl:urls.direct},
          {host:'192.0.2.52', name:'Adventurer 5M', state:'PRINTING', status:'Printing', printing:true,
           observedAt:Date.now()/1000, file:'Cable guide.3mf', percent:44, remaining:1058},
          {host:'192.0.2.53', name:'Adventurer 4', state:'READY', status:'Ready', printing:false,
           observedAt:Date.now()/1000, file:'Earlier print.gcode', percent:100, cameraUrl:urls.direct + '?idle=1'},
          {host:'192.0.2.54', name:'Adventurer 3', error:'Timeout', printing:false});
      }
      await route.fulfill({response, json:telemetry});
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(urls.panel);
    const jobPanel = page.locator('#monitor > #jobPanel');
    const monitorCamera = jobPanel.locator('#camera');
    await jobPanel.getByRole('heading', {name:'Print job', exact:true}).waitFor();
    assert.equal(await page.locator('main > :first-child').evaluate(node => node.tagName), 'NAV');
    assert.equal(await page.locator('#deviceName').count(), 0);
    assert.ok(await jobPanel.locator('#status').isVisible());
    await page.locator('nav #devicePicker').waitFor({state:'visible'});
    assert.equal(await page.locator('nav #devicePicker option:checked').textContent(), 'Creator 5 Pro');
    await jobPanel.locator('#jobImage').waitFor({state:'visible'});
    assert.ok(monitorPreviewCalls >= 2);
    assert.ok(await jobPanel.locator('progress').isVisible());
    assert.ok(await jobPanel.locator('#pausePrint').isVisible());
    assert.ok(await jobPanel.locator('#cancelPrint').isVisible());
    assert.ok(await jobPanel.getByRole('button', {name:'Print again'}).isHidden());
    assert.ok(await monitorCamera.isHidden());
    assert.equal(await jobPanel.locator('#cameraUrl').count(), 0);
    const cameraSettings = page.getByRole('dialog', {name:'Camera', exact:true});
    await jobPanel.getByRole('button', {name:'Camera', exact:true}).click();
    await page.waitForFunction(() => document.querySelector('#cameraUrl').disabled);
    await cameraSettings.getByRole('button', {name:'Connect', exact:true}).click();
    await monitorCamera.locator('#cameraSnapshot').waitFor({state:'attached'});
    await page.waitForFunction(() => !document.querySelector('#cameraImage').hidden);
    await cameraSettings.getByRole('button', {name:'Close', exact:true}).click();
    assert.ok(await jobPanel.evaluate(panel => {
      const outer = panel.parentElement.getBoundingClientRect();
      const card = panel.getBoundingClientRect();
      const job = panel.querySelector('.jobs-body').getBoundingClientRect();
      const camera = panel.querySelector('#camera').getBoundingClientRect();
      return card.left === outer.left && card.right === outer.right &&
        job.right === camera.left && job.top === camera.top;
    }));
    await monitorCamera.locator('#cameraSnapshot').waitFor({state:'visible'});
    assert.ok(await monitorCamera.locator('#cameraImage').evaluate(img => img.naturalWidth > 0));
    const viewer = page.locator('#jobsCameraDialog');
    const expandMonitor = monitorCamera.getByRole('button', {name:'Enlarge camera view',exact:true});
    const liveImage = monitorCamera.locator('#cameraImage');
    const monitorSessions = (await stats()).sessions;
    await chooseLayout(page,'camera','light');
    await liveImage.waitFor({state:'visible'});
    assert.ok(await page.locator('#jobStrip #job #pausePrint').isVisible());
    assert.ok((await liveImage.boundingBox()).width > (await page.locator('#printerTools').boundingBox()).width);
    for (const width of [1487, 1024, 840, 736, 375, 320]) {
      await page.setViewportSize({width,height:800});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at ' + width);
      const job = await page.locator('#job').boundingBox();
      const readings = await page.locator('#readingsPanel').boundingBox();
      assert.ok(await page.locator('#monitor[data-three]').count());
      assert.ok(job.y + job.height <= readings.y, 'job placement at '+width);
    }
    await page.setViewportSize({width:1024,height:800});
    await chooseLayout(page,'classic','orca');
    assert.equal((await stats()).sessions, monitorSessions);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    const beforeZoom = await liveImage.evaluate(image => image.src);
    await expandMonitor.click();
    await viewer.locator('#cameraImage').waitFor({state:'visible'});
    assert.equal(await viewer.getByRole('heading').textContent(), 'Creator 5 Pro');
    await page.waitForFunction(url => document.querySelector('#jobsCameraFrame #cameraImage')?.src !== url, beforeZoom);
    await page.keyboard.press('Escape');
    await liveImage.waitFor({state:'visible'});
    assert.ok(await expandMonitor.evaluate(button => button === document.activeElement));
    assert.equal((await stats()).sessions, monitorSessions);
    const monitorHeight = (await jobPanel.boundingBox()).height;
    assert.ok(monitorHeight >= 210);
    const monitorLayer = await jobPanel.locator('#layers').textContent();
    const capture = process.env.FF_JOBS_CAPTURE || process.env.FF_GRID_CAPTURE;
    if (capture) await page.locator('main').screenshot({path:capture + '-monitor.png'});
    await page.setViewportSize({width:360,height:800});
    assert.ok(await jobPanel.evaluate(panel => {
      const camera = panel.querySelector('#camera').getBoundingClientRect();
      const job = panel.querySelector('.jobs-body').getBoundingClientRect();
      const preview = panel.querySelector('.jobs-media').getBoundingClientRect();
      return camera.top === job.bottom && camera.top === preview.top && camera.left === preview.right &&
        panel.getBoundingClientRect().bottom <= document.querySelector('#readingsPanel').getBoundingClientRect().top;
    }));
    if (capture) await page.locator('main').screenshot({path:capture + '-monitor-mobile.png'});
    await page.setViewportSize({width:1024,height:800});
    await page.locator('#openJob').click();
    await jobPanel.waitFor({state:'hidden'});
    assert.ok(await page.locator('nav #devicePicker').isHidden());
    const jobs = page.locator('#jobsList');
    const cards = jobs.locator(':scope > li');
    const creator = cards.first();
    const ad5x = cards.filter({hasText:'Badge holder.3mf'});
    const withoutCamera = cards.filter({hasText:'Cable guide.3mf'});
    const idle = cards.filter({hasText:'Adventurer 4'});
    const disconnected = cards.filter({hasText:'Adventurer 3'});
    assert.equal(await page.locator('#fleetToggle').getAttribute('aria-current'), 'page');
    assert.deepEqual(await jobPanel.locator('#job > *').evaluateAll(elements => elements.map(node => node.className)),
      await creator.locator(':scope > :not(.jobs-camera)').evaluateAll(elements => elements.map(node => node.className)));
    assert.equal(await creator.locator('[data-layer]').textContent(), monitorLayer);
    await creator.locator('[data-stream]').waitFor({state:'visible'});
    assert.ok((await creator.boundingBox()).height < monitorHeight);
    assert.ok(await creator.getByRole('heading').evaluate(heading => heading === document.activeElement));
    assert.equal(await idle.locator('.jobs-file').textContent(), 'No active print job');
    assert.ok(await idle.locator('.jobs-fallback').isVisible());
    assert.ok(await idle.locator('[data-preview]').isHidden());
    assert.ok(await idle.locator('progress').isHidden());
    assert.ok(await idle.getByRole('link', {name:'Monitor', exact:true}).isVisible());
    assert.ok((await idle.locator('[data-monitor]').getAttribute('href')).endsWith('printer=192.0.2.53#monitor'));
    assert.ok((await idle.locator('[data-files]').getAttribute('href')).endsWith('printer=192.0.2.53#files-section'));
    assert.equal(await disconnected.locator('.jobs-file').textContent(), 'Job status unavailable');
    await creator.locator('[data-stream]').waitFor({state:'visible'});
    await creator.locator('[data-preview]').waitFor({state:'visible'});
    await ad5x.locator('[data-stream]').waitFor({state:'visible'});
    await idle.locator('[data-stream]').waitFor({state:'visible'});
    await withoutCamera.locator('[data-preview]').waitFor({state:'visible',timeout:45000});
    assert.equal(previewCatalogCalls, 5);
    assert.equal(previewImageCalls, 3);
    assert.ok(await withoutCamera.locator('.jobs-camera').isHidden());
    assert.equal(await withoutCamera.getByText('Camera unavailable').count(), 0);
    assert.equal((await stats()).sessions, 1);
    assert.equal((await stats()).direct_sessions, 2);
    assert.ok((await stats()).direct_frames > 0);
    assert.equal(await creator.locator('.jobs-camera [data-camera]').count(), 1);
    assert.deepEqual(await page.locator('.fleet-filters [data-count]').allTextContents(), ['5','2','1','2']);
    assert.ok(await creator.locator('[data-preview]').evaluate(preview => {
      const stream = preview.closest('li').querySelector('[data-stream]');
      const card = preview.closest('li');
      const header = card.querySelector('.jobs-body .jobs-printer-heading');
      const camera = stream.closest('.jobs-camera');
      const frame = camera.querySelector('.jobs-media-frame');
      const caption = camera.querySelector('figcaption').getBoundingClientRect();
      const frameBox = frame.getBoundingClientRect();
      const media = preview.closest('.jobs-media');
      const mediaBox = media.getBoundingClientRect();
      const previewBox = preview.getBoundingClientRect();
      const buttons = media.querySelector('.jobs-model-actions');
      return mediaBox.right <= header.getBoundingClientRect().left
        && header.getBoundingClientRect().right < frameBox.left
        && previewBox.left === mediaBox.left && previewBox.width === mediaBox.width
        && previewBox.top === frameBox.top && previewBox.bottom === buttons.getBoundingClientRect().top
        && caption.left >= frameBox.left && caption.bottom <= frameBox.bottom
        && getComputedStyle(frame).borderTopWidth === '0px'
        && getComputedStyle(preview.closest('.jobs-media-frame')).borderTopWidth === '0px';
    }));
    for (const width of [320, 736, 1024]) {
      await page.setViewportSize({width,height:800});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const positions = await cards.evaluateAll(items => items.map(card => {
        const {left,top,bottom,width} = card.getBoundingClientRect();
        return {left,top,bottom,width};
      }));
      assert.ok(await creator.locator('.jobs-camera').evaluate(camera => {
        const edge = camera.closest('li').getBoundingClientRect().right;
        const controls = [...camera.querySelectorAll('button:not([hidden])')];
        return camera.getBoundingClientRect().right <= edge
          && controls.every(button => button.getBoundingClientRect().right <= edge);
      }));
      assert.equal(positions.length, 5);
      assert.equal(new Set(positions.map(item => item.left)).size, 1);
      assert.equal(new Set(positions.map(item => item.width)).size, 1);
      assert.ok(positions.slice(1).every((item,index) => item.top >= positions[index].bottom));
    }
    if (capture) {
      if (process.env.FF_GRID_REFERENCE) {
        const reference = await context.newPage();
        await reference.setContent(await readFile(process.env.FF_GRID_REFERENCE, 'utf8'));
        await reference.locator('#ff-camera-grid').screenshot({path:capture + '-reference.png'});
        await reference.close();
        await page.bringToFront();
      }
      await creator.locator('[data-stream]').waitFor({state:'visible'});
      await page.locator('main').screenshot({path:capture + '.png'});
      await page.setViewportSize({width:360,height:800});
      await page.emulateMedia({colorScheme:'light'});
      await page.locator('main').screenshot({path:capture + '-mobile.png'});
      await page.setViewportSize({width:1024,height:800});
      await page.emulateMedia({colorScheme:'dark'});
    }
    await creator.getByRole('button', {name:'Enlarge camera view',exact:true}).click();
    await page.locator('#jobsCameraDialog [data-stream]').waitFor({state:'visible'});
    assert.equal((await stats()).sessions, 1);
    await page.locator('#jobsCameraDialog button').click();
    await creator.locator('[data-stream]').waitFor({state:'visible'});
    await creator.evaluate(card => {
      card.querySelector('[data-snapshot]').addEventListener('click', () => {
        window.frameAtClick = card.querySelector('[data-stream]').src;
        window.frameBytes = fetch(window.frameAtClick).then(r => r.arrayBuffer())
          .then(buffer => Array.from(new Uint8Array(buffer)));
      }, {capture:true, once:true});
    });
    const download = page.waitForEvent('download');
    await creator.getByRole('button', {name:'Save snapshot'}).click();
    const bytes = await readFile(await (await download).path());
    assert.deepEqual(bytes, Buffer.from(await page.evaluate(() => window.frameBytes)));
    await page.waitForFunction(() => document.querySelector('#jobsList li [data-stream]').src !== window.frameAtClick);
    const first = await stats();
    assert.ok(first.hashes.includes(createHash('sha256').update(bytes).digest('hex')));
    assert.deepEqual(first.events, ['video']);
    const commands = [];
    await page.route('**/action?printer=*', route => {
      commands.push(route.request().postDataJSON());
      return route.fulfill({json:{state:'Acknowledged'}});
    });
    assert.match(activeJobToken, /^[a-f0-9]{32}$/);
    await creator.getByRole('button',{name:'Pause',exact:true}).click();
    await creator.getByText('Printer confirmed · Acknowledged', {exact:true}).waitFor();
    assert.deepEqual(commands, [{action:'pause',job:activeJobToken}]);
    await creator.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(commands.length, 1);
    await creator.getByRole('button',{name:'Cancel print?',exact:true}).click();
    await creator.getByText('Printer confirmed · Acknowledged', {exact:true}).waitFor();
    assert.deepEqual(commands.at(-1), {action:'cancel',job:activeJobToken});
    const currentStream = creator.locator('[data-stream]');
    await currentStream.evaluate(stream => { window.trackedStream = stream; });
    const activeFrame = await creator.locator('.jobs-camera').boundingBox();
    const headerPositions = () => creator.evaluate(card => {
      const origin = card.getBoundingClientRect();
      return ['.jobs-printer-heading h3', '.jobs-state', '[data-monitor]'].map(selector => {
        const {left, top} = card.querySelector(selector).getBoundingClientRect();
        return {left:left - origin.left, top:top - origin.top};
      });
    });
    const activeHeader = await headerPositions();
    const preview = creator.locator('[data-preview]');
    const activePreview = await preview.getAttribute('src');
    assert.equal((await fetch(new URL('/simulator/completed', urls.stats))).status, 204);
    await creator.getByText('Last completed', {exact:false}).waitFor();
    await creator.locator('.jobs-completion-hint').waitFor({state:'visible'});
    assert.deepEqual(await headerPositions(), activeHeader);
    assert.ok(await preview.isVisible());
    assert.equal(await preview.getAttribute('src'), activePreview);
    assert.equal((await fetch(new URL('/simulator/ready', urls.stats))).status, 204);
    const clearBed = creator.getByRole('button',{name:'Bed is clear'});
    await clearBed.waitFor({state:'visible'});
    assert.equal(await creator.locator('.jobs-state').textContent(), 'Waiting for part removal');
    assert.ok(await creator.locator('[data-repeat]').isHidden());
    await clearBed.click();
    await clearBed.waitFor({state:'hidden'});
    await creator.locator('[data-files]').waitFor({state:'visible'});
    assert.deepEqual(await headerPositions(), activeHeader);
    assert.ok(await preview.isVisible());
    assert.ok(await creator.locator('[data-print-action]').isHidden());
    assert.ok(await creator.locator('[data-print-cancel]').isHidden());
    assert.ok(await creator.locator('progress').isHidden());
    assert.ok(await creator.locator('[data-files]').isVisible());
    assert.equal(await creator.getAttribute('data-ready'), 'true');
    assert.ok(await currentStream.isVisible());
    assert.ok(await currentStream.evaluate(stream => stream === window.trackedStream));
    const readyFrame = await creator.locator('.jobs-camera').boundingBox();
    const readyPreview = await preview.boundingBox();
    assert.equal(readyFrame.x, activeFrame.x);
    assert.equal(readyFrame.width, activeFrame.width);
    assert.equal(readyPreview.y, readyFrame.y);
    assert.equal(readyPreview.height, readyFrame.height);
    const readyFrameUrl = await currentStream.getAttribute('src');
    await creator.getByRole('button', {name:'Enlarge camera view',exact:true}).click();
    await page.locator('#jobsCameraDialog [data-stream]').waitFor({state:'visible'});
    await page.locator('#jobsCameraDialog button').click();
    await currentStream.waitFor({state:'visible'});
    assert.equal((await stats()).sessions, 1);
    await page.waitForFunction(url => window.trackedStream.src !== url, readyFrameUrl);
    if (capture) await page.locator('main').screenshot({path:capture + '-idle.png'});
    assert.equal((await fetch(new URL('/simulator/printing', urls.stats))).status, 204);
    await creator.getByRole('button',{name:'Pause', exact:true}).waitFor();
    assert.ok(await currentStream.evaluate(stream => stream === window.trackedStream));
    assert.equal((await stats()).sessions, 1);
    await page.locator('#historyTab').click();
    await waitForClose();
    await page.locator('#fleetToggle').click();
    await creator.locator('[data-snapshot]').waitFor({state:'visible'});
    assert.equal((await stats()).sessions, 2);
    await page.close();
    await waitForClose();
    const reopened = await context.newPage();
    reopened.on('pageerror', error => errors.push(error.message));
    await reopened.goto(urls.panel + '#printJobs');
    await reopened.locator('#jobsList [data-snapshot]').waitFor({state:'visible'});
    assert.equal(await reopened.locator('#fleetToggle').getAttribute('aria-current'), 'page');
    await reopened.locator('#historyTab').click();
    await waitForClose();
    // Clear the monitor preference, then check that reloading Monitor stays disconnected.
    await reopened.evaluate(() => {
      for (const key of Object.keys(localStorage)) if (key.endsWith('-resume')) localStorage.removeItem(key);
      window.history.replaceState(null, '', '#monitor');
    });
    await reopened.reload();
    await reopened.waitForFunction(() => document.querySelector('#cameraUrl').disabled);
    assert.ok(await reopened.locator('#cameraStart').isEnabled());
    assert.deepEqual((await stats()).events, ['video','close','video','close','video','close']);
    await reopened.locator('#fleetToggle').click();
    await reopened.locator('#jobsList [data-stream]').waitFor({state:'visible'});
    const cameras = reopened.getByRole('button',{name:'Live cameras'});
    await cameras.click();
    assert.equal(await cameras.getAttribute('aria-pressed'), 'false');
    await waitForClose();
    assert.ok(await reopened.locator('#jobsList .jobs-camera').isHidden());
    await reopened.reload();
    assert.equal(await cameras.getAttribute('aria-pressed'), 'false');
    assert.ok(await reopened.locator('#jobsList .jobs-camera').isHidden());
    await cameras.click();
    await reopened.locator('#jobsList [data-stream]').waitFor({state:'visible'});
    const fleetCameraMode = reopened.locator('[name=displayFleetCameras]:checked');
    const openFleetCameraSettings = async () => {
      await reopened.locator('#settingsButton').click();
      await reopened.locator('#settingsFleetTab').click();
      await fleetCameraMode.waitFor({state:'visible'});
    };
    await openFleetCameraSettings();
    assert.equal(await fleetCameraMode.inputValue(), 'all');
    await reopened.locator('[name=displayFleetCameras][value=printing]').check();
    await reopened.locator('#settingsSave').click();
    await reopened.locator('#settingsDialog').waitFor({state:'hidden'});
    const liveFleetCamera = reopened.locator('#jobsList [data-stream]');
    await liveFleetCamera.waitFor({state:'visible'});
    const activeModeSession = (await stats()).sessions;
    assert.equal((await fetch(new URL('/simulator/paused', urls.stats))).status, 204);
    await reopened.locator('#jobsList .jobs-state').filter({hasText:/^Paused$/}).waitFor();
    assert.ok(await liveFleetCamera.isVisible());
    assert.equal((await stats()).sessions, activeModeSession);
    assert.equal((await fetch(new URL('/simulator/ready', urls.stats))).status, 204);
    await liveFleetCamera.waitFor({state:'hidden'});
    await waitForClose();
    await reopened.reload();
    await reopened.locator('#jobsList .jobs-state').filter({hasText:/^Ready$/}).waitFor();
    assert.ok(await liveFleetCamera.isHidden());
    await openFleetCameraSettings();
    assert.equal(await fleetCameraMode.inputValue(), 'printing');
    await reopened.locator('#settingsCancel').click();
    await cameras.click();
    await cameras.click();
    assert.ok(await liveFleetCamera.isHidden());
    assert.equal((await stats()).sessions, activeModeSession);
    await openFleetCameraSettings();
    await reopened.locator('[name=displayFleetCameras][value=all]').check();
    await reopened.locator('#settingsSave').click();
    await liveFleetCamera.waitFor({state:'visible'});
    assert.equal((await fetch(new URL('/simulator/printing', urls.stats))).status, 204);
    await reopened.locator('#jobsList .jobs-state').filter({hasText:/^Printing$/}).waitFor();
    await reopened.locator('#monitorTab').click();
    await waitForClose();
    const catalog = await (await reopened.request.get(new URL('files', urls.panel).href)).json();
    assert.ok(catalog.files.length);
    for (const width of [320, 736, 1024]) {
      await reopened.setViewportSize({width,height:800});
      assert.ok(await reopened.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    let attentionNeeded = true;
    let forceFleetReady = true;
    const longFile = 'pressure_advance_test_' + 'ДлинноеИмяБезПробелов'.repeat(8) + '.gcode.3mf';
    await reopened.route('**/telemetry', async route => {
      const response = await route.fetch();
      const telemetry = await response.json();
      if (forceFleetReady) Object.assign(telemetry.printers[0], {printing:false, state:'READY', status:'Ready',
        lastCompleted:{file:catalog.files[0].name,ended:Date.now()/1000}});
      if (attentionNeeded) telemetry.printers.push(
        {host:'192.0.2.51', name:'AD5X', state:'ATTENTION', status:'Needs Attention',
         printing:false, observedAt:Date.now()/1000},
        {host:'192.0.2.52', name:'Adventurer 5M', error:'Timeout', printing:false});
      telemetry.printers.push(
        {host:'192.0.2.53', name:'Adventurer 4', state:'READY', status:'Ready', printing:false,
         observedAt:Date.now()/1000, lastCompleted:{file:'Other bracket.3mf',ended:Date.now()/1000}});
      await route.fulfill({response,json:telemetry});
    });
    await reopened.route('**/history', async route => {
      const response = await route.fetch();
      const data = await response.json();
      const now = Math.floor(Date.now() / 1000);
      const current = data.printers[0];
      current.jobs.unshift({file:longFile, started:now - 3050, ended:now, elapsed:3050, result:'complete'});
      current.stats.jobs++;
      data.printers.push({host:'192.168.1.7',name:'Workshop',stats:{jobs:1,seconds:60,successRate:0},
        jobs:[{file:'Previous bracket.3mf',started:now - 4000,elapsed:60,result:'cancelled'}]});
      data.stats.jobs += 2;
      await route.fulfill({response,json:data});
    });
    await reopened.locator('#fleetToggle').click();
    const finished = reopened.locator('#jobsList li').first();
    await finished.getByText('No active print job', {exact:true}).waitFor();
    const finishedPreview = finished.locator('[data-preview]');
    await finishedPreview.waitFor({state:'visible'});
    assert.equal(await finishedPreview.getAttribute('alt'), 'Preview of ' + catalog.files[0].name);
    await reopened.locator('#jobsList li h3').filter({hasText:'AD5X'}).waitFor();
    const fleetSearch = reopened.getByRole('searchbox',{name:'Search printers and jobs'});
    await fleetSearch.fill('other bracket');
    assert.deepEqual(await reopened.locator('#jobsList li h3').allTextContents(), ['Adventurer 4']);
    assert.ok(await reopened.locator('#jobsList .jobs-fallback').isVisible());
    assert.ok((await reopened.getByRole('link',{name:'Print again'}).getAttribute('href'))
      .endsWith('printer=192.0.2.53&reprint=Other+bracket.3mf#monitor'));
    await fleetSearch.fill('unmatched printer');
    await reopened.getByText('No printers match your search and filters.', {exact:true}).waitFor();
    await reopened.getByRole('button',{name:'Clear filters'}).click();
    await reopened.locator('[data-fleet-filter="attention"]').click();
    assert.deepEqual(await reopened.locator('#jobsList li h3').allTextContents(), ['AD5X', 'Adventurer 5M']);
    attentionNeeded = false;
    await reopened.locator('#fleetRefresh').click();
    await reopened.getByText('No printers need attention.', {exact:true}).waitFor();
    await reopened.locator('[data-fleet-filter="idle"]').click();
    assert.equal(await reopened.locator('#jobsList > li').count(), 2);
    await finished.getByRole('link',{name:'Browse files'}).click();
    assert.equal(await reopened.locator('#monitorTab').getAttribute('aria-current'), 'page');
    assert.ok(await reopened.locator('#files-section summary').evaluate(summary => (
      summary.parentElement.open && summary === document.activeElement)));
    await reopened.locator('#fleetToggle').click();
    await finished.getByRole('link',{name:'Print again'}).click();
    await reopened.locator('#printDialog').waitFor({state:'visible'});
    assert.ok((await reopened.locator('#printSelection').textContent()).includes(catalog.files[0].name));
    await reopened.locator('#dismissPrint').click();
    const monitorJob = reopened.locator('#jobPanel');
    const repeatFromMonitor = monitorJob.getByRole('button', {name:'Print again'});
    assert.equal((await fetch(new URL('/simulator/completed', urls.stats))).status, 204);
    await monitorJob.locator('.jobs-last').waitFor();
    await monitorJob.locator('.jobs-completion-hint').waitFor({state:'visible'});
    assert.ok(await repeatFromMonitor.isHidden());
    forceFleetReady = false;
    assert.equal((await fetch(new URL('/simulator/busy', urls.stats))).status, 204);
    await reopened.locator('#status').filter({hasText:/^Busy$/}).waitFor();
    assert.ok(await repeatFromMonitor.isHidden());
    const busyHeight = (await monitorJob.boundingBox()).height;
    assert.ok(busyHeight >= 210);
    const settingsCamera = reopened.getByRole('dialog', {name:'Camera', exact:true});
    const openCamera = monitorJob.getByRole('button', {name:'Camera', exact:true});
    await openCamera.click();
    await settingsCamera.waitFor({state:'visible'});
    assert.equal((await monitorJob.boundingBox()).height, busyHeight);
    await settingsCamera.getByRole('button', {name:'Close', exact:true}).click();
    if (capture) await monitorJob.screenshot({path:capture + '-monitor-busy.png'});
    await reopened.locator('#fleetToggle').click();
    await reopened.locator('[data-fleet-filter="all"]').click();
    await cameras.click();
    const clearNextBed = finished.getByRole('button', {name:'Bed is clear'});
    await clearNextBed.click();
    await clearNextBed.waitFor({state:'hidden'});
    await finished.locator('.jobs-state').filter({hasText:/^Busy$/}).waitFor();
    assert.ok(await finished.locator('[data-repeat]').isHidden());
    assert.ok((await finished.boundingBox()).height < busyHeight);
    if (capture) await finished.screenshot({path:capture + '-fleet-busy.png'});
    assert.equal((await fetch(new URL('/simulator/ready', urls.stats))).status, 204);
    await finished.getByRole('link', {name:'Print again'}).waitFor({state:'visible'});
    await cameras.click();
    await reopened.locator('#monitorTab').click();
    await monitorJob.locator('#reprintJob:enabled').waitFor();
    assert.ok(await monitorJob.locator('.jobs-completion-hint').isHidden());
    await monitorJob.locator('#jobImage').waitFor({state:'visible'});
    assert.equal(await monitorJob.locator('.jobs-last strong').textContent(), catalog.files[0].name);
    assert.ok(await monitorJob.locator('progress').isHidden());
    assert.ok(await monitorJob.locator('#pausePrint').isHidden());
    const completedCamera = monitorJob.locator('#camera');
    await openCamera.click();
    await settingsCamera.getByRole('button', {name:'Connect', exact:true}).click();
    await reopened.waitForFunction(() => !document.querySelector('#camera').hidden);
    await settingsCamera.getByRole('button', {name:'Close', exact:true}).click();
    await completedCamera.locator('#cameraSnapshot').waitFor({state:'visible'});
    assert.equal((await monitorJob.boundingBox()).height, monitorHeight);
    if (capture) await monitorJob.screenshot({path:capture + '-monitor-completed.png'});
    await openCamera.click();
    await settingsCamera.getByRole('button', {name:'Disconnect', exact:true}).click();
    await settingsCamera.getByRole('button', {name:'Close', exact:true}).click();
    const printRequests = [];
    await reopened.route('**/action?printer=*', route => {
      printRequests.push(route.request().postDataJSON());
      return route.abort();
    });
    await repeatFromMonitor.click();
    await reopened.locator('#printDialog').waitFor({state:'visible'});
    assert.ok((await reopened.locator('#printSelection').textContent()).includes(catalog.files[0].name));
    await reopened.locator('#dismissPrint').click();
    assert.deepEqual(printRequests, []);
    const catalogFiles = [{id:'fixture-long-name', name:longFile},
      ...Array.from({length:46}, (_, index) => ({id:'demo-' + index, name:'Printer file ' + (index + 1) + '.3mf'}))];
    await reopened.route('**/files', route => route.fulfill({
      json:{...catalog, files:catalogFiles},
    }));
    await reopened.setViewportSize({width:1420,height:800});
    await reopened.locator('#refresh').click();
    const fileCard = reopened.getByRole('button',{name:longFile, exact:true});
    await fileCard.waitFor({state:'visible'});
    assert.ok(await monitorJob.locator('#jobImage').isHidden());
    await repeatFromMonitor.click();
    await reopened.getByText('The file is unavailable or cannot be identified on this printer.', {exact:true}).waitFor();
    await reopened.locator('#closeInfo').click();
    assert.deepEqual(printRequests, []);
    const pageNumber = reopened.locator('#pageNumber');
    const cardsOnPage = reopened.locator('#files > .file-card');
    assert.equal(await cardsOnPage.count(), 15);
    assert.equal(await reopened.locator('#pageTotal').textContent(), '4');
    await pageNumber.fill('4');
    await pageNumber.press('Enter');
    assert.equal(await cardsOnPage.count(), 2);
    assert.ok(await reopened.locator('#next').isDisabled());
    await pageNumber.fill('2');
    await pageNumber.press('Enter');
    const selected = reopened.getByRole('button',{name:catalogFiles[24].name, exact:true});
    await selected.click();
    await reopened.setViewportSize({width:320,height:800});
    await reopened.waitForFunction(() => {
      const grid = document.querySelector('#files');
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      return grid.childElementCount === catalogPageSize() && grid.childElementCount % columns === 0;
    });
    assert.equal(await selected.getAttribute('aria-pressed'), 'true');
    assert.equal(Number(await pageNumber.inputValue()), Math.floor(24 / await cardsOnPage.count()) + 1);
    await pageNumber.fill('1');
    await pageNumber.press('Enter');
    assert.equal(await fileCard.locator('.file-name').getAttribute('title'), longFile);
    assert.ok(await fileCard.locator('.file-name-label').evaluate(name => {
      const style = getComputedStyle(name);
      return style.webkitLineClamp === '2' && Math.abs(name.clientHeight - 2 * parseFloat(style.lineHeight)) < 1;
    }));
    await fileCard.click();
    assert.equal(await reopened.locator('#fileSelection').textContent(), 'Selected · ' + longFile);
    await reopened.locator('#historyTab').click();
    const historyFile = reopened.locator('#historyRows').getByRole('button',{name:longFile, exact:true});
    await historyFile.waitFor({state:'visible'});
    const printerHistoryFilter = reopened.locator('#historyPrinter');
    const previousJob = reopened.getByRole('button',{name:'Previous bracket.3mf', exact:true});
    assert.ok(await previousJob.isVisible());
    await printerHistoryFilter.selectOption('192.168.1.7');
    assert.ok(await historyFile.isHidden());
    assert.equal(await reopened.locator('#statJobs').textContent(), '1');
    await reopened.reload();
    await previousJob.waitFor({state:'visible'});
    assert.equal(await printerHistoryFilter.inputValue(), '192.168.1.7');
    await reopened.locator('#monitorTab').click();
    await reopened.locator('#monitorHistory').click();
    await historyFile.waitFor({state:'visible'});
    assert.equal(await printerHistoryFilter.inputValue(), '127.0.0.1');
    assert.ok(await previousJob.isHidden());
    await reopened.locator('#historyTab').click();
    assert.equal(await printerHistoryFilter.inputValue(), '');
    await reopened.waitForFunction(filename => {
      const button = [...document.querySelectorAll('#historyRows .history-filename')]
        .find(item => item.textContent === filename);
      if (!button) return false;
      const table = button.closest('.table-wrap');
      const row = button.closest('tr');
      const name = row.cells[0].getBoundingClientRect();
      return table.scrollWidth <= table.clientWidth && name.left <= row.cells[1].getBoundingClientRect().left
        && name.right >= row.cells[3].getBoundingClientRect().right;
    }, longFile);
    await reopened.locator('#historySearch').fill('ДлинноеИмя');
    assert.equal(await reopened.locator('#historyRows tr').count(), 1);
    await historyFile.click();
    assert.equal(await reopened.locator('#infoTitle').textContent(), longFile);
    await reopened.locator('#closeInfo').click();
    const savedPrinters = [];
    await reopened.route('**/settings', route => {
      if (route.request().method() !== 'POST') return route.continue();
      savedPrinters.push(route.request().postDataJSON().printers);
      return route.fulfill({json:{moved:false}});
    });
    await reopened.setViewportSize({width:1420,height:800});
    await reopened.locator('#monitorTab').click();
    const settings = reopened.locator('#settingsDialog');
    const save = reopened.locator('#settingsSave');
    const settingsCapture = process.env.FF_SETTINGS_CAPTURE;
    const openSettingsPage = async id => {
      await settings.locator('#' + id + 'Tab').click();
      assert.ok(await settings.locator('#settingsContent > #' + id).isVisible());
      assert.equal(await settings.locator('#settingsContent > section:not([hidden])').count(), 1);
    };
    await reopened.locator('#settingsButton').click();
    await openSettingsPage('settingsAppearance');
    assert.equal(await settings.locator('#settingsSections button').count(), 6);
    const layout = settings.locator('#settingsLayout');
    assert.ok(await layout.evaluate(root => root.children[0].getBoundingClientRect().right
      <= root.children[1].getBoundingClientRect().left));
    await reopened.locator('#displayTheme').selectOption('light');
    assert.equal(await reopened.locator('#displayDensity').count(), 0);
    if (settingsCapture) await settings.screenshot({path:settingsCapture + '-appearance.png'});
    await openSettingsPage('settingsMonitor');
    assert.equal(await reopened.locator('#displayTallJobCard').count(), 0);
    assert.equal(await settings.locator('#displayRows,#displayPrinterDetails,#displayChartRange,#displayFleetDetails,#displayHistoryTotals').count(),0);
    const graphOptions = reopened.locator('#displayChartOptions');
    assert.ok(await graphOptions.isVisible());
    assert.ok(await reopened.locator('#displayChartLayout').isVisible());
    if (settingsCapture) await settings.screenshot({path:settingsCapture + '-monitor.png'});
    await reopened.locator('#displayMonitorChart').uncheck();
    assert.ok(await graphOptions.isHidden());
    await openSettingsPage('settingsFleet');
    await reopened.locator('[name=displayFleetCameras][value=off]').check();
    await openSettingsPage('settingsHistory');
    await openSettingsPage('settingsFiles');
    await reopened.locator('[name=displayCardSize][value=large]').check();
    await reopened.locator('#displayPreviews').uncheck();
    if (settingsCapture) await settings.screenshot({path:settingsCapture + '-files.png'});
    await reopened.setViewportSize({width:320,height:640});
    assert.ok(await layout.evaluate(root => root.children[0].getBoundingClientRect().bottom
      <= root.children[1].getBoundingClientRect().top && root.scrollWidth <= root.clientWidth));
    assert.ok(await settings.locator('#settingsSave').isVisible());
    if (settingsCapture) await settings.screenshot({path:settingsCapture + '-mobile.png'});
    await reopened.setViewportSize({width:1420,height:800});
    await save.click();
    await settings.waitFor({state:'hidden'});
    await reopened.waitForFunction(() => document.querySelectorAll('#files > .file-card').length === 24);
    assert.equal(await reopened.locator('#files .preview:not([hidden])').count(), 0);
    assert.deepEqual(await reopened.locator('html').evaluate(root => [
      root.dataset.theme, root.dataset.cardSize, getComputedStyle(root).colorScheme
    ]), ['light','large','light']);
    assert.ok(await reopened.locator('#temperaturesPanel').isHidden());
    assert.ok(await reopened.locator('#printerDetails').isVisible());
    await reopened.locator('#historyTab').click();
    assert.ok(await reopened.locator('#historyTotals').isVisible());
    await reopened.locator('#totals-title').click();
    assert.ok(await reopened.locator('#statJobs').isHidden());
    assert.ok(await reopened.locator('#historyTable').isVisible());
    await reopened.locator('#monitorTab').click();
    assert.equal(savedPrinters.length, 0);
    await reopened.reload();
    await reopened.locator('#settingsButton').click();
    await openSettingsPage('settingsFiles');
    assert.equal(await reopened.locator('[name=displayCardSize]:checked').inputValue(), 'large');
    assert.equal(await reopened.locator('#displayPreviews').isChecked(), false);
    await openSettingsPage('settingsFleet');
    assert.equal(await reopened.locator('[name=displayFleetCameras]:checked').inputValue(), 'off');
    await openSettingsPage('settingsMonitor');
    assert.equal(await reopened.locator('#displayMonitorChart').isChecked(), false);
    await reopened.locator('#displayMonitorChart').check();
    assert.ok(await reopened.locator('#displayChartLayout').isVisible());
    await reopened.locator('#displayMonitorChart').uncheck();
    await openSettingsPage('settingsHistory');
    await openSettingsPage('settingsAppearance');
    await reopened.locator('#displayTheme').selectOption('dark');
    await reopened.locator('#settingsCancel').click();
    assert.equal(await reopened.locator('html').getAttribute('data-theme'), 'light');
    await reopened.locator('#settingsButton').click();
    await openSettingsPage('settingsPrinters');
    const printerName = reopened.locator('#printerFields input[data-key="name"]').first();
    await printerName.fill('Simulated Creator');
    await openSettingsPage('settingsFiles');
    await reopened.setViewportSize({width:1420,height:480});
    await save.click();
    await settings.waitFor({state:'hidden'});
    assert.equal(savedPrinters.length, 1);
    assert.equal(savedPrinters[0][0].name, 'Simulated Creator');
    await reopened.waitForFunction(() => document.querySelectorAll('#files > .file-card').length === 12);
    const direct = await browser.newPage();
    direct.on('pageerror', error => errors.push(error.message));
    await direct.route('**/status', async route => {
      const response = await route.fetch();
      await route.fulfill({response, json:{...await response.json(), managedCamera:false}});
    });
    await direct.goto(urls.panel);
    const directCamera = direct.locator('#camera');
    const directSettings = direct.getByRole('dialog', {name:'Camera', exact:true});
    const openDirectSettings = direct.locator('#jobPanel').getByRole('button', {name:'Camera', exact:true});
    await openDirectSettings.click();
    if (await direct.locator('#cameraMode').isVisible()) await direct.selectOption('#cameraMode','custom');
    await directSettings.locator('#cameraUrl').fill(urls.direct);
    await directSettings.getByRole('button', {name:'Connect', exact:true}).click();
    await direct.waitForFunction(() => {
      const image = document.querySelector('#cameraImage');
      return !image.hidden && image.naturalWidth > 0;
    });
    await directSettings.getByRole('button', {name:'Close', exact:true}).click();
    const directSessions = (await stats()).direct_sessions;
    assert.ok(await directCamera.locator('#cameraSnapshot').isHidden());
    const directViewer = direct.locator('#jobsCameraDialog');
    await directCamera.getByRole('button', {name:'Enlarge camera view',exact:true}).click();
    await directViewer.locator('#cameraImage').waitFor({state:'visible'});
    await directViewer.getByRole('button', {name:'Close'}).click();
    await directCamera.locator('#cameraImage').waitFor({state:'visible'});
    assert.equal((await stats()).direct_sessions, directSessions);
    await openDirectSettings.click();
    await directSettings.getByRole('button', {name:'Disconnect', exact:true}).click();
    assert.ok(await directCamera.getByRole('button', {name:'Enlarge camera view',exact:true}).isHidden());
    await direct.close();
    const switchModel = await fetch(new URL('/simulator/creator5', urls.stats));
    assert.equal(switchModel.status, 204);
    const creatorBase = await browser.newPage();
    creatorBase.on('pageerror', error => errors.push(error.message));
    await creatorBase.goto(urls.panel);
    await creatorBase.waitForFunction(() => document.querySelector('#materialsTitle').textContent === 'Materials');
    await creatorBase.getByRole('button', {name:'Edit slot 1 · PLA'}).click();
    assert.equal(await creatorBase.locator('#slotTitle').textContent(), 'Edit slot 1');
    await creatorBase.locator('#slotDialog').press('Escape');
    await creatorBase.locator('#jobPanel').getByRole('button', {name:'Camera', exact:true}).click();
    assert.ok(await creatorBase.locator('#cameraUrl').isHidden());
    await creatorBase.locator('#cameraStart').click();
    await creatorBase.locator('#cameraSettingsClose').click();
    await creatorBase.locator('#cameraSnapshot').waitFor({state:'visible'});
    await creatorBase.close();
    await waitForClose();
    assert.equal((await stats()).camera_commands, 0);
    assert.deepEqual(errors, []);
    await checkFleetAndHistory(browser, urls);
    await checkSetup(browser, urls.panel);
    console.log('PASS: camera, fleet, catalog pagination, history names, saved display settings, and printer editing.');
  } finally {
    if (browser) await browser.close();
    fixture.stdin.end();
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;});
