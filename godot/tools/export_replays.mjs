// Records each parity fixture as the exact protocol messages a client sends, plus the result the
// Node engine gives, so Godot can replay the lines through the companion and compare.
//   node tools/export_replays.mjs
// replays/<name>.jsonl    one client message per line
// replays/<name>.expected.json   {raceId, status, outcome, digest, steps, submits}
import { mkdirSync, writeFileSync } from 'node:fs';
import { FIXTURES, resolveFixture } from '../bnt/scripts/godot/fixtures.js';
import { createRaceSession } from '../bnt/src/arcade/headless.js';
import { scriptMessage } from '../bnt/src/arcade/race-script.js';

const out = new URL('../replays/', import.meta.url);
mkdirSync(out, { recursive: true });

for (const base of FIXTURES) {
  const { fx } = await resolveFixture(base);
  const lines = [], s = createRaceSession({ submit: async () => ({ accepted: true }) });
  const raceId = 'parity-' + fx.name;
  let result = null;
  const send = async message => {
    lines.push(JSON.stringify(message));
    const replies = await s.handle(message);
    for (const r of replies) {
      if (r.t === 'error') throw Error(fx.name + ': ' + JSON.stringify(r));
      if (r.t === 'result') result = r;
    }
    return replies;
  };
  await send({ t: 'hello', protocol: 'bnt-race', versions: [1] });
  await send({ t: 'race', raceId, seed: fx.seed, config: fx.config });
  await send({ t: 'start', raceId });
  const acts = [...(fx.actions ?? [])].sort((a, b) => a.at - b.at), core = s.race.core;
  const maxSteps = fx.maxSteps ?? 120 * 240;
  let seq = 0, counts = {};
  while (core.step < maxSteps && !result) {
    while (acts.length && acts[0].at <= core.step) {
      const a = acts.shift();
      if (a.do === 'pause' || a.do === 'resume') {
        await send({ t: 'pause', raceId, paused: a.do === 'pause' });
        await send({ t: 'input', raceId, seq: seq++, steps: 1, ...scriptMessage(fx.script, core.step, counts) });
      } else await send({ t: a.do, raceId });
    }
    if (result || !(core.state === 'countdown' || core.state === 'race')) break;
    const m = scriptMessage(fx.script, core.step, counts); counts = m.presses;
    await send({ t: 'input', raceId, seq: seq++, steps: 1, ...m });
  }
  let submits = [];
  if (result?.status === 'complete') {
    submits = [(await send({ t: 'submit', raceId }))[0], (await send({ t: 'submit', raceId }))[0]];
  }
  const long = lines.filter(l => Buffer.byteLength(l) > 65536).length;
  writeFileSync(new URL(fx.name + '.jsonl', out), lines.join('\n') + '\n');
  writeFileSync(new URL(fx.name + '.expected.json', out), JSON.stringify({
    raceId, status: result?.status ?? null, outcome: result?.outcome ?? null,
    digest: result?.digest ?? null, steps: core.step, submits,
  }, null, 1));
  console.log(fx.name.padEnd(13), String(core.step).padStart(6), 'steps', result?.status ?? core.state,
    result?.digest ?? '', long ? 'LINES OVER 64K: ' + long : '');
}
