const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');

const source = readFileSync(path.join(__dirname, '..', 'flashforge_device_tab.py'), 'utf8');
const script = source.split('<script>')[1].split('</script>')[0];
const localization = source.split("UI_TRANSLATION_SCRIPT = r'''")[1].split("'''")[0];

function panelContext(values) {
  const zLabel = values?.el?.('zPart');
  if (zLabel) zLabel.dataset ??= {};
  const document = {documentElement:{lang:'en'},
    getElementById:() => ({textContent:'{"messages":{},"states":{}}'})};
  const t = vm.runInNewContext(localization + '\nt', {document});
  const context = vm.createContext({t, renderOperation(){}, observeMotion(){}, uiLocale:'en-US', jobReady:true, ...values});
  vm.runInContext(script.match(/function isModern\(\).*$/m)[0],context);
  return context;
}

test('manual panel hides unavailable model controls and locks supported controls while busy', () => {
  const nodes = Object.fromEntries(['calibrationStatus','calibrationProgress','calibrationMessage','manualPanel','manualActivity','manualState','manualHomeNotice','manualBody','jogStep','manualTimer','zPart','xyPosition','zPosition'].map(id=>[id,{}]));
  const motion = {dataset:{group:'motion'}}, calibration = {dataset:{group:'calibration'}};
  nodes.manualTimer.dataset = {};
  nodes.jogStep = {querySelector:()=>({value:'1'})};
  const level = {dataset:{manual:'level'}, hasAttribute:()=>false};
  nodes.manualBody.querySelectorAll = selector => selector === 'button' ? [level] : [motion,calibration];
  const context = panelContext({el:id=>nodes[id]});
  vm.runInContext(section('let manual =', 'async function sendManual'), context);
  vm.runInContext("manual = {groups:['calibration'], allowed:['level']}; renderManual()", context);
  assert.equal(motion.hidden, true);
  assert.equal(calibration.hidden, false);
  assert.equal(level.disabled, false);
  vm.runInContext("Object.assign(manual, {description:'Ready', timerValue:'30', filamentNeedsHeat:true}); renderManual()", context);
  assert.equal(nodes.manualHomeNotice.textContent, '');
  assert.equal(nodes.manualTimer.value, '30');
  vm.runInContext("Object.assign(manual, {description:'Locked · printer must be idle', allowed:[], filamentNeedsHeat:false}); renderManual()", context);
  assert.equal(nodes.manualHomeNotice.textContent, 'Manual controls require an idle printer');
  assert.equal(level.disabled, true);
  vm.runInContext('manual = null; renderManual()', context);
  assert.equal(nodes.manualPanel.hidden, true);
});

