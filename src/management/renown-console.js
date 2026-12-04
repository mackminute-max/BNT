// TEMPORARY Step 1 console for Renown and Mastery (function only; Step 2 rebuilds the interface).
// Replaces the old Factions panels and the Legacy page in Renown careers. Every action goes through the real
// career commands; the "dev" grant buttons are for internal testing and publish straight to the save.
import {FACTION_IDS, factionTotal, raceEarned, wallet, overall, standing} from '../career/renown/ledger.js';
import {UPGRADES, upgradesOf, purchaseCheck, superseded, isRepeatable} from '../career/renown/upgrades.js';
import {GOALS, progressOf} from '../career/renown/goals.js';
import {championshipStatus, invitationalStatus, accessibleRegions} from '../career/renown/regions.js';
import {effectReport} from '../career/renown/effects.js';
import {TALENTS, BRANCHES, BRANCH_NAMES, rankCost} from '../career/mastery/catalog.js';
import {review, available, EXCHANGE, exchangeExcess} from '../career/mastery/build.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const NAMES = {authority: 'Charioteers’ Racing Authority', ring: 'Velmoran Lending Assembly'};
const nameOf = id => NAMES[id] ?? 'House of ' + id.slice(6);
const CSS = `<style>.rc{font-size:14px}.rc table{border-collapse:collapse;width:100%;margin:.4em 0}.rc td,.rc th{border-bottom:1px solid #8884;padding:3px 6px;text-align:left;vertical-align:top}.rc .muted{opacity:.65}.rc button{margin:1px 2px;padding:2px 8px}.rc details{margin:.4em 0}.rc summary{cursor:pointer;font-weight:600}.rc .ok{color:#2a7}.rc .warn{color:#c63}</style>`;
const curRegion = s => s.m6.world?.currentNation ?? s.m6.owner.startingNation;
let draft = null;   // Mastery draft build, kept until confirmed or reset
const openBranches = new Set();

