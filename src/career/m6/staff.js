// Staff and Specialists v1 (Stage 3a, Staff and Facilities handoff v1.2 R1, S01 to S14).
// Each Specialist has a fixed generated profile (profession, quality, expertise, 1 to 4 capabilities
// from staff-catalog.js), stored at hire and kept through renewals. What changes is their Work
// Capacity (WC) for the current Cycle and their project.
//
// Rules in short:
// - Facility-Based staff work only while posted to their workplace (Facilities v2 assignment slots)
//   and the workplace is in service at the level a capability needs. Field-Based staff need a room.
// - Directed work (services, preparations, projects) happens between Series only and costs WC;
//   WC refills every Cycle (2/3/4 by quality, +1 with an Organization capability, 6 at most).
// - Passives: the strongest one per parameter applies; they are off while the person is on a project.
// - Racing passives and preparations are frozen into a Series when it is entered (x.m6.staff) and
//   sent in the race packet; staff never act inside a Series.
// - Training budget per asset: 3 directed points per qualifying Cycle (a new official race since its
//   last directed training) and 6 directed plus automatic points per Series interval.
// - One immediate injury step per asset per management interval (projects may go further).
// The old flat 15% role discount is retired for careers with this state.
import {CAPABILITIES, PROFESSIONS, WAVE, QUALITIES, RACE_PARAMS, professionByName, strength, capabilityText, capabilitiesOf} from './staff-catalog.js';
import {fingerprint} from '../cycles/contracts.js';
import {exact} from '../legacy-state.js';
import {INJURIES3} from '../economy/catalog.js';
import {integrityStatus} from '../assets.js';
import {add, decimal} from '../economy/arithmetic.js';
import {seedInteger, marketStream, integerDraw} from '../economy/market.js';
import {currentCycle} from '../stable/career.js';
import {CHANNELS} from './fittings-catalog.js';
import {fittingWork, applyFittingWork, startFittingProject, finishFittingProject} from './fittings.js';
import {facilitiesOf, operationalLevels, assignedTo, assignmentSlots, POSTS, FACILITIES, FACILITY_IDS, IMPROVEMENTS, improvementPrice, hasImprovement, levelOf, isSuspended, installBuilderImprovement} from './facilities.js';

export const STAFF_RULES = 'bnt-staff-v1';
export const WC_BASE = Object.freeze([2, 3, 4]);
export const WC_MAX = 6;
export const TRAIN_CYCLE = 3, TRAIN_SERIES = 6;
// R1 caps on the new staff contribution (fractions): speed/acceleration +15%, grip/handling +20%,
// protection 25%, resource costs -25%, offense +20%, strength +25% (Strategy effect).
// Stage 4: every channel key (fittings-catalog.js), same caps; 'pts' channels (absorb) are points.
export const RACE_CAPS = Object.freeze(Object.fromEntries(Object.entries(CHANNELS).map(([k, c]) => [k, c.cap])));
export const AWARD_CAP = 15, SURVIVE_CAP = 70, OFFER_CAP = 2;
const COUNT_WEIGHTS = [45, 35, 15, 5];

export const newStaff = () => ({version: 1, rules: STAFF_RULES, people: {}, preps: [], vouchers: {}, upkeepCuts: {}, boosts: {}, budget: {}, medical: {}, log: []});
export const staffOf = s => s?.m6?.staff?.version === 1 ? s.m6.staff : null;
const between = s => { if (s.championshipFoundation.activeId) throw Error('Staff work happens between Series'); };
const qIndex = q => QUALITIES.indexOf(q);
const reg = s => s.management.registries;
const note = (st, line) => { st.log.push(String(line).slice(0, 200)); if (st.log.length > 30) st.log.splice(0, st.log.length - 30); };

