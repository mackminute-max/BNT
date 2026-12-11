import {meterText} from '../meters.js';
// Shared pieces for the Stable facility ledgers (Game Flow Bible v1.0 GF-002, Stable Facility Completion
// Specifications 1.0): rows for owned people and assets with their separate fitness, availability and Turnout
// association, a segmented capacity gauge, the generic Turnout picture and the Turnout's gear. Presentation only.
import {esc, stamp, art, kv, picture} from '../town/common.js';
import {recruitIdentity} from '../../presentation/content/m3-bc.js';
import {componentEligibility, activeTeam, teamReadiness} from '../headquarters/active-team.js';
import {GEAR} from '../../career/gear.js';
import {gearOf} from '../../career/m6/gear-state.js';
export {esc, stamp, art, kv, picture};

export const KIND = {drivers: 'personnel', beasts: 'beasts', chariots: 'chariots', staff: 'specialists'};
export const PIC = {personnel: 'driver', beasts: 'beast', chariots: 'chariot', specialists: 'staff'};
const REG = {personnel: 'personnel', beasts: 'beasts', chariots: 'chariots'};
export const WEAPON_ART = {mace: 'wg-mace', sword: 'wg-sword', lance: 'wg-lance', javelin: 'wg-javelin', crossbow: 'wg-crossbow'};
// Consumable art (Stage 1): the four race supplies, with the old glyphs as a fallback when no art is embedded.
const SUPPLY_FILE = {potion: 'Healing_Potion', salve: 'Animal_Salve', stimulant: 'Stimulant', repair: 'Repair_Kit',
  calming: 'Calming_Draught', grease: 'Axle_Grease', salts: 'Smelling_Salts', draught: 'Endurance_Draught', harness: 'Harness_Oil', horn: 'Warding_Horn', straps: 'Bracing_Straps', charm: 'Ward_Charm'};
export const supplyImg = (id, cls = 'hq-thumb') => { const src = globalThis.__BNT_MEDIA__?.art?.['BNT_ART_Consumable_' + SUPPLY_FILE[id]]; return src ? `<img class="${cls}" src="${src}" alt="">` : `<span class="${cls} tw-glyph" aria-hidden="true">${SUPPLY_ICON[id] ?? ''}</span>`; };
export const SUPPLY_ICON = {potion: '&#9877;', salve: '&#10047;', stimulant: '&#9889;', repair: '&#9874;',
  // wave-1 race supplies (glyphs until Mack's art: BNT_ART_Consumable_<Name_With_Underscores>)
  calming: '&#9729;', grease: '&#9881;', salts: '&#9832;', draught: '&#9749;', harness: '&#10070;', horn: '&#9835;', straps: '&#9939;', charm: '&#10022;'};
export const WEAPON_CLASS = {mace: 'Blunt melee weapon', sword: 'Bladed melee weapon', lance: 'Polearm', javelin: 'Thrown weapon', crossbow: 'Ranged weapon'};

export const turnoutName = s => `${s.career.name} Turnout`;
export const turnoutImg = (cls = 'hq-thumb') => `<img class="${cls}" src="${art('turnout')}" alt="">`;

// Segmented capacity: one cell per place, filled for each one used.
export function capacity(label, owned, cap) {
  if (cap == null) return kv(label, String(owned));
  const cells = Array.from({length: Math.max(cap, owned)}, (_, i) => `<i class="${i < owned ? 'st-on' : ''}${i >= cap ? ' st-over' : ''}"></i>`).join('');
  return `<div class="st-cap"><div class="hq-kv"><span>${esc(label)}</span><b>${owned} / ${cap}${owned >= cap ? ' · <span class="hq-cond">Full</span>' : ''}</b></div><div class="st-seg" role="img" aria-label="${owned} of ${cap} places used">${cells}</div></div>`;
}

// The Turnout as the career holds it: the selection (which may be incomplete) and the assembled record.
export function turnout(c) {
  const {s} = c, t = (() => { try { return activeTeam(s, c.pres); } catch { return {driverId: null, beastIds: [null, null], chariotId: null}; } })();
  let ready = {eligible: false, reasons: []};
  try { ready = teamReadiness(s, t); } catch (e) { ready = {eligible: false, reasons: [e.message]}; }
  const parts = [t.driverId, ...t.beastIds, t.chariotId];
  const exists = parts.some(Boolean) || !!c.v.assignment;
  const complete = parts.every(Boolean);
  const committed = !!c.v.active;
  const state = !exists ? 'none' : !complete ? 'Incomplete' : ready.eligible ? 'Ready' : 'Not Ready';
  return {team: t, ready, exists, complete, committed, state, name: turnoutName(s), members: parts.filter(Boolean)};
}
export const readinessTag = t => `<span class="st-tag st-${t.state === 'Ready' ? 'ready' : t.state === 'Incomplete' ? 'incomplete' : 'notready'}">${esc(t.state)}</span>${t.committed ? '<span class="st-tag st-committed">Committed</span>' : ''}`;