test('manual feedback distinguishes Home, connection failures and travel limits', async () => {
  const nodes = Object.fromEntries(['calibrationStatus','calibrationProgress','calibrationMessage','manualPanel','manualActivity','manualState','manualHomeNotice','manualResult','manualBody','manualTimer','zPart','xyPosition','zPosition'].map(id=>[id,{}]));
  nodes.manualTimer.dataset = {};
  nodes.jogStep = {querySelector:()=>({value:'1'})};
  nodes.manualBody.querySelectorAll = () => [];
  let failure = Error('Printer denied manual control.');
  let completeHome, expire;
  const context = panelContext({el:id=>nodes[id], endpoint:path=>path, updateStatus:async()=>{},
    setTimeout:fn=>{ expire=fn; }, clearTimeout(){},
    postLocal:async(route, url, {action}) => {
      if (action === 'manual/home') return new Promise(resolve => { completeHome = resolve; });
      throw failure;
    },
  });
  vm.runInContext(section('let manual =', 'manualBody.onclick'), context);
  vm.runInContext("manual = {groups:['motion'], allowed:['home','x+1']}; renderManual()", context);
  assert.equal(nodes.manualHomeNotice.textContent, 'Ready to move');
  await context.sendManual('x+1');
  assert.equal(nodes.manualHomeNotice.textContent, '');
  assert.equal(nodes.manualActivity.textContent, 'Printer denied manual control.');
  failure = Object.assign(Error('Homing required.'), {code:'home_required'});
  await context.sendManual('x+1');
  assert.equal(nodes.manualActivity.textContent, 'Home required');
  assert.match(nodes.manualHomeNotice.textContent, /Press Home/);
  const homing = context.sendManual('home');
  assert.equal(nodes.manualHomeNotice.textContent, '');
  completeHome({state:'Move sent to the printer.'});
  assert.equal(nodes.manualActivity.textContent, 'Sending…');
  await homing;
  assert.equal(nodes.manualActivity.textContent, 'Home · Accepted');
  expire();
  assert.equal(nodes.manualActivity.textContent, '');
  failure = Object.assign(Error('Timeout'), {code:'no_response'});
  await context.sendManual('x+1');
  assert.equal(nodes.manualHomeNotice.textContent, '');
  assert.match(nodes.manualActivity.textContent, /Not confirmed.*Timeout/);
  failure = Object.assign(Error('X move exceeds the axis travel limits (-110 to 110 mm).'), {code:'travel_limit'});
  await context.sendManual('x+1');
  assert.equal(nodes.manualActivity.textContent, failure.message);
  assert.equal(nodes.manualHomeNotice.textContent, '');
  failure = Object.assign(Error('Printer must be idle.'), {code:'axes_busy'});
  await context.sendManual('x+1');
  assert.equal(nodes.manualActivity.textContent, 'Printer must be idle.');
});
test('motor release keeps the jog buttons disabled while Home is pending', () => {
  const nodes = Object.fromEntries(['calibrationStatus','calibrationProgress','calibrationMessage','manualPanel','manualActivity','manualState','manualHomeNotice','manualBody','manualTimer','filamentCaption','zPart','xyPosition','zPosition'].map(id=>[id,{}]));
  nodes.manualTimer.dataset = {};
  nodes.jogStep = {querySelector:()=>({value:'1'})};
  const release = {dataset:{manual:'release',group:'release'}, hasAttribute:()=>false,
    setAttribute(name, value) { this[name] = value; }};
  const home = {dataset:{manual:'home'}, hasAttribute:()=>false};
  const z = {dataset:{zStep:'1'}, hasAttribute:()=>false};
  nodes.manualBody.querySelectorAll = selector => selector === 'button' ? [home, release, z] : [release];
  const context = panelContext({el:id=>nodes[id]});
  vm.runInContext(section('let manual =', 'async function sendManual'), context);
  vm.runInContext("manual = {groups:['motion'], allowed:['home','z-1'], zPart:'bed'}; renderManual()", context);
  assert.equal(release.hidden, true);
  assert.equal(z.disabled, false);
  vm.runInContext("Object.assign(manual,{groups:['motion','release'], allowed:['home'], released:true}); renderManual()", context);
  assert.equal(release.hidden, false);
  assert.equal(release.dataset.released, 'true');
  assert.match(release['aria-label'], /Motors released/);
  assert.equal(release.disabled, true);
  assert.equal(z.disabled, true);
  assert.equal(home.disabled, false);
  assert.match(nodes.manualHomeNotice.textContent, /Press Home/);
  vm.runInContext("Object.assign(manual,{allowed:[], releaseHoming:true}); renderManual()", context);
  assert.equal(home.disabled, true);
  assert.match(nodes.manualHomeNotice.textContent, /Waiting for Home/);
  vm.runInContext("Object.assign(manual,{allowed:['home','release','z-1'], released:false, releaseHoming:false}); renderManual()", context);
  assert.equal(release.dataset.released, 'false');
  assert.equal(release['aria-label'], 'Release motors');
  assert.equal(z.disabled, false);
  assert.equal(nodes.manualHomeNotice.textContent, 'Ready to move');
});

test('AD5X jog displays the blocked reason when the position is unavailable', async () => {
  const nodes = Object.fromEntries(['calibrationStatus','calibrationProgress','calibrationMessage','manualPanel','manualActivity','manualState','manualHomeNotice','manualResult','manualBody','manualTimer','zPart','xyPosition','zPosition'].map(id=>[id,{}]));
  nodes.manualTimer.dataset = {};
  nodes.jogStep = {querySelector:()=>({value:'1'})};
  nodes.manualBody.querySelectorAll = () => [];
  const context = panelContext({el:id=>nodes[id], endpoint:path=>path, updateStatus:async()=>{},
    setTimeout(){}, clearTimeout(){},
    postLocal:async()=>{ throw Object.assign(Error('Axis position unavailable. Manual move blocked because travel limits cannot be checked.'), {code:'position_unavailable'}); },
  });
  vm.runInContext(section('let manual =', 'manualBody.onclick'), context);
  vm.runInContext("manual = {groups:['motion'], allowed:['x+1'], tcpMotion:false}", context);
  await context.sendManual('x+1');
  assert.equal(nodes.manualActivity.textContent, 'Axis position unavailable. Manual move blocked because travel limits cannot be checked.');
});

function section(from, until) {
  const start = script.indexOf(from);
  const end = script.indexOf(until, start);
  assert.ok(start >= 0 && end > start);
  return script.slice(start, end);
}

