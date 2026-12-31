const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ui = path.join(__dirname, '../ui');
const html = fs.readFileSync(path.join(ui, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"?]+)(?:\?[^"]+)?"><\/script>/g)].map(match => match[1]);
const cursor = { diff_version: 12, version_time: 1200 };
const next = { diff_version: 13, version_time: 1100 };
const sample = id => ({ id, filename: 'photo-' + id + '.jpg', type: 'photo', filesize:100, folder_id:1,time:1000,indexed_time:1000,live_type:null,additional: {} });
const group = { id: 90, count: 2, top_pick: 91, item_id: [91, 92] };
const copy = value => JSON.parse(JSON.stringify(value));

function harness({ meta, request, authenticated = true }) {
  const nodes = new Map();
  const calls = [];
  const commits = [];
  let liveMeta = { ...meta };
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { append() {}, replaceChildren() {} });
    return nodes.get(id);
  };
  node('space').value = 'personal';
  node('budget').value = '100';
  const index = {
    async getMeta() { return liveMeta; },
    async getAll() { return [sample(2)]; },
    async count() { return 1; },
    async countGps() { return 0; },
    revisionOf(value) { return value?.indexRevision ?? 0; },
    normalize: value => value,
    async beginScan(space, revision, resume, start) {
      assert.equal(resume, false);
      calls.push({ begin: copy(start) });
      return { revision: revision + 1, offset: 0, startCursor: start };
    },
    async writeScanPage(_space, _rows, offset, token) { return { ...token, offset }; },
    async completeScan(space, records, token, end) {
      commits.push({ scan: copy([space, records, token.startCursor, end]) });
    },
    async applyDiffBatch(...args) {
      commits.push({ diff: copy(args.slice(0,6)) });
      liveMeta = { ...liveMeta, indexRevision: args[5] + 1, browseDiffCursor: args[4] };
      return { written: args[1].length };
    },
    async applyReconciliation(...args) { commits.push({ migration: copy(args.slice(0,6)) }); return { written: args[1].length }; }
  };
  const api = { RequestPromise(operation) {
    assert.equal(this, api, 'Reuse native Photos request binding');
    calls.push(copy(operation));
    return Promise.resolve(request(operation));
  } };
  const runtime = vm.createContext({
    AbortController, console, location: { origin: 'https://beta.fixture' },
    document: { getElementById: node, createElement: () => ({ append() {} }) },
    confirm: ()=>false, setTimeout: handler => handler(), PhotoIndexDB: index, nativeApi: api, photoAuthenticated: authenticated, addEventListener() {}
  });
  runtime.window = runtime;
  for (const file of scripts.filter(name => ['diff-engine.js', 'probe.js'].includes(name))) {
    vm.runInContext(fs.readFileSync(path.join(ui, file), 'utf8'), runtime, { filename: file });
  }
  vm.runInContext("frame={contentWindow:{location:{origin:location.origin},SYNO:{API:nativeApi}}}", runtime);
  return { node, calls, commits, meta: () => liveMeta };
}

function batch({ modify = [], remove = [], similar = [group], hasNext = false } = {}) {
  return { ...next, has_next: hasNext, item: { modify, delete: remove, merge: [], move: [] }, similar };
}

async function run() {
  assert.ok(scripts.indexOf('local-index.js') < scripts.indexOf('diff-engine.js'));
  assert.ok(scripts.indexOf('diff-engine.js') < scripts.indexOf('probe.js'));
  const trusted = { complete: true, browseDiffCursor: cursor, indexRevision: 7 };
  const signedOut = harness({ meta: trusted, authenticated: false, request: () => { throw Error('Unexpected request'); } });
  await signedOut.node('increment').onclick();
  assert.equal(signedOut.calls.length, 0);
  assert.equal(signedOut.commits.length, 0);
  for (const modify of [[], [{ id: 2 }]]) {
    const remove = modify.length ? [1] : [];
    const h = harness({ meta: trusted, request: op => op.method === 'list' ? batch({ modify, remove }) : { list: [sample(2)] } });
    await h.node('increment').onclick();
    assert.deepEqual(h.calls.map(op => op.method), modify.length ? ['list', 'get'] : ['list']);
    if (modify.length) assert.deepEqual(h.calls[1].params.id, [2], 'Never hydrate similar members');
    assert.deepEqual(h.commits, [{ diff: ['personal', modify.length ? [sample(2)] : [], remove, cursor, next, 7] }]);
  }
  for (const response of [batch({ similar: [{ ...group, extra: [] }] }), { ...batch(), future: [{id:1}] }]) {
    const h = harness({ meta: trusted, request: () => response });
    await h.node('increment').onclick();
    assert.equal(h.calls.length, 1);
    assert.equal(h.commits.length, 0);
    assert.deepEqual(h.meta().browseDiffCursor, cursor);
  }
  const old = harness({ meta: { complete: false, indexRevision: 7 }, request: op => {
    if(op.method==='get_version')return cursor;
    return {list:op.params.offset===0?[sample(2)]:[]};
  } });
  await old.node('increment').onclick();
  assert.deepEqual(old.calls.map(op=>op.method),['get_version','list','list','get_version','get_version']);
  assert.deepEqual(old.commits[0].migration, ['personal',[],[],cursor,7,1]);

  const scan = harness({ meta: { complete: true }, request: op => {
    if (op.method === 'get_version') return cursor;
    return { list: op.params.offset === 0 ? [sample(2)] : [] };
  } });
  await scan.node('read').onclick();
  assert.deepEqual(scan.calls.map(op => op.method ?? 'begin'), ['list', 'get_version', 'begin', 'list', 'list', 'get_version']);
  assert.deepEqual(scan.commits[0].scan.map((v, i) => i === 1 ? v.map(p => p.id) : v), ['personal', [2], cursor, cursor]);

  const info = fs.readFileSync(path.join(ui, '../INFO'), 'utf8');
  const config = JSON.parse(fs.readFileSync(path.join(ui, 'config'), 'utf8'));
  assert.ok(info.includes('package="PhotoMapBeta"'));
  assert.ok(info.includes('version="1.0.1-0005"'));
  assert.ok(info.includes('maintainer="城芝士"'));
  assert.ok(html.includes('rel="manifest" href="manifest.webmanifest?v=1.0.1"'));
  assert.ok(html.includes('rel="apple-touch-icon"'));
  assert.ok(html.indexOf('id="brand-credit"') > html.indexOf('<aside hidden="" id="settings">'), 'Brand credit belongs inside settings');
  assert.ok(!/max-width:600px\)[^{]*\{[^}]*#connectionmode\s*\{\s*display:\s*none/i.test(html), 'Connection mode must remain visible on mobile');
  assert.ok(html.includes('ChiZMAP</em><span>芝士地图</span>'), 'English brand must be stacked above Chinese');
  assert.ok(info.includes('dsmappname="com.photomap.Beta"'));
  assert.equal(config['.url']['com.photomap.Beta'].url, '/webman/3rdparty/PhotoMapBeta/index.html');
  console.log('ChiZMAP smoke: script order, mixed/relationship-only batches, safety refusal, old index, bootstrap and package identity passed');
}
module.exports = run().catch(error => { console.error(error); process.exitCode = 1; });
