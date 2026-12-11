// Which circumstances a Series race has (plan M5): fixed by the Series and race number, so a retry or
// a reload shows the same ones. Used by the race host (sent to the race) and the Race Day ledger notice.
import {pickCircumstances, circumstanceName, circumstanceNote} from '../../arcade/circumstances.js';
import {arcadeSetting} from './arcade-setting.js';

export function raceCircumstances(x, event, nationId) {
  const ev = x?.offer?.value?.schedule?.[x?.raceIndex ?? 0] ?? {}, names = x?.m6?.names ?? {};
  const rival = (x?.entrants ?? []).some(e => e.id !== x.playerId && !e.player && (names[e.id]?.grudge ?? 0) > 0);
  return pickCircumstances(String(x?.id) + ':' + (x?.raceIndex ?? 0), {weather: ev.weather, nationId, setting: arcadeSetting(x, event, nationId), format: ev.format, rival});
}
export function circumstanceNotice(x) {
  const c = x?.m6?.competition, event = c?.events?.[x?.raceIndex ?? 0], nationId = c?.nationId ?? event?.nationId ?? x?.m6?.nationId ?? null;
  return raceCircumstances(x, event, nationId).map(id => ({id, name: circumstanceName(id), note: circumstanceNote(id)}));
}