// ---- profiles ---------------------------------------------------------------------------------
// Deterministic from the offer it came from, so an offer shows the same person before and after
// signing. Doc 02 priors: profession uniform over the first wave, capability count 1/2/3/4 at
// 45/35/15/5, expertise doubles matching rows, drawn without replacement, at least one capability
// that is not just +1 WC.
export function generateProfile(seed, quality, profession = null) {
  const next = marketStream(seedInteger('BNT|staff-v1|' + seed)), draw = n => integerDraw(next, 0, n - 1);
  const pick = profession && WAVE.includes(profession) ? profession : WAVE[draw(WAVE.length)];
  const p = professionByName(pick), expertise = p.themes[draw(p.themes.length)];
  let roll = draw(100), count = 1;
  for (let i = 0, acc = 0; i < 4; i++) { acc += COUNT_WEIGHTS[i]; if (roll < acc) { count = i + 1; break; } }
  const pool = capabilitiesOf(pick).filter(c => strength(c, quality) !== null), chosen = [];
  const take = list => { const w = list.map(c => c.tag === expertise ? 2 : 1), sum = w.reduce((a, b) => a + b, 0); let r = draw(sum), i = 0; while (r >= w[i]) r -= w[i++]; return list[i]; };
  const first = pool.filter(c => c.hook !== 'wc');
  chosen.push(take(first));
  while (chosen.length < Math.min(count, pool.length)) chosen.push(take(pool.filter(c => !chosen.includes(c))));
  return {profession: pick, quality, expertise, capabilities: chosen.map(c => c.id).sort()};
}
export const offerProfile = (careerId, offerId, tier) => generateProfile(careerId + '|' + offerId, QUALITIES.includes(tier) ? tier : 'Budget');
// Market hook: new careers' Specialist offers carry their generated profession.
export function assignProfessions(s, offers, identities) {
  if (!staffOf(s)) return;
  for (const o of Object.values(offers)) {
    if (o.category !== 'specialist') continue;
    const p = offerProfile(s.career.id, o.id, o.tier), id = identities[o.id];
    if (o.template.role === p.profession) continue;
    o.template.role = p.profession;
    if (id) { id.nativeRole = p.profession; id.qualityLabel = p.profession; if (id.authored) id.authored.biography = `${id.name} is a ${p.profession.toLowerCase()} with a background as a ${p.expertise.toLowerCase()}.`; }
  }
}
export function profileOf(s, id) {
  const st = staffOf(s), rec = reg(s).specialists?.[id];
  if (st?.people[id]) return st.people[id].profile;
  if (!rec) return null;
  const src = rec.economics?.sourceOfferId;
  return src ? offerProfile(s.career.id, src, rec.economics.tier) : generateProfile(s.career.id + '|' + id, rec.economics?.tier ?? 'Budget', rec.role);
}

// ---- who can work ---------------------------------------------------------------------------------
const workplaceOf = profile => professionByName(profile.profession)?.workplace ?? null;
export const postOf = (s, id) => FACILITY_IDS.find(f => assignedTo(s, f).includes(id)) ?? null;
function employed(s, id) {
  const r = reg(s), p = r.specialists?.[id], c = p && r.contracts[p.references.contract?.[0]];
  return !!(p && c && c.lifecycle !== 'expired-pending-decision' && (c.cyclesRemaining ?? 1) > 0 && p.available !== false && ['Healthy', 'Minor'].includes(p.injury));
}
// '' when this capability works for this person right now (passives and directed work alike).
export function capabilityBlock(s, id, capId) {
  const st = staffOf(s), person = st?.people[id], cap = CAPABILITIES[capId];
  if (!st || !person) return 'Not on staff';
  if (!cap || !person.profile.capabilities.includes(capId)) return 'Not one of their capabilities';
  if (!employed(s, id)) return 'Unavailable: needs a live contract and good health';
  if (person.project) return 'Busy with a project';
  const place = workplaceOf(person.profile);
  if (place) {
    if (postOf(s, id) !== place) return `Needs a post in the ${FACILITIES[place].name}`;
    const lv = operationalLevels(s)[place] ?? 0;
    if (lv < cap.level) return isSuspended(s, place) ? `${FACILITIES[place].name} is suspended` : `Needs ${FACILITIES[place].name} level ${cap.level}`;
  }
  return '';
}
const passives = (s, hook) => {
  const st = staffOf(s), out = [];
  if (!st) return out;
  for (const [id, person] of Object.entries(st.people)) for (const capId of person.profile.capabilities) {
    const cap = CAPABILITIES[capId];
    if (cap?.kind === 'passive' && cap.hook === hook && !capabilityBlock(s, id, capId)) out.push({id, cap, v: strength(cap, person.profile.quality) ?? 0});
  }
  return out;
};
const strongest = (list, test = () => true) => list.filter(x => test(x.cap.spec, x)).reduce((m, x) => Math.max(m, x.v), 0);

// ---- Work Capacity -------------------------------------------------------------------------------------
export const maxWC = profile => Math.min(WC_MAX, WC_BASE[qIndex(profile.quality)] + (profile.capabilities.some(k => CAPABILITIES[k]?.hook === 'wc') ? 1 : 0));
const wcNow = (s, person) => person.wc.cycle === currentCycle(s) ? person.wc : {cycle: currentCycle(s), used: 0, got: 0};
export const wcLeft = (s, id) => { const p = staffOf(s)?.people[id]; if (!p) return 0; const w = wcNow(s, p); return Math.max(0, maxWC(p.profile) + w.got - w.used); };
function spendWC(s, person, n) { const w = wcNow(s, person); person.wc = {...w, used: w.used + n}; }

