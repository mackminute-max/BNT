// What faction upgrades and Mastery talents DO in the career (Step 1 wiring, 2026-12-03).
// Every effect is declared here once with the hook that applies it. `effectReport()` lists every upgrade and
// talent as wired (with its hook) or waiting (with the reason), so nothing is sold as an inert purchase
// without it being on record. Stacking follows 03_Economy section 6: strongest per category, categories
// multiply, 40% cap, final price rounded up with a minimum of 1 (combineDiscounts / priced).
import {UPGRADE_CATALOG} from './upgrades.generated.js';
import {combineDiscounts, priced, activeUpgrades} from './upgrades.js';
import {TALENTS} from '../mastery/catalog.js';
import {masteryEffects} from '../mastery/career.js';

const COMBAT_DRIVER = ['combat'];
// upgrade id -> [hook, value, filter]. Hooks: buy, train, repair, care, treatDriver, treatBeast, entry, placementGold, service.
const N = (h, v, f = {}) => [h, v, f];
const FACTION_EFFECTS = {
  'authority:professional-accreditation': N('entry', 0.10),
  'authority:accredited-instructor': N('train', 0.10, {kind: 'driver'}),
  'authority:master-instructor': N('train', 0.20, {kind: 'driver'}),
  'ring:commercial-patronage': N('placementGold', 0.10),
  'house-N1:breeder-s-connections': N('buy', 0.05, {cat: ['beast']}),
  'house-N1:preferred-breeder': N('buy', 0.10, {cat: ['beast']}),
  'house-N1:master-stockman': N('buy', 0.15, {cat: ['beast']}),
  'house-N1:conditioning-grounds': N('train', 0.10, {kind: 'beast'}),
  'house-N1:master-conditioner': N('train', 0.20, {kind: 'beast'}),
  'house-N2:royal-physicians': N('treatDriver', 0.10),
  'house-N2:hearth-physicians': N('treatDriver', 0.20),
  'house-N2:crown-veterinary-charter': N('treatBeast', 0.10),
  'house-N3:turf-school': N('train', 0.10, {kind: 'driver', attrs: ['awareness', 'nerve']}),
  'house-N3:master-of-the-turf': N('train', 0.20, {kind: 'driver', attrs: ['awareness', 'nerve']}),
  'house-N3:paired-harness-school': N('train', 0.10, {kind: 'beast', attrs: ['discipline']}),
  'house-N3:commonwealth-handlers': N('train', 0.20, {kind: 'beast', attrs: ['discipline']}),
  'house-N3:careful-preparation': N('care', 0.10),
  'house-N3:club-outfitter': N('buy', 0.10, {cat: ['equipment-noncombat']}),
  'house-N4:workshop-connections': N('buy', 0.05, {cat: ['chariot']}),
  'house-N4:forge-contract': N('buy', 0.10, {cat: ['chariot']}),
  'house-N4:guild-outfitter': N('buy', 0.10, {cat: ['equipment-combat', 'equipment-noncombat']}),
  'house-N4:certified-workshops': N('repair', 0.15),
  'house-N5:international-stock-exchange': N('buy', 0.10, {cat: ['beast']}),
  'house-N5:professional-workshops': N('repair', 0.15),
  'house-N5:elite-conditioning': N('train', 0.15, {kind: 'beast'}),
  'house-N5:league-academy': N('train', 0.15, {kind: 'driver'}),
  'house-N6:war-gear-contracts': N('buy', 0.10, {cat: ['equipment-combat']}),
  'house-N6:moot-armourers': N('buy', 0.20, {cat: ['equipment-combat']}),
  'house-N6:veteran-sparring': N('train', 0.10, {kind: 'driver', attrs: COMBAT_DRIVER}),
  'house-N6:horde-champions': N('train', 0.20, {kind: 'driver', attrs: COMBAT_DRIVER}),
  'house-N6:rugged-harness': N('care', 0.10),
  'house-N6:roadside-smiths': N('repair', 0.10),
  'house-N7:standardized-maintenance': N('repair', 0.10),
  'house-N8:court-introductions': N('buy', 0.05, {cat: ['specialist']}),
  'house-N8:royal-patronage': N('buy', 0.10, {cat: ['specialist']}),
  'house-N8:ancient-schools': N('train', 0.10, {kind: 'beast', attrs: ['endurance']}),
  'house-N8:masters-of-the-sands': N('train', 0.20, {kind: 'beast', attrs: ['endurance']}),
  'house-N8:precision-outfitter': N('buy', 0.10, {cat: ['equipment-noncombat']}),
};
// Regional services: restore condition on purchase. [chariot condition, chariot integrity, beast condition, driver condition]
export const SERVICES = {
  'local-mechanic': [30, 30, 20, 0], 'stockman-s-care': [0, 0, 40, 0], 'hearth-rest': [0, 0, 0, 30], 'turf-yard-care': [15, 0, 30, 0],
  'forge-overhaul': [50, 50, 0, 0], 'premier-service-package': [40, 40, 30, 20], 'moot-recovery-camp': [30, 0, 30, 0],
  'commission-service-yard': [40, 20, 0, 0], 'oasis-rest': [0, 0, 40, 15],
};
// Effects wired elsewhere already (transferred general trees, origin discount, stock, boons, pending services).
const WIRED_ELSEWHERE = {
  'trade-terms': 'origin discount (factions.factionDiscount)', 'preferred-buyer': 'origin discount (factions.factionDiscount)',
  'house-stock': 'Home Market renewal (stockAtRenewal)', 'signature-endowment-i': 'between-race Boons (factionBoons)',
  'signature-endowment-ii': 'between-race Boons (factionBoons)', 'signature-endowment-iii': 'between-race Boons (factionBoons)',
  'haggler': 'marketCut', 'hard-bargainer': 'marketCut', 'dealer-s-friend': 'marketCut', 'trader-s-eye': 'market grade', 'private-stockyards': 'market grade',
  'agent-s-cut': 'signingCut', 'trusted-agent': 'signingCut', 'kingmaker': 'signingCut', 'handshake-deals': 'no signing fee',
  'guild-rates': 'facility build cost', 'master-builder': 'facility build cost', 'lean-upkeep': 'facility upkeep', 'self-sufficient': 'facility upkeep',
  'steward-s-leniency': 'next entry fee refund (pending)', 'bookie-s-insurance': 'next Race Book loss refund (pending)',
};
const WAITING = {
  'inside-odds': 'Race Book display (Step 2 interface)', 'preferred-bookmaker': 'Race Book margin (Den betting rebuild)', 'high-roller': 'Race Book margin (Den betting rebuild)',
  'hardy-stock': 'no passive beast recovery step in the arcade career yet', 'recovery-quarters': 'no passive driver recovery step yet',
  'winter-pastures': 'beasts have no upkeep in this economy', 'commission-contracts': 'wages are fixed in signed contracts', 'republic-contracts': 'wages are fixed in signed contracts',
  'court-artisans': 'no magical specialist services are priced yet',
};
const slug = id => id.split(':')[1];

