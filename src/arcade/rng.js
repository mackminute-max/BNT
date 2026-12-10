// Seeded random numbers for the race rules. A race given the same seed, field, track and
// inputs plays out the same in the browser and in the headless engine (Node, for Godot).
// mulberry32: small, fast, and plenty for gameplay rolls. State is one 32-bit integer.
export function makeRng(seed = 1) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.state = () => s;
  next.restore = (v) => { s = v >>> 0; };
  next.calls = 0;
  return next;
}
// a fresh seed when none is given (the browser game: each race different, but the seed is kept
// with the result so it can be replayed)
export const freshSeed = () => (Math.floor(Math.random() * 4294967296) >>> 0) || 1;
// a second, independent stream from the same seed (radio lines and other words that must not
// change the rolls the race itself makes)
export const subSeed = (seed, salt) => (Math.imul((seed >>> 0) ^ 0x9e3779b9, 2654435761) ^ Math.imul(salt, 2246822519)) >>> 0 || 1;
