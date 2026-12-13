// Serves the bundled Stage 4 page and delivers results from the protocol ledger to its race host.
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validRaceId } from '../bnt/src/arcade/protocol.js';
import { createHeadlessRace } from '../bnt/src/arcade/headless.js';
import { createSaveStore, saveDirectory, SAVE_LIMIT } from './save-store.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const autoplay = process.argv.includes('--autoplay');
const started = Date.now();
const portArg = process.argv.indexOf('--host-port');
const port = portArg < 0 ? 43740 : Number(process.argv[portArg + 1]);
const origin = 'http://127.0.0.1:' + port;
const hostHeader = new URL(origin).host;
const directory = saveDirectory();
const resultDir = process.env.BNT_RESULT_DIR || join(directory, 'results');
const legacyResults = join(project, '.local-user', autoplay ? 'test-results' : 'results');
const saves = createSaveStore(directory);
const hostId = randomUUID();
if (process.connected) process.on('disconnect', () => process.exit());
const log = (...parts) => console.log(((Date.now() - started) / 1000).toFixed(2) + 's', ...parts);

function buildPage() {
  const management = readFileSync(new URL('./web/management.html', import.meta.url), 'utf8');
  const viewer = readFileSync(new URL('./proxy-viewer.html', import.meta.url), 'utf8');
  const marker = 'globalThis.__BNT_ARCADE_VIEWER_HTML__=';
  const assignment = management.indexOf(marker);
  const start = assignment + marker.length;
  if (assignment < 0 || management[start] !== '"') throw Error('No Arcade viewer slot in the management page.');
  let end = start + 1;
  while (end < management.length && management[end] !== '"') end += management[end] === '\\' ? 2 : 1;
  const page = management.slice(0, start) + JSON.stringify(viewer).replaceAll('<', '\\u003c') + management.slice(end + 1);
  return Buffer.from(page.replace(/<head[^>]*>/i, '$&<script src="/seam.js"></script>'));
}

const page = buildPage();
const bootstrap = '<!doctype html><html lang="en"><meta charset="utf-8"><title>Blood and Thunder</title>' +
  '<body style="background:#1c120b;color:#edc681;font:24px Georgia">Opening the stable…' +
  '<script src="/save-bridge.js"></script><script src="/seam.js" data-bootstrap></script></body></html>';
const scripts = new Map(['seam.js', 'save-bridge.js'].map(name =>
  ['/' + name, readFileSync(new URL('./' + name, import.meta.url))]));
let active;
let den;