// One owned person or asset with its separate statuses (Bible: fitness, availability and assignment are independent).
export function assetRow(c, kind, a) {
  const {s} = c, id = recruitIdentity(a, c.pres, s), team = c.team();
  let elig = {eligible: true, reasons: []};
  if (REG[kind]) { try { elig = componentEligibility(s, kind, a.id); } catch (e) { elig = {eligible: false, reasons: [e.message]}; } }
  const injured = a.injury && a.injury !== 'Healthy';
  const damaged = kind === 'chariots' && ((a.integrity ?? 100) < 100 || (a.wear ?? 0) > 0 || a.status !== 'Functional');
  const fit = kind === 'chariots' ? !damaged && a.status === 'Functional' : !injured;
  const assigned = team.includes(a.id);
  const contract = c.v.registries?.contracts?.[a.references?.contract?.[0]] ?? null;
  return {id: a.id, a, kind, name: id.name, ident: id, sub: kind === 'personnel' ? (id.ancestry ?? 'Driver') : kind === 'beasts' ? (id.cosmeticSpecies ?? 'Draft beast') : kind === 'specialists' ? (a.role ?? 'Staff') : (a.economics?.tier ? a.economics.tier + ' chariot' : 'Chariot'),
    fit, injured, damaged, assigned, available: elig.eligible, reasons: [...new Set(elig.reasons)], contract, attrs: a.attributes ?? {}};
}
export const rowsOf = (c, kind) => Object.values(c.v.registries?.[kind] ?? {}).map(a => assetRow(c, kind, a));
export const fitness = x => x.kind === 'chariots' ? (x.a.status !== 'Functional' ? x.a.status : x.damaged ? 'Damaged' : 'Raceworthy') : x.injured ? `${x.a.injury} injury` : 'Fit';
export const statusLine = x => [fitness(x), x.assigned ? 'In the Turnout' : 'Unassigned', !x.available && !x.assigned ? 'Unavailable' : ''].filter(Boolean).join(' · ');
export const plainReasons = rs => rs.map(r => r.replace(/Native engine component disable threshold reached/i, 'Too badly hurt or damaged to race').replace(/Racing Unit/g, 'Turnout')).join('; ');

// Condition block shared by Beast, Driver and Chariot profiles: health and wear separate from availability.
export function conditionBlock(x) {
  const a = x.a;
  return `<h3>Condition</h3>${a.condition != null ? kv('Condition', `${Math.round(a.condition)} / 100`) : ''}${a.strain != null ? kv('Nerve', meterText(a.strain)) : a.fatigue != null ? kv('Endurance', meterText(a.fatigue)) : ''}
    ${a.integrity != null ? kv('Integrity', `${Math.round(a.integrity)} / 100`) : ''}${a.wear != null ? kv('Wear', meterText(a.wear)) : ''}
    ${kv(x.kind === 'chariots' ? 'State' : 'Fitness', x.fit ? `<span class="hq-ok">${esc(fitness(x))}</span>` : `<span class="hq-neg">${esc(fitness(x))}</span>`)}
    ${kv('Racing availability', x.available ? 'Available' : `<span class="hq-cond">Unavailable</span>`)}${!x.available && x.reasons.length ? `<p class="hq-reason">${esc(plainReasons(x.reasons))}</p>` : ''}`;
}

// What the Turnout carries: chariot fittings (Market equipment) and the stable's carried weapon and race supply.
import {fittingsOf, itemsOn, fittingView} from '../../career/m6/fittings.js';
export function gearLines(c, chariotId) {
  const {s} = c, r = c.v.registries ?? {}, g = gearOf(s), ch = r.chariots?.[chariotId];
  const fits = [...(ch?.references?.equipment ?? []).map(id => r.equipment?.[id]?.name), ...(fittingsOf(s) && chariotId ? itemsOn(s, chariotId).map(id => fittingView(s, id).name) : [])].filter(Boolean);
  const supply = GEAR[g.equipped.item];
  return {fittings: fits, weapon: GEAR[g.equipped.weapon]?.name ?? 'Flail-mace',
    item: supply ? `${supply.name} (${g.items[g.equipped.item] ?? 0} in store)` : 'None carried',
    itemPurpose: supply?.answers ?? supply?.text};
}

// Derived Turnout performance (the race model's own numbers). 0-100 values are bars; the rest are plain figures.
export const PERF = [['handling', 'Handling'], ['control', 'Control'], ['endurance', 'Stamina'], ['resilience', 'Resilience'], ['combat', 'Combat']];
export const PERF_RAW = [['maxSpeed', 'Top speed', 1], ['acceleration', 'Acceleration', 2], ['braking', 'Braking', 2]];
export function perfBars(d) {
  if (!d) return '<p class="hq-muted">Performance appears once the Turnout is complete and able to race.</p>';
  const bar = (label, n) => `<div class="tw-stat"><span>${esc(label)}</span><span class="bt-bar"><span style="width:${Math.max(0, Math.min(100, n))}%"></span></span><b>${Math.round(n)}</b></div>`;
  return `<div class="tw-stats">${PERF.filter(([k]) => Number.isFinite(d[k])).map(([k, l]) => bar(l, d[k])).join('')}</div>${PERF_RAW.filter(([k]) => Number.isFinite(d[k])).map(([k, l, n]) => kv(l, d[k].toFixed(n))).join('')}`;
}
