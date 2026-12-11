#!/usr/bin/env node
// Rival shadow package check (plan S1, decision D1): headless arcade races on the career fixture
// packet (4 turnouts, the player's turnout driven by the same AI as the rivals), comparing the
// player's win rate and mean place with and without investment on each side.
//   node scripts/balance/rival-shadow-check.mjs [--tier crownfire] [--seeds 12] [--format Pure|Combat] [--uneven]
// By default every turnout gets the player's ratings, so only the packages differ.
// Fair share in a field of 4 is 25% wins, mean place 2.5.
import { careerPacket } from '../godot/fixtures.js';
import { createHeadlessRace } from '../../src/arcade/headless.js';
import { runScript, coreEngine } from '../../src/arcade/race-script.js';
import { shadowPackage } from '../../src/career/m6/rival-shadow.js';

const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const tier = arg('--tier', 'crownfire'), seeds = Number(arg('--seeds', 12)), format = arg('--format', null);
const { packet: base } = await careerPacket();
if (format) base.setup.format = format;
// even field: every rival gets a copy of the player's ratings, so only the packages differ (--uneven keeps the fixture's own)
if (!argv.includes('--uneven')) { const pr = base.setup.entrants.find((e) => e.ru.id === base.setup.playerId).ru; for (const e of base.setup.entrants) if (e.ru.id !== base.setup.playerId) e.ru = { ...structuredClone(pr), id: e.ru.id }; }
const playerId = base.setup.playerId, rivals = base.setup.entrants.map((e) => e.ru.id).filter((id) => id !== playerId);
// the player who invests about what the tier expects: a signature-sized package (a Speed or Handling build)
const invested = (focus) => shadowPackage({ tier, difficulty: 'hard', focus, kind: 'signature' });
const maxed = { mods: { 'race.beast.topSpeed.pct': 0.12, 'race.chariot.topSpeed.pct': 0.08, 'race.beast.accel.pct': 0.15, 'race.beast.handling.pct': 0.15, 'race.chariot.handling.pct': 0.1 }, staff: { top: 0.15, accel: 0.15, grip: 0.2 } };
function packetFor(player, rivalDifficulty) {
  const p = structuredClone(base), a = { ...(p.display?.arcade ?? {}) };
  if (player) { a.$mods = player.mods; a.$staff = player.staff; }
  if (rivalDifficulty) rivals.forEach((id, i) => {
    const focus = ['speed', 'handling', 'combat', 'endurance'][i % 4], s = shadowPackage({ tier, difficulty: rivalDifficulty, focus, kind: i === 0 ? 'signature' : 'local' });
    a[id] = { ...(a[id] ?? {}), shadow: { mods: s.mods, staff: s.staff } };
  });
  p.display = { ...(p.display ?? {}), arcade: a };
  return p;
}
const SCENARIOS = [
  ['nobody invested (old game)', null, null],
  ['player at tier, rivals none', invested('speed'), null],
  ['player at tier, rivals Easy', invested('speed'), 'easy'],
  ['player at tier, rivals Hard', invested('speed'), 'hard'],
  ['player at tier, rivals Champion', invested('speed'), 'champion'],
  ['player maxed out, rivals Hard', maxed, 'hard'],
  ['player maxed out, rivals Champion', maxed, 'champion'],
];
console.log(`tier ${tier}, ${seeds} seeds, format ${base.setup.format}, field ${base.setup.entrants.length}`);
for (const [label, player, diff] of SCENARIOS) {
  let wins = 0, places = 0, done = 0;
  for (let k = 0; k < seeds; k++) {
    const race = createHeadlessRace({ raceId: 'shadow-' + k, config: { kind: 'career', packet: packetFor(player, diff), autopilot: true }, seed: 5000 + k * 17 });
    race.core.start();
    runScript(coreEngine(race.core), { script: [{ from: 0, throttle: 1 }], maxSteps: 120 * 400 });
    const order = race.core.result?.order ?? [], place = order.findIndex((r) => r.id === playerId) + 1;
    if (!place) continue;
    done++; places += place; if (place === 1 && order[0].finished) wins++;
  }
  console.log(`${label.padEnd(36)} wins ${String(Math.round((100 * wins) / Math.max(1, done))).padStart(3)}%  mean place ${(places / Math.max(1, done)).toFixed(2)}  (${done} races)`);
}
