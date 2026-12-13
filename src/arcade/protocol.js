// The race protocol between Godot (the client: draws the race, reads the pad) and the Node
// companion (the race authority: runs race-core.js). Newline-delimited JSON, one message per line,
// each with a type t. Versioned: the hello names the versions each side speaks and the companion
// picks the highest both know. Full description: docs/godot-race-protocol.md.
export const PROTOCOL = 'bnt-race';
export const PROTOCOL_VERSION = 1;
export const SUPPORTED_VERSIONS = [1];
// 1.1 (additive, so a v1 client simply ignores the new fields): racer brake/throttle, weapon swing
// phase and timing, lance hold time, the finish order in frames and the result
// 1.2 (additive again): race incidents and track hazards (incidents.js), debris kinds, set pieces
// (R2), the incident log in the result; stratUp/stratDown presses are accepted and ignored (F3)
// 1.3 (additive): race supplies, wave 1 (consumables.js): frame racers[].supply {kind, left} and
// itemUsed, the item event's cured/restored/scattered/ward fields, item.refused, item.end,
// incident.warded, hazard.scatter, incident outcome "cured" and "warded", the result's supplies log
// 1.4 (additive): Surge (pending item 22c): the whip is one press for a 2 s boost; frame racers[] gain
// surge, surgeMax, boostLeft, surgeRefill and a 'surge' event fires once per press
export const PROTOCOL_MINOR = 4;
export const MAX_LINE = 65536; // a line longer than this is refused (track snapshots go out, never in)

// client -> companion
export const CLIENT_TYPES = ['hello', 'race', 'start', 'input', 'pause', 'withdraw', 'endPractice', 'submit', 'snapshot', 'bye'];
// companion -> client
export const SERVER_TYPES = ['welcome', 'raceReady', 'frame', 'pauseAck', 'result', 'resultAck', 'snapshot', 'error'];

// presses are running counts, so a lost or repeated packet never loses or doubles a press
export const PRESS_KEYS = ['ramL', 'ramR', 'wpnL', 'wpnR', 'ability', 'item', 'abCycle', 'stratUp', 'stratDown'];
const PRESS_TO_INPUT = { ramL: 'ramLeft', ramR: 'ramRight', wpnL: 'wpnLeft', wpnR: 'wpnRight', ability: 'ability', item: 'item', abCycle: 'abCycle', stratUp: 'stratUp', stratDown: 'stratDown' };
export const MAX_STEPS_PER_INPUT = 120; // one second of rules at most per message

const num = (v, a, b, d = 0) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
export function protocolError(code, message, extra = {}) { return { t: 'error', code, message, ...extra }; }

export function negotiate(hello) {
  if (!hello || hello.t !== 'hello' || hello.protocol !== PROTOCOL) return null;
  const theirs = Array.isArray(hello.versions) ? hello.versions : [hello.version];
  const both = SUPPORTED_VERSIONS.filter((v) => theirs.includes(v));
  return both.length ? Math.max(...both) : null;
}
// the player's controls for one input message: held axes and buttons, plus new presses since the
// last counts seen
export function readControls(msg, lastPresses = {}) {
  const c = {
    steer: num(msg.steer, -1, 1), throttle: num(msg.throttle, 0, 1), brake: num(msg.brake, 0, 1),
    whip: !!msg.whip, holdL: !!msg.holdL, holdR: !!msg.holdR,
  };
  c.lance = c.holdL || c.holdR;
  const presses = {}, counts = { ...lastPresses };
  for (const k of PRESS_KEYS) {
    const n = Math.floor(num(msg.presses?.[k], 0, Number.MAX_SAFE_INTEGER, counts[k] ?? 0));
    presses[PRESS_TO_INPUT[k]] = n > (counts[k] ?? 0);
    if (n > (counts[k] ?? 0)) counts[k] = n;
  }
  return { controls: c, presses, counts };
}
// a race identity is the career's race token (or the client's own id for Arcade Mode); kept short
// and plain so it can key a ledger and a file name
export const validRaceId = (id) => typeof id === 'string' && /^[A-Za-z0-9._:-]{1,96}$/.test(id);
