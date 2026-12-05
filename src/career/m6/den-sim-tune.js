// Dev Tools (item 46, Gambling Den page): the simulation that runs the Den's spectator races.
// Built on the old sim tuning tool's ranges (src/config/config.js rules). A changed value goes into
// each new spectator race's setup as a configuration override, so the race records and replays
// with the numbers it was run on. Unchanged values add nothing, so untuned setups stay identical.
import {tuneGroup, activeTune} from '../../config/tuning.js';
import {defaults, rules, tuningDefaults} from '../../config/config.js';

const CONFIG_KEYS = [
  ['grip', 'Track grip (x)'], ['speedReference', 'Speed reference (m/s)'], ['accelerationReference', 'Acceleration reference'], ['accelerationLimit', 'Acceleration limit'],
  ['brakingReference', 'Braking reference'], ['lateralReference', 'Cornering reference'], ['bottleneck', 'Weakest-beast bottleneck weight'], ['mismatchWeight', 'Beast mismatch weight'],
  ['attributeStrength', 'How much ratings matter'], ['cornerRisk', 'Corner risk'], ['cornerSpeedLoss', 'Corner speed loss'], ['clearSpeed', 'Clear-track speed'],
  ['packCatchup', 'Pack catch-up per tile behind'], ['packCatchupMax', 'Pack catch-up cap'], ['packDeadzone', 'Pack catch-up dead zone (tiles)'],
  ['draftBonus', 'Slipstream bonus'], ['draftTiles', 'Slipstream reach (tiles)'], ['formSpread', 'Race-day form spread'],
];
const TUNING_KEYS = [
  ['crowdSensitivity', 'Crowd effect', 1], ['impairment', 'Injury impairment', 1], ['paceConserve', 'Pace when conserving', 1], ['paceMaintain', 'Pace when maintaining', 1],
  ['pacePush', 'Pace when pushing', 1], ['paceSprint', 'Pace when sprinting', 1], ['safeCornerFraction', 'Safe corner fraction', 1],
];
const SIM = {...Object.fromEntries(CONFIG_KEYS.map(([k]) => [k, defaults[k]])), tuning: Object.fromEntries(TUNING_KEYS.map(([k]) => [k, tuningDefaults[k]]))};
tuneGroup('den', 'sim', 'Spectator race simulation', SIM, [
  ...CONFIG_KEYS.map(([k, label]) => { const [lo, hi] = rules[k]; return [k, label, lo, Math.min(hi, Math.max(defaults[k] * 4, lo + 1)), (Math.min(hi, Math.max(defaults[k] * 4, lo + 1)) - lo) / 200]; }),
  ...TUNING_KEYS.map(([k, label, hi]) => ['tuning.' + k, label, 0, hi, 0.01]),
]);
const changed = (id) => Object.hasOwn(activeTune(), 'den.sim.' + id);
// The configuration overrides a new spectator race uses (empty without a tune).
export function denSimOverrides() {
  const out = {};
  for (const [k] of CONFIG_KEYS) if (changed(k)) out[k] = SIM[k];
  const tuning = Object.fromEntries(TUNING_KEYS.map(([k]) => k).filter((k) => changed('tuning.' + k)).map((k) => [k, SIM.tuning[k]]));
  if (Object.keys(tuning).length) out.tuning = tuning;
  return out;
}