// ---- Renown -------------------------------------------------------------------------------------
function factionBlock(s, id) {
  const r = s.m6.renown, l = r.ledger, between = !s.championshipFoundation.activeId, present = !id.startsWith('house-') || id === 'house-' + curRegion(s);
  const rows = upgradesOf(id).map(u => {
    const owned = r.upgrades.owned.includes(u.id), c = purchaseCheck(l, r.upgrades, u.id, {present, inChampionship: !between});
    const state = owned ? (superseded(r.upgrades, u.id) ? 'replaced' : 'owned') : c.ok ? `<button data-rc-buy="${esc(u.id)}">Buy</button>` : `<span class="muted">${esc(c.reason)}</span>`;
    return `<tr><td>${esc(u.name)}${isRepeatable(u) ? ' <span class="muted">(service)</span>' : ''}</td><td>${esc(u.effect)}</td><td>${u.renown}</td><td>${u.rep}</td><td>${owned && !isRepeatable(u) ? `<span class="ok">${state}</span>` : state}</td></tr>`;
  }).join('');
  const region = id.startsWith('house-') ? id.slice(6) : null;
  const gates = region ? `<p>Championship: ${championshipStatus(r.regions, l, region).ok ? '<span class="ok">open</span>' : esc(championshipStatus(r.regions, l, region).reason)} · Invitational: ${region === 'N5' ? 'none' : invitationalStatus(r.regions, l, region).ok ? '<span class="ok">open</span>' : esc(invitationalStatus(r.regions, l, region).reason)}</p>` : '';
  const offers = (r.goals.offers[id] ?? []).map(g => `<li>${esc(GOALS[g].name)} (${GOALS[g].tier}): ${esc(GOALS[g].text)} ${between ? `<button data-rc-accept="${esc(g)}">Accept</button>` : ''}</li>`).join('');
  return `<details><summary>${esc(nameOf(id))}: ${factionTotal(l, id)} Renown (${standing(factionTotal(l, id))}), ${raceEarned(l, id)} race-earned</summary>${gates}
   <table><tr><th>Upgrade</th><th>Effect</th><th>Renown needed</th><th>Cost</th><th></th></tr>${rows}</table>
   <p><b>Goal offers</b></p>${offers ? `<ul>${offers}</ul>` : '<p class="muted">No offers this cycle.</p>'}</details>`;
}
export function renownConsolePage(s) {
  const r = s.m6.renown, l = r.ledger, between = !s.championshipFoundation.activeId;
  const active = r.goals.active.map(a => { const p = progressOf(a); return `<li>${esc(GOALS[a.id].name)}: ${esc(GOALS[a.id].text)} (${p.have}/${p.need}) ${between ? `<button data-rc-drop="${esc(a.id)}">Drop</button>` : ''}</li>`; }).join('');
  const log = l.log.slice(-8).reverse().map(e => `<li>${esc(JSON.stringify(e))}</li>`).join('');
  return `<section class="hs-panel rc" id="rc-renown">${CSS}<h2>Renown (temporary console)</h2>
   <p>Overall Renown <b>${overall(l)}</b> · Reputation to spend <b>${wallet(l)}</b> · Spent ${l.spent} · Cycle ${r.regions.cycle} · Region ${esc(curRegion(s))} · Goals done ${r.goals.done}</p>
   <p>Regions open: ${accessibleRegions(r.regions).map(id => `${id}${r.regions.victories[id] ? ' ★' + r.regions.victories[id] : ''}`).join(', ')}</p>
   <h3>Active Goals</h3>${active ? `<ul>${active}</ul>` : '<p class="muted">None. Accept up to three from the factions below.</p>'}
   ${FACTION_IDS.map(id => factionBlock(s, id)).join('')}
   <details><summary>Recent ledger entries</summary><ul>${log}</ul></details>
   <p class="muted">Dev: <button data-rc-dev="renown">+100 Renown with every faction</button><button data-rc-dev="rep">+200 Reputation</button><button data-rc-dev="mp">+20 Mastery Points</button></p>
   ${reportBlock()}</section>`;
}
function reportBlock() {
  const r = effectReport(), rows = list => list.filter(x => x.status !== 'wired').map(x => `<tr><td>${esc(x.name)}</td><td>${x.status}</td><td>${esc(x.where)}</td></tr>`).join('');
  return `<details><summary>Effects not yet wired (${r.upgrades.filter(x => x.status !== 'wired').length} upgrades, ${r.talents.filter(x => x.status !== 'wired').length} talents)</summary><table>${rows(r.upgrades)}${rows(r.talents)}</table></details>`;
}

// ---- Mastery ------------------------------------------------------------------------------------
export function masteryConsole(s) {
  const m = s.m6.mastery, d = draft ?? structuredClone(m.owned), rv = review(m, d), between = !s.championshipFoundation.activeId;
  const row = t => { const have = d[t.id] ?? 0; return `<tr><td>${esc(t.name)}${t.group ? ` <span class="muted">[${esc(t.group)}]</span>` : ''}</td><td>${t.tier}</td><td>${rankCost(t)}</td><td>${have}/${t.ranks}</td><td>${esc(t.text)}</td><td>${between ? `<button data-rc-t="${t.id}" data-rc-d="1">+</button><button data-rc-t="${t.id}" data-rc-d="-1">−</button>` : ''}</td></tr>`; };
  const branch = b => `<details data-rc-branch="${b}"${openBranches.has(b) ? ' open' : ''}><summary>${esc(BRANCH_NAMES[b] ?? 'Shared Mastery (choose one)')}</summary><table><tr><th>Talent</th><th>Tier</th><th>MP/rank</th><th>Rank</th><th>Effect</th><th></th></tr>${TALENTS.filter(t => t.branch === b).map(row).join('')}</table></details>`;
  const changes = [...rv.gained.map(g => `+ ${g.id} ${g.from}→${g.to}`), ...rv.lost.map(g => `− ${g.id} ${g.from}→${g.to}`)].join(', ');
  return `<section class="hs-panel rc" id="rc-mastery">${CSS}<h2>Mastery (temporary console)</h2>
   <p>Earned <b>${m.earned} MP</b> · In the build ${rv.cost} · Free ${available(m)} · Exchange spent ${m.spent}${between ? '' : ' · <span class="warn">Locked during a championship</span>'}</p>
   ${changes ? `<p>Draft: ${esc(changes)} · Remaining after confirm ${rv.remaining}</p>` : ''}${rv.problems.map(p => `<p class="warn">${esc(p)}</p>`).join('')}${rv.grants.length ? `<p>One-time rewards on confirm: ${esc(rv.grants.join(', '))}</p>` : ''}
   ${between ? `<p><button data-rc-commit ${rv.ok && changes ? '' : 'disabled'}>Confirm build</button><button data-rc-reset>Reset draft</button><button data-rc-clear>Clear all (refund)</button></p>` : ''}
   ${BRANCHES.map(branch).join('')}${branch('shared')}
   <details><summary>Mastery Exchange (spare points only: ${exchangeExcess(m)})</summary><ul>${EXCHANGE.map(e => `<li>${esc(e.name)} (${e.cost} MP): ${esc(e.text)} ${between ? `<button data-rc-ex="${e.id}">Buy</button>` : ''}</li>`).join('')}</ul></details></section>`;
}

