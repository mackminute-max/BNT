// Stable facility ledgers (Game Flow Bible v1.0 GF-002, Step 2 phase 4): Barn, Workshop, Bunk House, Rock of Legend,
// and the Training Grounds' Training Yard and Practice Track. They share the Town ledger controller (town/town.js):
// each page gives its tabs, a builder, its confirmations, its presentation-only actions and its career commands.
// Page keys keep the older routes (roster, workshop, facilities, records) so every existing link still lands.
import {BARN_TABS, barnPage, barnDo, barnConfirm, currentDraft} from './barn.js';
import {WORKSHOP_TABS, workshopPage, workshopDo, workshopConfirm} from './workshop.js';
import {BUNK_TABS, bunkPage, bunkConfirm} from './bunk.js';
import {ROCK_TABS, rockPage} from './rock.js';
import {YARD_TABS, yardPage, yardConfirm} from './yard.js';
import {PRACTICE_TABS, practicePage} from './practice.js';

export const STABLE_PAGES = Object.freeze({
  roster: {label: 'Barn', tabs: BARN_TABS, build: barnPage, confirm: barnConfirm, act: barnDo},
  workshop: {label: 'Workshop', tabs: WORKSHOP_TABS, build: workshopPage, confirm: workshopConfirm, act: workshopDo},
  facilities: {label: 'Bunk House', tabs: BUNK_TABS, build: bunkPage, confirm: bunkConfirm},
  records: {label: 'Rock of Legend', tabs: ROCK_TABS, build: rockPage},
  yard: {label: 'Training Yard', tabs: YARD_TABS, build: yardPage, confirm: yardConfirm},
  practice: {label: 'Practice Track', tabs: PRACTICE_TABS, build: practicePage, first: 'practice'},
});

// Save Turnout: the draft applied with the existing commands, removals first so the slots are free.
// team() reads the current selection; selectTeam(kind, id) is the active-team toggle the old Barn buttons used;
// ctx(type, payload) runs a quoted transaction; e5(type, payload) a career command; state() the live career.
export async function saveTurnout(draft, {state, team, selectTeam, ctx, e5}) {
  for (const id of team().beastIds) if (id && !draft.beastIds.includes(id)) await selectTeam('beasts', id);
  if (draft.driverId !== team().driverId) await selectTeam('personnel', draft.driverId ?? team().driverId);
  if (draft.chariotId !== team().chariotId) await selectTeam('chariots', draft.chariotId ?? team().chariotId);
  for (const id of draft.beastIds) if (id && !team().beastIds.includes(id)) await selectTeam('beasts', id);
  if (draft.chariotId) {
    const r = () => state().management.registries, fitted = () => r().chariots[draft.chariotId]?.references?.equipment ?? [];
    for (const id of fitted().filter(x => !draft.fittings.includes(x))) await ctx('equipment.detach', {equipmentId: id});
    for (const id of draft.fittings.filter(x => !fitted().includes(x))) {
      if (r().equipment[id]?.references?.installedOn?.length) await ctx('equipment.detach', {equipmentId: id});
      await ctx('equipment.install', {equipmentId: id, chariotId: draft.chariotId});
    }
  }
  const g = state().m6.gear;
  if (draft.weapon !== (g?.equipped.weapon ?? 'mace')) await e5('m6.gearEquip', {kind: 'weapon', gearId: draft.weapon, confirmed: true});
  if (draft.item !== (g?.equipped.item ?? null)) await e5('m6.gearEquip', {kind: 'item', gearId: draft.item, confirmed: true});
}
export {currentDraft};