// ---- queries ----------------------------------------------------------------------------------
const owned = s => s?.m6?.renown ? activeUpgrades(s.m6.renown.upgrades) : [];
function factionValues(s, hook, test = () => true) {
  return owned(s).map(id => FACTION_EFFECTS[id]).filter(e => e && e[0] === hook && test(e[2])).map(e => e[1]);
}
const pct = v => Math.max(0, -v);   // mastery stores reductions as negative percentages

// The share taken off a market offer, all categories combined (capped at 40%).
export function purchaseDiscount(s, offer, {origin = 0, tree = 0, staff = 0} = {}) {
  const cat = offer.category === 'equipment' ? (offer.template?.combat > 0 ? 'equipment-combat' : 'equipment-noncombat') : offer.category;
  const m = masteryEffects(s?.m6?.mastery), personnel = ['driver', 'specialist'].includes(offer.category);
  const mastery = personnel ? (offer.category === 'driver' ? m['career.discount.recruit'] ?? 0 : 0) : m['career.discount.purchase'] ?? 0;
  // Staff (Logistics, Recruiter, Business Manager) are their own source group (R1).
  return combineDiscounts([[origin / 100], [tree / 100, ...factionValues(s, 'buy', f => f.cat.includes(cat))], [mastery], [staff / 100]]);
}
export const purchasePrice = (base, discount) => discount > 0 ? priced(base, discount) : base;
export function trainingDiscount(s, kind, attribute) {
  const m = masteryEffects(s?.m6?.mastery);
  return combineDiscounts([factionValues(s, 'train', f => f.kind === kind && (!f.attrs || f.attrs.includes(attribute))), [pct(m['career.training.pct'] ?? 0)]]);
}
export const entryDiscount = s => combineDiscounts([factionValues(s, 'entry')]);
// Frozen into each championship at registration: what between-race services and prizes are worth.
export const ABILITY_SLOTS_FREE = 1;
export const abilitySlotsFor = m => Math.min(3, ABILITY_SLOTS_FREE + Math.max(0, m['career.ability.slots'] ?? 0));
export function championshipTerms(s) {
  const m = masteryEffects(s?.m6?.mastery);
  return {
    prize: m['career.prize.pct'] ?? 0,
    placement: (m['career.placement.pct'] ?? 0) + factionValues(s, 'placementGold').reduce((a, b) => Math.max(a, b), 0),
    repair: combineDiscounts([factionValues(s, 'repair'), [pct(m['career.repair.pct'] ?? 0)]]),
    care: combineDiscounts([factionValues(s, 'care'), factionValues(s, 'treatBeast')]),
    treatDriver: combineDiscounts([factionValues(s, 'treatDriver'), [pct(m['career.treatment.pct'] ?? 0)]]),
    // Active Ability slots for this Series: one free, plus the Tactician unlocks (item 52)
    abilitySlots: abilitySlotsFor(m),
    // Mastery race modifiers, frozen for the arcade race packet (Step 2 reads x.m4.terms.race).
    race: Object.fromEntries(Object.entries(m).filter(([k]) => k.startsWith('race.')).sort(([a], [b]) => a.localeCompare(b))),
  };
}
// Mastery adds to the transferred tree values used by facilities and the market grade.
export const masteryUpkeepCut = s => Math.round(pct(masteryEffects(s?.m6?.mastery)['career.upkeep.pct'] ?? 0) * 100);
export const masteryBuildCut = s => Math.round(pct(masteryEffects(s?.m6?.mastery)['career.repair.pct'] ?? 0) * 100);
export const masteryGrade = s => masteryEffects(s?.m6?.mastery)['career.market.grade'] ?? 0;