// ---- training budget and medical limit -----------------------------------------------------------------
export const raceCount = s => s.m6.summaries.reduce((n, x) => n + x.starts, 0) + Object.values(s.championshipFoundation.instances ?? {}).reduce((n, x) => n + (x.raceResults?.length ?? 0), 0);
const interval = s => s.m6.closedThrough;
function budgetOf(s, assetId) {
  const b = staffOf(s).budget[assetId] ?? {race: -1, cyc: 0, ser: -1, pts: 0}, now = raceCount(s), iv = interval(s);
  return {race: b.race, cyc: b.race === now ? b.cyc : 0, fresh: b.race !== now, ser: iv, pts: b.ser === iv ? b.pts : 0};
}
// Points this asset can still take from directed training now.
export const trainingRoom = (s, assetId) => { if (!staffOf(s)) return TRAIN_CYCLE; const b = budgetOf(s, assetId); return Math.max(0, Math.min(TRAIN_CYCLE - b.cyc, TRAIN_SERIES - b.pts)); };
function chargeTraining(s, assetId, n) { const b = budgetOf(s, assetId); staffOf(s).budget[assetId] = {race: raceCount(s), cyc: b.cyc + n, ser: b.ser, pts: b.pts + n}; }
// Automatic (Training Yard) points at a closure count toward the Series interval just ending.
export function autoTrainingRoom(s, assetId, sequence) {
  const st = staffOf(s); if (!st) return Infinity;
  const b = st.budget[assetId], used = b && b.ser === sequence - 1 ? b.pts : 0;
  return Math.max(0, TRAIN_SERIES - used);
}
export function chargeAutoTraining(s, assetId, sequence, n) {
  const st = staffOf(s); if (!st || !n) return;
  const b = st.budget[assetId] ?? {race: -1, cyc: 0, ser: -1, pts: 0};
  st.budget[assetId] = {...b, ser: sequence - 1, pts: (b.ser === sequence - 1 ? b.pts : 0) + n};
}
const medicalUsed = (s, assetId) => staffOf(s).medical[assetId] === interval(s);

// ---- discounts and other passive hooks (used by economy, facilities and markets) ---------------------------
const PURCHASE_CATS = {beast: ['beast', 'market'], chariot: ['chariot', 'market'], equipment: ['market'], fitting: ['fitting', 'market'], driver: ['signing'], specialist: ['signing']};
const SERVICE_CATS = {'chariot-repair': ['repair', 'service'], 'chariot-refurbishment': ['repair', 'service'], 'beast-care': ['care', 'service'], 'beast-treatment': ['treatBeast', 'service'], 'driver-treatment': ['treatDriver', 'service'], 'driver-recovery': ['service']};
// Strongest staff discount (passive or a pending one-off voucher) over the invoice's categories, in %.
export function staffCut(s, cats) {
  const st = staffOf(s); if (!st) return 0;
  const passive = strongest(passives(s, 'discount'), sp => cats.includes(sp.cat));
  return Math.max(passive, ...cats.map(c => st.vouchers[c]?.pct ?? 0));
}
export const purchaseCut = (s, category) => staffCut(s, PURCHASE_CATS[category] ?? []);
export const serviceCut = (s, serviceId) => staffCut(s, SERVICE_CATS[serviceId] ?? []);
export const entryCut = s => staffCut(s, ['entry']);
export function staffUpkeepCut(s, facilityId) {
  const st = staffOf(s); if (!st) return 0;
  return Math.max(strongest(passives(s, 'upkeep'), sp => sp.facility === 'all' || sp.facility === facilityId), st.upkeepCuts.all ?? 0, st.upkeepCuts[facilityId] ?? 0);
}
export const staffBuildCut = (s, what) => staffOf(s) ? strongest(passives(s, 'build'), sp => sp.what === what) : 0;
// Recruitment: extra offers (at most 2 per category) and better odds, added to the Hall snapshot.
export function staffOffers(s) {
  if (!staffOf(s)) return {specialists: 0, drivers: 0, quality: 0};
  const o = passives(s, 'offers');
  return {specialists: Math.min(OFFER_CAP, strongest(o, sp => sp.cat === 'specialist')), drivers: Math.min(OFFER_CAP, strongest(o, sp => sp.cat === 'driver')), quality: strongest(passives(s, 'quality'))};
}
// Fitting amplifiers (%), strongest per kind: all (Fitting Optimization), offense (Offensive
// Engineering), and each enchantment family (Enchanter artifice passives).
export function fitAmps(s) { const out = {}; for (const {cap, v} of passives(s, 'fitAmp')) out[cap.spec.of] = Math.max(out[cap.spec.of] ?? 0, v); return out; }
// Wreck survival (%), per target, from Emergency Medicine.
export const staffSurvive = s => ({driver: Math.min(SURVIVE_CAP, strongest(passives(s, 'survive'), sp => sp.target === 'driver')), beast: Math.min(SURVIVE_CAP, strongest(passives(s, 'survive'), sp => sp.target === 'beast'))});