test('Monitor cancels only the job that was armed', async () => {
  const armed = new Set();
  const cancelPrint = {dataset:{}, classList: {
    add: name => armed.add(name), remove: name => armed.delete(name), contains: name => armed.has(name),
  }};
  const buttons = [cancelPrint, {}, {}];
  const nodes = {cancelPrint, pausePrint:buttons[1], resumePrint:buttons[2],
    actionStatus:{}, jobActions:{querySelectorAll:()=>buttons}};
  const requests = [];
  const context = panelContext({
    el:id=>nodes[id], setTimeout:()=>{}, renderManual:()=>{}, endpoint:value=>value,
    jobActionLabel:value=>value, stateLabel:value=>value, updateStatus:async()=>{},
    fetch:async (_url, options) => { requests.push(JSON.parse(options.body)); return {ok:true, json:async()=>({state:'CANCELING'})}; },
  });
  vm.runInContext("let manual, manualMotion, calibration, observedJob = ''", context);
  vm.runInContext(section('function updateActions', 'function saveCameraBlob'), context);
  vm.runInContext(section("el('cancelPrint').onclick =", "el('cameraSnapshot').onclick"), context);
  context.updateActions({active:true, jobControls:true, file:'same.3mf', jobToken:'old'});
  cancelPrint.onclick();
  context.updateActions({active:true, jobControls:true, file:'same.3mf', jobToken:'new'});
  assert.equal(armed.has('armed'), false);
  cancelPrint.onclick();
  assert.deepEqual(requests, []);
  cancelPrint.onclick();
  assert.deepEqual(requests, [{action:'cancel', job:'new'}]);
});

test('temperature trend compares recent readings with the selected nozzle five minutes earlier', () => {
  const nodes = {chartTrend:{}, chartTrendCompact:{}};
  const now = Date.now();
  const context = panelContext({el:id=>nodes[id], chartKey:'t3', connectionFailure:'', temperatures:[
    {t:now-301000, nozzle:90, t3:196, bed:63},
    {t:now-10000, nozzle:95, t3:211, bed:60},
    {t:now, nozzle:97, t3:214, bed:59},
  ]});
  vm.runInContext(section('function setTemperatureTrend', 'function drawChart'), context);
  context.updateTemperatureTrend(now);
  assert.equal(nodes.chartTrend.textContent, '5 min · T3 +18° · Bed −4°');
  assert.equal(nodes.chartTrendCompact.textContent, '5m · T3 +18° · B −4°');
  context.updateTemperatureTrend(now + 31000);
  assert.equal(nodes.chartTrend.textContent, 'Trend unavailable');
  context.temperatures.shift();
  context.updateTemperatureTrend(now);
  assert.equal(nodes.chartTrend.textContent, 'Collecting readings…');
});

test('temperature axes can focus on separate heater values and exclude hidden targets', () => {
  const context = panelContext();
  vm.runInContext(section('function temperatureAxis', 'function drawTemperaturePlot'), context);
  const samples = [{nozzle:218,bed:59,bedTarget:100}, {nozzle:221,bed:61,bedTarget:100}];
  const nozzle = [{field:'nozzle'}], bed = [{field:'bed'}];
  const axis = (series, separate) => JSON.parse(JSON.stringify(context.temperatureAxis(samples, series, separate)));
  assert.deepEqual(axis([...nozzle,...bed], false), {min:0,max:250,steps:5});
  assert.deepEqual(axis(nozzle, true), {min:215,max:225,steps:2});
  assert.deepEqual(axis(bed, true), {min:55,max:65,steps:2});
  assert.deepEqual(axis([{field:'missing'}], true), {min:0,max:100,steps:4});
});

