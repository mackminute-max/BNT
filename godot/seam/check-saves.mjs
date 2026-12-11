import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const local = join(project, '.local-user');
mkdirSync(local, { recursive: true });
const profile = mkdtempSync(join(local, 'saves-check-'));
const saveDir = join(profile, 'saves');
const current = join(saveDir, 'management.json');
const origin = 'http://127.0.0.1:' + (process.argv[2] ?? '43744');
const edge = process.env.BNT_TEST_BROWSER ||
  join(process.env['ProgramFiles(x86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const children = [];
const connections = [];
const env = { ...process.env, APPDATA: profile, LOCALAPPDATA: profile, BNT_SAVE_DIR: saveDir };

function start(command, args) {
  const child = spawn(command, args, { cwd: project, env, windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'] });
  const done = new Promise(resolve => {
    child.once('error', resolve);
    child.once('close', resolve);
  });
  children.push({ child, done });
  return child;
}

async function until(check) {
  for (let attempt = 0; attempt < 200; attempt++) {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      if (attempt === 199) throw error;
    }
    await wait(100);
  }
  throw Error('The browser save check timed out.');
}

async function browser(name) {
  const directory = join(profile, name);
  start(edge, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--disable-sync', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
    '--remote-debugging-port=0', '--user-data-dir=' + directory,
    origin + '/save-stand-in']);
  const port = await until(() => readFileSync(join(directory, 'DevToolsActivePort'), 'utf8').split(/\s/)[0]);
  const tab = await until(async () => {
    const tabs = await fetch('http://127.0.0.1:' + port + '/json/list').then(r => r.json());
    return tabs.find(tab => tab.type === 'page' && tab.url.startsWith(origin));
  });
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  connections.push(socket);
  await once(socket, 'open');
  const pending = new Map();
  let sequence = 0;
  socket.addEventListener('message', ({ data }) => {
    const response = JSON.parse(data);
    pending.get(response.id)?.(response);
    pending.delete(response.id);
  });
  function call(method, params) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(Error('Browser did not answer ' + method));
      }, 8000);
      pending.set(id, result => { clearTimeout(timer); resolve(result); });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const { result, error } = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (error || result.exceptionDetails) throw Error(error?.message ?? result.exceptionDetails.exception?.description ??
      result.exceptionDetails.text);
    return result.result.value;
  }
  async function open() {
    await call('Page.navigate', { url: origin + '/' });
    await until(() => evaluate('!!window.__bntSeam && !!window.__BNT_PAD__'));
  }
  return { open, evaluate, close: () => call('Browser.close') };
}

const career = value => `new Promise((resolve, reject) => {
  const q = indexedDB.open('BNT-Test-Career', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('authority', {keyPath: 'id'});
  q.onerror = () => reject(q.error);
  q.onsuccess = () => {
    const db = q.result;
    const tx = db.transaction('authority', ${value === undefined ? "'readonly'" : "'readwrite'"});
    const store = tx.objectStore('authority');
    const op = ${value === undefined ? "store.get('career')" : `store.put({id:'career',generation:${value}})`};
    tx.oncomplete = () => { db.close(); resolve(op.result); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  };
})`;

try {
  start(process.execPath, ['seam/companion.mjs', '--host-port', new URL(origin).port]);
  await until(async () => (await fetch(origin + '/health')).ok);
  const old = await browser('existing-profile');
  assert.equal(await old.evaluate('location.origin'), origin);
  await old.evaluate(career(1));
  await old.open();
  const record = path => JSON.parse(readFileSync(path, 'utf8'));
  const generation = file => file.payload.databases.find(db => db.name === 'BNT-Test-Career').stores[0].rows[0][1].generation;
  assert.equal(generation(record(current)), 1, 'Existing IndexedDB career was adopted');
  assert.equal(await old.evaluate("JSON.parse(localStorage.getItem('bnt.audio.v1')).musicMuted"), true);
  for (let i = 2; i <= 5; i++) {
    await old.evaluate(career(i));
    await old.evaluate(`localStorage.setItem('bnt.audio.v1', '{"musicMuted":false}'); window.__bntSeam.flush()`);
  }
  assert.equal(generation(record(current)), 5);
  const backups = Array.from({ length: 3 }, (_, i) => join(saveDir, 'management.backup-' + (i + 1) + '.json'));
  assert.deepEqual(backups.map(path => generation(record(path))), [4, 3, 2]);
  assert.equal(existsSync(join(saveDir, 'management.backup-4.json')), false);

  const fresh = await browser('fresh-profile');
  await fresh.open();
  assert.equal((await fresh.evaluate(career())).generation, 5);
  assert.equal(await fresh.evaluate("JSON.parse(localStorage.getItem('bnt.audio.v1')).musicMuted"), false);
  await fresh.close().catch(() => {});
  await old.close().catch(() => {});

  writeFileSync(current, 'incomplete JSON');
  const recovery = await browser('recovery-profile');
  await recovery.open();
  assert.equal((await recovery.evaluate(career())).generation, 4);
  assert.equal(generation(record(current)), 4);
  assert.match(await recovery.evaluate('window.__bntSaveNotice'), /restored from a backup/);
  await recovery.close().catch(() => {});
  console.log('PASS browser adoption, atomic file writes, three backups, fresh restore, corrupt recovery and music preference');
} finally {
  for (const socket of connections) socket.close();
  for (const { child, done } of children.reverse()) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await done;
  }
}
