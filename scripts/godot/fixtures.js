// Race fixtures for the Godot race engine: each is a seed, a race config (protocol 'race' config)
// and a script of player inputs by rules step (src/arcade/race-script.js). parity.mjs runs them in
// Chrome and in Node and compares; tests/arcade-headless.test.js runs them in Node.
// autopilot: the AI drives the player's turnout and the script adds the presses, so a race
// reaches its finish without a hand-made steering line.
export const FIXTURES = [
  { name: 'oval-finish', what: 'Honors oval to the flag', seed: 101,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 1, format: 'Pure', autopilot: true, pick: { format: 'Pure', difficulty: 'easy' } } },
    script: [{ from: 0, throttle: 1 }, { from: 900, throttle: 1, whip: true }, { from: 1300, throttle: 1 }] },
  { name: 'rally-finish', what: 'Combat rally (open course) to the finish', seed: 202,
    config: { kind: 'fixture', opts: { track: 'technical-rally', format: 'Combat', autopilot: true } },
    script: [{ from: 0, throttle: 1 }] },
  { name: 'contacts', what: 'Combat short oval: rams and weapon swings every second or so', seed: 303,
    config: { kind: 'fixture', opts: { track: 'short-oval', laps: 1, format: 'Combat', autopilot: true, pick: { weapon: 'mace' } } },
    script: [{ from: 0, throttle: 1 }, { from: 700, throttle: 1, press: ['ramL'], every: 97 }, { from: 701, throttle: 1, press: ['ramR'], every: 89 }, { from: 702, throttle: 1, press: ['wpnL', 'wpnR'], every: 61 }] },
  { name: 'abilities', what: 'Ability, ability cycle, item and Strategy ladder presses', seed: 404,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 1, format: 'Combat', autopilot: true, pick: { ability: 'savage', item: 'potion' } } },
    script: [{ from: 0, throttle: 1 }, { from: 600, throttle: 1, press: ['abCycle'] }, { from: 700, throttle: 1, press: ['ability'] }, { from: 900, throttle: 1, press: ['stratUp'] }, { from: 1500, throttle: 1, press: ['stratDown'] }, { from: 1800, throttle: 1, press: ['item'] }, { from: 1801, throttle: 1 }] },
  { name: 'combat-lance', what: 'Combat lance held low on each side in turn, with braking into the bends (protocol 1.1 lance hold and pedals)', seed: 454,
    config: { kind: 'fixture', opts: { track: 'short-oval', laps: 1, format: 'Combat', autopilot: true, pick: { weapon: 'lance' } } },
    script: [{ from: 0, throttle: 1 }, { from: 600, throttle: 1, holdL: true }, { from: 1100, throttle: 1 }, { from: 1300, throttle: 1, holdR: true }, { from: 1900, throttle: 1, brake: 1 }, { from: 2000, throttle: 1, holdL: true, press: ['wpnL'], every: 150 }] },
  { name: 'pause', what: 'Pause mid-race: steps are refused while paused, then the race resumes', seed: 505,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 1, format: 'Combat', autopilot: true } },
    script: [{ from: 0, throttle: 1 }], actions: [{ at: 1000, do: 'pause' }, { at: 1000, do: 'resume' }, { at: 2400, do: 'pause' }, { at: 2400, do: 'resume' }] },
  { name: 'withdrawal', what: 'The player leaves mid-race: no result goes to the career', seed: 606,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 1, format: 'Combat', autopilot: true } },
    script: [{ from: 0, throttle: 1 }], actions: [{ at: 1500, do: 'withdraw' }] },
  { name: 'joust', what: 'Joust: lance held down for the meetings', seed: 707,
    config: { kind: 'fixture', opts: { track: 'joust', format: 'Combat', autopilot: true } },
    script: [{ from: 0, throttle: 1 }, { from: 600, throttle: 1, holdR: true }], maxSteps: 120 * 200 },
  { name: 'arena', what: 'Arena death match (The Ring)', seed: 808,
    config: { kind: 'fixture', opts: { track: 'arena-ring', format: 'Combat', autopilot: true } },
    script: [{ from: 0, throttle: 1 }, { from: 600, throttle: 1, press: ['ramL'], every: 120 }] },
  { name: 'practice', what: 'Combat Practice, ended from the pause menu', seed: 909,
    config: { kind: 'fixture', opts: { track: 'practice', practice: 'combat', format: 'Combat', autopilot: true } },
    script: [{ from: 0, throttle: 1 }], actions: [{ at: 4000, do: 'endPractice' }] },
  { name: 'crossroads', what: 'Combat on The Labyrinth run in reverse: cross traffic at the level crossroads (track rebuild 2026-12-10)', seed: 1101,
    config: { kind: 'fixture', opts: { track: 'C10', reverse: true, laps: 1, format: 'Combat', autopilot: true } },
    script: [{ from: 0, throttle: 1 }, { from: 800, throttle: 1, press: ['wpnL', 'wpnR'], every: 140 }] },
  { name: 'incidents', what: 'Race incidents (protocol 1.2) on worn turnouts: an animal and a spectator struck, a load falls, a wheel comes off, a wreck', seed: 2008,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 2, format: 'Combat', autopilot: true, incidents: true, meters: { wear: 70, strain: 70, fatigue: 70 } } },
    script: [{ from: 0, throttle: 1 }] },
  { name: 'incident-wheel', what: "Race incidents (protocol 1.2): the player's wheel wobbles and comes off on a worn chariot, then limps on", seed: 2015,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 2, format: 'Combat', autopilot: true, incidents: true, meters: { wear: 70, strain: 70, fatigue: 70 } } },
    script: [{ from: 0, throttle: 1 }, { from: 3000, throttle: 1, press: ['stratUp'], every: 400 }] },
  { name: 'supplies', what: 'Race supplies wave 1 (protocol 1.3): worn turnouts carry incident answers; cures, a ward, a scattered hazard, braced hits', seed: 2008,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 2, format: 'Combat', autopilot: true, incidents: true, meters: { wear: 70, strain: 70, fatigue: 70 }, supply: ['grease', 'calming', 'salts', 'horn', 'charm', 'draught'] } },
    script: [{ from: 0, throttle: 1 }, { from: 1300, throttle: 1, press: ['item'] }] },
  { name: 'circumstances', what: 'Race circumstances (plan M5): Crosswind + Packed Grandstand + Rivalry Meeting + Cold Morning on a Combat race with a grudge rival; same weather nudges for the whole field', seed: 2021,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 2, format: 'Combat', autopilot: true, grudge: 3, weather: 'Clear', circumstances: ['EV-CIR-003', 'EV-CIR-007', 'EV-CIR-009', 'EV-CIR-010'] } },
    script: [{ from: 0, throttle: 1 }] },
  { name: 'cave-collapse', what: 'Set piece (protocol 1.2): the Ironhold prestige race brings the cavern roof down; rubble across the track, a lane clear, a grudge rival (Grudge Match)', seed: 3003,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 3, format: 'Combat', autopilot: true, setPieces: true, prestige: true, grudge: 3, pick: { venue: 'N4', setting: 'cwild' } } },
    script: [{ from: 0, throttle: 1 }] },
  { name: 'fittings', what: 'Career race packet with Staff and Chariot Fittings hooks (x.m6.staff.race)', seed: 1001,
    config: { kind: 'career', packet: '$careerPacket', staff: { top: 0.04, grip: 0.05, dealt: 0.1, brake: 0.1, surge: 0.08, stability: 0.15, protection: 0.2, collision: 0.2, driverHit: 0.15, beastHit: 0.1, wearRate: 0.2, absorb: 6, repair: 5, itemStr: 0.2 } },
    autopilot: true, script: [{ from: 0, throttle: 1 }, { from: 700, throttle: 1, press: ['ramL', 'wpnR'], every: 113 }] },
  { name: 'rival-shadow', what: 'Career race packet with every rival on a Thunder Crown Combat shadow package (plan S1, x.m6.shadow)', seed: 1201,
    config: { kind: 'career', packet: '$careerPacket', shadow: { mods: { 'race.beast.topSpeed.pct': 0.06, 'race.chariot.topSpeed.pct': 0.04, 'race.beast.accel.pct': 0.07, 'race.beast.handling.pct': 0.05, 'race.damageDealt.pct': 0.2, 'race.damageTaken.pct': -0.14 }, staff: { top: 0.07, accel: 0.08, grip: 0.07, dealt: 0.16, taken: 0.12, protection: 0.14, contact: 0.12 } } },
    autopilot: true, script: [{ from: 0, throttle: 1 }, { from: 700, throttle: 1, press: ['ramL', 'wpnR'], every: 131 }] },
  // plan B1: the bookmaker's sample races (every turnout on the AI, the player's at a lower pace, capped) and a
  // Gambling Den spectator race (the packet's first slot raced as a rival; the camera follows another turnout)
  { name: 'bookmaker-sample', what: 'A bookmaker sample race: every turnout on the AI, the player\'s at 0.97 pace, incidents on, cut at 150 s', seed: 4101,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 2, format: 'Combat', allAi: true, playerPace: 0.97, maxTime: 150, incidents: true } },
    script: [{ from: 0, throttle: 1, whip: true }] },
  { name: 'den-spectator', what: 'A Gambling Den spectator race on the arcade engine (rivals with shadow packages; inputs ignored; camera on the second turnout)', seed: 4202,
    config: { kind: 'den', packet: '$denPacket', follow: 1 },
    script: [{ from: 0, throttle: 1, press: ['ramL', 'wpnR', 'ability', 'item'], every: 97 }] },
];