test('calibration shows the requested operation and only animates a confirmed run', async () => {
  const ids = ['calibrationStatus','calibrationProgress','calibrationMessage','manualPanel','manualActivity',
    'manualState','manualHomeNotice','manualResult','manualBody','manualTimer','zPart','xyPosition','zPosition',
    'pausePrint','resumePrint','cancelPrint'];
  const nodes = Object.fromEntries(ids.map(id=>[id,{}]));
  nodes.manualTimer.dataset = {};
  nodes.jogStep = {querySelector:()=>({value:'1'})};
  nodes.manualBody.querySelectorAll = () => [];
  nodes.cancelPrint.classList = {contains:()=>false};
  let acknowledge;
  const context = panelContext({el:id=>nodes[id], endpoint:path=>path, updateStatus:async()=>{},
    clearTimeout(){}, postLocal:()=>new Promise(resolve=>{acknowledge=resolve;})});
  vm.runInContext(section('let manual =', 'manualBody.onclick'), context);
  vm.runInContext(section('function updateActions', 'async function runAction'), context);
  const manual = {groups:['calibration'],allowed:['level','shaper'],description:'Ready'};
  context.updateActions({manual});
  assert.equal(nodes.calibrationStatus.hidden, true);
  const request = context.sendManual('shaper');
  assert.match(nodes.calibrationMessage.textContent, /Input shaper · Sending request/);
  acknowledge({state:'Printer accepted the command.'});
  await request;
  assert.match(nodes.calibrationMessage.textContent, /Input shaper · Waiting/);
  assert.equal(nodes.calibrationProgress.hidden, true);
  context.updateActions({manual:{...manual, allowed:[]}, calibration:{key:'shaper',phase:'running'}});
  assert.equal(nodes.calibrationMessage.textContent, 'Input shaper · In progress');
  assert.equal(nodes.calibrationProgress.hidden, false);
  context.updateActions({}, true);
  assert.equal(nodes.calibrationMessage.textContent, 'Input shaper · Printer status unavailable.');
  assert.equal(nodes.calibrationProgress.hidden, true);
  context.updateActions({manual, calibration:{key:'shaper',phase:'ready'}});
  assert.match(nodes.calibrationMessage.textContent, /Input shaper · Finished/);
});

test('XY sectors use the selected step while Home and Z keep their own commands', () => {
  let step = '1';
  const nodes = {manualBody:{querySelectorAll:()=>[]}, jogStep:{querySelector:()=>({value:step})}};
  const context = panelContext({el:id=>nodes[id]});
  vm.runInContext(section('let manual =', 'function renderManual'), context);
  const key = dataset => context.manualKey({dataset, hasAttribute:()=>false});
  assert.equal(key({jog:'y-'}), 'y-1');
  step = '10';
  assert.equal(key({jog:'y-'}), 'y-10');
  assert.equal(key({manual:'home'}), 'home');
  for (const [part, expected] of [['bed',['z-10','z-1','z+1','z+10']], ['nozzle',['z+10','z+1','z-1','z-10']]]) {
    vm.runInContext('manual = {zPart:' + JSON.stringify(part) + '}', context);
    step = '10';
    assert.deepEqual(['1','-1'].map(zStep=>key({zStep})), [expected[0],expected[3]]);
    step = '1';
    assert.deepEqual(['1','-1'].map(zStep=>key({zStep})), expected.slice(1,3));
  }
});

test('XY shortcuts require pad focus and leave Enter to the focused button', () => {
  const manualBody = {};
  const commands = [];
  const context = panelContext({manualBody, sendManual: key => commands.push(key)});
  vm.runInContext(section('manualBody.onkeydown =', 'const serviceDeck'), context);
  const keydown = (key, padFocused, shiftKey = false) => {
    let prevented = false;
    manualBody.onkeydown({
      key, shiftKey, target: {matches: selector => padFocused && selector === '.jog-pad'},
      preventDefault: () => { prevented = true; },
    });
    return prevented;
  };
  assert.equal(keydown('Enter', false), false);
  assert.equal(keydown('Enter', true), false);
  assert.equal(keydown('ArrowRight', false), false);
  assert.equal(keydown('ArrowRight', true), true);
  assert.equal(keydown('ArrowLeft', true, true), true);
  assert.deepEqual(commands, ['x+1', 'x-10']);
});

test('an unavailable status preserves manual groups and disables commands until recovery', () => {
  const nodes = {pausePrint:{}, resumePrint:{}, cancelPrint:{classList:{contains:()=>false}}};
  const context = panelContext({el:id=>nodes[id], manual:null, renderManual() {}});
  vm.runInContext(section('function updateActions', 'async function runAction'), context);
  const available = {groups:['motion'], allowed:['home'], description:'Ready'};
  context.updateActions({manual:available});
  context.updateActions({}, true);
  assert.equal(context.manual.groups, available.groups);
  assert.equal(context.manual.allowed.length, 0);
  assert.match(context.manual.description, /^Unavailable/);
  context.updateActions({manual:available});
  assert.equal(context.manual, available);
  context.updateActions({});
  assert.equal(context.manual, null);
});

test('bulk settings preserve credentials, names and legacy rows', () => {
  const context = panelContext({});
  vm.runInContext(section('function parsePrinters', 'const fleetToggle'), context);
  const entries = [
    {host:'127.0.0.1', code:'ab|"cd\\', name:'Left | right', serial:'SN1'},
    {host:'127.0.0.2', code:'legacy\\code', name:'Desk', serial:''},
  ];
  const text = context.formatPrinters(entries);
  assert.ok(text.includes('127.0.0.2 | legacy\\code | Desk'));
  assert.deepEqual(JSON.parse(JSON.stringify(context.parsePrinters(text))), entries);
  assert.throws(() => context.parsePrinters('127.0.0.1 | a | b | c | d'));
});

