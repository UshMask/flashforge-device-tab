// Run with node --test tests/ux-fixes.test.cjs
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');
const script = readFileSync(path.join(__dirname, '..', 'flashforge_device_tab.py'), 'utf8')
  .split('<script>')[1].split('</script>')[0];

function panel(...ranges) {
  const nodes = new Map();
  const el = id => {
    if (!nodes.has(id)) nodes.set(id, {id, dataset:{}, setAttribute(){}, toggleAttribute(){},
      replaceChildren(...children){this.children = children;}});
    return nodes.get(id);
  };
  const context = vm.createContext({el, t:s=>s, Date, AbortSignal, location:{pathname:'/printer/'},
    updateJobLink(){}, updateMonitorContext(){}, stopJobCameras(){}, syncCameraView(){}, drawChart(){}, updateHistory(){},
    syncReportedCamera(){}, display:{monitorLayout:'classic'}, updateSnapshotButton(){}, setTemperatureTrend(){}, setupTab:false, setupRequired:false,
    explicitPrinter:null,separateTab:false,
    fleetPrinters:[], view:'monitor', openFleetFiles:false, selectedPrinter:null, telemetryFailure:'', statusAvailable:true});
  vm.runInContext(script.match(/function isModern\(\).*$/m)[0],context);
  for (const [from,to] of ranges) {
    const first = script.indexOf(from), last = script.indexOf(to, first + from.length);
    assert.ok(first >= 0 && last > first, from);
    vm.runInContext(script.slice(first, last), context);
  }
  return context;
}

test('discovery shows known addresses without duplicating them and offers manual entry on an empty result', async () => {
  const c = panel(['async function printerCandidates(', 'let placementState =']);
  const {el} = c;
  const results = el('discoveredPrinters'), fields = el('printerFields');
  let focused = false;
  const existing = {host:'192.168.3.15',name:'Workshop',code:'saved'};
  fields.children = [{querySelector:()=>({focus(){focused=true;}})}];
  c.settingsDialog = {open:true};
  c.fieldPrinters = () => [existing];
  c.printerValues = () => existing;
  c.document = {createElement:()=>({dataset:{},remove(){}})};
  c.postLocal = async () => ({printers:[{name:'Adventurer 5M',host:existing.host},{name:'AD5X',host:'192.168.3.16'}]});
  await el('findPrinters').onclick();
  assert.equal(results.children.length,2);
  assert.match(results.children[0].textContent,/Already added/);
  assert.equal(results.children[1].dataset.icon,'plus');
  results.children[0].onclick();
  assert.ok(focused);
  assert.equal(fields.children.length,1);
  c.postLocal = async () => ({printers:[]});
  await el('findPrinters').onclick();
  assert.equal(results.children.length,0);
  assert.match(el('settingsStatus').textContent,/manually/);
});

test('telemetry failure does not hide a valid monitor, stale profile has an explicit return path', async () => {
  const c = panel(['function moveCandidate(', 'async function diagnose('], ['let nativeToken =', 'async function updateHistory()'],
    ['function applyView()', 'function replaceViewAddress()']);
  const {el} = c;
  c.catalogLoaded = false;
  c.getJson = async () => { throw Object.assign(Error(), {status:503}); };
  await c.updateTools();
  assert.equal(el('monitor').hidden, false);
  assert.equal(el('setup').hidden, true);
  assert.equal(el('recoveryStatus').textContent, 'Trend unavailable');
  c.selectedPrinter = 'removed';
  c.getJson = async () => { throw Object.assign(Error(), {status:409}); };
  await c.updateTools();
  assert.equal(el('recovery').hidden, false);
  assert.equal(el('recoveryStatus').textContent, 'Profile changed');
  assert.equal(el('returnToProfile').hidden, false);
  assert.equal(el('returnToProfile').href, '/printer/');
  assert.equal(el('monitor').hidden, true);
  c.getJson = async () => ({printers:[], temperatures:[]});
  c.updateTemperatureTrend = () => {};
  await c.updateTools();
  assert.equal(el('recovery').hidden, true);
  c.view = 'monitor';
  c.fleetPrinters = [{host:'a',name:'A'}, {host:'b',name:'B',current:true}];
  c.updateDestination({profile:{host:'a',token:'1'.repeat(64)}});
  assert.match(el('deviceNotice').textContent,/B \(b\).*A \(a\)/);
  c.updateDestination({profile:{host:'b'},transfer:'sending'});
  assert.match(el('deviceNotice').textContent,/sending a file/);
  assert.equal(el('restorePage').disabled,true);
  c.updateDestination({profile:{host:'b'}});
  assert.equal(el('deviceNotice').hidden,true);
  c.fleetPrinters=[];
  c.statusAvailable = false;
  c.setupRequired = true;
  c.applyView();
  assert.equal(el('setup').hidden, false);
});

