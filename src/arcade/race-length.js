// Race length brackets (Mack 2026-12-10): a race is aimed at a total race time, not a lap time.
// Short, Medium, Long and Epic; a Series draws many Short races and few Epic ones (weight). Any
// track can make any bracket by its lap count: circuits run at most 8 laps, short circuits and ovals
// as many as the time needs (an Epic race on a short circuit can be 20 laps or more).
// target: the race time aimed for, in seconds of lap estimate (tracks.js lapEstimate).
export const RACE_LENGTHS = Object.freeze({
  short: Object.freeze({ id: 'short', label: 'Short', target: 100, weight: 4 }),
  medium: Object.freeze({ id: 'medium', label: 'Medium', target: 180, weight: 3 }),
  long: Object.freeze({ id: 'long', label: 'Long', target: 270, weight: 2 }),
  epic: Object.freeze({ id: 'epic', label: 'Epic', target: 400, weight: 1 }),
});
export const RACE_LENGTH_IDS = Object.freeze(Object.keys(RACE_LENGTHS));
export const CIRCUIT_MAX_LAPS = 8, SHORT_MAX_LAPS = 40;
// laps for a lap of `lap` seconds in a bracket; `circuit` caps it at 8
export function lapsForLength(lap, length = 'short', circuit = false) {
  const t = (RACE_LENGTHS[length] ?? RACE_LENGTHS.short).target, cap = circuit ? CIRCUIT_MAX_LAPS : SHORT_MAX_LAPS;
  return Math.max(1, Math.min(cap, Math.round(t / Math.max(1, lap))));
}
// can this track make the bracket's time (within 15%) without passing its lap cap?
export const fitsLength = (lap, length, circuit) => lapsForLength(lap, length, circuit) * lap >= (RACE_LENGTHS[length] ?? RACE_LENGTHS.short).target * 0.85;
// a bracket drawn by weight from a number in [0, 1)
export function lengthFromRoll(u) {
  const total = RACE_LENGTH_IDS.reduce((t, id) => t + RACE_LENGTHS[id].weight, 0);
  let x = u * total;
  for (const id of RACE_LENGTH_IDS) { x -= RACE_LENGTHS[id].weight; if (x < 0) return id; }
  return 'short';
}