function readRecord(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

function resultFor(race) {
  const name = race.id + '.json';
  const record = readRecord(join(resultDir, name)) ??
    (!process.env.BNT_RESULT_DIR ? readRecord(join(legacyResults, name)) : null);
  if (!record) return null;
  if (record.protocol !== 'bnt-race' || record.version !== 1 || record.t !== 'result' ||
      record.raceId !== race.id || record.status !== 'complete' || !record.outcome ||
      !/^[0-9a-f]{16}$/.test(record.digest)) throw Error('The race ledger entry is invalid.');
  return record;
}

function begin({ token, packet, cfg, spectator }) {
  if (spectator) {
    const { packet, seed, maxTime, follow } = spectator;
    if (!packet?.setup || !packet?.frames?.length || !Number.isInteger(seed) || seed <= 0 ||
        seed > 0xffffffff || !Number.isFinite(maxTime) || maxTime <= 0 || typeof follow !== 'string') {
      throw Error('The Gambling Den race packet is incomplete.');
    }
    const raceId = 'den-' + randomUUID();
    const config = { kind: 'career', packet, spectator: true, maxTime };
    if (Buffer.byteLength(JSON.stringify({ t: 'race', raceId, seed, config })) > 65536) {
      throw Error('The Gambling Den race packet exceeds the v1 line limit.');
    }
    const session = randomUUID();
    // Protocol positions are rounded for rendering. The cashier compares exact
    // prices, so read unrounded distances at the presented step from the same core.
    const { core, take } = createHeadlessRace({ raceId, seed, config });
    core.start();
    den = { session, core, take };
    return { session, raceId, seed, follow, config, needsCareer: false, ledger: '' };
  }
  if (!cfg && (!validRaceId(token) || !/^[\w.-]+$/.test(token) || !packet?.frames?.length)) {
    throw Error('The management race packet or race token is missing.');
  }
  const kind = cfg ? 'arcadeMode' : 'career';
  const config = cfg ? { kind, cfg } : { kind, packet };
  if (autoplay && kind === 'career') config.autopilot = true;
  const raceId = cfg ? 'arcade-' + randomUUID() : token;
  const practice = ['honors', 'combat'].includes(packet?.setup?.practice);
  // The Stage 4 read packet can include a data URL containing an entire portrait.
  // Keep the race packet intact whenever it fits and drop only that unused image if needed.
  const bytes = () => Buffer.byteLength(JSON.stringify({ t: 'race', raceId, seed: 0, config }));
  if (bytes() > 65536 && typeof packet?.display?.driverPortrait === 'string') {
    config.packet = { ...packet, display: { ...packet.display, driverPortrait: null } };
  }
  if (bytes() > 65536) throw Error('The management race packet exceeds the v1 line limit.');
  const needsCareer = kind === 'career' && !practice;
  active = { session: randomUUID(), id: raceId, needsCareer };
  const existing = needsCareer && resultFor(active);
  return { session: active.session, raceId, config, ledger: needsCareer ? resultDir : '', needsCareer,
    recover: Boolean(existing) };
}

async function jsonBody(request, limit = 20e6) {
  let size = 0;
  const parts = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw Error('The management request is too large.');
    parts.push(chunk);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

const server = createServer(async (request, response) => {
  const json = (value, code = 200) => response.writeHead(code, {
    'Content-Type': 'application/json', 'Cache-Control': 'no-store',
  }).end(JSON.stringify(value));
  try {
    if (request.headers.host !== hostHeader) return response.writeHead(404).end();
    if (request.method === 'GET') {
      if (request.url === '/health') return json({ hostId, pid: process.pid });
      if (request.url === '/save') return json(saves.load());
      if (scripts.has(request.url)) {
        response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' })
          .end(scripts.get(request.url));
        return;
      }
      if (request.url === '/' || request.url.startsWith('/?reload=') || request.url === '/management') {
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
          .end(request.url === '/management' ? page : bootstrap);
        return;
      }
    }
    if (request.method !== 'POST' || request.headers.origin !== origin) {
      response.writeHead(404).end();
      return;
    }
    if (request.url === '/save') return json(saves.write(await jsonBody(request, SAVE_LIMIT)));
    const data = await jsonBody(request);
    if (request.url === '/race/open') return json(begin(data));
    if (request.url === '/shell') return json({});
    if (request.url === '/race/den-close') {
      if (den?.session === data.session) den = null;
      return json({});
    }
    if (request.url === '/race/den-cursor') {
      if (!den || den.session !== data.session) return json({ error: 'The Den race has closed.' }, 409);
      const { core } = den;
      const { step } = data;
      if (!Number.isSafeInteger(step) || step < core.step) return json({ error: 'Invalid Den race step.' }, 400);
      while (core.step < step && ['countdown', 'race'].includes(core.state)) core.stepOnce();
      den.take();
      if (core.step !== step) return json({ error: 'The Den race step is unavailable.' }, 409);
      return json({ step, lapLength: core.LAP, racers: core.racers.map(({ id, s, finishTime }) => ({ id, s, finishTime })) });
    }
    if (!active || active.session !== data.session || !active.needsCareer) {
      return json({ error: 'The management race session has closed.' }, 409);
    }
    const result = resultFor(active);
    if (!result) return json({});
    const receiptPath = join(resultDir, active.id + '.career-ack');
    const receipt = readRecord(receiptPath) ?? (!process.env.BNT_RESULT_DIR ?
      readRecord(join(legacyResults, active.id + '.career-ack')) : null);
    if (request.url === '/race/result') {
      return json({ result, delivered: receipt?.digest === result.digest });
    }
    if (request.url === '/race/delivered' && data.digest === result.digest) {
      const duplicate = receipt?.digest === result.digest;
      if (!duplicate) {
        mkdirSync(resultDir, { recursive: true });
        writeFileSync(receiptPath + '.tmp', JSON.stringify({ digest: result.digest }));
        renameSync(receiptPath + '.tmp', receiptPath);
        log('official result saved by management', active.id, result.digest);
      }
      return json({ duplicate });
    }
    json({ error: 'Unknown management request.' }, 404);
  } catch (error) {
    log('management request failed:', error.message);
    if (!response.headersSent) json({ error: error.message }, 400);
  }
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'The Godot management host is already running.' : error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  log('management screens at', origin);
});