// Regional service: restore owned assets, capped at 100.
export function applyService(s, upgradeId) {
  const r = SERVICES[slug(upgradeId)];
  if (!r) return false;
  const [cc, ci, bc, dc] = r, reg = s.management.registries, up = (o, k, n) => { if (n && typeof o[k] === 'number') o[k] = Math.min(100, o[k] + n); };
  for (const c of Object.values(reg.chariots)) { up(c, 'condition', cc); up(c, 'integrity', ci); }
  for (const b of Object.values(reg.beasts)) up(b, 'condition', bc);
  for (const p of Object.values(reg.personnel)) up(p, 'condition', dc);
  return true;
}

// ---- report -------------------------------------------------------------------------------------
const MASTERY_WIRED = {
  'career.grant.gold': 'one-time Gold on first commit', 'career.discount.purchase': 'market purchases', 'career.discount.recruit': 'driver signings',
  'career.upkeep.pct': 'facility upkeep', 'career.prize.pct': 'championship Gold (frozen at registration)', 'career.placement.pct': 'placement Gold (frozen at registration)',
  'career.market.grade': 'market grade', 'career.repair.pct': 'facility building and between-race repairs', 'career.training.pct': 'training cost',
  'career.treatment.pct': 'between-race driver treatment', 'career.stat.chariot.stability': 'Legacy stat hook', 'career.stat.chariot.maneuverability': 'Legacy stat hook',
  'career.stat.beasts.discipline': 'Legacy stat hook', 'career.stat.beasts.endurance': 'Legacy stat hook', 'career.stat.driver.awareness': 'Legacy stat hook',
  'career.stat.driver.nerve': 'Legacy stat hook', 'career.stat.driver.driving': 'Legacy stat hook', 'career.stat.beasts.speed': 'Legacy stat hook',
  'career.deathRisk.pct': 'Legacy Iron Constitution hook', 'race.strategy.uses': 'Legacy Master Strategist hook', 'career.market.extraDriver': 'Veteran Recruiters market hook',
  'career.reputation.pct': 'Renown Series award bonus',
};
export function effectReport() {
  const upgrades = UPGRADE_CATALOG.map(u => {
    const s = slug(u.id), e = FACTION_EFFECTS[u.id];
    const status = e || SERVICES[s] || WIRED_ELSEWHERE[s] ? 'wired' : 'waiting';
    const where = e ? e[0] : SERVICES[s] ? 'regional service restore' : WIRED_ELSEWHERE[s] ?? WAITING[s] ?? 'not yet placed';
    return {id: u.id, name: u.name, status, where};
  });
  const talents = TALENTS.map(t => {
    const keys = t.effect.map(([k]) => k), wired = keys.filter(k => MASTERY_WIRED[k]);
    const status = wired.length === keys.length ? 'wired' : wired.length ? 'partial' : 'waiting';
    const where = keys.map(k => MASTERY_WIRED[k] ?? (k.startsWith('race.') ? 'frozen for the arcade race packet (Step 2 reads it)' : 'Step 2: ' + k)).join('; ');
    return {id: t.id, name: t.name, status, where};
  });
  return {upgrades, talents};
}
export {FACTION_EFFECTS};
