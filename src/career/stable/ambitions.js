import {PACE} from '../renown/levels.js';
// Stable Ambitions: the Long Term and Short Term Goals of Headquarters > Goals (Game Flow Bible v1.0 section 8,
// BNT_Goal_Catalog.md). One Long Term slot and one Short Term slot; the three Renown slots live in s.m6.renown.
// Pure engine: the career feeds it events (see stable/career.js) and settles the rewards it returns.
//  - Accept and drop between Series only. Only events after acceptance count, each once.
//  - Long Term Goals complete once per career; Short Term Goals may be taken again after completion.
//  - Rewards are a design decision of this build (the catalog leaves amounts to gameplay design):
//    Short Term 100 Gold + 1 Mastery Point, Long Term 400 Gold + 4 Mastery Points.
export const AMBITION_RULES = 'bnt-ambitions-v1';
// Renown Levels (2026-12-11): MP per Goal is tuned in Dev Tools > Progression (Long 1, Short 0).
export const REWARDS = Object.freeze({long: {gold: 400, mp: PACE.longGoalMp}, short: {gold: 100, mp: PACE.shortGoalMp}});

// need: how many qualifying events complete it. track: 'later' marks a Goal whose event is not measured yet.
const G = (id, slot, name, text, need, extra = {}) => Object.freeze({id, slot, name, text, need, ...extra});
export const AMBITIONS = Object.freeze([
  G('LT-001', 'long', 'A Champion’s Legacy', 'Win three Series.', 3, {story: 'One title is luck. Three is a dynasty in the making.'}),
  G('LT-002', 'long', 'Master of the Track', 'Win an Oval, Circuit and Rally race.', 3, {story: 'A true stable wins on every kind of ground.'}),
  G('LT-003', 'long', 'The Traveling Stable', 'Compete in four nations of Vaern.', 4, {story: 'Take the colors on the road and race wherever the crowds gather.'}),
  G('LT-004', 'long', 'Built for Greatness', 'Complete five permanent Stable facility upgrades.', 5, {story: 'Great racing is built in the yard long before race day.'}),
  G('LT-005', 'long', 'From Prospect to Champion', 'Complete three training assignments with a recruited driver and win a Series with that driver.', 4, {story: 'Find raw talent, shape it, and ride it to a title.'}),
  G('ST-001', 'short', 'A Place on the Podium', 'Finish a race in the top three.', 1, {story: 'Get a turnout onto the podium.'}),
  G('ST-002', 'short', 'First Across the Line', 'Win a race.', 1, {story: 'Nothing beats crossing the line first.'}),
  G('ST-003', 'short', 'Not a Scratch', 'Complete a race without new injury or damage to any turnout element.', 1, {story: 'Bring everyone home whole.', track: 'later'}),
  G('ST-004', 'short', 'Against the Odds', 'Finish ahead of a higher-rated opposing Racing Unit.', 1, {story: 'Beat a turnout the bookmakers favored.', track: 'later'}),
  G('ST-005', 'short', 'The Winning Edge', 'Complete a driver or draft beast training assignment.', 1, {story: 'Sharpen a driver or beast in the Training Grounds.'}),
  G('ST-006', 'short', 'Back in the Saddle', 'Return an injured driver or draft beast to racing condition.', 1, {story: 'Nurse a hurt member of the stable back to health.'}),
  G('ST-007', 'short', 'Better Than Before', 'Complete a chariot or equipment upgrade.', 1, {story: 'Improve a chariot or fit better equipment.'}),
  G('ST-008', 'short', 'New Blood', 'Recruit a new driver or draft beast.', 1, {story: 'Bring fresh talent into the stable.'}),
  G('ST-009', 'short', 'Unfamiliar Ground', 'Complete a race on a track not previously raced on by the Stable.', 1, {story: 'Race somewhere the stable has never been.'}),
  G('ST-010', 'short', 'Settling the Score', 'Finish ahead of a designated rival.', 1, {story: 'Beat your nemesis over a Series.'}),
]);
export const AMBITION_BY_ID = Object.freeze(Object.fromEntries(AMBITIONS.map(a => [a.id, a])));
export const tracked = d => d.track !== 'later';

export const initialAmbitions = () => ({version: 1, long: null, short: null, completed: [], seq: 0});
const int = v => Number.isSafeInteger(v) && v >= 0;
const slotOf = d => d.slot;