// ---- race channel (frozen at Series entry) ---------------------------------------------------------------
const sameTurnout = (a, b) => a && b && a.driver === b.driver && a.chariot === b.chariot && [...a.beasts].sort().join() === [...b.beasts].sort().join();
const turnoutOf = a => ({driver: a.driverId, chariot: a.chariotId, beasts: [...a.beastIds].sort()});
// The resolved staff effects for a Turnout (asset ids). Distinct groups multiply (staff passives,
// preparations), then the R1 cap clips the combined staff contribution.
export function staffEffects(s, turnout) {
  const st = staffOf(s), race = {}, lines = [];
  if (!st) return {race, award: {reputation: 0, gold: 0}, survive: {driver: 0, beast: 0}, lines};
  const pass = passives(s, 'race'), preps = st.preps.filter(p => p.turnout ? sameTurnout(p.turnout, turnout) : true);
  for (const k of RACE_PARAMS) {
    if (CHANNELS[k].kind === 'pts') { const v = Math.min(RACE_CAPS[k], strongest(pass, sp => sp.param === k)); if (v > 0) { race[k] = v; lines.push(`${k}: ${v} points`); } continue; }
    const a = strongest(pass, sp => sp.param === k) / 100, b = preps.reduce((m, p) => Math.max(m, p.params[k] ?? 0), 0) / 100;
    const raw = (1 + a) * (1 + b) - 1, v = Math.min(RACE_CAPS[k], raw);
    if (v > 0) { race[k] = +v.toFixed(4); lines.push(`${k}: +${Math.round(v * 1000) / 10}%${raw > RACE_CAPS[k] ? ' (capped)' : ''}`); }
  }
  const award = {reputation: Math.min(AWARD_CAP, Math.max(strongest(passives(s, 'award'), sp => sp.what === 'reputation'), ...preps.map(p => p.params.reputation ?? 0))), gold: Math.min(AWARD_CAP, strongest(passives(s, 'award'), sp => sp.what === 'gold'))};
  return {race, award, survive: staffSurvive(s), lines};
}
// Called by freezeField: returns the frozen snapshot and uses up the matching preparations.
export function freezeStaff(s, assetIds) {
  const st = staffOf(s); if (!st) return null;
  const turnout = {driver: assetIds.driver, chariot: assetIds.chariot, beasts: [...assetIds.beasts].sort()}, e = staffEffects(s, turnout);
  st.preps = st.preps.filter(p => p.turnout && !sameTurnout(p.turnout, turnout));
  return {version: 1, race: e.race, award: e.award, survive: e.survive};
}
export const seriesStaff = x => x?.m6?.staff ?? null;

// ---- directed work ------------------------------------------------------------------------------------------
const clamp = n => Math.max(0, Math.min(100, n));
const assetFor = (s, kind, id) => { const r = reg(s), a = kind === 'driver' ? r.personnel[id] : kind === 'beast' ? r.beasts[id] : kind === 'chariot' ? r.chariots[id] : null; if (!a || a.available === false && kind !== 'chariot' || kind === 'chariot' && a.status === 'Destroyed') throw Error(`Choose one of your ${kind}s`); return a; };
const turnoutFor = (s, id) => { const a = reg(s).assignments?.[id]; if (!a || a.kind !== 'prospectiveRU') throw Error('Choose an assembled Turnout'); return a; };
// Effectiveness multiplier for directed work: strongest staff amplifier (own or the Steward's for the
// workplace), times the facility's own improvement (Precision Forge, Recovery Ward).
function amplifier(s, id, cap, person) {
  const own = person.profile.capabilities.map(k => CAPABILITIES[k]).filter(c => c.hook === 'amp' && c.spec.scope === 'self' && c.spec.of.includes(cap.hook)).reduce((m, c) => Math.max(m, strength(c, person.profile.quality)), 0);
  const place = workplaceOf(person.profile), steward = place ? strongest(passives(s, 'amp'), sp => sp.scope === place && sp.of.includes(cap.hook)) : 0;
  const fac = (place === 'workshop' && cap.hook === 'care' && hasImprovement(s, 'IMP12') ? 10 : 0) + (place === 'infirmary' && cap.hook === 'care' && hasImprovement(s, 'IMP18') ? 10 : 0);
  return (1 + Math.max(own, steward) / 100) * (1 + fac / 100);
}
function care(a, fields, v) {
  const before = canonical(a);
  for (const [k, d] of Object.entries(fields)) if (Number.isFinite(a[k])) a[k] = clamp(a[k] + Math.sign(d) * v);
  if (Object.hasOwn(fields, 'integrity')) a.status = integrityStatus(a.integrity);
  return canonical(a) !== before;
}
const canonical = a => JSON.stringify([a.wear, a.integrity, a.condition, a.fatigue, a.strain]);
function train(a, attr, n) {
  let gained = 0;
  for (let i = 0; i < n && a.attributes[attr] < 100; i++) { a.training[attr] += 1; a.attributes[attr] = decimal(add(a.economics.baseAttributes[attr], a.training[attr])); gained++; }
  return gained;
}
const lowest = a => Object.keys(a.attributes).filter(k => a.attributes[k] < 100).sort((p, q) => a.attributes[p] - a.attributes[q] || p.localeCompare(q)).slice(0, 3);
const step = (injury, to) => to ?? INJURIES3[INJURIES3.indexOf(injury) - 1];

// Builder improvements each Master Builder capability can raise (doc 15).
export const builderImprovements = capId => Object.values(IMPROVEMENTS).filter(i => i.builder === capId && FACILITIES[i.facility].live);
const busyOn = (s, impId) => Object.values(staffOf(s).people).some(p => p.project?.option === impId);

