import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createSaveStore } from './save-store.mjs';

const local = fileURLToPath(new URL('../.local-user/', import.meta.url));
mkdirSync(local, { recursive: true });
const directory = mkdtempSync(join(local, 'save-stand-in-'));
const store = createSaveStore(directory);
const primary = join(directory, 'management.json');
const bridge = readFileSync(new URL('./save-bridge.js', import.meta.url), 'utf8');
const fixture = String.raw`
const localStorage = Object.create({
  getItem(key) { return this[key] ?? null; },
  setItem(key, value) { this[key] = String(value); },
  removeItem(key) { delete this[key]; },
});
const window = {};
const records = new Map();
function request(action) {
  const reply = {};
  queueMicrotask(() => {
    reply.result = action(reply);
    reply.onsuccess();
  });
  return reply;
}
function open(name, version) {
  return request(reply => {
    const upgrade = !records.has(name);
    if (upgrade) records.set(name, { version: version ?? 1, stores: new Map() });
    const { version: actualVersion, stores } = records.get(name);
    function objectStore(name) {
      const { rows, indexes, keyPath, autoIncrement } = stores.get(name);
      return {
        keyPath, autoIncrement,
        indexNames: [...indexes.keys()],
        index: name => indexes.get(name),
        createIndex: (name, keyPath, options) => indexes.set(name, { keyPath, ...options }),
        put: (value, key = value[keyPath]) => rows.set(key, value),
        getAll: () => request(() => [...rows.values()]),
        getAllKeys: () => request(() => [...rows.keys()]),
      };
    }
    const db = {
      version: actualVersion, objectStoreNames: [...stores.keys()], close() {},
      transaction: () => ({ objectStore }),
      createObjectStore(name, options) {
        stores.set(name, { ...options, rows: new Map(), indexes: new Map() });
        return objectStore(name);
      },
    };
    if (upgrade && reply.onupgradeneeded) {
      reply.result = db;
      reply.onupgradeneeded();
    }
    return db;
  });
}
const indexedDB = {
  databases: async () => [...records].map(([name, db]) => ({ name, version: db.version })),
  open,
  deleteDatabase: name => request(() => records.delete(name)),
};
async function fetch(path, options) {
  if (path !== '/save') throw Error('Unexpected request ' + path);
  return { ok: true, json: async () => JSON.parse(endpoint(options?.body)) };
}
const career = generation => {
  if (!records.size) records.set('BNT-M6-slots-v1', { version: 1, stores: new Map([
    ['slots', { keyPath: 'id', autoIncrement: false, indexes: new Map(),
      rows: new Map([['slot-test', { id: 'slot-test', database: 'BNT-M6-slot-test' }]]) }],
  ]) });
  if (!records.has('BNT-M6-slot-test')) records.set('BNT-M6-slot-test', { version: 1, stores: new Map([
    ['authority', { keyPath: null, autoIncrement: false, indexes: new Map(), rows: new Map() }],
  ]) });
  records.get('BNT-M6-slot-test').stores.get('authority').rows.set('head', { generation });
};
const generation = () => records.get('BNT-M6-slot-test').stores.get('authority').rows.get('head').generation;
`;

function profile() {
  const context = {
    AbortSignal, TextEncoder, crypto: webcrypto, queueMicrotask,
    endpoint: body => JSON.stringify(body === undefined ? store.load() : store.write(JSON.parse(body))),
  };
  runInNewContext(fixture + bridge, context);
  return code => runInNewContext(code, context);
}

const old = profile();
old(`career(1); localStorage.setItem('bnt.career.save.v1', 'legacy-browser-save')`);
await old('window.__bntDesktopSave.boot()');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const generation = path => read(path).payload.databases.find(db => db.name === 'BNT-M6-slot-test')
  .stores[0].rows[0][1].generation;
assert.equal(generation(primary), 1);
assert.deepEqual(read(primary).payload.local, [['bnt.career.save.v1', 'legacy-browser-save']]);

for (let i = 2; i <= 5; i++) {
  await old(`career(${i}); localStorage.setItem('bnt.audio.v1', '{"musicMuted":false}');
    window.__bntDesktopSave.flush()`);
}
assert.equal(generation(primary), 5);
const backups = Array.from({ length: 3 }, (_, i) => join(directory, 'management.backup-' + (i + 1) + '.json'));
assert.deepEqual(backups.map(generation), [4, 3, 2]);
assert.equal(existsSync(join(directory, 'management.backup-4.json')), false);
const fresh = profile();
await fresh('window.__bntDesktopSave.boot()');
assert.equal(fresh('generation()'), 5);
assert.equal(fresh("records.get('BNT-M6-slots-v1').stores.get('slots').rows.get('slot-test').id"), 'slot-test');
assert.equal(fresh("JSON.parse(localStorage.getItem('bnt.audio.v1')).musicMuted"), false);

writeFileSync(primary, 'interrupted save');
const recovery = profile();
assert.match(await recovery('window.__bntDesktopSave.boot()'), /restored from a backup/);
assert.equal(recovery('generation()'), 4);
assert.equal(generation(primary), 4);
assert.ok(readdirSync(directory).some(name => name.startsWith('management.corrupt-')));

await fresh('career(6); window.__bntDesktopSave.boot()');
assert.equal(generation(primary), 6, 'A WebView with newer local progress keeps its career');
assert.equal(generation(backups[0]), 4, 'The previous file is retained as a backup');
assert.ok(readdirSync(directory).every(name => !name.endsWith('.tmp')));
console.log('PASS save bridge stand-in: adoption, atomic writes, backup rotation, restore, corruption recovery and saved audio');