test('closing the printer editor removes plaintext and restores the masked form', () => {
  const c = panel(['let bulkActive=false;', "el('bulk').ontoggle="]);
  const {el} = c;
  el('bulk').open = true;
  el('printersText').value = 'host | test-code';
  el('printerFields').hidden = true;
  el('printerFields').children = [{}];
  vm.runInContext('bulkActive=true; printerSettingsSnapshot="test-code"; resetPrinterEditor()', c);
  assert.equal(el('bulk').open, false);
  assert.equal(el('printersText').value, '');
  assert.equal(el('printerFields').hidden, false);
  assert.equal(el('printerFields').children.length, 0);
  assert.equal(c.printerSettingsSnapshot, null);
});

test('fleet readings expire at the monitor threshold and stale actions are ignored', async () => {
  const c = panel(['const maxReadingAge =', 'function updateAge()'],
    ['function fleetDelayed(', 'function matchesFleetSearch('],
    ['async function runJobTileAction(', 'async function confirmBedClear(']);
  c.waitingForPartRemoval = () => false;
  const now = 100000;
  c.Date = {now:()=>now};
  const item = {observedAt:70, printing:true, jobControls:true};
  assert.equal(c.fleetGroup(item), 'active');
  item.observedAt = 69;
  assert.equal(c.fleetGroup(item), 'attention');
  await c.runJobTileAction({item, active:true, job:'fixture'}, 'pause');
  item.printing = false;
  assert.equal(c.fleetGroup(item), 'attention');
  item.observedAt = 100;
  assert.equal(c.fleetGroup(item), 'idle');
});

test('snapshot uses only the displayed printer source or a managed frame and surfaces failure', async () => {
  const c = panel(['function updateSnapshotButton()', 'function showMonitorCameraFrame('],
    ['async function downloadSnapshot()', 'let printOptions =']);
  const {el} = c;
  const saved = [];
  let requests = 0;
  Object.assign(c, {cameraImage:{hidden:false}, managedCamera:false, cameraFrame:null,
    directCameraSource:'http://external/video', reportedCameraSource:'http://printer/video',
    endpoint:s=>s, saveCameraBlob:b=>saved.push(b),
    fetch:async () => { requests++; return {ok:false}; }});
  c.updateSnapshotButton();
  assert.equal(el('cameraSnapshot').hidden, true);
  await c.downloadSnapshot();
  assert.equal(requests, 0);
  c.directCameraSource = c.reportedCameraSource;
  c.updateSnapshotButton();
  assert.equal(el('cameraSnapshot').hidden, false);
  await c.downloadSnapshot();
  assert.equal(requests, 1);
  assert.match(el('snapshotError').textContent, /Could not read/);
  c.managedCamera = true;
  c.cameraFrame = 'frame';
  c.updateSnapshotButton();
  await c.downloadSnapshot();
  assert.deepEqual(saved, ['frame']);
  assert.equal(requests, 1);
  assert.equal(el('snapshotError').textContent, '');
});

test('monitor resolves saved devices without changing the send destination', () => {
  const c = panel(['function resolveMonitor(', 'function initialMonitor()']);
  const fleet=['a','b'];
  assert.equal(c.resolveMonitor(fleet,'b',true,null,'a'),'b');
  assert.equal(c.resolveMonitor(fleet,'b',true,'a','b'),'a');
  assert.equal(c.resolveMonitor(fleet,'b',false,null,'a'),'a');
  assert.equal(c.resolveMonitor(fleet,'old',true,null,'b'),'b');
  assert.equal(c.resolveMonitor(fleet,'',true,null,'retired'),'a');
  // A stale action link must fail on the server instead of targeting another device.
  assert.equal(c.resolveMonitor(fleet,'b',true,'removed','a'),'removed');
});

