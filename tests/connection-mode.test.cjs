const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../ui/connection-mode.js'), 'utf8');

const cookieJar = new Map();
function makeDocument() {
  const nodes = new Map();
  const makeNode = id => ({ id, value: '', textContent: '', title: '', attrs: {}, append() {}, appendChild() {}, setAttribute(k, v) { this.attrs[k] = v; } });
  nodes.set('settings', makeNode('settings'));
  nodes.set('connectionmode', makeNode('connectionmode'));
  const get = id => nodes.get(id) || null;
  const settings = get('settings');
  const doc = {
    readyState: 'complete', visibilityState: 'visible', documentElement: {},
    getElementById: get,
    createElement: () => ({ append() {}, set innerHTML(v) { this._html = v; for (const match of v.matchAll(/id=\"([^\"]+)\"/g)) if (!nodes.has(match[1])) nodes.set(match[1], makeNode(match[1])); }, get innerHTML() { return this._html; } }),
    addEventListener() {},
    get cookie() { return [...cookieJar.entries()].map(([k, v]) => `${k}=${v}`).join('; '); },
    set cookie(value) {
      const first = value.split(';')[0];
      const at = first.indexOf('=');
      const key = first.slice(0, at), val = first.slice(at + 1);
      if (/Max-Age=0/i.test(value)) cookieJar.delete(key); else cookieJar.set(key, val);
    }
  };
  return { doc, nodes, settings };
}
function boot(hostname, { failFetch = false } = {}) {
  const { doc, nodes } = makeDocument();
  const local = new Map();
  let interval;
  const opened = [];
  const location = { hostname, origin: `https://${hostname}`, href: `https://${hostname}/webman/3rdparty/PhotoMapBeta/index.html` };
  const window = { addEventListener() {}, open(...args) { opened.push(args); } };
  const context = vm.createContext({
    location, document: doc, window, URL, Date, JSON, Object, String, encodeURIComponent, decodeURIComponent,
    localStorage: { getItem: k => local.get(k) || null, setItem: (k, v) => local.set(k, v) },
    MutationObserver: function () { this.observe = () => {}; },
    setInterval: fn => { interval = fn; return 1; }, clearInterval() {},
    setTimeout: fn => { fn(); return 1; }, clearTimeout() {},
    AbortController: class { constructor() { this.signal = {}; } abort() {} },
    fetch: () => failFetch ? Promise.reject(new Error('offline')) : Promise.resolve({ ok: true }),
    addEventListener() {}, console
  });
  vm.runInContext(source, context, { filename: 'connection-mode.js' });
  return { nodes, opened, runProbe: () => interval && interval() };
}

async function run() {
  cookieJar.clear();
  boot('nas-a.quickconnect.to');
  boot('nas-b.quickconnect.to');
  assert.ok(cookieJar.has('whatsomap_qc_entry_nas-a'));
  assert.ok(cookieJar.has('whatsomap_qc_entry_nas-b'));
  const directA = boot('nas-a.direct.quickconnect.to', { failFetch: true });
  assert.equal(directA.nodes.get('qc-first-entry').value, 'https://nas-a.quickconnect.to/webman/3rdparty/PhotoMapBeta/index.html');
  for (let i = 0; i < 3; i++) {
    directA.runProbe();
    await Promise.resolve();
    await Promise.resolve();
  }
  assert.equal(directA.opened.length, 0, 'Repeated Direct probe failures must not navigate or open another page');
  assert.match(directA.nodes.get('qc-recovery-log').textContent, /手动/);
  directA.nodes.get('qc-entry-retry').onclick();
  assert.equal(directA.opened.length, 1, 'Only explicit user action may open the saved QC entry');
  assert.equal(directA.opened[0][0], 'https://nas-a.quickconnect.to/webman/3rdparty/PhotoMapBeta/index.html');
  assert.equal(cookieJar.has('whatsomap_qc_entry'), false, 'Legacy shared cookie is removed');
  cookieJar.set('whatsomap_qc_entry_nas-a',encodeURIComponent('https://nas-b.quickconnect.to/'));
  const poisoned=boot('nas-a.direct.quickconnect.to');
  poisoned.nodes.get('qc-entry-retry').onclick();
  assert.equal(poisoned.opened.length,0);
  for(const bad of ['https://evil.example/','https://nas-a.quickconnect.to:444/','https://nas-a.quickconnect.to/photo/','https://quickconnect.to/nas-b','https://nas-a.quickconnect.to/?token=x']){
    poisoned.nodes.get('qc-first-entry').value=bad;
    poisoned.nodes.get('qc-entry-save').onclick();
    poisoned.nodes.get('qc-entry-retry').onclick();
    assert.equal(poisoned.opened.length,0);
  }
  poisoned.nodes.get('qc-first-entry').value='https://quickconnect.to/nas-a';
  poisoned.nodes.get('qc-entry-save').onclick();poisoned.nodes.get('qc-entry-retry').onclick();
  assert.equal(poisoned.opened[0][0],'https://quickconnect.to/nas-a');
  cookieJar.clear();
  const relay = boot('nas-a.cn4.quickconnect.cn');
  const relayUrl = 'https://nas-a.cn4.quickconnect.cn/webman/3rdparty/PhotoMapBeta/index.html';
  assert.equal(relay.nodes.get('qc-first-entry').value, relayUrl);
  assert.ok(cookieJar.has('whatsomap_qc_entry_nas-a'));
  relay.nodes.get('qc-entry-retry').onclick();
  assert.equal(relay.opened[0][0], relayUrl);
  const directCN = boot('nas-a.direct.quickconnect.cn');
  assert.equal(directCN.nodes.get('qc-first-entry').value, relayUrl);
  for (const bad of ['https://nas-b.cn4.quickconnect.cn/', 'https://nas-a.evil.quickconnect.cn/', 'https://nas-a.cn4.quickconnect.cn/?token=x', 'https://nas-a.direct.quickconnect.cn/']) {
    directCN.nodes.get('qc-first-entry').value = bad;
    directCN.nodes.get('qc-entry-retry').onclick();
    assert.equal(directCN.opened.length, 0);
  }
  directCN.nodes.get('qc-first-entry').value = 'https://nas-a.cn5.quickconnect.cn/';
  directCN.nodes.get('qc-entry-retry').onclick();
  assert.equal(directCN.opened[0][0], 'https://nas-a.cn5.quickconnect.cn/');
  assert.equal(decodeURIComponent(cookieJar.get('whatsomap_qc_entry_nas-a')), 'https://nas-a.cn5.quickconnect.cn/');
  console.log('Connection mode tests: per-QC-ID cookie isolation, manual-only recovery, explicit retry passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