for (const reject of [false, true]) {
  test('late diagnostics result is ignored after dismissal, failure=' + reject, async () => {
    const dialog = {open:false, showModal() { this.open = true; }};
    const nodes = {infoDialog:dialog, infoTitle:{}, infoBody:{}, copyReport:{}, closeInfo:{}};
    let finish;
    const context = panelContext({
      el:id=>nodes[id], endpoint:s=>s,
      postLocal:()=>new Promise((resolve, fail) => {
        finish = () => reject ? fail(Error('Printer offline')) : resolve({transport:'TCP'});
      }),
    });
    vm.runInContext(section('let infoRevision', "el('closeInfo').onclick") +
      section('async function diagnose', "el('diagnose').onclick"), context);
    const pending = context.diagnose();
    dialog.open = false;
    finish();
    await pending;
    assert.equal(dialog.open, false);
    const another = context.diagnose();
    context.showInfo('Newer report', 'Keep this');
    finish();
    await another;
    assert.equal(nodes.infoBody.textContent, 'Keep this');
  });
}

test('stored print confirms the selected printer, file and leveling before sending', async () => {
  const ids = ['dismissPrint','printSelection','printError','levelOption','printLevel','printSlots',
    'printDialog','printForm','confirmPrint','filePrintStatus','printSource','sourceFile','useSavedSource','sourceStatus','sourceHelp'];
  const nodes = Object.fromEntries(ids.map(id => [id,{}]));
  nodes.printSlots.replaceChildren = () => {};
  nodes.printSlots.querySelectorAll = () => [];
  let opened = false, request;
  nodes.printDialog.showModal = () => { opened = true; };
  nodes.printDialog.close = () => { opened = false; };
  const context = panelContext({el:id=>nodes[id], lastSlots:[], endpoint:()=>new URL('http://localhost/action'),
    lastObservation:0, readingAge:()=>0, maxReadingAge:30, statusAvailable:true, lastStatusSerial:'SN-A',
    fleetPrinters:[{current:true, host:'192.0.2.37'}], selectedPrinter:null,
    postLocal:async (route,url,payload)=>{ request = [route,url.searchParams.get('printer'),payload.action]; },
    updateStatus:async()=>{}});
  vm.runInContext(section('let printOptions =','let selectedCatalogFile'),context);
  vm.runInContext("printOptions={family:'5m',http:true,printer:'192.0.2.37'};openPrint({id:'abc',name:'Test.3mf'})",context);
  assert.equal(opened,true);
  assert.equal(request,undefined);
  assert.match(nodes.printSelection.textContent,/Test.3mf.*192.0.2.37/);
  context.statusAvailable = false;
  await nodes.printForm.onsubmit({preventDefault(){}});
  assert.equal(nodes.confirmPrint.disabled,true);
  assert.equal(request,undefined);
  context.statusAvailable = true;
  context.lastStatusSerial = 'SN-B';
  context.syncPrintConfirmState();
  assert.equal(nodes.confirmPrint.disabled,true);
  context.lastStatusSerial = 'SN-A';
  context.jobReady = false;
  await nodes.printForm.onsubmit({preventDefault(){}});
  assert.equal(nodes.confirmPrint.disabled,true);
  assert.equal(request,undefined);
  context.jobReady = true;
  context.syncPrintConfirmState();
  assert.equal(nodes.confirmPrint.disabled,false);
  nodes.printLevel.checked=true;
  const pending = nodes.printForm.onsubmit({preventDefault(){}});
  context.syncPrintConfirmState();
  assert.equal(nodes.confirmPrint.disabled,true);
  await pending;
  assert.deepEqual(request,['action','192.0.2.37','print/abc/1/']);
  assert.equal(opened,false);
  assert.equal(nodes.filePrintStatus.textContent,'Print requested · Test.3mf');
  vm.runInContext("printOptions={family:'creator',http:true,printer:'192.0.2.37'};openPrint({id:'abc',name:'Test.3mf',savedSource:true})",context);
  assert.equal(nodes.printSource.hidden, false);
  assert.equal(nodes.sourceHelp.hidden, false);
  assert.equal(nodes.useSavedSource.hidden, false);
  assert.equal(nodes.confirmPrint.disabled, true);
});

