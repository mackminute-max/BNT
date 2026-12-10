#!/usr/bin/env node
// Chrome-vs-Node parity check for the Godot race engine. Every fixture (fixtures.js) runs in
// Node (race-core.js alone, as the companion runs it) and in Chrome (the browser race view over
// the same core, drawing as it goes); the rules checkpoints must match exactly.
// The Node side also replays each fixture through the protocol (race-companion's session) and,
// for finished races, submits the result twice (duplicate) and once changed (conflict).
//   node scripts/godot/parity.mjs                 all fixtures, Chrome and Node
//   node scripts/godot/parity.mjs --node-only     Node only (no browser)
//   node scripts/godot/parity.mjs --only joust,arena
// Writes scripts/godot/fixtures/parity-report.json. Exit code 1 on any mismatch.
import { build } from 'esbuild';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { FIXTURES, resolveFixture } from './fixtures.js';
import { createHeadlessRace, createRaceSession } from '../../src/arcade/headless.js';
import { runScript, coreEngine, scriptMessage } from '../../src/arcade/race-script.js';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..');
const argv = process.argv.slice(2), nodeOnly = argv.includes('--node-only');
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const fixtures = FIXTURES.filter((f) => !only || only.includes(f.name));

export async function runNode(fx) {
  const race = createHeadlessRace({ raceId: 'parity-' + fx.name, config: fx.config, seed: fx.seed });
  race.core.start();
  return runScript(coreEngine(race.core), fx);
}
// the same race through the protocol, one input message per step (presses as running counts)
export async function runProtocol(fx) {
  const replies = [], s = createRaceSession({ submit: async () => ({ accepted: true }) });
  const send = async (m) => { const out = await s.handle(m); replies.push(...out); return out; };
  const raceId = 'parity-' + fx.name;
  await send({ t: 'hello', protocol: 'bnt-race', versions: [1] });
  const ready = (await send({ t: 'race', raceId, seed: fx.seed, config: fx.config }))[0];
  if (ready.t !== 'raceReady') throw Error('race refused: ' + JSON.stringify(ready));
  await send({ t: 'start', raceId });
  const acts = [...(fx.actions ?? [])].sort((a, b) => a.at - b.at), core = s.race.core, maxSteps = fx.maxSteps ?? 120 * 240;
  let seq = 0, counts = {}, result = null;
  const pauseAcks = [];
  while (core.step < maxSteps && !result) {
    while (acts.length && acts[0].at <= core.step) {
      const a = acts.shift();
      if (a.do === 'pause' || a.do === 'resume') {
        pauseAcks.push((await send({ t: 'pause', raceId, paused: a.do === 'pause' }))[0]);
        const m = scriptMessage(fx.script, core.step, counts);
        const fr = (await send({ t: 'input', raceId, seq: seq++, steps: 1, ...m }))[0]; // refused while paused: the step stays
        pauseAcks.at(-1).stepAfterInput = fr.step;
      } else for (const r of await send({ t: a.do, raceId })) if (r.t === 'result') result = r;
    }
    if (result || !(core.state === 'countdown' || core.state === 'race')) break;
    const m = scriptMessage(fx.script, core.step, counts); counts = m.presses;
    for (const r of await send({ t: 'input', raceId, seq: seq++, steps: 1, ...m })) if (r.t === 'result') result = r;
  }
  // a stale (repeated) input changes nothing
  const stale = (await send({ t: 'input', raceId, seq: 0, steps: 5, throttle: 1 }))[0];
  const sub = [];
  if (result?.status === 'complete') {
    sub.push((await send({ t: 'submit', raceId }))[0], (await send({ t: 'submit', raceId }))[0]);
    sub.push(await s.ledger.submit({ ...result, digest: 'changed' }));
  }
  const frames = replies.filter((r) => r.t === 'frame'), events = {};
  for (const f of frames) for (const e of f.events ?? []) events[e.type] = (events[e.type] ?? 0) + 1;
  return { steps: core.step, result, pauseAcks, stale: { step: stale.step, stale: stale.stale }, submits: sub, events, errors: replies.filter((r) => r.t === 'error') };
}