test('manual selection stays put until a new profile and no pending command', () => {
  const c = panel(['function followDestination(', 'const setupTab =']);
  const opened = [];
  Object.assign(c,{observedProfile:'one',display:{followProfile:true},fileUploadBusy:false,
    manualPending:false,document:{querySelector:()=>null},printerPage:host=>new URL('http://localhost/'+host)});
  c.location.replace = url=>opened.push(url.pathname);
  const data={profile:{key:'one',host:'a'},printers:[{host:'a'},{host:'b',current:true}]};
  assert.equal(c.followDestination(data),false);
  data.profile.key='two';
  c.manualPending=true;
  assert.equal(c.followDestination(data),false);
  c.manualPending=false;
  assert.equal(c.followDestination(data),true);
  c.display.followProfile=false;
  data.profile.key='three';
  assert.equal(c.followDestination(data),false);
  assert.deepEqual(opened,['/a']);
});

test('IP migration preserves presentation by device without sharing credentials, URLs or controls', () => {
  const c=panel(['function layoutKey(', 'function readWorkspace()']);
  const store=c.localStorage={getItem(k){return this[k]??null},setItem(k,v){this[k]=v}};
  store['ff-workspace:1:a']=JSON.stringify({width:44});
  store['ff-camera-layout:a:manualPanel']='closed';
  store['ff-three-layout:a:active:fanDetail']='open';
  store['ff-three:a']='0';
  store['ff-files-view:a']='grid';
  store['ff-splits:1:a']=JSON.stringify({camera:65,'job-height':26});
  store['ff-controls:1:a']='old';
  store['flashforge-device-tab-camera-/a/']='private';
  c.rememberDeviceLayout({host:'a',device:'serial'});
  c.rememberDeviceLayout({host:'b',device:'serial'});
  const prefs=c.monitorPrefs('b');
  assert.equal(prefs.workspace.width,44);
  assert.equal(prefs.adaptive,false);
  assert.equal(prefs.files,'grid');
  assert.equal(prefs.splits['job-height'],26);
  assert.equal(prefs['custom:manualPanel'],'closed');
  assert.equal(prefs['adaptive:active:fanDetail'],'open');
  assert.equal(store['ff-controls:1:b'],undefined);
  assert.equal(store['flashforge-device-tab-camera-/b/'],undefined);
  assert.ok(!JSON.stringify(prefs).includes('private'));
  c.rememberDeviceLayout({host:'a',device:'other'});
  assert.equal(c.monitorPrefs('a').workspace,undefined);
  c.selectedPrinter='b';
  c.saveMonitorPrefs({adaptive:true},true);
  assert.equal(c.monitorPrefs().workspace,undefined);
  assert.equal(c.monitorPrefs().splits,undefined);
  assert.equal(c.monitorPrefs()['adaptive:active:fanDetail'],undefined);
  c.rememberDeviceLayout({host:'c',device:'serial'});
  assert.equal(c.monitorPrefs('c').adaptive,true);
  assert.equal(c.monitorPrefs('c').workspace,undefined);
});

test('camera restrictions follow the printer but a custom stream stays with its owner and address', () => {
  const c=panel(['function cameraPreference(', 'const initialCamera ='],
    ['function cameraKeys(', 'function bindCamera('],['function cameraAllowed(', 'function autoWatchPrinter(']);
  const store=c.localStorage={getItem(k){return this[k]??null},setItem(k,v){this[k]=v}};
  const old='flashforge-device-tab-camera-/a/';
  store[old]='http://192.0.2.201:8080/live';
  store[old+'-resume']='0';
  store['ff-address-device:a']='one';
  store['ff-last-address:one']='a';
  const moved=c.cameraKeys('b','one');
  assert.equal(c.cameraAllowed(moved.policy,true),false);
  assert.equal(c.cameraPreference(moved.source).url,'');
  const original=c.cameraKeys('a','one');
  assert.equal(c.cameraPreference(original.source).url,store[old]);
  store[original.policy+'-on-print']='1';
  assert.equal(c.cameraAllowed(moved.policy,true),true);
  assert.equal(c.cameraAllowed(moved.policy,false),false);
  const reused=c.cameraKeys('a','two');
  assert.notEqual(reused.policy,original.policy);
  assert.equal(c.cameraPreference(reused.source).url,'');
  assert.equal(c.cameraPreference(c.cameraKeys('a','').source).url,'');
});