// What a directed action would do, or why it cannot happen ({block}). Pure: used for UI previews too.
export function previewAction(s, {specialistId, capabilityId, targetId = null, option = null}) {
  const st = staffOf(s), person = st?.people[specialistId], cap = CAPABILITIES[capabilityId];
  const no = block => ({block});
  if (!st) return no('Staff arrive with a new career');
  if (s.championshipFoundation.activeId) return no('Staff work happens between Series');
  const why = capabilityBlock(s, specialistId, capabilityId);
  if (why) return no(why);
  if (cap.kind !== 'active') return no('Passive: always on');
  const left = wcLeft(s, specialistId), gold = cap.gold;
  if (cap.wc > left) return no(`Needs ${cap.wc} Work Capacity (${left} left this Cycle)`);
  const v = strength(cap, person.profile.quality), sp = cap.spec;
  try {
    let out;
    if (cap.hook === 'care' || cap.hook === 'team') {
      const amount = Math.floor(v * amplifier(s, specialistId, cap, person));
      const list = cap.hook === 'team' ? turnoutFor(s, targetId).beastIds.map(id => assetFor(s, 'beast', id)) : [assetFor(s, sp.kind, targetId)];
      if (sp.injured && list.every(a => a.injury === 'Healthy')) return no('Only for an injured beast');
      const changes = list.some(a => care(structuredClone(a), sp.fields, amount));
      if (!changes) return no('Nothing to restore');
      out = {amount, targets: list.map(a => a.id)};
    } else if (cap.hook === 'heal') {
      const a = assetFor(s, sp.kind, targetId);
      if (a.injury !== sp.from) return no(`Needs a ${sp.from} injury`);
      if (medicalUsed(s, a.id)) return no('Already treated this interval (one injury step between Series)');
      out = {to: step(a.injury)};
    } else if (cap.hook === 'train' || cap.hook === 'balanced') {
      const a = assetFor(s, sp.kind, targetId), attrs = cap.hook === 'balanced' ? lowest(a) : [option];
      if (cap.hook === 'train' && !sp.attrs.includes(option)) return no('Choose one of the ratings this training covers');
      const b = budgetOf(s, a.id), room = trainingRoom(s, a.id);
      if (!room) return no(!b.fresh && b.cyc >= TRAIN_CYCLE ? 'Training budget used: race again first' : 'Series training budget used');
      const ring = workplaceOf(person.profile) === 'yard' && hasImprovement(s, 'IMP13') ? 1 : 0;
      const per = Math.floor(v * amplifier(s, specialistId, cap, person)) + ring;
      const plan = []; let total = 0;
      for (const k of attrs) { const n = Math.min(per, room - total, 100 - Math.floor(a.attributes[k])); if (n > 0) { plan.push([k, n]); total += n; } }
      if (!total) return no('No rating can improve');
      out = {plan, total};
    } else if (cap.hook === 'prep') {
      const racing = !(sp.params.length === 1 && sp.params[0] === 'reputation');
      const t = racing ? turnoutOf(turnoutFor(s, targetId)) : null;
      const same = st.preps.filter(p => racing ? sameTurnout(p.turnout, t) : !p.turnout);
      const clash = same.filter(p => Object.keys(p.params).some(k => sp.params.includes(k)));
      if (clash.length && option !== 'replace') return no('Already prepared for this: choose Replace');
      if (racing && same.length - clash.length >= 2) return no('Two preparations at most per Turnout');
      out = {turnout: t, params: Object.fromEntries(sp.params.map(k => [k, v])), replaces: clash.map(p => p.cap)};
    } else if (cap.hook === 'voucher') {
      if (st.vouchers[sp.cat] && option !== 'replace') return no('A negotiated discount is already waiting: choose Replace');
      out = {cat: sp.cat, pct: v};
    } else if (cap.hook === 'upkeepCut') {
      const key = sp.facility === 'all' ? 'all' : option;
      if (key !== 'all' && !(FACILITY_IDS.includes(key) && levelOf(facilitiesOf(s)?.levels, key))) return no('Choose one of your facilities');
      if (st.upkeepCuts[key] && option !== 'replace' && sp.facility === 'all') return no('Already arranged: choose Replace');
      out = {key, pct: v};
    } else if (cap.hook === 'boost') {
      out = {key: `${sp.kind}.${sp.field}`, v};
    } else if (cap.hook === 'give') {
      const other = st.people[targetId];
      if (!other || targetId === specialistId) return no('Choose another staff member');
      if (other.profile.profession === 'Stable Steward') return no('Not for another Steward');
      if (wcNow(s, other).got >= 1) return no('They already had extra Work Capacity this Cycle');
      out = {to: targetId};
    } else if (cap.hook === 'speedup') {
      const other = st.people[targetId], pr = other?.project;
      if (!pr) return no('Choose a project in progress');
      if (sp.of === 'improvement' && pr.out !== 'improvement') return no('Only construction projects');
      if (pr.sped) return no('This project was already sped up');
      const now = currentCycle(s), end = Math.max(pr.start + 1, now + 1, pr.end - 1);
      if (end >= pr.end) return no('Already at its shortest');
      out = {to: targetId, end};
    } else if (['fabricate', 'enhance', 'unenchant'].includes(cap.hook)) {
      const w = fittingWork(s, cap, targetId, option);
      if (s.career.treasury < w.gold) return no(`Needs ${w.gold} Gold`);
      return {block: '', cap, wc: cap.wc, ...w};
    } else if (cap.hook === 'project') {
      let price = gold;
      if (['fitting', 'enhance', 'transfer', 'reforge'].includes(sp.out)) {
        const w = fittingWork(s, cap, targetId, option);
        price = w.gold;
        out = {target: w.target, option: w.option, fit: true};
      } else if (sp.out === 'heal') {
        const a = assetFor(s, sp.kind, targetId);
        if (a.injury !== sp.from) return no(`Needs a ${sp.from} injury`);
        if (Object.values(st.people).some(p => p.project?.target === a.id)) return no('Already in someone\'s care');
        out = {target: a.id};
      } else if (sp.out === 'train') {
        const a = assetFor(s, sp.kind, targetId);
        if (!sp.attrs.includes(option)) return no('Choose a rating');
        const n = Math.min(v, trainingRoom(s, a.id), 100 - Math.floor(a.attributes[option]));
        if (n <= 0) return no('Training budget used: race again first');
        out = {target: a.id, points: n};
      } else {
        const imp = IMPROVEMENTS[option];
        if (!imp || imp.builder !== capabilityId) return no('Choose an improvement this project builds');
        if (!FACILITIES[imp.facility].live) return no('Arrives in a later update');
        if (hasImprovement(s, option)) return no('Already installed');
        if (busyOn(s, option)) return no('Already under construction');
        const lv = levelOf(facilitiesOf(s)?.levels, imp.facility);
        if (lv < imp.min) return no(`Needs ${FACILITIES[imp.facility].name} level ${imp.min}`);
        price += improvementPrice(s, option);
        out = {target: imp.facility};
      }
      out = {...out, price, cycles: cap.cycles};
      if (s.career.treasury < price) return no(`Needs ${price} Gold`);
      return {block: '', cap, wc: 0, gold: price, ...out};
    } else return no('Not available yet');
    if (s.career.treasury < gold) return no(`Needs ${gold} Gold`);
    return {block: '', cap, wc: cap.wc, gold, ...out};
  } catch (e) { return no(e.message); }
}

