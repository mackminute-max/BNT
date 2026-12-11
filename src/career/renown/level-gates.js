// Renown Level gates on career commands (2026-12-11). One check before each command runs (transactM6), so
// every route into a gated system (ledger stamps, controller, developer console) meets the same rule.
// Kept apart from levels.js so the level maths has no imports from the Staff and Facilities modules.
import {requireLevel, seriesGate, FACILITY_UNLOCK, staffKey} from './levels.js';
import {IMPROVEMENTS} from '../m6/facilities.js';
import {professionByName} from '../m6/staff-catalog.js';
import {offerProfile} from '../m6/staff.js';

// Workplace of a Specialist market offer: a facility id (stable-based) or null (field-based).
export function offerWorkplace(s, offer) {
  const name = professionByName(offer?.template?.role)?.name ?? offerProfile(s.career.id, offer.id, offer.tier).profession;
  return professionByName(name)?.workplace ?? null;
}
const facilityKey = id => FACILITY_UNLOCK[id] ?? null;

export function gateCommand(s, t) {
  if (!s?.m6?.renown) return;
  const p = t.payload ?? {};
  switch (t.type) {
    case 'm6.ambitionAccept': return requireLevel(s, 'goals');
    case 'm6.goalAccept': return requireLevel(s, 'renownGoals');
    case 'm6.buildFacility': { const k = facilityKey(p.facilityId); return k && requireLevel(s, k); }
    case 'm6.buildImprovement': { const k = facilityKey(IMPROVEMENTS[p.improvementId]?.facility); return k && requireLevel(s, k); }
    case 'm6.train': return requireLevel(s, 'training');
    case 'm6.masteryCommit': case 'm6.masteryExchange': return requireLevel(s, 'mastery');
    case 'market.acquire': {
      const o = s.management.registries.marketOffers?.[p.offerId];
      if (o?.category !== 'specialist') return;
      return requireLevel(s, staffKey(offerWorkplace(s, o)));
    }
    case 'e5.register': {
      const d = s.e5.board.find(b => b.id === p.templateId), why = seriesGate(s, d);
      if (why) throw Error(why);
      return;
    }
    default: return;
  }
}