async function pageHtml() {
  const out = await build({ bundle: true, format: 'iife', platform: 'browser', target: 'es2020', write: false, legalComments: 'none', minify: true, entryPoints: [join(root, 'src/arcade/parity-entry.js')] });
  const js = out.outputFiles[0].text;
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body style="margin:0;background:#120c08"><script>' + js.replace(/<\/script/gi, '<\\/script') + '</script></body></html>';
}
async function runChrome(list) {
  const { chromium } = await import('playwright-core');
  const html = await pageHtml(), file = join(root, 'dist', 'arcade-parity.html');
  mkdirSync(join(root, 'dist'), { recursive: true }); writeFileSync(file, html);
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const res = {};
  try {
    for (const fx of list) {
      const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
      const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
      await page.goto('file://' + file);
      await page.waitForFunction(() => !!globalThis.__bntParity, null, { timeout: 60000 });
      const r = await page.evaluate((f) => globalThis.__bntParity(f), fx);
      res[fx.name] = { ...r, pageErrors: errs };
      await page.close();
    }
  } finally { await browser.close(); }
  return res;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const resolved = [];
  for (const f of fixtures) resolved.push((await resolveFixture(f)).fx);
  const report = { at: new Date().toISOString(), fixtures: {} };
  let bad = 0;
  const chrome = nodeOnly ? null : await runChrome(resolved);
  for (const fx of resolved) {
    const t0 = Date.now(), n = await runNode(fx), n2 = await runNode(fx), p = await runProtocol(fx);
    const row = { what: fx.what, steps: n.steps, state: n.last.state, status: n.result?.status ?? null, checkpoints: n.checkpoints.length, nodeMs: Date.now() - t0, log: n.log };
    row.deterministic = JSON.stringify(n.checkpoints) === JSON.stringify(n2.checkpoints);
    row.protocolSame = p.result ? p.result.outcome && n.result ? JSON.stringify(p.result.outcome) === JSON.stringify(n.result.outcome) : p.result.status === n.result?.status : n.result === null;
    row.protocol = { events: p.events, pauseAcks: p.pauseAcks, stale: p.stale, submits: p.submits, errors: p.errors };
    if (chrome) {
      const c = chrome[fx.name];
      const i = c.checkpoints.findIndex((d, k) => d !== n.checkpoints[k]);
      row.chrome = { same: i < 0 && c.checkpoints.length === n.checkpoints.length && JSON.stringify(c.result) === JSON.stringify(n.result), firstDiff: i, pageErrors: c.pageErrors };
      if (!row.chrome.same) row.chrome.lastNode = n.last, row.chrome.lastChrome = c.last;
    }
    const dup = p.submits.length ? p.submits[1]?.duplicate === true && p.submits[2]?.conflict === true && p.submits[0]?.submitted === true : true;
    const pauseOk = (p.pauseAcks ?? []).every((a) => a.changed) && n.log.filter((l) => l.do === 'pause').every((l) => !l.stepped);
    row.ok = row.deterministic && row.protocolSame && dup && pauseOk && !p.errors.length && (!chrome || row.chrome.same);
    if (!row.ok) bad++;
    report.fixtures[fx.name] = row;
    console.log((row.ok ? 'ok  ' : 'FAIL') + ' ' + fx.name.padEnd(13) + ' ' + String(n.steps).padStart(6) + ' steps  ' + (row.status ?? row.state).padEnd(10) + (chrome ? ' chrome ' + (row.chrome.same ? 'same' : 'DIFF at checkpoint ' + row.chrome.firstDiff) : '') + (row.deterministic ? '' : ' NOT DETERMINISTIC') + (row.protocolSame ? '' : ' PROTOCOL DIFF') + (dup ? '' : ' DUPLICATE CHECK FAILED') + (pauseOk ? '' : ' PAUSE CHECK FAILED'));
  }
  mkdirSync(join(here, 'fixtures'), { recursive: true });
  writeFileSync(join(here, 'fixtures', 'parity-report.json'), JSON.stringify(report, null, 1));
  process.exit(bad ? 1 : 0);
}
