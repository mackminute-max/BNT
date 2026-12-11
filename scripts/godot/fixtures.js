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
  { name: 'cave-collapse', what: 'Set piece (protocol 1.2): the Ironhold prestige race brings the cavern roof down; rubble across the track, a lane clear, a grudge rival (Grudge Match)', seed: 3003,
    config: { kind: 'fixture', opts: { track: 'oval', laps: 3, format: 'Combat', autopilot: true, setPieces: true, prestige: true, grudge: 3, pick: { venue: 'N4', setting: 'cwild' } } },
    script: [{ from: 0, throttle: 1 }] },
  { name: 'fittings', what: 'Career race packet with Staff and Chariot Fittings hooks (x.m6.staff.race)', seed: 1001,
    config: { kind: 'career', packet: '$careerPacket', staff: { top: 0.04, grip: 0.05, dealt: 0.1, brake: 0.1, surge: 0.08, stability: 0.15, protection: 0.2, collision: 0.2, driverHit: 0.15, beastHit: 0.1, wearRate: 0.2, absorb: 6, repair: 5, itemStr: 0.2 } },
    autopilot: true, script: [{ from: 0, throttle: 1 }, { from: 700, throttle: 1, press: ['ramL', 'wpnR'], every: 113 }] },
];

// A career race packet from the championship test fixture (Node only: it builds a career), with the
// Staff and Fittings race channel as management sends it.
export async function careerPacket(staff = null) {
  const { fixtureE3 } = await import('../../tests/m2-e-e3-helpers.js');
  const { ChampionshipViewer } = await import('../../src/career/championships/viewer.js');
  const f = fixtureE3({ courses: [null], fieldSize: 4 }); f.start(); f.runner.ensure();
  const v = new ChampionshipViewer(f.runner, f.store), p = v.init('arcade-viewer');
  if (staff) p.display = { ...(p.display ?? {}), arcade: { ...(p.display?.arcade ?? {}), $staff: staff } };
  return { packet: p, viewer: v, career: f };
}
// the fixture with its career packet filled in (for the page and the headless engine alike)
export async function resolveFixture(fx) {
  if (fx.config.kind !== 'career') return { fx, career: null };
  const c = await careerPacket(fx.config.staff);
  return { fx: { ...fx, config: { kind: 'career', packet: c.packet, autopilot: fx.autopilot } }, career: c };
}