export function availability(a, id, {inSeries = false} = {}) {
  const d = AMBITION_BY_ID[id];
  if (!d) return {ok: false, reason: 'Unknown Goal.'};
  if (!tracked(d)) return {ok: false, reason: 'This Goal is tracked from a later update.'};
  if (a[slotOf(d)]?.id === id) return {ok: false, active: true, reason: 'This is your active Goal.'};
  if (d.slot === 'long' && a.completed.includes(id)) return {ok: false, done: true, reason: 'Already achieved this career.'};
  if (a[slotOf(d)]) return {ok: false, reason: `Your ${d.slot === 'long' ? 'Long' : 'Short'} Term slot is in use.`};
  if (inSeries) return {ok: false, reason: 'Accept Goals between Series.'};
  return {ok: true, reason: ''};
}
export function acceptAmbition(a, id, ctx = {}) {
  const c = availability(a, id, ctx);
  if (!c.ok) throw Error(c.reason);
  a[slotOf(AMBITION_BY_ID[id])] = {id, have: 0, since: a.seq, kinds: [], drivers: {}};
  return {id};
}
export function dropAmbition(a, id, {inSeries = false} = {}) {
  if (inSeries) throw Error('Drop Goals between Series.');
  const d = AMBITION_BY_ID[id];
  if (!d || a[d.slot]?.id !== id) throw Error('That Goal is not active.');
  a[d.slot] = null;
  return {id};
}
export const progressOf = slot => { const d = AMBITION_BY_ID[slot.id]; return {have: Math.min(slot.have, d.need), need: d.need}; };

// One event. Returns the completed Goals [{id, slot, name, gold, mp}]. Event kinds:
//  race {place, finished, type, firstTrack}  series {won, nationId, driverId}  facility  training {driverId, recruited}
//  recovered  upgrade  recruit  rival
export function ambitionEvent(a, e) {
  a.seq += 1;
  const done = [];
  for (const key of ['long', 'short']) {
    const slot = a[key];
    if (!slot) continue;
    if (step(slot, e)) {
      const d = AMBITION_BY_ID[slot.id], r = REWARDS[key];
      a[key] = null;
      if (!a.completed.includes(d.id)) a.completed.push(d.id);
      done.push({id: d.id, slot: key, name: d.name, gold: r.gold, mp: r.mp});
    }
  }
  return done;
}
function step(slot, e) {
  const d = AMBITION_BY_ID[slot.id], k = e.kind, add = (n = 1) => { slot.have += n; return slot.have >= d.need; };
  switch (d.id) {
    case 'LT-001': return k === 'series' && e.won && add();
    case 'LT-002': {
      if (k !== 'race' || !e.finished || e.place !== 1) return false;
      const kind = /rally/i.test(e.type) ? 'Rally' : /circuit/i.test(e.type) ? 'Circuit' : /oval/i.test(e.type) ? 'Oval' : null;
      if (!kind || slot.kinds.includes(kind)) return false;
      slot.kinds.push(kind); slot.have = slot.kinds.length; return slot.have >= d.need;
    }
    case 'LT-003': {
      if (k !== 'series' || !e.nationId || slot.kinds.includes(e.nationId)) return false;
      slot.kinds.push(e.nationId); slot.have = slot.kinds.length; return slot.have >= d.need;
    }
    case 'LT-004': return k === 'facility' && add();
    case 'LT-005': {
      if (k === 'training' && e.recruited && e.driverId) { slot.drivers[e.driverId] = (slot.drivers[e.driverId] ?? 0) + 1; }
      const best = Math.min(3, Math.max(0, ...Object.values(slot.drivers)));
      slot.have = best;
      if (k === 'series' && e.won && (slot.drivers[e.driverId] ?? 0) >= 3) { slot.have = d.need; return true; }
      return false;
    }
    case 'ST-001': return k === 'race' && e.finished && e.place <= 3 && add();
    case 'ST-002': return k === 'race' && e.finished && e.place === 1 && add();
    case 'ST-005': return k === 'training' && add();
    case 'ST-006': return k === 'recovered' && add();
    case 'ST-007': return k === 'upgrade' && add();
    case 'ST-008': return k === 'recruit' && add();
    case 'ST-009': return k === 'race' && e.finished && e.firstTrack && add();
    case 'ST-010': return k === 'rival' && add();
    default: return false;
  }
}
export function validateAmbitions(a) {
  const keys = o => Object.keys(o).sort().join();
  if (!a || keys(a) !== 'completed,long,seq,short,version' || a.version !== 1 || !int(a.seq) || !Array.isArray(a.completed)) throw Error('Unsupported Goals section');
  for (const key of ['long', 'short']) {
    const s = a[key];
    if (s === null) continue;
    const d = AMBITION_BY_ID[s?.id];
    if (!d || d.slot !== key || !int(s.have) || !Array.isArray(s.kinds) || typeof s.drivers !== 'object') throw Error('Invalid active Goal');
  }
  if (a.completed.some(id => !AMBITION_BY_ID[id])) throw Error('Invalid completed Goal');
  return a;
}