test('camera autoplay respects each printer and its print-only rule', () => {
  const c=panel(['function cameraAllowed(', 'function autoWatchPrinter(']);
  const prefs={'a-resume':'0','b-on-print':'1','b-resume':'0'};
  c.localStorage={getItem:k=>prefs[k]??null};
  assert.equal(c.cameraAllowed('a',true),false);
  assert.equal(c.cameraAllowed('b',false),false);
  assert.equal(c.cameraAllowed('b',true),true);
  assert.equal(c.cameraAllowed('c',false),true);
});

test('bulk editor masks codes and cannot move one to a different address', () => {
  const c=panel(['function parsePrinters(', 'const fleetToggle']);
  c.fieldPrinters=()=>[{host:'a',code:'secret',name:'Lab',serial:'SN'}];
  const input=c.el('printersText');
  input.value=c.bulkText(c.fieldPrinters());
  assert.ok(!input.value.includes('secret'));
  assert.equal(c.bulkPrinters()[0].code,'secret');
  input.value=input.value.replace(/^a /,'b ');
  assert.throws(()=>c.bulkPrinters(),/CheckCode/);
});

test('IP recovery uses a full unique identity and never reassigns an existing address', () => {
  const {moveCandidate} = panel(['function moveCandidate(', 'let addressSearch =']);
  const src = {host:'a'}, dst = {host:'b',serial:'SERIAL1',device:'full'};
  const match=(found,known=[src],id='full')=>moveCandidate(found,known,'a',id);
  assert.equal(match([dst]),dst);
  assert.equal(match([dst],[], 'full'),null);
  assert.equal(match([dst],[src],''),null);
  assert.equal(match([dst],[src], 'other'),null);
  assert.equal(match([dst,{...dst,host:'c'}]),null);
  assert.equal(match([dst,src]),null);
  assert.equal(match([dst],[src,{host:'b'}]),null);
  assert.equal(match([dst],[src,{host:'c',device:'full'}]),null);
  assert.equal(match([{...dst,serial:''}]),null);
});

test('IP discovery is visible-only, throttled and stops after permission errors until explicit retry', async () => {
  const c = panel(['function moveCandidate(', 'async function reviewAddress(']);
  const item = {host:'a',savedDevice:'full',offlineSearch:true};
  c.fleetPrinters = [item];
  c.statusAvailable = false;
  c.document = {hidden:true, querySelector:()=>null};
  let time = 0, calls = 0;
  c.Date = {now:()=>time};
  c.endpoint = path => new URL(path,'http://localhost/');
  c.postLocal = async (action, url) => {
    calls++;
    assert.equal(action,'discover');
    assert.equal(url.searchParams.get('identity'),'1');
    if (calls===2) throw Error('permission');
    return {printers:[{host:'b',serial:'SERIAL1',device:'full'}]};
  };
  await c.watchAddress(item);
  assert.equal(calls,0);
  c.document.hidden=false;
  await Promise.all([c.watchAddress(item), c.watchAddress(item)]);
  assert.equal(c.el('diagnose').textContent,'New IP address · b');
  time=89999;
  await c.watchAddress(item);
  assert.equal(calls,1);
  time++;
  await c.watchAddress(item);
  time+=900000;
  await c.watchAddress(item);
  assert.equal(calls,2);
  assert.equal(c.el('diagnose').textContent,'Check connection');
  await c.watchAddress(item,true);
  assert.equal(calls,3);
  assert.equal(c.el('diagnose').textContent,'New IP address · b');
  await c.watchAddress({...item,offlineSearch:false});
  assert.equal(c.el('diagnose').textContent,'Check connection');
});
