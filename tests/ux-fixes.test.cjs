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
  for (const [from,to] of ranges) {
    const first = script.indexOf(from), last = script.indexOf(to, first + from.length);
    assert.ok(first >= 0 && last > first, from);
    vm.runInContext(script.slice(first, last), context);
  }
  return context;
}

test('telemetry failure does not hide a valid monitor, stale profile has an explicit return path', async () => {
  const c = panel(['let nativeToken =', 'async function updateHistory()'],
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

test('serial move copies layout only, with no overwrite and no credential or URL reuse', () => {
  const c = panel(['function rememberDeviceLayout(', 'function workspaceDevice()']);
  c.localStorage={getItem(k){return this[k]??null},setItem(k,v){this[k]=v}};
  const store=c.localStorage;
  store['ff-workspace:1:a']='layout';
  store['ff-camera-layout:a:manualPanel']='closed';
  store['ff-camera-layout:b:manualPanel']='open';
  store['ff-controls:1:a']='old';
  c.rememberDeviceLayout({host:'a',device:'serial'});
  c.rememberDeviceLayout({host:'b',device:'serial'});
  assert.equal(store['ff-workspace:1:b'],'layout');
  assert.equal(store['ff-camera-layout:b:manualPanel'],'open');
  assert.equal(store['ff-controls:1:b'],undefined);
  c.rememberDeviceLayout({host:'c',device:'other'});
  assert.equal(store['ff-workspace:1:c'],undefined);
});
