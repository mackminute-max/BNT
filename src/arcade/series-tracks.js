// What a Series race is run on (Mack 2026-12-10): the track, which way round, and the race length.
// Each is drawn from the race's own stable seed, so the same race always gets the same answer.
// - Track: as before, an even chance of the event's own course or one of the 15 short circuits.
// - Length: Short, Medium, Long or Epic, many Short races and few Epic ones (race-length.js).
// - Direction: an even chance of running the course in reverse.
// The track and the lap count are picked together: a circuit runs at most 8 laps, so a race too long
// for the event's own circuit goes to a short circuit instead, which runs as many laps as it needs.
import {pickSeriesTrack,pickShortTrack} from './short-tracks.js';
import {arcadeCircuit} from './circuits.js';
import {buildPath,shapeFromSetup,lapEstimate} from './tracks.js';
import {RACE_LENGTHS,lengthFromRoll,fitsLength} from './race-length.js';

const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const LAP = new Map();
// the lap estimate of a course id (cached)
export function lapOf(id) {
  if (!LAP.has(id)) { let lap = null; try { lap = lapEstimate(buildPath(shapeFromSetup({ course: id, surfaces: {} }))); } catch { lap = null; } LAP.set(id, lap); }
  return LAP.get(id);
}
// the event's own course as an arcade id: 'C01'..'C12' from a sim circuit, an oval preset id, or null
export function ownCourseId(event) {
  const c = event?.course, id = typeof c === 'string' ? c : c?.id;
  if (typeof id === 'string' && (arcadeCircuit(id) || /oval$/.test(id))) return id;
  const g = /^geometry\.c(\d+)$/i.exec(event?.geometryId ?? '');
  return g ? 'C' + g[1].padStart(2, '0') : null;
}
// {id, name, desc} of the track (id null: the event's own course), reverse, length
export function pickSeriesRace(seed, ownId = null) {
  const length = lengthFromRoll(hash(seed + ':length') / 4294967296), reverse = hash(seed + ':reverse') % 2 === 1;
  let t = pickSeriesTrack(seed);
  if (!t && ownId && arcadeCircuit(ownId)) { const lap = lapOf(ownId); if (lap && !fitsLength(lap, length, true)) t = pickShortTrack(seed + ':' + length); }
  return { ...(t ?? { id: null }), reverse, length, lengthLabel: RACE_LENGTHS[length].label };
}