// m6.staffAct: one directed service, preparation or project start.
export function staffAct(s, payload) {
  between(s);
  settleProjects(s);
  const st = staffOf(s), q = previewAction(s, payload);
  if (q.block) throw Error(q.block);
  const {specialistId, capabilityId, targetId, option} = payload, person = st.people[specialistId], cap = q.cap, sp = cap.spec, r = reg(s);
  s.career.treasury -= q.gold;
  spendWC(s, person, q.wc);
  const name = r.specialists[specialistId].name;
  if (['fabricate', 'enhance', 'unenchant'].includes(cap.hook)) applyFittingWork(s, cap, q);
  else if (cap.hook === 'care' || cap.hook === 'team') for (const id of q.targets) care(cap.hook === 'team' ? r.beasts[id] : assetFor(s, sp.kind, id), sp.fields, q.amount);
  else if (cap.hook === 'heal') { const a = assetFor(s, sp.kind, targetId); a.injury = q.to; st.medical[a.id] = interval(s); }
  else if (cap.hook === 'train' || cap.hook === 'balanced') { const a = assetFor(s, sp.kind, targetId); for (const [k, n] of q.plan) train(a, k, n); chargeTraining(s, a.id, q.total); }
  else if (cap.hook === 'prep') { st.preps = st.preps.filter(p => !q.replaces.includes(p.cap) || (q.turnout ? !sameTurnout(p.turnout, q.turnout) : !!p.turnout)); st.preps.push({cap: capabilityId, by: specialistId, turnout: q.turnout, params: q.params}); }
  else if (cap.hook === 'voucher') st.vouchers[q.cat] = {pct: q.pct, by: specialistId};
  else if (cap.hook === 'upkeepCut') st.upkeepCuts[q.key] = q.pct;
  else if (cap.hook === 'boost') st.boosts[q.key] = Math.max(st.boosts[q.key] ?? 0, q.v);
  else if (cap.hook === 'give') { const o = st.people[q.to], w = wcNow(s, o); o.wc = {...w, got: 1}; }
  else if (cap.hook === 'speedup') { const pr = st.people[q.to].project; pr.end = q.end; pr.sped = true; }
  else if (cap.hook === 'project') {
    const now = currentCycle(s), out = sp.out;
    const at = q.fit ? startFittingProject(s, cap, q) : {target: q.target, option: option ?? null};
    // points: training points, or the Gold paid for a fitting project (the made item's cost basis)
    person.project = {cap: capabilityId, out, target: at.target, option: at.option, points: q.fit ? q.gold : q.points ?? 0, start: now, end: now + q.cycles, sped: false};
    if (out === 'train') chargeTraining(s, q.target, q.points);
  }
  note(st, `${name}: ${cap.name}${q.gold ? ` (${q.gold} Gold)` : ''}.`);
  return {specialistId, capabilityId, cost: q.gold, wc: q.wc};
}
// m6.staffCancel: stop a project. Assets are released; spent Gold and labor are not refunded.
export function staffCancel(s, {specialistId}) {
  between(s);
  const p = staffOf(s)?.people[specialistId];
  if (!p?.project) throw Error('No project to cancel');
  note(staffOf(s), `${reg(s).specialists[specialistId].name}: project cancelled.`);
  p.project = null;
  return {specialistId};
}
// m6.staffAssign: post a Facility-Based Specialist to their workplace, or take them off it (facilityId '').
export function staffAssign(s, {specialistId, facilityId}) {
  between(s);
  const st = staffOf(s), person = st?.people[specialistId], f = facilitiesOf(s);
  if (!person || !f) throw Error('Not on staff');
  if (person.project) throw Error('Busy with a project');
  for (const k of Object.keys(f.assigned)) f.assigned[k] = f.assigned[k].filter(id => id !== specialistId);
  if (!facilityId) return {specialistId, facilityId: null};
  if (!POSTS[facilityId]?.includes(person.profile.profession)) throw Error(`A ${person.profile.profession} cannot take a post there`);
  if (assignedTo(s, facilityId).length >= assignmentSlots(s, facilityId)) throw Error(`Every staff post in the ${FACILITIES[facilityId].name} is filled`);
  f.assigned[facilityId].push(specialistId);
  return {specialistId, facilityId};
}

