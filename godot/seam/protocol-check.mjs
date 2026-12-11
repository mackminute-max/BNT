// A management-host stand-in using the shipped career viewer and publisher.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { fixtureE3 } from '../bnt/tests/m2-e-e3-helpers.js';
import { ChampionshipViewer } from '../bnt/src/career/championships/viewer.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const profile = join(project, '.local-user');
const port = process.argv[2] ?? '43741';
const origin = 'http://127.0.0.1:' + port;
const hostFile = fileURLToPath(new URL('./companion.mjs', import.meta.url));
const godot = join(project, 'runtime', 'Godot_v4.7.2-stable_win64_console.exe');
mkdirSync(profile, { recursive: true });
const runDir = mkdtempSync(join(profile, 'career-check-'));
const job = join(runDir, 'job.json');

function start(command, args) {
  const child = spawn(command, args, {
    cwd: project, windowsHide: true, env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile },
  });
  let output = '';
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', text => { output += text; });
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', code => resolve({ code, output }));
  });
  return { child, done, output: () => output };
}

async function startHost() {
  const host = start(process.execPath, [hostFile, '--no-godot', '--autoplay', '--host-port', port]);
  const deadline = Date.now() + 10000;
  while (!host.output().includes('management screens at')) {
    if (host.child.exitCode !== null || Date.now() >= deadline) {
      host.child.kill();
      throw Error(host.output() || 'Management host did not start.');
    }
    await sleep(30);
  }
  return host;
}

async function post(path, value) {
  const response = await fetch(origin + path, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(value), signal: AbortSignal.timeout(10000),
  });
  const json = await response.json();
  assert.equal(response.status, 200, JSON.stringify(json));
  return json;
}

async function drive(opened, seed, expected) {
  writeFileSync(job, JSON.stringify({ ...opened, seed }));
  const process = start(godot, ['--headless', '--path', project, '--script', 'res://race/career_check.gd', '--', job, expected]);
  const { code, output } = await process.done;
  console.log(output.trim());
  assert.equal(code, 0);
  if (expected === 'conflict') assert.match(output, /different official result/);
  else assert.match(output, new RegExp('CAREER RESULT [0-9a-f]{16} ' + expected));
}

const token = 'career-' + randomUUID();
const career = fixtureE3({ courses: [null], fieldSize: 4 });
career.start();
career.runner.ensure();
const viewer = new ChampionshipViewer(career.runner, career.store);
// Equivalent to the Stage 4 MessagePort read and the browser viewer's view cursor.
const packet = viewer.init(token);
packet.display = { arcade: { $staff: { grip: 0.05 } } };
const view = { tick: packet.frames.at(-1).tick, time: packet.frames.at(-1).time };

let host = await startHost();
try {
  const opened = await post('/race/open', { token, packet });
  assert.deepEqual(opened.config.packet, JSON.parse(JSON.stringify(packet)));
  assert.equal(opened.raceId, token);
  assert.equal(opened.recover, false);
  await drive(opened, 1001, 'new');
  const { result, delivered } = await post('/race/result', { session: opened.session });
  assert.equal(delivered, false);
  assert.equal(result.status, 'complete');
  const reply = viewer.execute({ binding: packet.binding, channel: token, action: 'arcade',
    id: token + '-arcade', view, outcome: result.outcome });
  assert.equal(reply.completion?.clearance?.cleared, true);
  career.runner.publish('protocol-career-check');
  const published = career.store.state.revision;
  career.reload();
  assert.equal(career.store.state.revision, published);
  assert.notEqual(career.x.phase, 'RACE_ACTIVE');
  assert.deepEqual(await post('/race/delivered', { session: opened.session, digest: result.digest }), { duplicate: false });

  host.child.kill();
  await host.done;
  host = await startHost();
  const reopened = await post('/race/open', { token, packet });
  assert.equal(reopened.recover, true);
  const recovered = await post('/race/result', { session: reopened.session });
  assert.equal(recovered.delivered, true);
  assert.equal(recovered.result.digest, result.digest);
  await drive(reopened, 1001, 'duplicate');
  await drive(reopened, 1002, 'conflict');
  assert.deepEqual(await post('/race/delivered', { session: reopened.session, digest: result.digest }), { duplicate: true });
  assert.equal((await post('/race/result', { session: reopened.session })).result.digest, result.digest);
  assert.equal(career.store.state.revision, published);
  console.log('PASS management read → Godot → protocol ledger → published career result, with restart checks');
} finally {
  host.child.kill();
  await host.done;
}

