// Real localized panel with simulated responses. No server, network or printer required.
const {chromium} = require('playwright');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const assert = require('node:assert/strict');
const host = '192.0.2.31';
const models = [
  ...['3','3 Lite','3 Pro','3 Pro 2'].map(n => ['Adventurer '+n,'3']),
  ...['4','4 Lite','4 Pro'].map(n => ['Adventurer '+n,'4']),
  ['Adventurer 5M','5m'],['Adventurer 5M Pro','5m'],['AD5X','ad5x'],
  ['Creator 5','creator'],['Creator 5 Pro','creator'],['Unknown',null]
];
const language = process.env.FF_CONTEXT_LANG || 'en';
const html = execFileSync('python',['-B','-X','utf8','-c',
  "from test_plugin import plugin as p;import sys;print(p.render_page(p.PAGE,sys.argv[1],printer=p.MONITOR_TITLE,defaultPrinter=sys.argv[2]))",
  language,host],{cwd:__dirname,encoding:'utf8',maxBuffer:4*1024*1024});
const origin = 'http://127.0.0.1:18771';
const errors = [];
let status, offline = false, bedToken = '', transfers = [], destination=host, fileCount=1, actionReply={};
const printerStream='http://'+host+':8080/?action=stream';
function fixture(model,family,state) {
  const active = ['PRINTING','PAUSED','HEATING','PAUSING'].includes(state);
  const creator = family === 'creator';
  const hot = state === 'HEATING' ? 142 : active ? 214 : 25;
  const legacy = ['3','4'].includes(family);
  const materials = creator || family === 'ad5x' ? ['PETG','PLA','PLA',''].map((name,i)=>({
    id:i+1,name,present:!!name,active:i===1&&active,color:['#e69a51','#73d8a7','#719be7',''][i]})) : [];
  return {state,active,complete:state==='COMPLETED',family,info:{model,serial:'TEST123456'},
    status:({PRINTING:'Printing',HEATING:'Heating',PAUSED:'Paused',PAUSING:'Pausing',
      READY:'Ready',COMPLETED:'Completed',ERROR:'Error'})[state],file:active?'Corner bracket.3mf':'',
    jobToken:'job-1',jobControls:!!family&&!legacy,percent:active?72:null,remaining:active?1080:null,
    layer:active?92:null,layerTotal:128,elapsed:active?2670:null,observedAt:Date.now()/1000,
    materials,materialFamily:family,fan:active?80:null,speed:active?100:null,
    sensors:state==='ERROR'?{errorCode:'E7'}:{},light:creator||model.endsWith('5M Pro')?true:null,
    tools:creator?[26,hot,29,25].map((actual,i)=>({actual,target:i===1&&active?215:0})):[],
    chamber:model==='Creator 5 Pro'?{actual:37,target:40}:null,nozzle:creator?26:hot,nozzleTarget:active?215:0,
    bed:active?59:25,bedTarget:active?60:0,fileCatalogRevision:1};
}
async function main(){
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1366,height:850},colorScheme:'dark'});
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
    await page.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url()), name=url.pathname.split('/').pop();
      if(url.href===printerStream || url.href===printerStream+'&v=2')
        return route.fulfill({path:path.join(__dirname,'camera-frame.jpg'),contentType:'image/jpeg'});
      if(url.origin!==origin) {errors.push(url.origin);return route.abort();}
      if(req.method()!=='GET'){
        if(name==='action') {
          transfers.push(req.postDataJSON().action);
          return route.fulfill({json:actionReply});
        }
        transfers.push(name);
        return route.fulfill({json:{}});
      }
      if(!name)return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      if(name==='status')return offline?route.fulfill({status:503,json:{error:'TCP connection failed. For Creator 5 / 5 Pro, set the serial number and CheckCode.',errorKind:'auth'}}):route.fulfill({json:status});
      if(name==='files')return route.fulfill({json:{revision:1,files:Array.from({length:fileCount},(_,i)=>
        ({id:String(i),name:i?'Part '+i+'.3mf':'Corner bracket.3mf',canPrint:true})),
        printOptions:{printer:host,family:status.family,slots:status.materials,http:true,upload:status.info.model==='Adventurer 5M'}}});
      if(name==='telemetry')return route.fulfill({json:{language,printers:[{current:true,host,name:status.info.model,
        observedAt:status.observedAt,printing:status.active,bedClearToken:bedToken}],
        cameraUrl:status.cameraUrl||'',profile:{host:destination},temperatures:offline?[]:Array.from({length:180},(_,i)=>({t:Date.now()-(180-i)*5000,
          nozzle:status.nozzle+Math.sin(i),nozzleTarget:status.nozzleTarget,t1:26,fan:i<70?40:status.fan,
          speed:status.speed,chamber:status.chamber?.actual,chamberTarget:status.chamber?.target,
          t2:(status.tools[1]?.actual??25)+Math.sin(i),t3:29,t4:25,bed:status.bed+Math.cos(i),bedTarget:status.bedTarget}))}});
      if(name==='fixture.jpg')return route.fulfill({path:path.join(__dirname,'camera-frame.jpg'),contentType:'image/jpeg'});
      if(name==='history')return route.fulfill({json:{history:[]}});
      return route.fulfill({status:404,json:{}});
    });
    await page.addInitScript(host=>{
      if(sessionStorage.getItem('testReload'))return;
      localStorage.clear();
      // Exercise the existing custom two-column layout before enabling the new preset.
      for (const id of ['', host, '192.0.2.52']) localStorage.setItem('ff-three:'+id,'0');
      localStorage.setItem('ff-display-settings',JSON.stringify({monitorLayout:'camera',theme:'dark',previews:false,chartRange:15}));
      const key='flashforge-device-tab-camera-/'+host+'/';
      localStorage.setItem(key,location.origin+'/fixture.jpg');
      localStorage.setItem(key+'-on-print','1');
    },host);
    const visible = id => page.locator('#'+id).isVisible();
    const phase = async value => page.waitForFunction(v=>el('monitor').dataset.phase===v,value);
    const poll = async () => {
      await page.waitForFunction(()=>!polling);
      await page.evaluate(()=>updateStatus());
      await page.waitForFunction(()=>!polling);
    };
    const layout = mode=>page.evaluate(mode=>{
      display={...display,monitorLayout:mode};
      applyDisplayStyles();applyMonitorLayout();drawChart();
    },mode);
    const capture = async name=>{
      const unnamed=await page.evaluate(()=>[...document.querySelectorAll('#monitor button,header button')]
        .filter(b=>b.checkVisibility() && !b.textContent.trim() && !b.title && !b.getAttribute('aria-label') && !b.getAttribute('aria-labelledby'))
        .map(b=>b.id||b.className));
      assert.deepEqual(unnamed,[],name+' icon labels '+unnamed.join(', '));
      if(!process.env.FF_CONTEXT_SHOTS)return;
      await page.evaluate(()=>scrollTo(0,0));
      await page.screenshot({path:path.join(process.env.FF_CONTEXT_SHOTS,name+'.png'),fullPage:true});
    };
    for(const [model,family] of models){
      status=fixture(model,family,'PRINTING');
      await page.goto(origin+'/flashforge/');
      await poll();
      await phase('printing');
      await page.waitForFunction(()=>fleetPrinters.length>0&&catalogLoaded);
      assert.equal(await visible('materials'),!!status.materials.length,model);
      assert.equal(await visible('nozzleCards'),family==='creator',model);
      assert.equal(await visible('chamberReading'),model==='Creator 5 Pro',model);
      assert.equal(await visible('pausePrint'),status.jobControls,model);
      assert.equal(await page.evaluate(()=>temperaturesPanel.open), false,model);
      assert.equal(await visible('quickLight'),status.light!==null,model);
      if(['3','4'].includes(family))assert.doesNotMatch(await page.innerText('#jobControlHint'),/CheckCode/);
      if(['Adventurer 5M','AD5X','Creator 5 Pro'].includes(model)){
        await page.locator('#cameraImage').waitFor();
        await capture(family+'-print');
        const src = await page.locator('#cameraImage').getAttribute('src');
        await page.click('#cameraFold');
        assert.equal(await visible('cameraImage'),false);
        assert.equal(await page.locator('#cameraImage').getAttribute('src'),src);
        await page.click('#cameraFold');
        assert.ok(await visible('cameraImage'));
        await page.setViewportSize({width:360,height:720});
        await capture(family+'-compact');
        const pauseBox=await page.locator('#pausePrint').boundingBox();
        assert.ok(pauseBox && pauseBox.y+pauseBox.height < 360);
        await page.setViewportSize({width:1366,height:850});
        if(family==='5m'){
          await page.locator('#nozzleLabel').click();
          await page.locator('#nozzlePlot').press('Home');
          const sample=await page.innerText('#nozzleSample');
          assert.match(sample,/°C/);
          await page.locator('#nozzlePlot').press('ArrowRight');
          assert.notEqual(await page.innerText('#nozzleSample'),sample);
          await page.locator('#bedLabel').click();
          await page.locator('#fanLabel').click();
          await page.locator('#fanPlot').press('End');
          assert.match(await page.innerText('#fanSample'),/80 %/);
          assert.ok(await visible('nozzlePlot') && await visible('bedPlot'));
          assert.ok(!await visible('temperaturesPanel'));
          for(const k of ['nozzle','bed','fan']){
            assert.ok(!await visible(k+'Trend'));
            assert.ok(await page.locator('#'+k+'Trend + .chart-legend').isVisible());
          }
          await capture('readings');
          await page.setViewportSize({width:360,height:720});
          await page.waitForFunction(()=>!document.querySelector('#nozzleDetail .plot-head').hidden);
          assert.ok(!await visible('nozzleTrend') && await visible('nozzlePlot'));
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          await capture('narrow-graphs');
          await page.setViewportSize({width:1366,height:850});
          for(const key of ['bed','nozzle','fan']) await page.locator('#'+key+'Label').click();
        }
        if(family==='creator'){
          assert.equal(await page.locator('#nozzleCards button[aria-expanded=true]').count(),0);
          assert.equal(await page.locator('#nozzleCards button[data-has-target=true]').first().getAttribute('value'),'t2');
          await page.locator('#nozzleCards button').nth(2).click();
          assert.equal(await page.inputValue('#chartTool'),'t3');
          assert.equal(await page.locator('#nozzleCards button[aria-expanded=true]').getAttribute('value'),'t3');
          assert.equal(await page.locator('#nozzleCards [data-has-target=true]').getAttribute('value'),'t2');
          assert.ok(await visible('nozzlePlot'));
          await page.locator('#nozzlePlot').press('Home');
          assert.match(await page.innerText('#nozzleSample'),/T3 29/);
          await page.locator('#chamberLabel').click();
          await page.locator('#chamberPlot').press('End');
          assert.match(await page.innerText('#chamberSample'),/37 °C/);
          await capture('creator-plots');
          status.tools[0].target=210;
          await poll();
          assert.equal(await page.locator('#nozzleCards [data-has-target=true]').count(),2);
          assert.equal(await page.locator('#nozzleCards [aria-expanded=true]').getAttribute('value'),'t3');
          assert.match(await page.innerText('#nozzleDetail .chart-legend'),/T3/);
          assert.equal(await page.locator('#nozzleDetail .target').count(),0);
          assert.equal(await page.locator('#materials').evaluate(n=>n.parentElement.id),'printerTools');
        }
        if(family==='ad5x'){
          assert.equal(await page.locator('#materials').evaluate(n=>n.parentElement.id),'printerTools');
          await page.click('#materials .panel-fold',{timeout:3000});
          assert.ok(!await visible('slots'));
          await page.click('#materials .workspace-toggle');
          assert.ok(await visible('slots'));
          await page.keyboard.press('Escape');
          assert.ok(!await visible('slots'));
          await page.click('#materials .panel-fold');
        }
        for(const width of [320,820,840,1024,1366]){
          await page.setViewportSize({width,height:850});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),model+' '+width);
          const frame=await page.locator('#camera').boundingBox();
          const control=await page.locator('#cameraOpen').boundingBox();
          assert.ok(control && frame && control.y>=frame.y && control.y+control.height<=frame.y+frame.height,
            'camera settings inside video '+model+' '+width);
        }
        for(const [state,p] of [['PAUSING','paused'],['PAUSED','paused'],['HEATING','heating'],['ERROR','error'],['COMPLETED','complete'],['READY','ready']]){
          status=fixture(model,family,state);
          bedToken=state==='COMPLETED'?'bed-'+family:'';
          await poll();await phase(p);
          if(state==='PAUSING') assert.equal(await visible('jobControlHint'),true);
          if(state==='PAUSED') {assert.equal(await visible('resumePrint'),true);assert.equal(await visible('remaining'),false);}
          if(state==='ERROR')assert.equal(await visible('monitorIssue'),true);
          if(state==='COMPLETED'){
            await page.locator('#monitorClear').waitFor();
            await page.locator('#monitorClear').click();
            await page.locator('#monitorClear').waitFor({state:'hidden'});
            assert.deepEqual(transfers.splice(0),['confirm-bed-clear']);
          }
          if(state==='READY'||state==='ERROR'||state==='HEATING')await capture(family+'-'+p);
        }
        offline=true;await poll();await phase('offline');
        assert.equal(await visible('pausePrint'),false);
        if(family==='5m')await capture('offline');
        offline=false;await poll();await phase('ready');
        if(family==='5m'){
          await page.evaluate(()=>openPrint(files[0]));
          assert.ok(await page.locator('#confirmPrint').isEnabled());
          status=fixture(model,family,'PRINTING');
          await poll();
          assert.ok(await page.locator('#confirmPrint').isDisabled());
          await page.locator('#dismissPrint').click();
        }
      }
      await layout('classic');
      assert.equal(await visible('nozzleCards'),false);
      assert.equal(await visible('monitorIdentity'),false);
      assert.equal(await page.locator('#jobPanel > #job').count(),1);
      assert.equal(await page.locator('#printerTools > #materials').count(),1);
      if(family==='creator'){
        assert.equal(await visible('otherTools'),true);
        status=fixture(model,family,'READY');
        status.tools=[];
        await poll();
        status=fixture(model,family,'READY');
        await poll();
        assert.equal(await page.inputValue('#chartTool'),'t1');
        status=fixture(model,family,'PRINTING');
        await poll();
        assert.equal(await page.inputValue('#chartTool'),'t2');
        await page.evaluate(()=>{el('chartTool').value='t3';el('chartTool').onchange();});
        await poll();
        assert.equal(await page.inputValue('#chartTool'),'t3');
        offline=true;
        await poll();
        assert.match(await page.getAttribute('#status','title'),/CheckCode/);
        offline=false;
      }
      if(model==='Adventurer 5M'){
        status=fixture(model,family,'PAUSED');
        await poll();
        assert.ok(await visible('resumePrint'));
        assert.equal(await visible('remaining'),false);
        status.observedAt-=60;
        await poll();await phase('offline');
        assert.equal(await visible('resumePrint'),false);
        status.observedAt=Date.now()/1000;
        await poll();await phase('paused');
        assert.ok(await visible('resumePrint'));
      }
      assert.deepEqual(errors,[]);
    }
    // First launch without any live readings. No inferred capability can grant control.
    offline=true;
    status=fixture('Adventurer 5M','5m','READY');
    await page.goto(origin+'/flashforge/');
    await page.waitForFunction(()=>fleetPrinters.length>0);
    await poll();await phase('offline');
    for(const id of ['manualPanel','bedTempForm','heatTarget','calibrationPanel','timerPanel'])
      assert.ok(await visible(id),'cold offline '+id);
    assert.doesNotMatch(await page.getAttribute('#status','title'),/Creator|CheckCode/);
    const lockedControls = async () => {
      assert.deepEqual(await page.locator('#manualPanel :enabled,#timerPanel :enabled,#calibrationPanel :enabled')
        .evaluateAll(nodes=>nodes.filter(n=>n.id!=='dismissBedTemp' && !n.matches('summary > .workspace-toggle') && n.matches('button,input,select')).map(n=>n.id||n.outerHTML.slice(0,60))),[]);
    };
    await lockedControls();
    await page.evaluate(()=>{readingPlots.get('bed').open=true;drawInlinePlots()});
    assert.ok(!await visible('bedPlot') && !await visible('readingsRange'));
    await capture('cold-offline');
    // Keep an offline editor open during normal polling, but never inherit allowed commands.
    await page.click('#editWorkspace');
    await poll();
    assert.ok(await visible('workspaceEditor'));
    await page.click('#workspaceCancel');
    await layout('classic');
    assert.ok(!await visible('manualPanel'));
    await layout('camera');
    await lockedControls();
    // A cached layout must also work for a custom name, and must be scoped to one address.
    await page.evaluate(host=>{
      sessionStorage.setItem('testReload','1');
      localStorage.setItem('ff-controls:1:'+host,JSON.stringify({
        groups:['motion','calibration'],zPart:'bed',bed:false,allowed:['home']
      }));
    },host);
    status=fixture('Workshop','5m','READY');
    await page.reload();await page.waitForFunction(()=>fleetPrinters.length>0);
    await poll();await phase('offline');
    assert.ok(await visible('manualPanel') && await visible('calibrationPanel'));
    assert.ok(!await visible('timerPanel') && !await visible('bedTempForm'));
    await lockedControls();
    await page.evaluate(()=>sendManual('home'));
    assert.deepEqual(transfers,[]);
    await page.evaluate(()=>sessionStorage.removeItem('testReload'));
    status=fixture('Creator 5 Pro','creator','READY');
    await page.reload();await page.waitForFunction(()=>fleetPrinters.length>0);
    await poll();await phase('offline');
    assert.match(await page.getAttribute('#status','title'),/CheckCode/);
    assert.ok(!await visible('heatTarget') && await visible('bedTempForm'));
    await lockedControls();
    offline=false;
    // Full idle dashboard, including stock camera migration, manual controls and a large catalog.
    fileCount=150;
    destination='192.0.2.45';
    status=fixture('Adventurer 5M','5m','READY');
    status.cameraUrl=printerStream;
    const manual = {description:'Ready',groups:['motion','release','filament','nozzleHeat','calibration','timer'],
      allowed:['home','release','x+1','x-1','y+1','y-1','x+10','x-10','y+10','y-10','z+1','z-1',
        'z+10','z-10','heat0',...Array.from({length:101},(_,i)=>'heat'+(180+i)),'level','shaper','timer0'],tcpMotion:true,
      zPart:'bed',position:{X:107,Y:0,Z:220},bounds:{X:[-110,110],Y:[-110,110],Z:[0,220]},
      travelLimited:['x+10','z+1','z+10'],filamentNeedsHeat:true,timerValue:'0'};
    status.manual=manual;
    status.bedControl={canHeat:true,canOff:true,minTemp:30,maxTemp:100};
    status.sampleStarted=1;
    await page.goto(origin+'/flashforge/');
    await poll();
    await page.evaluate(() => {
      localStorage.setItem(cameraStorageKey,'http://192.0.2.99:8080/?action=stream');
      localStorage.removeItem(cameraStorageKey+'-mode');
      cameraMode.value=cameraPreference(cameraStorageKey).mode;
    });
    await poll();
    await page.waitForFunction(()=>catalogLoaded && reportedCameraSource && !el('cameraWatch').hidden);
    // Same 5M, automatic USB stream, no active print. Preserve the editable layout.
    await page.setViewportSize({width:1530,height:1010});
    status.fan=0;
    status.sensors={endstops:{x:"TEST_SENSOR"}};
    await page.evaluate(()=>{
      cameraOnPrint.checked=false;
      localStorage.removeItem(onPrintKey);
      localStorage.removeItem(resumeKey);
      display.previews=true;
      nativePage.href='http://192.0.2.31/';
      nativePage.hidden=false;
    });
    await poll();
    await page.locator('#cameraImage').waitFor();
    assert.equal(await page.evaluate(()=>directCameraSource),printerStream);
    await page.click('#editWorkspace');
    assert.ok(!await page.isChecked('#adaptiveLayout'));
    {
      const preview=process.env.FF_PREVIEW ? require('fs').readFileSync(process.env.FF_PREVIEW) :
        Buffer.from(await page.evaluate(()=>{
          const canvas=document.createElement('canvas');
          canvas.width=canvas.height=512;
          const ctx=canvas.getContext('2d');
          ctx.fillRect(40,208,120,240);
          ctx.fillRect(300,208,140,100);
          return canvas.toDataURL().split(',')[1];
        }),'base64');
      await page.route('**/preview/0*',route=>route.fulfill({body:preview,contentType:'image/png'}));
    }
    await page.check('#adaptiveLayout');
    assert.ok(await visible('adaptiveHint') && !await visible('workspaceLists'));
    await page.click('#workspaceSave');
    await page.waitForFunction(()=>el('monitor').hasAttribute('data-three') && el('files-section').open);
    await poll();
    await page.waitForFunction(()=>['nozzle','bed','fan'].every(k=>!el(k+'Detail').hidden));
    await page.waitForTimeout(200);
    assert.equal(await visible('fileDock'),false);
    assert.ok(await visible('jobFiles'));
    assert.equal(await page.locator('#readingDock #readingsPanel').count(),1);
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.heaters strong canvas')].length===2 &&
      [...document.querySelectorAll('.heaters strong canvas')].every(c=>{
        const box=c.getBoundingClientRect(), actual=c.nextElementSibling.getBoundingClientRect();
        return box.width>0 && box.height<=12 && Math.abs(box.y+box.height/2-actual.y-actual.height/2)<2 &&
          c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x);
      })));
    assert.equal(await page.locator('#job #singlePrinterName').innerText(),'Adventurer 5M');
    assert.equal(await page.locator('#job #printerLinks').count(),1);
    const streamBefore=await page.locator('#cameraImage').getAttribute('src');
    assert.equal(await page.locator('#job #monitorAddress').innerText(),host);
    assert.equal(await page.locator('#job #deviceNotice button').count(),1);
    assert.ok(!(await page.innerText('#job')).includes('SN'));
    await capture('three-inline');
    for(const id of ['manualPanel','timerPanel','calibrationPanel','readingsPanel']){
      const panel=page.locator('#'+id);
      const previous=await panel.evaluate(node=>node.open);
      await panel.locator('summary .workspace-toggle').click();
      assert.ok((await panel.boundingBox()).width>1300,'wide '+id);
      assert.ok(!await visible('quickFiles') && await visible('job'));
      await page.keyboard.press('Escape');
      assert.equal(await panel.evaluate(node=>node.open),previous);
      assert.ok(await visible('quickFiles'));
    }
    await page.click('#quickFiles .panel-fold');
    assert.ok(!await visible('quickGrid') && await visible('jobFiles'));
    await page.click('#quickFiles .panel-fold');
    assert.ok(await visible('quickGrid'));
    const other=destination;
    destination=host;
    await poll();
    assert.ok(!await visible('deviceNotice'));
    await capture('ready-match');
    assert.ok((await page.locator('#job').boundingBox()).height<65);
    await page.evaluate(()=>{
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.copiedHost=text}});
    });
    await page.click('#monitorAddress');
    assert.equal(await page.evaluate(()=>window.copiedHost),host);
    await page.evaluate(()=>{delete navigator.clipboard; updateDestination({...destinationData,transfer:'sending'});});
    assert.ok(await visible('deviceNotice'));
    assert.equal(await page.locator('#deviceNotice button').count(),0);
    await poll();
    destination='';
    await poll();
    assert.ok(!await visible('deviceNotice'));
    destination=other;
    await poll();
    await page.click('#deviceNotice button');
    const routeDetails=await page.innerText('#infoBody');
    assert.ok(routeDetails.includes(host) && routeDetails.includes(other) && routeDetails.includes('Wi-Fi'));
    await page.click('#closeInfo');
    const splitters=page.locator('#monitor .split');
    const jobDivider=splitters.nth(5);
    assert.ok(!await jobDivider.isVisible());
    async function dragSplit(index,selector,dx,dy=0) {
      const node=splitters.nth(index);
      const first=await page.locator(selector).boundingBox();
      const r=await node.boundingBox();
      const x=r.x+r.width/2,y=r.y+r.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y+dy,{steps:5});
      await page.mouse.up();
      await page.waitForTimeout(120);
      const second=await page.locator(selector).boundingBox();
      assert.ok(Math.abs(dy ? second.height-first.height : second.width-first.width)>20,'resize '+selector);
      assert.ok(await page.evaluate(()=>!!localStorage.getItem(splitKey)));
      await node.dblclick();
      await page.waitForTimeout(100);
      const restored=await page.locator(selector).boundingBox();
      assert.ok(Math.abs(restored.width-first.width)<2 && Math.abs(restored.height-first.height)<2,'reset '+selector);
    }
    const leftHandle=splitters.first();
    const leftWidth=async()=> (await page.locator('#jobPanel').boundingBox()).width;
    const initialWidth=await leftWidth();
    await leftHandle.press('ArrowLeft');
    assert.ok(await leftWidth()<initialWidth-15);
    await page.evaluate(()=>{monitorGrid.style.removeProperty('--left');configureSplits(true);scheduleFit();});
    await page.waitForTimeout(120);
    assert.ok(await leftWidth()<initialWidth-15);
    await leftHandle.press('Home');
    assert.ok(Math.abs(await leftWidth()-initialWidth)<2);
    await dragSplit(0,'#jobPanel',-54);
    await dragSplit(1,'#printerTools',-42);
    await dragSplit(4,'#camera',0,-55);
    const filesHeight=async()=> (await page.locator('#quickFiles').boundingBox()).height;
    const originalHeight=await filesHeight();
    await page.click('#cameraFold');
    assert.ok(await filesHeight()>originalHeight+100);
    await page.click('#cameraFold');
    await page.waitForTimeout(120);
    {
      const originalStatus=status;
      status=fixture('Adventurer 5M','5m','PRINTING');
      status.cameraUrl=printerStream;
      status.percent=0;
      status.elapsed=0;
      status.layer=0;
      status.layerTotal=194;
      await poll();
      await page.evaluate(()=>refreshFiles());
      await poll();
      await page.waitForSelector('#zoomModel');
      assert.ok(await page.evaluate(()=>modelCanvas.height<modelCanvas.width && modelCanvas.width>=400));
      await page.waitForTimeout(120);
      await dragSplit(2,'#zoomModel',46);
      await dragSplit(3,'#job .jobs-printer-heading',-45);
      await dragSplit(5,'#job',0,72);
      const jobHeight=async()=> (await page.locator('#job').boundingBox()).height;
      const automatic=await jobHeight();
      await jobDivider.press('ArrowDown');
      await page.waitForTimeout(100);
      assert.ok(await jobHeight()>automatic+10);
      await page.evaluate(()=>{monitorGrid.style.removeProperty('--job-height');configureSplits(true);scheduleFit();});
      await page.waitForTimeout(100);
      assert.ok(await jobHeight()>automatic+10);
      await jobDivider.press('Home');
      assert.ok(Math.abs(await jobHeight()-automatic)<2);
      for (const width of [1680,1280,375]) {
        await page.setViewportSize({width,height:900});
        await page.evaluate(()=>{for(const id of ['jobFile','openJob'])el(id).textContent='Camera_5M_V3_PETG_17m12s.gcode.3mf';});
        const box=await page.locator('#zoomModel').boundingBox();
        assert.ok(box.width>75 && box.height>=80);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await capture('job-'+width);
        assert.equal(await jobDivider.isVisible(),width>=821);
        if (process.env.FF_CONTEXT_SHOTS) await page.locator('#job').screenshot({
          path:path.join(process.env.FF_CONTEXT_SHOTS,'card-'+width+'.png')
        });
      }
      await page.setViewportSize({width:1530,height:1010});
      await page.click('#zoomModel');
      await page.waitForSelector('#modelViewer[open] canvas');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#job canvas');
      status=originalStatus;
      await poll();
      assert.ok(!await visible('zoomModel'));
    }
    await page.click('#quickView');
    assert.ok(!await page.locator('#quickGrid[data-list]').count());
    await page.click('#quickView');
    assert.equal(await page.locator('#quickGrid button').count(),fileCount);
    assert.ok(await page.evaluate(()=>el('quickGrid').scrollHeight>el('quickGrid').clientHeight));
    await page.focus('#quickGrid');
    await page.keyboard.press('End');
    await page.waitForFunction(()=>{const n=el('quickGrid');return n.scrollHeight-n.clientHeight-n.scrollTop<2;},null,{timeout:3000});
    await page.click('#quickGrid button:last-child');
    assert.ok(await visible('fileDock'));
    assert.ok(await page.evaluate(()=>selectedCatalogFile?.id===files.at(-1).id));
    await page.keyboard.press('Escape');
    await page.click('#jobFiles');
    await page.waitForSelector('#fileDock #files button');
    assert.equal(await page.locator('#fileDock #files button').count(),fileCount);
    assert.ok(!await visible('pager'));
    assert.ok(await page.evaluate(()=>fileDock.matches(':modal') && !el('monitor').dataset.focus));
    assert.match(await page.innerText('#catalogPrinter'),/192[.]0[.]2[.]31/);
    await page.evaluate(()=>{el('files').scrollTop=0;});
    await capture('three-list');
    assert.equal(await page.locator('#fileDock #files[data-list]').count(),1);
    await page.fill('#search','Part 1');
    await page.locator('#files button').first().click();
    const picked=await page.evaluate(()=>selectedCatalogFile.id);
    await page.click('#fileView');
    assert.equal(await page.evaluate(()=>selectedCatalogFile.id),picked);
    assert.equal(await page.inputValue('#search'),'Part 1');
    await page.fill('#search','');
    await page.waitForTimeout(150);
    await capture('three-grid');
    assert.ok(await page.evaluate(()=>el('files').clientHeight>fileDock.clientHeight*.55 &&
      el('printSelected').getBoundingClientRect().bottom<=fileDock.getBoundingClientRect().bottom));
    await page.click('#printSelected');
    await page.waitForSelector('#printDialog[open]');
    await page.keyboard.press('Escape');
    assert.ok(await visible('fileDock'));
    await page.click('#closeCatalog');
    assert.equal(await visible('fileDock'),false);
    assert.equal(await page.locator('#cameraImage').getAttribute('src'),streamBefore);
    await page.click('#printerLinks button');
    await page.waitForSelector('#infoDialog[open]');
    assert.match(await page.innerText('#infoBody'),/TEST_SENSOR/);
    status.sensors={};
    await page.click('#closeInfo');
    await page.click('#jobFiles');
    await page.mouse.click(5,5);
    assert.equal(await visible('fileDock'),false);
    await page.click('#jobFiles');
    await page.keyboard.press('Escape');
    assert.equal(await visible('fileDock'),false);
    for(const width of [1280,1024,760,375]){
      await page.setViewportSize({width,height:820});
      await page.waitForTimeout(130);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'adaptive overflow '+width);
      const columns=await page.evaluate(()=>new Set(['camera','readingsPanel','manualPanel'].map(id=>
        Math.round(el(id).getBoundingClientRect().left))).size);
      assert.equal(columns,width>=1170?3:width>820?2:1,'adaptive columns '+width);
    }
    await page.setViewportSize({width:1366,height:850});
    await page.click('#editWorkspace');
    assert.ok(await page.isChecked('#adaptiveLayout'));
    await page.uncheck('#adaptiveLayout');
    await page.click('#workspaceSave');
    await page.click('#cameraOpen');
    await page.click('#cameraStop');
    await page.click('#cameraSettingsClose');
    await poll();
    assert.ok(!await visible('cameraImage'));
    await page.evaluate(()=>{
      display.previews=false;
      nativePage.hidden=true;
      cameraOnPrint.checked=true;
      localStorage.setItem(onPrintKey,'1');
      renderFiles();
    });
    status.fan=null;
    await poll();
    assert.equal(await page.inputValue('#cameraMode'),'auto');
    assert.equal(await page.evaluate(()=>jobCameraSource({current:true,host:selectedPrinter,cameraUrl:reportedCameraSource})),printerStream);
    assert.equal(await page.evaluate(()=>el('files-section').open),false);
    assert.match(await page.innerText('#filesSummary'),/150/);
    const warning = page.locator('#deviceNotice');
    assert.equal(await page.locator('#job #monitorAddress').innerText(),host);
    assert.match(await warning.innerText(),/192\.0\.2\.45/);
    assert.equal(await page.locator('#job #deviceNotice').count(),1);
    await warning.locator('button').click();
    assert.match(await page.innerText('#infoBody'),/Wi-Fi/);
    assert.ok(!(await page.innerText('#infoBody')).includes('\\n'));
    await page.locator('#closeInfo').click();
    assert.ok(await visible('bedTempForm') && await visible('heatTarget'));
    await page.locator('#bedLabel').click();
    assert.ok(await visible('bedPlot') && await visible('bedTempForm'));
    assert.equal(await page.locator('#readingsPanel .temp-trigger').count(),0);
    assert.ok(await visible('bedTempForm') && !await visible('bedTempDialog'));
    assert.equal(await page.inputValue('#bedTempInput'),'60');
    assert.ok(!await visible('bedPresets') && !await visible('nozzlePresets'));
    await page.click('#bedTempInput');
    assert.ok(await visible('bedPresets') && !await visible('nozzlePresets'));
    await page.locator('#bedPresets button').first().click();
    assert.ok(!await visible('bedPresets'));
    assert.equal(await page.inputValue('#bedTempInput'),'45');
    await page.locator('#bedLabel').click();
    assert.ok(!await visible('bedPlot') && await visible('bedTempForm'));
    for (const width of [320,840,1366]) {
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'bed '+width);
      if(width===320)await capture('bed-compact');
    }
    await capture('bed-editor');
    await page.fill('#bedTempInput','105');
    assert.ok(await page.locator('#applyBedTemp').isDisabled());
    assert.match(await page.innerText('#bedTempInputError'),/30.*100/);
    assert.deepEqual(transfers,[]);
    status.bedControl.canHeat=status.bedControl.canOff=false;
    await poll();
    for (const id of ['bedTempInput','applyBedTemp','bedTempOff']) assert.ok(await page.locator('#'+id).isDisabled());
    status.bedControl.canHeat=status.bedControl.canOff=true;
    await poll();
    actionReply={state:'Printer confirmed the bed target.',outcome:'confirmed'};
    await page.fill('#bedTempInput','55');
    await page.press('#bedTempInput','Enter');
    assert.deepEqual(transfers,[]);
    await page.locator('#applyBedTemp').click();
    await page.waitForFunction(()=>!bedPending);
    assert.deepEqual(transfers.splice(0),['bed/55']);
    assert.equal(await page.locator('#bedPresets button[value="85"]').count(),1);
    await page.click('#bedTempOff');
    await page.waitForFunction(()=>!bedPending);
    assert.deepEqual(transfers.splice(0),['bed/0']);
    assert.equal(await page.evaluate(()=>idleBedPreset(30,100)),55);
    actionReply={state:'Command accepted.',outcome:'unconfirmed'};
    await page.fill('#bedTempInput','75');
    await page.click('#applyBedTemp');
    await page.waitForFunction(()=>!bedPending);
    assert.deepEqual(transfers.splice(0),['bed/75']);
    assert.equal(await page.evaluate(()=>idleBedPreset(30,100)),55);
    actionReply={state:'Printer confirmed the bed target.',outcome:'confirmed'};
    status.bed=55;
    status.bedTarget=85;
    await poll();
    assert.equal(await page.getAttribute('#bedReading','data-thermal'),'up');
    assert.equal(await page.getAttribute('.bed-label','data-thermal'),'up');
    status.bedTarget=0;
    await poll();
    assert.equal(await page.getAttribute('#bedReading','data-thermal'),'residual');
    status.bed=25;
    await poll();
    await page.fill('#heatTarget','237');
    await page.evaluate(()=>{const timer=el('manualTimer');timer.value='30';timer.onchange();});
    status.info.serial='TEST654321';
    await poll();
    assert.equal(await page.inputValue('#bedTempInput'),'60');
    assert.equal(await page.inputValue('#heatTarget'),'200');
    assert.equal(await page.inputValue('#manualTimer'),'0');
    const originalStatus = status;
    for(const [name,family,limit] of [['AD5X','ad5x',100],['Creator 5 Pro','creator',110]]) {
      status=fixture(name,family,'READY');
      status.manual={description:'Ready',groups:['calibration'],allowed:['level']};
      status.bedControl={canHeat:true,canOff:true,minTemp:30,maxTemp:limit};
      await poll();
      assert.ok(!await visible('heatTarget') && await visible('bedTempInput'),name);
      assert.equal(await page.getAttribute('#bedTempInput','max'),String(limit));
      await page.fill('#bedTempInput','105');
      assert.equal(await page.locator('#applyBedTemp').isEnabled(),limit===110);
    }
    status=originalStatus;
    status.info.serial='TEST123456';
    await poll();
    assert.equal(await page.inputValue('#bedTempInput'),'55');
    assert.deepEqual(transfers,[]);
    await page.locator('#bedLabel').click();
    await layout('classic');
    assert.equal(await page.locator('#job #deviceNotice').count(),0);
    assert.ok((await page.innerText('#deviceNotice')).includes(destination));
    assert.equal(await page.locator('#job .printer-info').count(),0);
    assert.equal(await page.locator('.jog-nozzle,.z-plate').count(),0);
    assert.equal(await visible('bedTempForm'),false);
    assert.equal(await page.locator('#bedSetButton svg').isVisible(),false);
    await page.locator('#bedSetButton').click();
    assert.ok(await visible('bedTempDialog'));
    await page.fill('#bedTempInput','57');
    status.bed=44;
    status.bedTarget=65;
    await poll();
    assert.match(await page.innerText('#bedTempCurrent'),/44.*65/);
    assert.equal(await page.inputValue('#bedTempInput'),'57');
    offline=true;
    await poll();
    assert.doesNotMatch(await page.getAttribute('#status','title'),/Creator 5|CheckCode/);
    assert.doesNotMatch(await page.innerText('#bedTempCurrent'),/44|65/);
    for(const selector of ['#bedTempInput','#applyBedTemp','#bedTempOff','#bedPresets button:first-child','#heatTarget','#manualTimer','#jogStep input:first-of-type'])
      assert.ok(await page.locator(selector).first().isDisabled(),selector);
    offline=false;
    await poll();
    assert.equal(await page.inputValue('#bedTempInput'),'57');
    assert.ok(await page.locator('#applyBedTemp').isEnabled());
    assert.ok(await page.locator('#heatTarget').isEnabled());
    status.bedControl.canHeat=false;
    await poll();
    assert.ok(await page.locator('#applyBedTemp').isDisabled());
    assert.ok(await page.locator('#bedTempOff').isEnabled());
    status.bedControl.canHeat=true;
    status.bed=25;
    status.bedTarget=0;
    await page.evaluate(()=>{el('manualTimer').value='30'; el('manualTimer').onchange();});
    status.info.serial='TEST654321';
    await poll();
    assert.ok(!await visible('bedTempDialog'));
    assert.equal(await page.inputValue('#manualTimer'),'0');
    status.info.serial='TEST123456';
    await poll();
    assert.deepEqual(transfers,[]);
    await page.click('#cameraOpen');
    assert.equal(await page.inputValue('#cameraUrl'),printerStream);
    await page.click('#cameraStart');
    await page.waitForFunction(()=>!cameraImage.hidden);
    await page.click('#cameraStop');
    assert.equal(await page.evaluate(()=>localStorage.getItem(resumeKey)),'0');
    await page.click('#cameraSettingsClose');
    await layout('camera');
    await poll();
    assert.equal(await page.evaluate(()=>directCameraSource),'');
    await page.locator('#bedLabel').click();
    await page.click('#heatTarget');
    assert.ok(await visible('nozzlePresets') && !await visible('bedPresets'));
    await page.click('#nozzlePresets button[value="180"]');
    assert.ok(await visible('heatTarget'));
    assert.equal(await page.inputValue('#heatTarget'),'180');
    assert.ok(await page.locator('#manualPanel #heatTarget').count());
    assert.ok(await visible('filamentTitle') && await visible('calibrationPanel') && await visible('timerPanel'));
    assert.deepEqual(transfers,[]);
    await page.evaluate(async () => {
      const before = selector => getComputedStyle(document.querySelector(selector),'::before');
      const mask = selector => before(selector).maskImage;
      for (const [label,heater] of [['#bedLabel','.bed-label'],['#nozzleLabel','.nozzle-label']]) {
        // The icon follows the actual reading. Trend lines keep their series color.
        const reading = document.querySelector(label.replace('Label',''));
        const chart = document.querySelector(label.replace('Label','Trend'));
        const swatch = document.createElement('span');
        swatch.style.color = label === '#bedLabel' ? 'var(--bed-series)' : 'var(--blue)';
        chart.parentNode.append(swatch);
        const series = getComputedStyle(swatch).color;
        swatch.remove();
        if (getComputedStyle(chart).color !== series) throw Error('Trend color changed: '+label);
        await Promise.all([label, heater].flatMap(sel => document.querySelector(sel)
          .getAnimations().filter(a => a.transitionProperty === 'background-color').map(a => a.finished)));
        if (mask(label) !== mask(heater) || before(label).backgroundColor !== before(heater).backgroundColor
          || before(label).backgroundColor !== getComputedStyle(reading).color
          || before(label).backgroundColor !== getComputedStyle(document.querySelector(heater+' small')).color)
          throw Error('Inconsistent heater symbol: '+label);
      }
      if (mask('#bedLabel') === mask('#nozzleLabel')) throw Error('Indistinguishable heaters');
      for (const name of ['bed','nozzle','chamber','gear','platform','level','shaper','up','clear']) {
        const url = getComputedStyle(document.documentElement).getPropertyValue('--icon-'+name).trim();
        const img = new Image();
        img.src = url.slice(5,-2);
        await img.decode();
      }
      if (getComputedStyle(document.querySelector('.jog-pad'),'::after').maskImage !== mask('#nozzleLabel'))
        throw Error('Inconsistent XY nozzle');
      const z = '.z-row .motion-buttons';
      if (before(z).visibility !== 'visible' || mask(z) === mask('#nozzleLabel')) throw Error('Missing platform');
      renderMovingPart('nozzle');
      if (mask(z) !== mask('#nozzleLabel')) throw Error('Missing moving nozzle');
      renderMovingPart(manual.zPart);
    });
    await capture('heat-controls');
    await capture('5m-idle');
    if (process.env.FF_CONTEXT_SHOTS) {
      const setTheme = theme => page.evaluate(value => {
        const previous = display.theme;
        display.theme = value;
        applyDisplayStyles();
        drawChart();
        return previous;
      },theme);
      const originalTheme = await setTheme('light');
      await capture('5m-light');
      await setTheme(originalTheme);
    }
    await page.locator('#cameraWatch').click();
    await page.locator('#cameraImage').waitFor();
    assert.equal(await page.evaluate(()=>directCameraSource),printerStream);
    status.cameraUrl=printerStream+'&v=2';
    await poll();
    await page.waitForFunction(url=>directCameraSource===url && !cameraImage.hidden,status.cameraUrl);
    status.cameraUrl='';
    await poll();
    await page.locator('#camera').waitFor({state:'hidden'});
    assert.equal(await visible('cameraWatch'),false);
    await page.click('#cameraOpen');
    await page.selectOption('#cameraMode','custom');
    await page.fill('#cameraUrl',origin+'/fixture.jpg');
    await page.click('#cameraStart');
    await page.click('#cameraSettingsClose');
    status.cameraUrl=printerStream;
    await poll();
    await page.waitForFunction(()=>!cameraImage.hidden);
    assert.equal(await page.evaluate(()=>directCameraSource),origin+'/fixture.jpg');
    await page.evaluate(()=>stopCamera());
    await page.click('#cameraOpen');
    await page.selectOption('#cameraMode','auto');
    await page.click('#cameraSettingsClose');
    destination=host;
    await poll();
    await warning.waitFor({state:'hidden'});
    // A taller list should use the released space without losing selection or focus.
    const settle = () => page.evaluate(async()=>{for(let i=0;i<6;i++)await new Promise(requestAnimationFrame)});
    await page.setViewportSize({width:1366,height:850});
    await page.click('#files-section summary .foldable-title');
    await settle();
    const list=page.locator('#files');
    await list.locator('button').nth(1).click();
    await settle();
    const original=await list.boundingBox();
    const count=await list.locator('button').count();
    await capture('files-normal');
    await page.click('#editWorkspace',{timeout:3000});
    await capture('workspace-editor');
    await page.click('#workspaceCancel');
    await page.click('#nozzleLabel');
    await settle();await capture('nozzle');
    await page.click('#nozzleLabel');
    await settle();
    await page.click('#readouts-title');
    await settle();
    const larger=await list.boundingBox();
    assert.ok(larger.height<=original.height+1);
    assert.ok(await list.locator('button').count()<=count);
    assert.equal(await list.locator('[aria-pressed=true]').getAttribute('data-file-id'),'1');
    await capture('files-expanded');
    await page.click('#files-section .workspace-toggle');
    await settle();
    await capture('files-wide');
    assert.ok((await list.boundingBox()).width>1200);
    assert.ok(await visible('job-title'));
    await page.keyboard.press('Escape');
    await settle();
    assert.equal(await list.locator('[aria-pressed=true]').getAttribute('data-file-id'),'1');
    await page.click('#files-section summary .foldable-title');
    await page.click('#readouts-title');
    await page.click('#readingsPanel .workspace-toggle');
    await settle();
    assert.ok((await page.locator('#readingsPanel').boundingBox()).width>1200);
    await page.keyboard.press('Escape');
    await settle();
    assert.ok(!await visible('files'));
    await page.click('#files-section .workspace-toggle');
    await settle();
    assert.ok(await visible('files'));
    await page.keyboard.press('Escape');
    await settle();
    assert.ok(!await visible('files'));
    await capture('5m-workspace');
    await page.setViewportSize({width:1024,height:920});
    status.fan=0;
    await poll();
    await page.locator('#nozzleLabel').click();
    await page.locator('#bedLabel').click();
    await page.locator('#nozzlePlot').press('End');
    assert.equal(await page.locator('#readingsPanel select:visible').count(),1);
    await page.selectOption('#readingsRange','5');
    assert.equal(await page.inputValue('#chartRange'),'5');
    await page.selectOption('#readingsRange','15');
    await capture('5m-readings');
    assert.ok(await visible('bedTempForm') && await visible('bedPlot'));
    await capture('bed-with-plots');
    assert.ok(await visible('heatTarget'));
    await page.locator('#calibrationPanel summary').click();
    await page.locator('#timerPanel summary').click();
    assert.ok(await visible('manualTimer') && await visible('heatTarget') && await visible('filamentTitle'));
    assert.ok(await page.locator('[data-manual="level"]').isVisible());
    assert.deepEqual(transfers,[]);
    await page.setViewportSize({width:1366,height:850});
    await capture('5m-controls');
    for (const width of [320,820,840,1024,1366]) {
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'open controls '+width);
    }
    const heat = page.locator('#manualBody [data-heat]');
    for (const invalid of ['','0','179','281','235.5']) {
      await page.fill('#heatTarget',invalid);
      assert.ok(await heat.isDisabled(),invalid);
    }
    await page.fill('#heatTarget','235');
    await poll();
    assert.equal(await page.inputValue('#heatTarget'),'235');
    assert.deepEqual(transfers,[]);
    await capture('editing');
    await page.press('#heatTarget','Enter');
    assert.deepEqual(transfers,[]);
    assert.ok(!await visible('nozzlePresets') && !await visible('bedPresets'));
    await capture('5m-heaters');
    await heat.click();
    await page.waitForFunction(()=>!manualPending);
    assert.deepEqual(transfers.splice(0),['manual/heat235']);
    await page.locator('#timerPanel [data-timer]').click();
    await page.waitForFunction(()=>!manualPending);
    assert.deepEqual(transfers.splice(0),['manual/timer0']);
    await page.locator('#calibrationPanel summary').click();
    await page.locator('#timerPanel summary').click();
    status.active=true;status.state='PRINTING';
    await poll();
    for (const id of ['bedTempForm','heatTarget','timerPanel','filamentTitle','calibrationPanel']) assert.ok(!await visible(id),id);
    assert.equal(await page.locator('#bedSetButton').count(),0);
    assert.ok(!await visible('nozzlePlot') && !await visible('bedPlot'));
    status.active=false;status.state='READY';
    await poll();
    await page.evaluate(()=>{ display.monitorChart=false; applyDisplayStyles(); drawChart(); });
    assert.ok(!await visible('nozzlePlot') && !await visible('readingsRange'));
    assert.ok(await visible('bedTempForm'));
    assert.ok(await visible('heatTarget') && await visible('bedTempForm'));
    await page.evaluate(()=>{ display.monitorChart=true; applyDisplayStyles(); drawChart(); });
    await layout('classic');
    assert.equal(await page.locator('#manualBody select#heatTarget option').count(),6);
    assert.equal(await page.locator('#nozzlePresets').count(),0);
    assert.equal(await page.locator('#manualBody #manualTimer').count(),1);
    await layout('camera');
    await page.locator('#nozzleLabel').click();
    await page.locator('#bedLabel').click();
    const pad=page.locator('.jog-pad'), plus=pad.locator('[data-jog="x+"]');
    let classicMasks;
    for (const mode of ['classic','camera']) {
      await layout(mode);
      const masks=await page.evaluate(async()=>{
        const mask=(sel,pseudo)=>getComputedStyle(document.querySelector(sel),pseudo).maskImage;
        const urls=[mask('.jog-pad','::after'),mask('.z-row .motion-buttons','::before'),
          ...['level','shaper','clear','up'].map(name=>mask('.mc-'+name)),mask('#settingsButton','::before')];
        for (const url of new Set(urls)) {
          if (!url.includes('data:image/svg+xml')) throw Error('Missing SVG mask: '+url);
          const image=new Image();
          image.src=url.slice(5,-2);
          await image.decode();
        }
        return urls;
      });
      if (mode==='classic') classicMasks=masks;
      else assert.deepEqual(masks,classicMasks);
      await page.locator('#jogStep input[value="10"]').check({force:true});
      assert.ok(await plus.isDisabled());
      assert.match(await plus.getAttribute('title'),/X\+ ≤ 3 mm/);
      assert.ok(await page.locator('[data-z-step="-1"]').isDisabled());
      await pad.press('Shift+ArrowRight');
      await page.evaluate(()=>sendManual('x+10'));
      assert.deepEqual(transfers,[]);
      await page.locator('#jogStep input[value="1"]').check({force:true});
      assert.ok(await plus.isEnabled());
      actionReply={state:'Move sent to the printer.',outcome:'accepted',acceptedAt:2,motion:{axis:'X',start:107,target:108}};
      await pad.press('ArrowRight');
      await page.waitForFunction(()=>pendingMotion && !manualPending);
      assert.equal(await visible('operation'),false);
      if(mode==='camera')await capture('5m-motion');
      assert.match(await page.innerText('#manualActivity'),/107 → 108/);
      assert.ok(await plus.isDisabled());
      manual.position.X=108;
      await poll(); // old sample, even though its position happens to match
      assert.ok(await plus.isDisabled());
      status.sampleStarted=3;
      await poll();
      assert.match(await page.innerText('#manualActivity'),/✓/);
      assert.equal(await visible('homeAdvice'),false);
      assert.deepEqual(transfers.splice(0),['manual/x+1']);
      status.sampleStarted=1;
      manual.position.X=107;
      await poll();
      await page.evaluate(()=>sendManual('x+1'));
      status.sampleStarted=3;
      await poll();
      assert.equal(await visible('homeAdvice'),false);
      await page.evaluate(()=>finishMotion(false,true));
      assert.ok(await visible('homeAdvice'));
      assert.match(await page.innerText('#homeAdvice'),/Home|В ноль/);
      if(mode==='camera') {
        assert.ok(!await visible('operation'));
        assert.equal(await page.locator('#manualPanel[data-home-needed]').count(),1);
        await capture('5m-home-advice');
        for(const width of [320,1024,1366]) {
          await page.setViewportSize({width,height:850});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'home advice '+width);
        }
      }
      assert.deepEqual(transfers.splice(0),['manual/x+1']);
      manual.position.X=108;
      status.sampleStarted=4;
      await poll();
      assert.equal(await visible('homeAdvice'),false);
      status.sampleStarted=1;
      manual.position.X=107;
      await poll();
    }
    await page.evaluate(()=>sendManual('x+1'));
    offline=true;
    await poll();
    assert.equal(await page.evaluate(()=>pendingMotion),null);
    assert.equal(await visible('homeAdvice'),false);
    assert.equal(await visible('bedTempForm'),true);
    await lockedControls();
    await page.evaluate(()=>{temperatures=[];readingPlots.get('bed').open=true;drawInlinePlots()});
    assert.ok(!await visible('bedPlot') && !await visible('readingsRange'));
    assert.equal(await page.evaluate(()=>readingPlots.get('bed').open),true);
    await page.evaluate(()=>sendManual('home'));
    offline=false;
    await poll();
    await page.evaluate(()=>{temperatures=[{t:Date.now(),bed:24}];drawInlinePlots()});
    assert.ok(await visible('bedPlot') && await visible('readingsRange'));
    assert.ok(await page.locator('#bedTempInput').isEnabled());
    assert.ok(await page.locator('#manualPanel [data-manual="home"]').isEnabled());
    assert.doesNotMatch(await page.innerText('#manualActivity'),/✓/);
    assert.deepEqual(transfers.splice(0),['manual/x+1']);
    status.state='HOMING';
    status.status='Homing…';
    await poll();await phase('motion');
    assert.equal(await visible('operation'),true);
    status.state='CALIBRATING';
    status.status='Calibrating';
    status.calibration={key:'shaper',phase:'running'};
    manual.allowed=[];
    manual.description='Locked · printer must be idle';
    await poll();
    await phase('calibration');
    assert.equal(await visible('jobFile'),false);
    assert.ok(await plus.isDisabled());
    await page.locator('#manualPanel summary').click();
    assert.equal(await visible('operation'),true);
    assert.match(await page.innerText('#operation'),/Шейпер|Input shaper/);
    await capture('5m-calibration');
    status.calibration={key:null,phase:'running'};
    await poll();
    assert.doesNotMatch(await page.innerText('#operation'),/Шейпер|Input shaper/);
    await page.locator('#manualPanel summary').click();
    for(const width of [320,820,840,966,1200,1366]) {
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'manual '+width);
      assert.ok((await page.locator('#operation').boundingBox()).y<400);
    }
    // Exercise the real editor, including reloading a second device on the same origin.
    status=fixture('Adventurer 5M','5m','READY');
    status.manual={...manual,description:'Ready',allowed:['home','heat0','heat200','level','timer0']};
    status.bedControl={canHeat:true,canOff:true,minTemp:30,maxTemp:100};
    const openEditor=()=>page.click('#editWorkspace',{timeout:3500});
    const saveLayout=async()=>{await page.click('#workspaceSave'); await settle();};
    const edit=(id,action)=>page.click('[data-item="'+id+'"] [data-action="'+action+'"]',{timeout:2500});
    const panelSide=id=>page.evaluate(id=>el(id).closest('.workspace-column').id,id);
    await poll();await settle();
    await openEditor();
    await page.click('#workspaceReset');
    assert.ok(await page.isChecked('#adaptiveLayout'));
    await page.uncheck('#adaptiveLayout');
    await saveLayout();
    await openEditor();
    await page.dragAndDrop('[data-item="readings"] strong','[data-item="camera"]',{targetPosition:{x:12,y:4}});
    assert.deepEqual(await page.evaluate(()=>draft.columns[0]),['job','readings','camera','files']);
    await edit('readings','up');
    await edit('files','switch');
    await edit('files','fold');
    await edit('camera','show');
    await edit('manual','fold');
    await edit('timer','show');
    const grip=await page.locator('#workspaceDivider').boundingBox();
    const columns=await page.locator('#workspaceLists').boundingBox();
    await page.mouse.move(grip.x+grip.width/2,grip.y+50);
    await page.mouse.down();
    await page.mouse.move(columns.x+columns.width*.48,grip.y+50,{steps:10});
    await page.mouse.up();
    assert.equal(await page.inputValue('#workspaceWidth'),'48');
    await capture('workspace-edited');
    await saveLayout();
    assert.equal(await panelSide('readingsPanel'),'jobPanel');
    assert.equal(await panelSide('files-section'),'printerTools');
    assert.ok(!await visible('cameraBar') && !await visible('manualBody') && !await visible('timerPanel'));
    assert.ok(await visible('files'));
    assert.ok((await page.locator('#readingsPanel').boundingBox()).y < (await page.locator('#job').boundingBox()).y);
    const ratio=async()=>page.evaluate(()=>el('jobPanel').offsetWidth/el('monitor').offsetWidth);
    assert.ok(Math.abs(await ratio()-.48)<.02);
    await capture('custom-layout');
    await openEditor();
    await page.click('#workspaceReset');
    await page.keyboard.press('Escape');
    await settle();
    assert.equal(await panelSide('readingsPanel'),'jobPanel');
    await page.evaluate(()=>sessionStorage.setItem('testReload','1'));
    const reloadAt=async printer=>{
      await page.goto(origin+'/flashforge/?printer='+printer);
      await poll();await settle();
    };
    await reloadAt('192.0.2.52');
    assert.equal(await panelSide('readingsPanel'),'printerTools');
    assert.ok(Math.abs(await ratio()-.62)<.02);
    await openEditor();
    await edit('camera','switch');
    await edit('job','switch');
    await edit('manual','switch');
    await page.locator('#workspaceWidth').fill('68');
    await saveLayout();
    assert.equal(await panelSide('camera'),'printerTools');
    assert.equal(await panelSide('job'),'printerTools');
    assert.equal(await panelSide('manualPanel'),'jobPanel');
    assert.ok(await visible('bedTempInput'));
    for (const width of [840,1024,1366]) {
      await page.setViewportSize({width,height:850});await settle();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'custom width '+width);
    }
    await reloadAt(host);
    assert.equal(await panelSide('readingsPanel'),'jobPanel');
    assert.ok(!await visible('manualBody') && !await visible('cameraBar'));
    assert.ok(Math.abs(await ratio()-.48)<.02);
    await layout('classic');
    assert.ok(!await visible('editWorkspace'));
    assert.equal(await page.locator('#jobPanel > #job').count(),1);
    assert.equal(await page.locator('#monitor > .monitor-main > #readingsPanel').count(),1);
    await layout('camera');
    await openEditor();
    await edit('job','show');
    await saveLayout();
    assert.ok(!await visible('job'),'hidden idle job');
    status=fixture('Adventurer 5M','5m','PRINTING');
    await poll();
    assert.ok(await visible('pausePrint') && await visible('cancelPrint'));
    assert.equal(await page.locator('#cameraImage').getAttribute('src'),null);
    status=fixture('Adventurer 5M','5m','ERROR');
    await poll();
    assert.ok(await visible('monitorIssue'));
    await openEditor();
    await page.click('#workspaceReset');
    assert.ok(await page.isChecked('#adaptiveLayout'));
    await page.uncheck('#adaptiveLayout');
    await saveLayout();
    assert.equal(await panelSide('readingsPanel'),'printerTools');
    assert.equal(await panelSide('files-section'),'jobPanel');
    assert.ok(Math.abs(await ratio()-.62)<.02);
    await page.setViewportSize({width:320,height:680});
    await openEditor();await capture('editor-narrow');
    assert.ok(await page.evaluate(()=>el('workspaceEditor').scrollWidth<=el('workspaceEditor').clientWidth));
    await page.click('#workspaceCancel');
    await page.evaluate(()=>saveMonitorPrefs({workspace:{columns:[['job','job'],['unknown']],width:200,hidden:[]}}));
    await reloadAt(host);
    assert.equal(await panelSide('readingsPanel'),'printerTools');
    assert.equal(await page.locator('#monitor #job').count(),1);
    assert.deepEqual(errors,[]);
    assert.deepEqual(transfers,[]);
    console.log('PASS: 12 recognized models + unknown, both layouts, camera sources, destination, manual commands and recovery');
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
