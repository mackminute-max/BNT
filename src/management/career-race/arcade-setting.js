// Which arcade setting a Series race is run in (Mack 2026-12-05, pending item 6).
// Every nation has a wilderness, a rural and an urban course. Two nations have a second set:
//  - Ironhold (N4): about half its races run under the mountain in the caverns (cwild, crural,
//    curban); the rest on the mountainside.
//  - Sundaran (N5): prestige races run at the racing palace and its grandstands (pwild, prural,
//    purban): every race of a high-tier Series (Bannerfall and up), special events, and the
//    Championship finale of any Series past the opening cup. Other Sundaran races use the general sets.
// The pick is fixed by the Series and race number, so a race never changes setting on a retry.
// An event that names its own setting keeps it.
import {BONUS_TIERS} from '../../career/m4/catalog.js';

export const BASE_SETTINGS = ['wild', 'rural', 'urban'];
export const IRONHOLD = 'N4', SUNDARAN = 'N5';
const hashOf = t => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };

export function prestigeRace(x) {
  const c = x?.m6?.competition, n = c?.events?.length ?? x?.offer?.value?.events?.length ?? 0, i = (x?.raceIndex ?? 0) + 1;
  const intro = x?.m6?.type === 'intro' || c?.type === 'intro';
  if (c?.special) return true;
  if ((BONUS_TIERS[x?.economicContextId] ?? 0) >= 3) return true;
  return !intro && n > 1 && i === n;
}

export function arcadeSetting(x, event, nationId) {
  if (typeof event?.setting === 'string' && event.setting) return event.setting;
  const key = String(x?.id) + ':' + (x?.raceIndex ?? 0), base = BASE_SETTINGS[hashOf(key) % 3];
  if (nationId === IRONHOLD) return hashOf('caverns:' + key) % 2 ? 'c' + base : base;
  if (nationId === SUNDARAN && prestigeRace(x)) return 'p' + base;
  return base;
}