test('catalog enables one Print action for the selected card and clears it with selection', () => {
  const nodes = {printSelected:{},fileSelection:{},refresh:{},files:{}};
  const cards = ['a','b'].map(fileId => ({
    dataset:{fileId}, setAttribute(name,value) { this[name] = value; },
  }));
  nodes.files.querySelectorAll = () => cards;
  let opened;
  const context = panelContext({el:id=>nodes[id], printOptions:{family:'5m'}, jobReady:true,
    openPrint:file=>{ opened=file.id; }});
  vm.runInContext(section('let selectedCatalogFile','function fileCard'),context);
  context.selectCatalogFile(null);
  assert.equal(nodes.printSelected.disabled,true);
  context.selectCatalogFile({id:'a',name:'First file'});
  context.selectCatalogFile({id:'b',name:'Second file'});
  assert.deepEqual(cards.map(card=>card['aria-pressed']),['false','true']);
  assert.match(nodes.fileSelection.textContent,/Second file/);
  nodes.printSelected.onclick();
  assert.equal(opened,'b');
  context.jobReady = false;
  context.statusAvailable = false;
  context.selectCatalogFile({id:'b',name:'Second file'});
  assert.equal(nodes.printSelected.disabled,true);
  assert.match(nodes.fileSelection.textContent,/Readings delayed/);
  context.selectCatalogFile(null);
  assert.equal(nodes.printSelected.disabled,true);
  assert.equal(nodes.fileSelection.textContent,'Select a file to print.');
});

test('catalog page field jumps directly and clamps out-of-range page numbers', () => {
  const nodes = {pageJump:{}, pageNumber:{select(){}}, pageTotal:{textContent:'24'}};
  const context = panelContext({el:id=>nodes[id],renderFiles(){}});
  vm.runInContext('let page = 0;'+section("el('pageJump').onsubmit","el('previous').onclick"),context);
  for (const [input, expected] of [['17',16],['99',23],['0',0],['bad',0]]) {
    nodes.pageNumber.value = input;
    nodes.pageJump.onsubmit({preventDefault(){}});
    assert.equal(vm.runInContext('page',context),expected);
  }
});

test('bed dialog validates bounds, isolates off action, and blocks switched printer', async () => {
  const ids = ['bedSetButton','bedTempDialog','bedTempPrinter','bedTempCurrent','bedPresets','bedTempInput',
    'bedTempStatus','applyBedTemp','bedTempOff','dismissBedTemp','bedTempForm'];
  const nodes = Object.fromEntries(ids.map(id => [id, {}]));
  nodes.bedPresets.replaceChildren = () => {};
  nodes.bedTempDialog.showModal = () => { nodes.bedTempDialog.open = true; };
  nodes.bedTempDialog.close = () => { nodes.bedTempDialog.open = false; };
  const requests = [];
  const context = panelContext({
    document:{createElement:()=>({})},
    el:id=>nodes[id], celsius:v=>v + ' °C', endpoint:()=>new URL('http://localhost/action'),
    readingAge:()=>0, lastObservation:0, maxReadingAge:30, statusAvailable:true,
    fleetPrinters:[{current:true, host:'192.0.2.10', name:'5M', serialSuffix:'AAA111'}],
    lastBedControl:{maxTemp:100, minTemp:30, canHeat:true, canOff:true, reason:''},
    lastStatusSerial:'SN-AAA111', lastBedActual:25, lastBedTarget:0, bedPending:false,
    bedDialogHost:'192.0.2.10', bedDialogSerial:'SN-AAA111',
    currentPrinterIdentity:()=>'5M (192.0.2.10 · SN …AAA111)',
    updateBedButton(){}, updateStatus:async()=>{},
    postLocal:async(_route, url, payload)=>{ requests.push([url.searchParams.get('printer'), payload]); return {state:'Printer confirmed the bed target.', outcome:'confirmed'}; },
  });
  vm.runInContext(section('let bedDialogHost =', "el('quickLight').onclick"), context);
  context.openBedDialog();
  await context.submitBedTemperature(101);
  assert.equal(requests.length, 0);
  assert.match(nodes.bedTempStatus.textContent, /30.*100/);
  await context.submitBedTemperature(0);
  assert.deepEqual(JSON.parse(JSON.stringify(requests[0])), ['192.0.2.10', {action:'bed/0', serial:'SN-AAA111'}]);
  assert.equal(nodes.bedTempDialog.open, false);
  context.fleetPrinters = [{current:true, host:'192.0.2.20', name:'5M', serialSuffix:'BBB222'}];
  await context.submitBedTemperature(60);
  assert.equal(requests.length, 1);
  assert.match(nodes.bedTempStatus.textContent, /selected printer changed/);
});