// A Gambling Den event's arcade packet, built from a fresh career (Node only)
export async function denPacket() {
  const { fixture } = await import('../e5-d/m4/fixture.mjs'), { createM6 } = await import('../../src/career/m6/current.js'), { denRacePacket } = await import('../../src/career/m6/arcade-packet.js');
  const f = fixture('veteran', 'den-parity'), s = createM6(f.store.state, { version: 1, nationality: 'N1', ancestry: 'A01', sex: 'female', startingNation: 'N1' });
  return denRacePacket(s.m6.gambling.den.events[0]);
}
// A career race packet from the championship test fixture (Node only: it builds a career), with the
// Staff and Fittings race channel as management sends it.
export async function careerPacket(staff = null, shadow = null) {
  const { fixtureE3 } = await import('../../tests/m2-e-e3-helpers.js');
  const { ChampionshipViewer } = await import('../../src/career/championships/viewer.js');
  const f = fixtureE3({ courses: [null], fieldSize: 4 }); f.start(); f.runner.ensure();
  const v = new ChampionshipViewer(f.runner, f.store), p = v.init('arcade-viewer');
  if (staff) p.display = { ...(p.display ?? {}), arcade: { ...(p.display?.arcade ?? {}), $staff: staff } };
  // a rival shadow package (career/m6/rival-shadow.js) on every rival, as management/career-race/host.js sends it
  if (shadow) { const a = { ...(p.display?.arcade ?? {}) }; for (const e of p.setup.entrants) if (e.ru.id !== p.setup.playerId) a[e.ru.id] = { ...(a[e.ru.id] ?? {}), shadow }; p.display = { ...(p.display ?? {}), arcade: a }; }
  return { packet: p, viewer: v, career: f };
}
// the fixture with its career packet filled in (for the page and the headless engine alike)
export async function resolveFixture(fx) {
  if (fx.config.kind === 'den') { const packet = await denPacket(); return { fx: { ...fx, config: { kind: 'career', packet, spectator: true, maxTime: 600, follow: packet.setup.entrants[fx.config.follow ?? 0].ru.id } }, career: null }; }
  if (fx.config.kind !== 'career') return { fx, career: null };
  const c = await careerPacket(fx.config.staff, fx.config.shadow);
  return { fx: { ...fx, config: { kind: 'career', packet: c.packet, autopilot: fx.autopilot } }, career: c };
}