// ---- boundaries -----------------------------------------------------------------------------------------------
// Completed projects apply once, between Series. A project whose workplace is out of service waits.
export function settleProjects(s) {
  const st = staffOf(s);
  if (!st || s.championshipFoundation.activeId) return;
  const now = currentCycle(s), r = reg(s);
  for (const [id, person] of Object.entries(st.people)) {
    const pr = person.project, cap = pr && CAPABILITIES[pr.cap];
    if (!pr || now < pr.end) continue;
    const place = workplaceOf(person.profile);
    if (place && (operationalLevels(s)[place] ?? 0) < cap.level) continue;
    const name = r.specialists[id]?.name ?? 'Staff';
    if (pr.out === 'heal') { const a = cap.spec.kind === 'driver' ? r.personnel[pr.target] : r.beasts[pr.target]; if (a && INJURIES3.indexOf(a.injury) > INJURIES3.indexOf(cap.spec.to)) a.injury = cap.spec.to; }
    else if (pr.out === 'train') { const a = cap.spec.kind === 'driver' ? r.personnel[pr.target] : r.beasts[pr.target]; if (a) train(a, pr.option, pr.points); }
    else if (pr.out === 'improvement' && !hasImprovement(s, pr.option)) installBuilderImprovement(s, pr.option);
    else if (['fitting', 'enhance', 'transfer', 'reforge'].includes(pr.out)) finishFittingProject(s, pr, pr.points);
    note(st, `${name}: ${cap.name} complete.`);
    person.project = null;
  }
}

// After every command: profiles for new hires, departed staff removed from posts, used vouchers spent,
// finished projects applied.
export function staffAfterCommand(before, s, t) {
  const st = staffOf(s); if (!st) return;
  const r = reg(s), f = facilitiesOf(s);
  for (const id of Object.keys(r.specialists)) if (!st.people[id]) st.people[id] = {profile: profileOf(s, id), wc: {cycle: currentCycle(s), used: 0, got: 0}, project: null};
  for (const id of Object.keys(st.people)) if (!r.specialists[id]) delete st.people[id];
  if (f) for (const k of Object.keys(f.assigned)) f.assigned[k] = f.assigned[k].filter(id => r.specialists[id]);
  const spend = cats => { for (const c of cats) delete st.vouchers[c]; };
  if (t.type === 'market.acquire') { const o = before.management.registries.marketOffers[t.payload?.offerId]; if (o) spend(PURCHASE_CATS[o.category] ?? []); }
  if (t.type === 'service.apply') spend(SERVICE_CATS[t.payload?.service] ?? []);
  if (t.type === 'e5.register') spend(['entry']);
  for (const k of Object.keys(st.medical)) if (!r.personnel[k] && !r.beasts[k]) delete st.medical[k];
  for (const k of Object.keys(st.budget)) if (!r.personnel[k] && !r.beasts[k]) delete st.budget[k];
  settleProjects(s);
}
// Series close (after facilitiesAfterSeries): staff recovery passives and one-off boosts for every
// facility that is in service, then pending preparations and upkeep cuts expire.
export function staffAfterSeries(s, x, summary) {
  const st = staffOf(s); if (!st) return;
  const r = reg(s), op = operationalLevels(s), lines = [];
  const live = list => list.filter(a => a.available !== false && a.injury !== 'Critical');
  const groups = {};
  for (const {cap, v} of passives(s, 'recover')) { const k = `${cap.spec.kind}.${cap.spec.field}.${cap.spec.injured ? 1 : 0}.${cap.spec.facility}`; groups[k] = Math.max(groups[k] ?? 0, v); }
  const BOOST_FAC = {'beast.condition': 'barn', 'driver.fatigue': 'bunkhouse'};
  for (const [k, v] of Object.entries(st.boosts)) { const g = `${k}.0.${BOOST_FAC[k]}`; groups[g] = Math.max(groups[g] ?? 0, v); }
  for (const [k, v] of Object.entries(groups)) {
    const [kind, field, injured, facility] = k.split('.');
    if (!op[facility]) continue;
    const list = kind === 'chariot' ? Object.values(r.chariots).filter(c => c.status !== 'Destroyed' && c.integrity > 0) : live(Object.values(kind === 'beast' ? r.beasts : r.personnel)).filter(a => injured !== '1' || a.injury !== 'Healthy');
    for (const a of list) care(a, {[field]: field === 'fatigue' || field === 'strain' ? -1 : 1}, v);
    if (list.length) lines.push(`Staff care: ${kind} ${field} ${field === 'fatigue' || field === 'strain' ? '-' : '+'}${v}.`);
  }
  st.boosts = {};
  st.preps = [];
  st.upkeepCuts = {};
  for (const l of lines) note(st, l);
  settleProjects(s);
}