test('repeat print dialog blocks confirmation when a required filament slot is unmatched', () => {
  const nodes = {printSlotHint:{}, confirmPrint:{}, printSlots:{
    querySelectorAll:()=>[{required:true, value:'', options:[{value:''}]}],
  }};
  const context = panelContext({el:id=>nodes[id], printOptions:{family:'creator'}, sourceToken:'tok',
    lastObservation:0, readingAge:()=>0, maxReadingAge:30, statusAvailable:true, selectedFile:null, printPending:false});
  vm.runInContext(section('function syncPrintConfirmState', 'function renderPrintSlots'), context);
  context.syncPrintConfirmState();
  assert.equal(nodes.confirmPrint.disabled, true);
  assert.match(nodes.printSlotHint.textContent, /No loaded slot matches/);
});

test('readPrintSource keeps Confirm disabled when requirements have no matching slot', async () => {
  const ids = ['sourceStatus','useSavedSource','sourceFile','sourceHelp','printSlots','printSlotHint','confirmPrint','printDialog'];
  const nodes = Object.fromEntries(ids.map(id => [id, {}]));
  nodes.printDialog.open = true;
  const selects = [];
  nodes.printSlots.replaceChildren = () => { selects.length = 0; };
  nodes.printSlots.append = () => {};
  nodes.printSlots.querySelectorAll = () => selects;
  const context = panelContext({
    lastObservation:0, readingAge:()=>0, maxReadingAge:30, statusAvailable:true, printPending:false,
    Option:function(textContent,value){ Object.assign(this,{textContent,value}); },
    document:{createElement:tag=>{
      const node = {dataset:{}, options:[], add(opt){this.options.push(opt);}, append(){}};
      if (tag === 'select') selects.push(node);
      return node;
    }},
    el:id=>nodes[id], lastSlots:[], printOptions:{family:'creator', slots:[]},
    selectedFile:{printer:'192.0.2.10', id:'a'.repeat(32)},
    endpoint:()=>new URL('http://localhost/print-source'),
    AbortSignal,
    fetch:async()=>({ok:true, json:async()=>({token:'tok', requirements:[{toolId:0, materialName:'PLA'}]})}),
  });
  vm.runInContext('let sourceRevision = 0, sourceToken = "";' +
    section('function syncPrintConfirmState', 'el(\'sourceFile\').onchange'), context);
  await context.readPrintSource({name:'part.3mf'});
  assert.equal(nodes.sourceStatus.textContent, 'part.3mf');
  assert.equal(selects.length, 1);
  assert.equal(nodes.confirmPrint.disabled, true);
  assert.match(nodes.printSlotHint.textContent, /No loaded slot matches/);
});

test('open bed dialog blocks submit after disconnect and rejects 0 via Apply', async () => {
  const ids = ['bedSetButton','bedTempDialog','bedTempPrinter','bedTempCurrent','bedPresets','bedTempInput',
    'bedTempStatus','applyBedTemp','bedTempOff','dismissBedTemp','bedTempForm'];
  const nodes = Object.fromEntries(ids.map(id => [id, {}]));
  nodes.bedPresets.replaceChildren = () => {};
  nodes.bedTempDialog.showModal = () => { nodes.bedTempDialog.open = true; };
  nodes.bedTempDialog.close = () => { nodes.bedTempDialog.open = false; };
  let calls = 0;
  const context = panelContext({
    document:{createElement:()=>({})},
    el:id=>nodes[id], celsius:v=>v + ' °C', endpoint:()=>new URL('http://localhost/action'),
    readingAge:()=>0, lastObservation:0, maxReadingAge:30, statusAvailable:true,
    fleetPrinters:[{current:true, host:'192.0.2.10', name:'5M', serialSuffix:'AAA111'}],
    lastBedControl:{maxTemp:100, minTemp:30, canHeat:true, canOff:true, reason:''},
    lastStatusSerial:'SN-AAA111', lastBedActual:25, lastBedTarget:0, bedPending:false,
    currentPrinterIdentity:()=>'5M', updateBedButton(){}, updateStatus:async()=>{},
    postLocal:async()=>{ calls++; return {state:'ok', outcome:'confirmed'}; },
  });
  vm.runInContext(section('let bedDialogHost =', "el('quickLight').onclick"), context);
  context.openBedDialog();
  for (const value of ['0','00']) {
    nodes.bedTempInput.value = value;
    nodes.bedTempForm.onsubmit({preventDefault(){}});
  }
  assert.equal(calls, 0);
  assert.match(nodes.bedTempStatus.textContent, /Turn off/);
  context.statusAvailable = false;
  context.lastBedControl = null;
  await context.submitBedTemperature(60);
  assert.equal(calls, 0);
  assert.equal(nodes.applyBedTemp.disabled, true);
  assert.equal(nodes.bedTempOff.disabled, true);
});