// ---- binding ------------------------------------------------------------------------------------
export function bindRenownConsole(root, s, port, run) {
  if (!s?.m6?.renown) return;
  for (const b of root.querySelectorAll('[data-rc-buy]')) b.onclick = () => run(() => port.e5('m6.renownBuy', {upgradeId: b.dataset.rcBuy, confirmed: true}), 'Bought.');
  for (const b of root.querySelectorAll('[data-rc-accept]')) b.onclick = () => run(() => port.e5('m6.goalAccept', {goalId: b.dataset.rcAccept, confirmed: true}), 'Goal accepted.');
  for (const b of root.querySelectorAll('[data-rc-drop]')) b.onclick = () => run(() => port.e5('m6.goalDrop', {goalId: b.dataset.rcDrop, confirmed: true}), 'Goal dropped.');
  for (const b of root.querySelectorAll('[data-rc-dev]')) b.onclick = () => run(() => port.e5('m6.devGrant', {kind: b.dataset.rcDev, confirmed: true}), 'Granted.');
  for (const b of root.querySelectorAll('[data-rc-ex]')) b.onclick = () => run(() => port.e5('m6.masteryExchange', {itemId: b.dataset.rcEx, confirmed: true}), 'Bought.');
  const sec = root.querySelector('#rc-mastery');
  if (!sec) return;
  const redraw = () => { const cur = port.store?.state ?? s; sec.outerHTML = masteryConsole(cur); bindRenownConsole(root, cur, port, run); };
  for (const d of sec.querySelectorAll('[data-rc-branch]')) d.addEventListener('toggle', () => { if (d.open) openBranches.add(d.dataset.rcBranch); else openBranches.delete(d.dataset.rcBranch); });
  for (const b of sec.querySelectorAll('[data-rc-t]')) b.onclick = () => {
    draft ??= structuredClone(s.m6.mastery.owned);
    const t = TALENTS.find(x => x.id === b.dataset.rcT), n = Math.max(0, Math.min(t.ranks, (draft[t.id] ?? 0) + Number(b.dataset.rcD)));
    if (n) draft[t.id] = n; else delete draft[t.id];
    redraw();
  };
  sec.querySelector('[data-rc-reset]')?.addEventListener('click', () => { draft = null; redraw(); });
  sec.querySelector('[data-rc-clear]')?.addEventListener('click', () => { draft = {}; redraw(); });
  sec.querySelector('[data-rc-commit]')?.addEventListener('click', () => { const owned = draft; draft = null; run(() => port.e5('m6.masteryCommit', {owned, confirmed: true}), 'Mastery build confirmed.'); });
}
// Console helpers for internal testing from the browser devtools.
globalThis.BNT_DEV = {
  state: () => globalThis.BNT_M1?.port?.store?.state,
  grant: kind => globalThis.BNT_M1.port.e5('m6.devGrant', {kind, confirmed: true}),
  report: effectReport,
};