// ---- validation ------------------------------------------------------------------------------------------------
const pct = v => Number.isSafeInteger(v) && v >= 0 && v <= 100;
export function validateStaff(s) {
  const st = s.m6.staff;
  if (st === undefined) return;
  exact(st, ['version', 'rules', 'people', 'preps', 'vouchers', 'upkeepCuts', 'boosts', 'budget', 'medical', 'log'], 'staff');
  if (st.version !== 1 || st.rules !== STAFF_RULES) throw Error('Unsupported staff rules');
  for (const [id, p] of Object.entries(st.people)) {
    exact(p, ['profile', 'wc', 'project'], 'staff member'); exact(p.profile, ['profession', 'quality', 'expertise', 'capabilities'], 'staff profile'); exact(p.wc, ['cycle', 'used', 'got'], 'work capacity');
    if (!professionByName(p.profile.profession) || !QUALITIES.includes(p.profile.quality) || typeof p.profile.expertise !== 'string' || !Array.isArray(p.profile.capabilities) || !p.profile.capabilities.length || p.profile.capabilities.length > 4 || new Set(p.profile.capabilities).size !== p.profile.capabilities.length || p.profile.capabilities.some(k => typeof k !== 'string')) throw Error('Invalid staff profile');
    if (![p.wc.cycle, p.wc.used, p.wc.got].every(n => Number.isSafeInteger(n) && n >= 0) || p.wc.got > 1 || p.wc.used > WC_MAX + 1) throw Error('Invalid work capacity');
    if (p.project !== null) { exact(p.project, ['cap', 'out', 'target', 'option', 'points', 'start', 'end', 'sped'], 'staff project'); if (!CAPABILITIES[p.project.cap] || !(p.project.end > p.project.start)) throw Error('Invalid staff project'); }
    if (!s.management.registries.specialists[id]) throw Error('Staff record without an employee');
  }
  if (!Array.isArray(st.preps) || st.preps.length > 64 || st.preps.some(p => { exact(p, ['cap', 'by', 'turnout', 'params'], 'preparation'); return !CAPABILITIES[p.cap] || Object.entries(p.params).some(([k, v]) => !(RACE_PARAMS.includes(k) || k === 'reputation') || !pct(v)); })) throw Error('Invalid staff preparations');
  for (const [k, v] of Object.entries(st.vouchers)) { exact(v, ['pct', 'by'], 'voucher'); if (!['beast', 'chariot', 'service', 'signing', 'entry', 'market'].includes(k) || !pct(v.pct)) throw Error('Invalid staff voucher'); }
  for (const [k, v] of Object.entries(st.upkeepCuts)) if (!(k === 'all' || FACILITY_IDS.includes(k)) || !pct(v)) throw Error('Invalid upkeep arrangement');
  for (const v of Object.values(st.boosts)) if (!pct(v)) throw Error('Invalid recovery boost');
  for (const b of Object.values(st.budget)) { exact(b, ['race', 'cyc', 'ser', 'pts'], 'training budget'); if (b.cyc > TRAIN_CYCLE || b.pts > TRAIN_SERIES) throw Error('Training budget exceeded'); }
  if (Object.values(st.medical).some(v => !Number.isSafeInteger(v)) || !Array.isArray(st.log) || st.log.length > 30) throw Error('Invalid staff records');
}

// ---- UI view ---------------------------------------------------------------------------------------------------------
// One staff member as the Staff screens show them.
export function staffView(s, id) {
  const person = staffOf(s)?.people[id], rec = reg(s).specialists[id];
  if (!person || !rec) return null;
  const pr = professionByName(person.profile.profession);
  return {
    id, name: rec.name, ...person.profile, category: pr.category, workplace: pr.workplace, post: postOf(s, id), wcMax: maxWC(person.profile), wcLeft: wcLeft(s, id),
    project: person.project && {...person.project, name: CAPABILITIES[person.project.cap].name, cyclesLeft: Math.max(0, person.project.end - currentCycle(s))},
    capabilities: person.profile.capabilities.filter(k => CAPABILITIES[k]).map(k => { const c = CAPABILITIES[k]; return {id: k, name: c.name, kind: c.kind, hook: c.hook, text: capabilityText(c, person.profile.quality), wc: c.wc, gold: c.gold, cycles: c.cycles, level: c.level, block: capabilityBlock(s, id, k)}; }),
  };
}
export const staffIds = s => Object.keys(staffOf(s)?.people ?? {});