test('sendManual includes lastStatusSerial in action payload', async () => {
  const nodes = Object.fromEntries(['calibrationStatus','calibrationProgress','calibrationMessage','manualPanel','manualActivity','manualState','manualHomeNotice','manualResult','manualBody','manualTimer','zPart','xyPosition','zPosition'].map(id=>[id,{}]));
  nodes.manualTimer.dataset = {};
  nodes.jogStep = {querySelector:()=>({value:'1'})};
  nodes.manualBody.querySelectorAll = () => [];
  let sentPayload;
  const context = panelContext({
    el:id=>nodes[id], endpoint:p=>p, updateStatus:async()=>{}, setTimeout(){}, clearTimeout(){},
    lastStatusSerial:'SN-EXPECTED',
    postLocal:async(_route, _url, payload)=>{ sentPayload = payload; return {state:'Move sent to the printer.'}; },
  });
  vm.runInContext(section('let manual =', 'manualBody.onclick'), context);
  vm.runInContext("manual = {groups:['motion'], allowed:['x+1']}", context);
  await context.sendManual('x+1');
  assert.deepEqual(JSON.parse(JSON.stringify(sentPayload)), {action:'manual/x+1', serial:'SN-EXPECTED'});
});

test('managed camera timeout checks live statusAvailable at timeout time', async () => {
  let timeoutFn;
  const messages = [];
  const context = panelContext({
    cameraSession:null, AbortController, cameraOnPrint:{checked:false}, statusAvailable:true,
    cameraFrame:null, cameraTimeout:0, cameraStatus:{},
    rememberCamera(){}, showCameraConnection(){}, setCameraBanner(_p, m){ messages.push(m); },
    stopCamera(m){ messages.push('STOP:' + m); },
    clearTimeout(){}, setTimeout(fn){ timeoutFn = fn; return 1; },
    endpoint:p=>p, readCameraFrames:()=>new Promise(()=>{}),
  });
  vm.runInContext(section('async function startManagedCamera', 'function syncCameraView'), context);
  context.startManagedCamera();
  context.statusAvailable = false;
  timeoutFn();
  assert.ok(messages.at(-1).includes('No camera frame received'));
  assert.ok(!messages.at(-1).includes('Printer online'));
});

test('manual readback requires an idle matching device and fresh sample, expires without retry', () => {
  const timers = new Map();
  const c = panelContext({
    setTimeout(fn,ms){timers.set(ms,fn); return ms;}, clearTimeout(id){timers.delete(id);},
    el:()=>({}), renderManual(){}, readingAge:()=>0, maxReadingAge:30,
  });
  vm.runInContext(section('let manual =', 'const manualBody ='),c);
  vm.runInContext("manual={allowed:['home'],position:{Y:99}}",c);
  const event={info:{serial:'unit'},state:'READY',sampleStarted:6};
  const action={motion:{axis:'Y',start:100,target:99},acceptedAt:5};
  const detail=()=>vm.runInContext('manualDetail',c);
  const suggest=()=>vm.runInContext('!!unconfirmedMove?.canSuggestHome',c);
  vm.runInContext('manual.position.Y=100',c);
  c.trackMotion(action,'y-1','unit');
  c.observeMotion(event);
  assert.equal(suggest(),false);
  timers.get(12000)();
  assert.equal(suggest(),true);
  c.observeMotion({...event,active:true});
  assert.equal(suggest(),false);
  c.trackMotion(action,'y-1','unit');
  c.observeMotion({...event,sensors:{moveMode:'MOVING'}});
  timers.get(12000)();
  assert.equal(suggest(),false);
  c.observeMotion({...event,info:{serial:'other'}});
  c.observeMotion(event);
  assert.equal(suggest(),false);
  vm.runInContext('manual.position.Y=99',c);
  c.trackMotion(action,'y-1','unit');
  c.observeMotion({...event,sampleStarted:5});
  c.observeMotion({...event,sensors:{moveMode:'MOVING'}});
  assert.match(detail(),/Waiting for readings/);
  timers.get(12000)();
  c.observeMotion(event);
  assert.match(detail(),/Not confirmed/);
  c.trackMotion(action,'y-1','unit');
  c.observeMotion({...event,info:{serial:'other'}});
  assert.match(detail(),/Not confirmed/);
  c.trackMotion(action,'y-1','unit');
  c.observeMotion(event);
  assert.match(detail(),/✓ Confirmed/);
  c.manualLabel=()=> 'Home';
  c.trackMotion({acceptedAt:5},'home','unit');
  c.observeMotion(event);
  assert.match(detail(),/Waiting for readings/);
  c.observeMotion({...event,state:'HOMING'});
  c.observeMotion({...event,sampleStarted:7});
  assert.match(detail(),/✓ Confirmed/);
});
