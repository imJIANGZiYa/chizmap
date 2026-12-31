const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function run(file, context) {
  context.window = context;
  vm.runInNewContext(readFileSync(join(__dirname, '..', 'ui', file), 'utf8'), context);
}

async function testDatabase() {
  const opens = [];
  const context = {
    indexedDB: {
      open(name) {
        const request = {};
        opens.push({ name, request });
        return request;
      }
    },
    IDBKeyRange: { only: key => key }
  };
  run('local-index.js', context);
  const db = context.PhotoIndexDB;
  await assert.rejects(db.getMeta('personal'), /等待确认/);
  assert.equal(opens.length, 0);

  db.setAccount('10-1');
  const oldRead = db.getMeta('personal');
  const oldRejection = assert.rejects(oldRead, /会话已变化/);
  db.setAccount(null);
  db.setAccount('20-2');
  const newRead = db.getMeta('personal');
  let oldClosed = false;
  opens[0].request.result = {
    close() { oldClosed = true; },
    transaction() { assert.fail('The stale account opened a transaction'); }
  };
  opens[0].request.onsuccess();
  await oldRejection;
  assert.equal(oldClosed, true);

  let abortedTransaction = false;
  let newClosed = false;
  const pending = {};
  opens[1].request.result = {
    close() { newClosed = true; },
    transaction(store, mode) {
      assert.equal(store, 'meta');
      assert.equal(mode, 'readonly');
      const listeners = new Map();
      return {
        addEventListener(event, fn) { listeners.set(event, fn); },
        objectStore() { return { get() { return pending; } }; },
        abort() {
          abortedTransaction = true;
          pending.error = Error('aborted');
          pending.onerror();
          listeners.get('abort')();
        }
      };
    }
  };
  opens[1].request.onsuccess();
  await new Promise(resolve => setImmediate(resolve));

  const aborted = assert.rejects(newRead, /aborted/);
  db.setAccount(null);
  await aborted;
  assert.equal(abortedTransaction, true);
  assert.equal(newClosed, true);

  db.setAccount('10-1');
  const returnedRead = db.getMeta('shared');
  const failure = assert.rejects(returnedRead, /test stop/);
  opens[2].request.error = Error('test stop');
  opens[2].request.onerror();
  await failure;
  assert.deepEqual(opens.map(({ name }) => name), [
    'whatsomap-index-account-10-1',
    'whatsomap-index-account-20-2',
    'whatsomap-index-account-10-1'
  ]);
}

async function testSession() {
  const nodes = new Map();
  const events = new Map();
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, { textContent: '', addEventListener() {} });
    return nodes.get(id);
  };
  let owner = null;
  let identity = { uid: 10, id: 1 };
  let renderCount = 0;
  let requestCount = 0;
  const photosFrame = { document: {} };
  const context = {
    $, generation: 1, frame: {}, space: () => 'personal', init() {},
    setInterval() {}, setTimeout, clearTimeout,
    document: { hidden: false, addEventListener(type, fn) { events.set(type, fn); } },
    addEventListener() {}, log() {}, errorCode: () => '未知',
    win: () => photosFrame,
    photosRequest: () => async (api, method) => {
      requestCount++;
      if (api === 'SYNO.Foto.UserInfo') {
        assert.equal(method, 'me');
        return identity;
      }
      assert.equal(owner, null, 'Keep the database locked while verifying Photos permissions');
      return { list: [] };
    },
    PhotoIndexDB: {
      accountKey: () => owner,
      setAccount(key) { owner = key; }
    },
    refreshPhotoMap() {
      assert.ok(owner);
      renderCount++;
    },
    lockPhotoIndex() { owner = null; context.photoAuthenticated = false; }
  };
  run('experience.js', context);

  await context.checkPhotoSession();
  assert.equal(owner, '10-1');
  assert.equal(renderCount, 1);
  await context.checkPhotoSession('poll');
  assert.equal(renderCount, 1);
  assert.equal(owner, '10-1');

  context.document.hidden = true;
  events.get('visibilitychange')();
  assert.equal(owner, null);
  assert.equal(context.photoAuthenticated, false);
  context.document.hidden = false;
  identity = { uid: 20, id: 2 };
  await context.checkPhotoSession('resume');
  assert.equal(owner, '20-2');
  assert.equal(renderCount, 2);

  identity = { uid: 20, id: '2' };
  await context.checkPhotoSession('poll');
  assert.equal(owner, null);
  assert.equal(renderCount, 2);
  const failedRequests = requestCount;
  await context.checkPhotoSession('frame');
  await context.checkPhotoSession('resume');
  await context.checkPhotoSession('poll');
  assert.equal(requestCount, failedRequests, 'A failed account check must not restart on frame navigation');

  let resolveIdentity;
  identity = new Promise(resolve => { resolveIdentity = resolve; });
  const stale = context.checkPhotoSession('manual');
  context.document.hidden = true;
  events.get('visibilitychange')();
  resolveIdentity({ uid: 20, id: 2 });
  await stale;
  assert.equal(owner, null);
  assert.equal(renderCount, 2);
}

test('Account databases stay separate and reject stale operations', testDatabase);
test('Photo data unlocks only after current account and permissions are verified', testSession);
