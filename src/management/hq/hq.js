import {meterText} from '../meters.js';
// Headquarters (Game Flow Bible v1.0 GF-002.01 and BNT_HQ_Completion_Specifications_v1.0): an open ledger on the
// owner's desk with seven physical tabs on the right (Overview, Day to Day, Goals, Mastery, Renown, Treasury,
// Facilities), ribbon bookmarks along the bottom for sections with subpages, ink stamps for actions and a circular
// return to the Stable. Every action goes through the real career commands; navigation changes nothing.
import {esc, stamp, bar, NATION_NAME} from './text.js';
import {art} from './shell.js';
import {FACTIONS, factionName} from './factions-content.js';
import {portraitImg, ownerFacts, personFacts} from '../../presentation/media/portraits.js';
import {emblemSvg} from '../../presentation/frame/emblems.js';
import {AMBITIONS, AMBITION_BY_ID, availability, progressOf as ambitionProgress, REWARDS} from '../../career/stable/ambitions.js';
import {currentCycle, advanceCycleCheck, cycleWages} from '../../career/stable/career.js';
import {tabInner} from './tabglyph.js';
import {FACTION_IDS, NEUTRAL_IDS, factionTotal, raceEarned, wallet, overall, standing} from '../../career/renown/ledger.js';
import {UPGRADES, upgradesOf, purchaseCheck, superseded, isRepeatable} from '../../career/renown/upgrades.js';
import {GOALS, TIERS, progressOf as renownProgress, acceptCheck, suspended, ACTIVE_LIMIT, goalText} from '../../career/renown/goals.js';
import {championshipStatus, invitationalStatus, accessible} from '../../career/renown/regions.js';
import {TALENTS, TALENT_BY_ID, BRANCHES, BRANCH_NAMES, rankCost, isShared, isCapstone} from '../../career/mastery/catalog.js';
import {review, available, buildCost, branchInvested, buildProblems, EXCHANGE, exchangeExcess, exchangeUnlocked, PRESET_LIMIT} from '../../career/mastery/build.js';
import {FACILITIES, FACILITY_IDS, buildPrice, levelOf, facilityLevels, upkeepFor, maxLevel, isSuspended} from '../../career/m6/facilities.js';
import {CAPABILITIES} from '../../career/m6/staff-catalog.js';
import {confirmAction} from '../startup/dialogs.js';
import {facilityStatus, facilitiesSummary, facilityDetail} from './facilities-ui.js';
import {hasStaff, staffRoster, formPayload} from './staff-ui.js';
import {opened, lockText, levelProgress, UNLOCK_NAMES} from '../../career/renown/levels.js';

export const HQ_TABS = Object.freeze([['overview', 'Overview'], ['daytoday', 'Day to Day'], ['goals', 'Goals'], ['mastery', 'Mastery'], ['renown', 'Renown'], ['treasury', 'Treasury'], ['facilities', 'Facilities']]);
export const BOOKMARKS = Object.freeze({daytoday: ['Agenda', 'Maintenance', 'Events'], goals: ['Active Goals', 'Long Term', 'Short Term'], renown: ['Overview', 'Factions', 'Upgrades', 'Goals'], treasury: ['Overview', 'Expenses', 'Ledger']});
const STAFF_FACILITIES = Object.freeze([
  {id: 'hq', name: 'Headquarters', job: 'Manage the Stable: goals, Mastery, Renown, accounts and improvements.', page: null},
  {id: 'barn', name: 'Barn', job: 'Beasts and Turnouts.', page: 'roster', build: 'barn'},
  {id: 'workshop', name: 'Workshop', job: 'Chariots, gear and weapons.', page: 'workshop', build: 'workshop'},
  {id: 'bunkhouse', name: 'Bunk House', job: 'Drivers and staff.', page: 'facilities', build: 'bunkhouse'},
  {id: 'yard', name: 'Training Grounds', job: 'Training and the Practice Track.', page: 'training', build: 'yard'},
  {id: 'rock', name: 'Rock of Legend', job: 'The Stable’s sporting honors and its fallen.', page: 'records'},
  {id: 'hall', name: 'Recruitment Hall', job: 'More and better recruits at each market renewal.', page: null, build: 'hall'},
  {id: 'infirmary', name: 'Infirmary', job: 'Care for the injured and better odds in a deadly wreck.', page: 'services', build: 'infirmary'},
]);
const between = s => !s.championshipFoundation.activeId;
const rewardText = r => r.mp > 0 ? `${r.gold} Gold and ${r.mp} Mastery Point${r.mp === 1 ? '' : 's'}` : `${r.gold} Gold`;
const region = s => s.m6.world?.currentNation ?? s.m6.owner.startingNation;
const active = s => { const id = s.championshipFoundation.activeId; return id ? s.championshipFoundation.instances[id] : null; };
const page = (title, body, cls = '') => `<div class="hq-page-inner ${cls}"><h2 class="hq-title">${esc(title)}</h2>${body}</div>`;
const empty = text => `<p class="hq-empty">${esc(text)}</p>`;
const kv = (k, v) => `<div class="hq-kv"><span>${esc(k)}</span><b>${v}</b></div>`;

export function createHeadquarters({port, run, navigate, render}) {
  // Transient presentation memory only: never part of the career.
  const ui = {tab: 'overview', sub: {}, sel: {}, tree: false, overlay: null, draft: null, node: null, preset: null, period: 'current', filter: 'all'};
  const sub = t => ui.sub[t] ?? BOOKMARKS[t]?.[0] ?? null;
  const e5 = (type, payload, done) => run(() => port.e5(type, {...payload, confirmed: true}), done);

  function open(tab, subpage, selection) { ui.tab = tab; if (subpage) ui.sub[tab] = subpage; if (selection) Object.assign(ui.sel, selection); ui.tree = false; ui.overlay = null; }

  // ---------------------------------------------------------------- Overview (GF-002.01.01)
  function goalSlot(label, slot, find) {
    if (!slot) return `<div class="hq-slot hq-slot-empty"><div class="hq-slot-h">${esc(label)}</div><p class="hq-muted">No goal selected.</p>${find}</div>`;
    return `<div class="hq-slot"><div class="hq-slot-h">${esc(label)}</div><b>${esc(slot.name)}</b><p>${esc(slot.text)}</p>${bar(slot.have, slot.need)}${slot.reward ? `<p class="hq-reward">Reward: ${esc(slot.reward)}</p>` : ''}${slot.status ? `<p class="hq-status">${esc(slot.status)}</p>` : ''}${slot.action ?? ''}</div>`;
  }
  const amb = (s, key) => { const a = s.m6.stable?.ambitions?.[key]; if (!a) return null; const d = AMBITION_BY_ID[a.id], p = ambitionProgress(a); return {name: d.name, text: d.text, have: p.have, need: p.need, reward: rewardText(REWARDS[key]), id: a.id}; };
  const renownSlots = s => { const r = s.m6.renown; return [0, 1, 2].map(i => { const a = r.goals.active[i]; if (!a) return null; const g = GOALS[a.id], p = renownProgress(a), t = TIERS[g.tier]; return {name: g.name, text: goalText(a.id, a), have: p.have, need: p.need, id: a.id, reward: `${t.renown} Renown, ${t.bonus} Reputation, ${Math.round(t.gold * (a.goldFactor ?? 1))} Gold`, status: suspended(a, region(s)) ? `Suspended: progresses only in ${NATION_NAME[a.faction.slice(6)]}` : `${factionName(a.faction)}`}; }); };
  function overview(s, v) {
    const p = v.presentation ?? port.durableView?.runtime?.presentation ?? {}, o = s.m6.owner, r = s.management.registries, cap = Object.values(r.properties)[0]?.capacities ?? {};
    const sums = s.m6.summaries, starts = sums.reduce((n, m) => n + m.starts, 0), wins = sums.reduce((n, m) => n + m.raceWins, 0), pods = sums.reduce((n, m) => n + m.podiums, 0), titles = sums.filter(m => m.won).length;
    const count = k => Object.keys(r[k] ?? {}).length;
    const left = page('Stable Overview', `<div class="hq-ident">${portraitImg(ownerFacts(s), 'hq-portrait', 'Owner portrait')}<div>
      <div class="hq-brand">${p.emblem ? `<span class="hq-emblem">${emblemSvg(p.emblem, p.primary, p.secondary)}</span>` : ''}<b>${esc(s.career.name)}</b></div>
      ${kv('Owner', esc(s.profile.name))}${kv('Home nation', esc(NATION_NAME[o.startingNation] ?? o.startingNation))}${kv('Current region', esc(NATION_NAME[region(s)] ?? region(s)))}
      ${p.primary ? `<div class="hq-kv"><span>Team colors</span><b><i class="hq-swatch" style="background:${esc(p.primary)}"></i><i class="hq-swatch" style="background:${esc(p.secondary)}"></i></b></div>` : ''}
      ${s.m6.mastery?.exchange.includes('founders-mark') ? '<p class="hq-mark">Founder’s Mark</p>' : ''}</div></div>
      <h3>Stable Roster</h3>${kv('Drivers', `${count('personnel')} / ${cap.drivers ?? '—'}`)}${kv('Draft Beasts', `${count('beasts')} / ${cap.beasts ?? '—'}`)}${kv('Chariots', `${count('chariots')} / ${cap.chariots ?? '—'}`)}${kv('Support Staff', `${count('specialists')} / ${cap.specialists ?? '—'}`)}
      <h3>Competitive Record</h3>${kv('Races Entered', starts)}${kv('Race Victories', wins)}${kv('Podium Finishes', pods)}${kv('Series Victories', titles)}`);
    const find = (label, attrs) => stamp(label, 'go', attrs);
    const rs = renownSlots(s);
    const right = page('Active Goals', goalSlot('Long Term Goal', amb(s, 'long'), find('Find Goal', 'data-hq-open="goals:Long Term"'))
      + goalSlot('Short Term Goal', amb(s, 'short'), find('Find Goal', 'data-hq-open="goals:Short Term"'))
      + rs.map((g, i) => goalSlot('Renown Goal ' + ['I', 'II', 'III'][i], g, find('Find Goal', 'data-hq-open="renown:Goals"'))).join(''), 'hq-scroll');
    return [left, right];
  }

  // ---------------------------------------------------------------- Day to Day (GF-002.01.02)
  const hurt = s => { const r = s.management.registries, out = []; for (const [k, role] of [['personnel', 'driver'], ['beasts', 'beast']]) for (const a of Object.values(r[k])) if (a.injury && a.injury !== 'Healthy') out.push({a, role, kind: k}); return out; };
  const damaged = s => Object.values(s.management.registries.chariots).filter(c => c.status !== 'Destroyed' && (c.integrity < 100 || c.condition < 100 || c.wear > 0));
  function agenda(s, v) {
    const items = [], add = (group, text, label, attrs, kind = 'nav') => items.push({group, text, action: stamp(label, kind, attrs)});
    const x = active(s);
    for (const {a} of hurt(s)) add('Needs attention', `${a.name}: ${a.injury} injury`, 'Arrange Treatment', 'data-go="services"', 'cond');
    for (const c of damaged(s)) add('Needs attention', `${c.name}: integrity ${Math.round(c.integrity)}, wear ${Math.round(c.wear)}`, 'Arrange Repairs', 'data-go="services"', 'cond');
    for (const c of Object.values(s.management.registries.contracts)) if (c.lifecycle === 'expired-pending-decision') add('Needs attention', `${c.name}: contract expired`, 'Review Contract', 'data-go="facilities"', 'urgent');
    if (!v.readiness?.eligible && !x) add('Needs attention', 'Your turnout is not ready to race.', 'Review Turnout', 'data-go="roster"', 'urgent');
    if (x) add('Racing', `${x.offer.value.name} is under way.`, 'Open Series', 'data-go="championships"', 'go');
    else add('Racing', 'No Series entered.', 'Find Series', 'data-go="championships"', 'go');
    const st = s.m6.stable?.ambitions;
    if (st && !st.long) add('Assignments', 'Long Term Goal slot is open.', 'Find Goal', 'data-hq-open="goals:Long Term"', 'go');
    if (st && !st.short) add('Assignments', 'Short Term Goal slot is open.', 'Find Goal', 'data-hq-open="goals:Short Term"', 'go');
    if (s.m6.renown.goals.active.length < ACTIVE_LIMIT) add('Assignments', `${ACTIVE_LIMIT - s.m6.renown.goals.active.length} Renown Goal slot(s) open.`, 'Find Renown Goal', 'data-hq-open="renown:Goals"', 'go');
    add('Assignments', 'Drivers and beasts can be trained.', 'Assign Training', 'data-go="yard"', 'nav');
    for (const id of FACILITY_IDS) if (isSuspended(s, id)) add('Needs attention', `${FACILITIES[id].name} is suspended: upkeep unpaid.`, 'Recommission', `data-hq-open="facilities" data-hq-sel="facility:${id}"`, 'urgent');
    const lv = facilityLevels(s), next = FACILITY_IDS.find(id => levelOf(lv, id) < maxLevel(id) && buildPrice(s, id, levelOf(lv, id)) <= s.career.treasury);
    if (next && between(s)) add('Assignments', `${FACILITIES[next].name} can be improved.`, 'Upgrade Facility', `data-hq-open="facilities" data-hq-sel="facility:${next === 'bunkhouse' ? 'bunkhouse' : next}"`, 'go');
    const wages = cycleWages(s), upkeep = upkeepFor(s);
    add('Finances', `Salaries ${wages} Gold per Cycle${upkeep ? `, upkeep ${upkeep} Gold` : ''}.`, 'View Expenses', 'data-hq-open="treasury:Expenses"', 'nav');
    const groups = [...new Set(items.map(i => i.group))];
    const list = g => items.filter(i => i.group === g).map(i => `<div class="hq-row"><span>${esc(i.text)}</span>${i.action}</div>`).join('');
    const attention = items.some(i => i.group === 'Needs attention');
    return [page('Agenda', (attention ? '' : empty('Nothing requires your attention.')) + groups.filter(g => g !== 'Finances' && g !== 'Assignments').map(g => `<h3>${esc(g)}</h3>${list(g)}`).join(''), 'hq-scroll'),
      page('Assignments', ['Assignments', 'Finances'].map(g => `<h3>${esc(g)}</h3>${list(g)}`).join(''), 'hq-scroll')];
  }
  function maintenance(s) {
    const thumb = (id, role) => portraitImg(personFacts(s, id, role), 'hq-thumb');
    const rows = hurt(s).map(({a, role}) => `<div class="hq-row">${thumb(a.id, role)}<span><b>${esc(a.name)}</b><br>${esc(a.injury)} injury · condition ${Math.round(a.condition)} · ${role === 'driver' ? 'Nerve ' + meterText(a.strain) : 'Endurance ' + meterText(a.fatigue)}<br><small>Injuries ease one step each Cycle.</small></span>${stamp('Review', 'nav', 'data-go="services"')}</div>`)
      .concat(damaged(s).map(c => `<div class="hq-row"><span><b>${esc(c.name)}</b><br>${esc(c.status)} · integrity ${Math.round(c.integrity)} · Wear ${meterText(c.wear)}</span>${stamp('Review', 'nav', 'data-go="services"')}</div>`)).join('');
    return [page('Recovery and Repairs', rows || empty('No recovery or repairs required.'), 'hq-scroll'), page('Training and Upgrades', empty('No training or upgrades in progress.') + '<p class="hq-muted">Training and facility work complete as soon as you confirm them.</p>', 'hq-scroll')];
  }
  function events(s) {
    const x = active(s), c = advanceCycleCheck(s);
    let series;
    if (x) {
      const n = x.offer.value.schedule?.length ?? 0, done = x.raceResults.length, place = (x.standings ?? []).findIndex(r => r.id === x.playerId) + 1;
      series = `<div class="hq-slot"><div class="hq-slot-h">Active Series</div><b>${esc(x.offer.value.name)}</b>${kv('Races', `${done} / ${n}`)}${place ? kv('Standing', place) : ''}${done < n ? kv('Next race', done + 1) : ''}${stamp('Open Series', 'nav', 'data-go="championships"')}</div>`;
    } else series = `<div class="hq-slot hq-slot-empty"><div class="hq-slot-h">Series</div><p class="hq-muted">No Series is active.</p>${stamp('Find Series', 'go', 'data-go="championships"')}</div>`;
    const cyc = `<div class="hq-slot"><div class="hq-slot-h">Cycle</div><p class="hq-big">Cycle ${currentCycle(s)}</p><p>Each Series race you complete advances one Cycle.${x ? '' : ' With no Series under way you may advance one Cycle here: salaries are paid and injuries ease. Facilities give their care when a Series ends.'}</p>
      ${stamp('Advance Cycle', c.ok ? 'cond' : 'off', 'data-hq-advance', !c.ok)}${c.ok ? `<p class="hq-muted">Costs ${c.wages} Gold in salaries.</p>` : `<p class="hq-reason">${esc(c.reason)}</p>`}</div>`;
    const specials = (s.e5.board ?? []).filter(d => d.m6?.special).map(d => `<div class="hq-row"><span><b>${esc(d.offer.value.name ?? 'Special event')}</b><br><small>${esc(d.m6.special.kind ?? d.m6.special)}</small></span>${stamp('View Event', 'nav', 'data-go="championships"')}</div>`).join('');
    const goals = s.m6.renown.goals.active.map(a => `<div class="hq-row"><span><b>${esc(GOALS[a.id].name)}</b><br><small>${esc(factionName(a.faction))}</small></span>${stamp('Review', 'nav', `data-hq-open="renown:Goals" data-hq-sel="rgoal:${esc(a.id)}"`)}</div>`).join('');
    return [page('Commitments', series + cyc, 'hq-scroll'), page('Special Events', (specials + goals) || empty('No special events available.'), 'hq-scroll')];
  }

  // ---------------------------------------------------------------- Goals (GF-002.01.03)
  function activeGoals(s) {
    const slot = (label, a, key) => goalSlot(label, a, stamp('Find Goal', 'go', `data-hq-open="goals:${key}"`)).replace('</div>', '</div>') + '';
    const withReview = (a, key) => a && {...a, action: stamp('Review', 'nav', `data-hq-open="goals:${key}" data-hq-sel="amb:${a.id}"`)};
    const left = page('Stable Ambitions', slot('Short Term Goal', withReview(amb(s, 'short'), 'Short Term'), 'Short Term') + slot('Long Term Goal', withReview(amb(s, 'long'), 'Long Term'), 'Long Term'), 'hq-scroll');
    const rs = renownSlots(s).map((g, i) => goalSlot('Renown Goal ' + ['I', 'II', 'III'][i], g && {...g, action: stamp('View Renown', 'nav', `data-hq-open="renown:Goals" data-hq-sel="rgoal:${g.id}"`)}, stamp('Find Goal', 'go', 'data-hq-open="renown:Goals"'))).join('');
    return [left, page('Renown Goals', rs, 'hq-scroll')];
  }
  function catalog(s, slot) {
    const a = s.m6.stable.ambitions, list = AMBITIONS.filter(d => d.slot === slot), sel = AMBITION_BY_ID[ui.sel['amb' + slot]] ?? list.find(d => a[slot]?.id === d.id) ?? list[0];
    ui.sel['amb' + slot] = sel.id;
    const state = d => { const c = availability(a, d.id, {inSeries: !between(s)}); return c.active ? 'Active' : c.done ? 'Achieved' : c.ok ? 'Available' : 'Unavailable'; };
    const left = page(slot === 'long' ? 'Long Term Goals' : 'Short Term Goals', `<p class="hq-muted">Slot: ${a[slot] ? '1 / 1 in use' : '0 / 1 in use'}</p><div class="hq-list" role="listbox">${list.map(d => `<button type="button" role="option" class="hq-item ${d.id === sel.id ? 'hq-sel' : ''}" aria-selected="${d.id === sel.id}" data-hq-sel="amb${slot}:${d.id}"><span class="hq-ico" aria-hidden="true">${slot === 'long' ? '&#9733;' : '&#9873;'}</span><span>${esc(d.name)}</span><small class="hq-state hq-state-${state(d).toLowerCase()}">${state(d)}</small></button>`).join('')}</div>`, 'hq-scroll');
    const c = availability(a, sel.id, {inSeries: !between(s)}), cur = a[slot]?.id === sel.id ? a[slot] : null, r = REWARDS[slot];
    const action = cur ? `${bar(ambitionProgress(cur).have, ambitionProgress(cur).need)}${stamp('Active Goal', 'done')} ${between(s) ? stamp('Drop Goal', 'urgent', `data-hq-amb-drop="${sel.id}"`) : ''}`
      : !opened(s, 'goals') ? `${stamp('Accept Goal', 'off', '', true)}<p class="hq-reason">${esc(lockText('goals'))}</p>` : c.ok ? stamp('Accept Goal', 'go', `data-hq-amb-accept="${sel.id}"`) : `${stamp('Accept Goal', 'off', '', true)}<p class="hq-reason">${esc(c.reason)}</p>`;
    const right = page(sel.name, `<div class="hq-bigicon" aria-hidden="true">${slot === 'long' ? '&#9733;' : '&#9873;'}</div><p class="hq-feature">${esc(sel.story)}</p><h3>Objective</h3><p>${esc(sel.text)}</p><h3>Reward</h3><p>${rewardText(r)}.</p><p class="hq-muted">${slot === 'long' ? 'Achievable once per career.' : 'May be taken again after it is achieved.'} No time limit.</p>${action}`, 'hq-scroll hq-center');
    return [left, right];
  }

  // ---------------------------------------------------------------- Mastery (GF-002.01.04)
  function masteryLanding(s) {
    const m = s.m6.mastery, inv = buildCost(m.owned), shared = Object.keys(m.owned).find(id => isShared(TALENT_BY_ID[id])), cap = Object.keys(m.owned).find(id => isCapstone(TALENT_BY_ID[id]));
    const left = page('Mastery', `${opened(s, 'mastery') ? '' : `<p class="hq-reason">${esc(lockText('mastery'))} Mastery Points you earn before then are kept.</p>`}${kv('Available MP', available(m))}${kv('Invested MP', inv)}${kv('Earned MP', m.earned)}<div class="hq-branches">${BRANCHES.map(b => `<div class="hq-branch hq-branch-${b}"><span class="hq-branch-emblem" aria-hidden="true">${BRANCH_GLYPH[b]}</span><b>${esc(BRANCH_NAMES[b])}</b><span>${branchInvested(m.owned, b)} MP</span></div>`).join('')}</div>${stamp('Open Mastery Tree', 'nav', 'data-hq-tree')}${between(s) ? '' : '<p class="hq-reason">Read-only while a Series is under way.</p>'}`);
    const desc = id => id ? `<b>${esc(TALENT_BY_ID[id].name)}</b><p>${esc(TALENT_BY_ID[id].text)}</p>` : '<p class="hq-muted">None chosen.</p>';
    const right = page('Shared Mastery and Capstone', `<h3>Shared Mastery</h3>${desc(shared)}<p class="hq-muted">One Shared Mastery may be owned; it opens advanced talents in every branch.</p><h3>Capstone</h3>${desc(cap)}<p class="hq-muted">Only one Capstone may be owned in the whole tree.</p>${stamp('Mastery Exchange', 'nav', 'data-hq-overlay="exchange"')}`);
    return [left, right];
  }
  function nodeState(m, d, t) {
    const have = d[t.id] ?? 0;
    if (have >= t.ranks) return 'purchased';
    const next = {...d, [t.id]: have + 1}, probs = buildProblems(next);
    if (probs.length) return probs.some(p => /Only one|cannot be owned together/.test(p)) ? 'exclusive' : 'locked';
    return buildCost(next) > m.earned - m.spent ? 'insufficient' : 'available';
  }
  function treeHtml(s) {
    const m = s.m6.mastery, d = ui.draft ?? m.owned, rv = review(m, d), ro = !between(s) || !opened(s, 'mastery'), changed = JSON.stringify(Object.entries(d).sort()) !== JSON.stringify(Object.entries(m.owned).sort());
    const node = t => { const st = nodeState(m, d, t), have = d[t.id] ?? 0; return `<button type="button" class="mt-node mt-b-${t.branch} mt-${st} ${have ? 'mt-has' : ''} ${ui.node === t.id ? 'mt-sel' : ''}" data-mt-node="${t.id}" aria-label="${esc(t.name)}: ${st}, rank ${have} of ${t.ranks}"><span class="mt-glyph" aria-hidden="true">${t.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2)}</span><span class="mt-rank">${have}/${t.ranks}</span><span class="mt-name">${esc(t.name)}</span></button>`; };
    const col = (b, tiers) => `<div class="mt-cell">${TALENTS.filter(t => t.branch === b && tiers.includes(t.tier)).map(node).join('')}</div>`;
    const sel = TALENT_BY_ID[ui.node] ?? null;
    let detail = '<p class="hq-muted">Select a talent to see what it does.</p>';
    if (sel) {
      const have = d[sel.id] ?? 0, st = nodeState(m, d, sel), next = {...d, [sel.id]: have + 1}, probs = have < sel.ranks ? buildProblems(next) : [];
      const refundable = have > 0 && !buildProblems((() => { const x = {...d}; if (have > 1) x[sel.id] = have - 1; else delete x[sel.id]; return x; })()).length;
      detail = `<div class="mt-detail-main"><b class="mt-detail-name">${esc(sel.name)}</b> <span class="hq-muted">${esc(BRANCH_NAMES[sel.branch] ?? 'Shared Mastery')} · ${sel.tier === 'shared' ? 'Shared' : sel.tier === 'capstone' ? 'Capstone' : 'Tier ' + sel.tier} · rank ${have}/${sel.ranks} · ${rankCost(sel)} MP per rank</span><p>${esc(sel.text)}</p>${probs.length ? `<p class="hq-reason">${esc(probs[0])}</p>` : ''}</div>
       <div class="mt-detail-act">${kv('Available MP', rv.remaining)}${kv('Invested MP', rv.cost)}${ro ? `<p class="hq-reason">${opened(s, 'mastery') ? 'Read-only during a Series.' : esc(lockText('mastery'))}</p>` : stamp('Invest', st === 'available' ? 'go' : 'off', `data-mt-invest="${sel.id}"`, st !== 'available') + stamp('Refund', refundable ? 'cond' : 'off', `data-mt-refund="${sel.id}"`, !refundable)}</div>`;
    }
    const draftNote = changed ? `<div class="mt-draft">${rv.ok ? 'Unconfirmed changes.' : esc(rv.problems[0])} ${stamp('Confirm Build', rv.ok ? 'go' : 'off', 'data-mt-commit', !rv.ok || ro)}</div>` : '';
    return `<section class="mt" aria-label="Mastery Tree"><div class="mt-stage" style="background-image:url(${art('mastery-tree')})">
      <div class="mt-cols">${BRANCHES.map(b => `<div class="mt-head"><span class="bt-sr">${esc(BRANCH_NAMES[b])}</span>${branchInvested(d, b)} MP invested</div>`).join('')}
       ${BRANCHES.map(b => col(b, ['capstone'])).join('')}${BRANCHES.map(b => col(b, [3])).join('')}
       <div class="mt-shared"><span class="mt-band-label">Shared Mastery<br>choose one</span>${TALENTS.filter(t => t.tier === 'shared').map(node).join('')}</div>
       ${BRANCHES.map(b => col(b, [2])).join('')}${BRANCHES.map(b => col(b, [1])).join('')}</div>
      <nav class="mt-strip" aria-label="Mastery commands"><button type="button" class="mt-cmd" data-mt-close title="Return to Headquarters" aria-label="Return to Headquarters">&#8630;</button><button type="button" class="mt-cmd" data-hq-overlay="presets" title="Presets" aria-label="Presets">&#9776;</button><button type="button" class="mt-cmd" data-mt-reset title="Reset Build" aria-label="Reset Build" ${ro ? 'disabled' : ''}>&#10227;</button><button type="button" class="mt-cmd" data-mt-discard title="Discard Changes" aria-label="Discard Changes" ${changed ? '' : 'disabled'}>&#10005;</button></nav>
      <div class="mt-detail">${draftNote}<div class="mt-detail-row">${detail}</div></div></div></section>`;
  }
  function presetsOverlay(s) {
    const m = s.m6.mastery, ro = !between(s) || !opened(s, 'mastery'), sel = m.presets.find(p => p.name === ui.preset) ?? m.presets[0] ?? null;
    if (sel) ui.preset = sel.name;
    const slots = Array.from({length: PRESET_LIMIT}, (_, i) => m.presets[i]).map((p, i) => p ? `<button type="button" class="hq-item ${p === sel ? 'hq-sel' : ''}" data-mt-preset="${esc(p.name)}"><span>${esc(p.name)}</span><small>${buildCost(p.build)} MP</small></button>` : `<div class="hq-item hq-item-empty">Empty slot ${i + 1}</div>`).join('');
    let right = '<p class="hq-muted">Save your current build to keep it as a preset.</p>';
    if (sel) {
      const rv = review(m, sel.build), sh = Object.keys(sel.build).find(id => isShared(TALENT_BY_ID[id])), cp = Object.keys(sel.build).find(id => isCapstone(TALENT_BY_ID[id]));
      right = `<h3>${esc(sel.name)}</h3>${BRANCHES.map(b => `<div class="hq-kv"><span>${esc(BRANCH_NAMES[b])}</span><b>${branchInvested(sel.build, b)} MP</b></div>`).join('')}${kv('Shared Mastery', esc(sh ? TALENT_BY_ID[sh].name : 'None'))}${kv('Capstone', esc(cp ? TALENT_BY_ID[cp].name : 'None'))}
       <p class="${rv.ok ? '' : 'hq-reason'}">${rv.ok ? `Eligible: costs ${rv.cost} MP of your ${rv.pool}.` : esc(rv.problems[0])}</p>${ro ? `<p class="hq-reason">${opened(s, 'mastery') ? 'Read-only during a Series.' : esc(lockText('mastery'))}</p>` : stamp('Load Build', rv.ok ? 'cond' : 'off', 'data-mt-load', !rv.ok) + stamp('Rename', 'nav', 'data-mt-rename') + stamp('Delete', 'urgent', 'data-mt-delete')}`;
    }
    const name = `<label class="hq-select">Preset name <input id="mt-preset-name" maxlength="30" value="${esc(sel?.name ?? 'Build ' + (m.presets.length + 1))}"></label>`;
    return overlay('Mastery Presets', `<div class="hq-ov-cols"><div><div class="hq-list">${slots}</div>${ro ? '' : name + stamp('Save Build', m.presets.length < PRESET_LIMIT || sel ? 'go' : 'off', 'data-mt-save') + '<p class="hq-muted">Saving under an existing name replaces that preset.</p>'}</div><div>${right}</div></div>`);
  }
  function exchangeOverlay(s) {
    const m = s.m6.mastery, ro = !between(s), sel = EXCHANGE.find(e => e.id === ui.sel.exchange) ?? EXCHANGE[0], spare = exchangeExcess(m);
    ui.sel.exchange = sel.id;
    const owned = id => !EXCHANGE.find(e => e.id === id).repeatable && m.exchange.includes(id);
    const can = !ro && exchangeUnlocked(m) && sel.cost <= spare && !owned(sel.id);
    const why = ro ? 'The Exchange is closed during a Series.' : !exchangeUnlocked(m) ? 'Fully develop a legal build first: only genuinely spare Mastery Points can be exchanged.' : owned(sel.id) ? 'Already acquired.' : sel.cost > spare ? `Needs ${sel.cost} spare MP.` : '';
    return overlay('Mastery Exchange', `<p>${kv('Available MP', available(m))}${kv('Reserved for a full build', Math.max(0, m.earned - m.spent - spare))}${kv('Exchangeable MP', spare)}</p><div class="hq-ov-cols"><div class="hq-list">${EXCHANGE.map(e => `<button type="button" class="hq-item ${e.id === sel.id ? 'hq-sel' : ''}" data-hq-sel="exchange:${e.id}"><span>${esc(e.name)}</span><small>${e.cost} MP${owned(e.id) ? ' · acquired' : ''}</small></button>`).join('')}</div>
      <div><h3>${esc(sel.name)}</h3><p>${esc(sel.text)}</p>${kv('Cost', sel.cost + ' MP')}${kv('Exchangeable after', Math.max(0, spare - sel.cost))}<p class="hq-reason">Exchanges cannot be undone. Refunds never add exchangeable points.</p>${stamp('Exchange', can ? 'go' : 'off', `data-mt-exchange="${sel.id}"`, !can)}${why ? `<p class="hq-reason">${esc(why)}</p>` : ''}</div></div>`);
  }
  const overlay = (title, body) => `<div class="hq-overlay" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="hq-ov-sheet"><h2 class="hq-ov-title">${esc(title)}</h2><button type="button" class="hq-ov-close" data-hq-overlay="" aria-label="Close">&#10005;</button>${body}</div></div>`;

  // ---------------------------------------------------------------- Renown (GF-002.01.05)
  const isNational = id => id.startsWith('house-');
  const access = (s, id) => { if (!isNational(id)) return 'Continental'; const r = s.m6.renown, n = id.slice(6); if (!accessible(r.regions, n)) return 'Region locked'; return championshipStatus(r.regions, r.ledger, n).ok ? 'Championship open' : 'Access open'; };
  function renownOverview(s) {
    const r = s.m6.renown, l = r.ledger, rs = renownSlots(s);
    const lp = levelProgress(s);
    const left = page('Renown', `<div class="hq-pair">${kv('Renown Level', lp.level)}${kv('Renown earned', overall(l))}${kv('Reputation to spend', wallet(l))}</div>${bar(lp.renown - lp.from, lp.to - lp.from)}<p class="hq-muted">${lp.need} more Renown to Level ${lp.level + 1}${lp.next.length ? ': opens ' + esc(lp.next.map(k => UNLOCK_NAMES[k]).join(', ')) : ''}.</p>
      <h3>Continental Associations</h3>${NEUTRAL_IDS.map(id => `<button type="button" class="hq-item" data-hq-open="renown:Factions" data-hq-sel="faction:${id}"><span>${esc(factionName(id))}</span><small>${factionTotal(l, id)} · ${esc(standing(factionTotal(l, id)))}</small></button>`).join('')}
      <h3>Renown Goals</h3>${rs.map((g, i) => g ? `<div class="hq-row"><span><b>${esc(g.name)}</b> ${g.have}/${g.need}<br><small>${esc(g.status)}</small></span></div>` : `<div class="hq-row hq-muted">Renown Goal ${['I', 'II', 'III'][i]}: empty</div>`).join('')}${stamp('View Goals', 'nav', 'data-hq-open="renown:Goals"')}`, 'hq-scroll');
    const right = page('National Associations', FACTION_IDS.filter(isNational).map(id => `<button type="button" class="hq-item" data-hq-open="renown:Factions" data-hq-sel="faction:${id}"><span><b>${esc(factionName(id))}</b><br><small>${esc(NATION_NAME[id.slice(6)])}</small></span><small>Total ${factionTotal(l, id)} · race ${raceEarned(l, id)}<br>${esc(access(s, id))}</small></button>`).join(''), 'hq-scroll');
    return [left, right];
  }
  const factionSel = s => { const id = FACTION_IDS.includes(ui.sel.faction) ? ui.sel.faction : 'authority'; ui.sel.faction = id; return id; };
  function factionList(s, sel, dataKey = 'faction') {
    const l = s.m6.renown.ledger, here = 'house-' + region(s);
    return `<div class="hq-list">${FACTION_IDS.map(id => `<button type="button" class="hq-item ${id === sel ? 'hq-sel' : ''}" data-hq-sel="${dataKey}:${id}"><span>${esc(factionName(id))}${id === here ? ' <small class="hq-here">current region</small>' : ''}</span><small>${factionTotal(l, id)}</small></button>`).join('')}</div>`;
  }
  function renownFactions(s) {
    const id = factionSel(s), r = s.m6.renown, l = r.ledger, n = isNational(id) ? id.slice(6) : null, f = FACTIONS[id];
    let gates = '';
    if (n) {
      const cs = championshipStatus(r.regions, l, n), is = n === 'N5' ? null : invitationalStatus(r.regions, l, n);
      gates = `<h3>Championship</h3>${bar(Math.min(raceEarned(l, id), 100), 100)}<p class="${cs.ok ? 'hq-ok' : 'hq-reason'}">${cs.ok ? 'Eligible.' : esc(cs.reason)}</p>${is ? `<h3>Invitational</h3>${bar(Math.min(factionTotal(l, id), 50), 50)}<p class="${is.ok ? 'hq-ok' : 'hq-reason'}">${is.ok ? 'Eligible.' : esc(is.reason)}</p>` : ''}${accessible(r.regions, n) ? '' : '<p class="hq-reason">This region is not yet open to your Stable.</p>'}`;
    }
    const right = page(f.name, `<p class="hq-muted">${esc(n ? NATION_NAME[n] : 'Continental')} · ${esc(access(s, id))}</p><p class="hq-feature">${esc(f.desc)}</p>${kv('Faction standing', `${factionTotal(l, id)} (${esc(standing(factionTotal(l, id)))})`)}${kv('Race-earned', raceEarned(l, id))}${gates}
      ${stamp('View Upgrades', 'nav', `data-hq-open="renown:Upgrades" data-hq-sel="ufaction:${id}"`)}${stamp('View Goals', 'nav', `data-hq-open="renown:Goals" data-hq-sel="gfaction:${id}"`)}`, 'hq-scroll');
    return [page('Factions', factionList(s, id), 'hq-scroll'), right];
  }
  function upgradeState(s, u) {
    const r = s.m6.renown, present = !isNational(u.faction) || u.faction === 'house-' + region(s);
    if (r.upgrades.owned.includes(u.id) && !isRepeatable(u)) return superseded(r.upgrades, u.id) ? ['Superseded', 'off'] : ['Acquired', 'nav'];
    const c = purchaseCheck(r.ledger, r.upgrades, u.id, {present, inChampionship: !between(s)});
    return c.ok ? ['Available', 'go', ''] : [c.reason, 'off', c.reason];
  }
  function renownUpgrades(s) {
    const fid = FACTION_IDS.includes(ui.sel.ufaction) ? ui.sel.ufaction : factionSel(s); ui.sel.ufaction = fid;
    const l = s.m6.renown.ledger, list = upgradesOf(fid), sel = UPGRADES[ui.sel.upgrade]?.faction === fid ? UPGRADES[ui.sel.upgrade] : list[0];
    if (sel) ui.sel.upgrade = sel.id;
    const left = page('Upgrades', `<label class="hq-select">Faction <select data-hq-pick="ufaction">${FACTION_IDS.map(id => `<option value="${id}" ${id === fid ? 'selected' : ''}>${esc(factionName(id))}</option>`).join('')}</select></label>${kv('Faction standing', factionTotal(l, fid))}${kv('Reputation to spend', wallet(l))}
      <div class="hq-list">${list.map(u => { const [st] = upgradeState(s, u); return `<button type="button" class="hq-item ${u === sel ? 'hq-sel' : ''}" data-hq-sel="upgrade:${esc(u.id)}"><span>${esc(u.name)}</span><small>${u.rep} Rep · ${esc(st.length > 22 ? 'Unavailable' : st)}</small></button>`; }).join('')}</div>`, 'hq-scroll');
    if (!sel) return [left, page('Upgrades', empty('This faction offers no upgrades.'))];
    const [st, kind] = upgradeState(s, sel);
    const right = page(sel.name, `<p class="hq-muted">${esc(factionName(sel.faction))} · ${isRepeatable(sel) ? 'Regional service (repeatable)' : 'Permanent'}</p><h3>Benefit</h3><p>${esc(sel.effect)}</p><h3>Requirements</h3>${kv('Faction Renown needed', `${sel.renown} (you have ${factionTotal(l, sel.faction)})`)}${kv('Cost', `${sel.rep} Reputation`)}${kv('Reputation after', Math.max(0, wallet(l) - sel.rep))}
      <p class="hq-reason">Purchases are permanent; there are no refunds.</p>${kind === 'go' ? stamp('Purchase', 'go', `data-hq-buy="${esc(sel.id)}"`) : stamp(st.length > 22 ? 'Unavailable' : st, kind === 'nav' ? 'done' : 'off', '', true) + (st.length > 22 ? `<p class="hq-reason">${esc(st)}</p>` : '')}`, 'hq-scroll');
    return [left, right];
  }
  function renownGoals(s) {
    const r = s.m6.renown, l = r.ledger, fid = FACTION_IDS.includes(ui.sel.gfaction) ? ui.sel.gfaction : factionSel(s); ui.sel.gfaction = fid;
    const offers = r.goals.offers[fid] ?? [], act = r.goals.active, all = [...act.map(a => a.id), ...offers];
    const sel = GOALS[all.includes(ui.sel.rgoal) ? ui.sel.rgoal : act[0]?.id ?? offers[0]] ?? null;
    if (sel) ui.sel.rgoal = sel.id;
    const slotRow = (a, i) => a ? `<button type="button" class="hq-item ${sel?.id === a.id ? 'hq-sel' : ''}" data-hq-sel="rgoal:${esc(a.id)}"><span><b>${esc(GOALS[a.id].name)}</b><br><small>${esc(factionName(a.faction))}</small></span><small>${renownProgress(a).have}/${renownProgress(a).need} · ${suspended(a, region(s)) ? 'Suspended' : 'Active'}</small></button>` : `<div class="hq-item hq-item-empty">Renown Goal ${['I', 'II', 'III'][i]}: empty</div>`;
    const left = page('Renown Goals', `${[0, 1, 2].map(i => slotRow(act[i], i)).join('')}<label class="hq-select">Faction <select data-hq-pick="gfaction">${FACTION_IDS.map(id => `<option value="${id}" ${id === fid ? 'selected' : ''}>${esc(factionName(id))}</option>`).join('')}</select></label>${kv('Standing', factionTotal(l, fid))}
      <h3>Current offers</h3>${offers.length ? offers.map(id => `<button type="button" class="hq-item ${sel?.id === id ? 'hq-sel' : ''}" data-hq-sel="rgoal:${esc(id)}"><span>${esc(GOALS[id].name)}</span><small>Tier ${GOALS[id].tier}</small></button>`).join('') : empty('No offers until the next Series is completed.')}`, 'hq-scroll');
    if (!sel) return [left, page('Renown Goals', empty('Select a Goal.'))];
    const a = act.find(x => x.id === sel.id), t = TIERS[sel.tier], tier = s.m6.world?.nations[region(s)]?.tier ?? 1;
    let action;
    if (a) action = `${bar(renownProgress(a).have, renownProgress(a).need)}<p class="${suspended(a, region(s)) ? 'hq-cond' : 'hq-ok'}">${suspended(a, region(s)) ? `Suspended: progresses only in ${esc(NATION_NAME[a.faction.slice(6)])}. Your progress is kept.` : 'Active.'}</p>${between(s) ? stamp('Drop Goal', 'urgent', `data-hq-rdrop="${esc(sel.id)}"`) : ''}`;
    else { const c = acceptCheck(r.goals, sel.id, {renown: l, region: region(s), cycle: r.regions.cycle, inChampionship: !between(s)}); action = !opened(s, 'renownGoals') ? `${stamp('Accept Goal', 'off', '', true)}<p class="hq-reason">${esc(lockText('renownGoals'))}</p>` : c.ok ? stamp('Accept Goal', 'go', `data-hq-raccept="${esc(sel.id)}"`) : `${stamp('Accept Goal', 'off', '', true)}<p class="hq-reason">${esc(c.reason)}</p>`; }
    const right = page(sel.name, `<p class="hq-muted">${esc(factionName(sel.faction))} · Tier ${sel.tier}</p><h3>Objective</h3><p>${esc(goalText(sel.id, a))}</p>${a?.left ? `<p class="hq-muted">Lapses after ${a.left === 1 ? 'your next Series' : a.left + ' more Series'} if not done (no penalty).</p>` : ''}<h3>Rewards</h3><p>${t.renown} Renown with ${esc(factionName(sel.faction))}, ${t.bonus} Reputation, ${a ? Math.round(t.gold * (a.goldFactor ?? 1)) : t.gold}${a ? '' : '+'} Gold</p>${isNational(sel.faction) ? `<p class="hq-muted">Regional Goal: accept and progress it in ${esc(NATION_NAME[sel.faction.slice(6)])}.</p>` : ''}<p class="hq-muted">Slots in use: ${act.length} / ${ACTIVE_LIMIT}. Dropping a Goal costs no Renown.</p>${action}`, 'hq-scroll');
    void tier;
    return [left, right];
  }

  // ---------------------------------------------------------------- Treasury (GF-002.01.06)
  const CATEGORY = t => /advanceCycle/.test(t) ? ['Personnel salaries', 'out'] : /wager|den|bones|pit|quote|layWager/i.test(t) ? ['Wagering', 'mixed'] : /service|repair|treat/i.test(t) ? ['Treatment and repairs', 'out'] : /market|gearBuy|acquire|equipment/i.test(t) ? ['Recruitment and purchases', 'out'] : /buildFacility|renownBuy|train/i.test(t) ? ['Operations', 'out'] : /register/.test(t) ? ['Entry fees', 'out'] : /publish|settle|selectLegacy|selectRun|noStarters|withdraw|start/.test(t) ? ['Race and Series results', 'in'] : /ambition|goal/i.test(t) ? ['Goal rewards', 'in'] : ['Other', 'mixed'];
  const LABEL = t => ({'m6.advanceCycle': 'Advance Cycle', 'e5.register': 'Series entry', 'm6.buildFacility': 'Facility improvement', 'm6.train': 'Training', 'm6.gearBuy': 'Gear purchase', 'market.acquire': 'Recruitment or purchase', 'service.apply': 'Care or repair', 'championship.publish': 'Race result', 'e5.selectLegacy': 'Series settlement', 'e5.selectRun': 'Endowment choice', 'm6.masteryCommit': 'Mastery reward', 'm6.masteryExchange': 'Mastery Exchange', 'm6.wager': 'Wager', 'm6.denSettle': 'Gambling Den', 'm6.renownBuy': 'Faction upgrade'}[t] ?? t.replace(/^m6\.|^e5\./, '').replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()));
  function periodRows(s) {
    const j = s.m6.stable?.journal ?? [], x = active(s), seq = s.m6.instanceSequence;
    if (ui.period === 'current') return x ? j.filter(e => e.n === seq) : [];
    if (ui.period === 'last') { const last = x ? seq - 1 : seq; return last > 0 ? j.filter(e => e.n === last) : []; }
    return j;
  }
  function treasuryOverview(s) {
    const wages = cycleWages(s), upkeep = upkeepFor(s), owed = Math.ceil(Object.values(s.cycles?.obligations ?? {}).reduce((n, o) => n + Number(o.balance || 0), 0)), total = wages + upkeep + owed, after = s.career.treasury - total;
    const left = page('Stable Treasury', `<div class="hq-coin" aria-hidden="true">&#9678;</div>${kv('Available Funds', `<span class="hq-big">${s.career.treasury} Gold</span>`)}${kv('Personnel salaries (per Cycle)', wages)}${kv('Facility upkeep (per Series)', upkeep)}${kv('Outstanding payments', owed)}${kv('Total commitments', total)}${kv('Projected remaining', `<span class="${after < 0 ? 'hq-neg' : 'hq-pos'}">${after}</span>`)}
      <p class="${owed > 0 || after < 0 ? 'hq-reason' : 'hq-ok'}">${owed > 0 ? 'Wages are overdue.' : after < 0 ? 'Funds fall short of your commitments.' : 'Funds cover your commitments.'}</p>${stamp('View Expenses', 'nav', 'data-hq-open="treasury:Expenses"')}`);
    const rows = periodRows(s), sum = pred => rows.filter(pred).reduce((n, e) => n + e.d, 0), cat = name => rows.filter(e => CATEGORY(e.t)[0] === name).reduce((n, e) => n + e.d, 0);
    const income = sum(e => e.d > 0), spend = -sum(e => e.d < 0), cats = ['Race and Series results', 'Goal rewards', 'Wagering', 'Personnel salaries', 'Operations', 'Treatment and repairs', 'Recruitment and purchases', 'Entry fees', 'Other'];
    const right = page('Financial Performance', `${periodPicker(s)}${cats.map(c => cat(c) ? kv(c, signed(cat(c))) : '').join('') || empty('No Gold moved in this period.')}${kv('Income', `<span class="hq-pos">+${income}</span>`)}${kv('Expenditure', `<span class="hq-neg">−${spend}</span>`)}${kv('Net result', signed(income - spend))}${stamp('View Ledger', 'nav', 'data-hq-open="treasury:Ledger"')}`, 'hq-scroll');
    return [left, right];
  }
  const signed = n => `<span class="${n < 0 ? 'hq-neg' : 'hq-pos'}">${n < 0 ? '−' + Math.abs(n) : '+' + n}</span>`;
  const periodPicker = s => `<label class="hq-select">Period <select data-hq-pick="period">${[['current', 'Current Series', !!active(s)], ['last', 'Last Completed Series', s.m6.summaries.length > 0], ['career', 'Career Total', true]].filter(p => p[2]).map(([k, n]) => `<option value="${k}" ${ui.period === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  function treasuryExpenses(s) {
    const r = s.management.registries, people = Object.values(r.contracts).filter(c => c.lifecycle === 'active').map(c => { const id = c.references.employee[0], p = r.personnel[id] ?? r.specialists[id]; return p ? `<div class="hq-row">${portraitImg(personFacts(s, id, p.role === 'driver' ? 'driver' : 'staff'), 'hq-thumb')}<span><b>${esc(p.name)}</b><br><small>${esc(p.role ?? 'staff')}</small></span><b>${c.wage} Gold</b></div>` : ''; }).join('');
    const wages = cycleWages(s), upkeep = upkeepFor(s);
    const left = page('Personnel', `${people || empty('No salaried personnel.')}${upkeep ? `<h3>Facility upkeep</h3>${kv('Per Series close', upkeep + ' Gold')}` : ''}${kv('Salaries per Cycle', wages + ' Gold')}${stamp('View Personnel', 'nav', 'data-go="facilities"')}`, 'hq-scroll');
    const owed = Object.values(s.cycles?.obligations ?? {}).filter(o => o.balance > 0), exp = Object.values(r.contracts).filter(c => c.lifecycle === 'expired-pending-decision');
    const list = owed.map(o => `<div class="hq-row"><span><b>${esc(o.creditor.name)}</b><br><small class="hq-reason">Overdue wages from Cycle ${o.cycle}</small></span><b>${o.balance} Gold</b>${stamp('Review', 'nav', 'data-go="facilities"')}</div>`).join('') + exp.map(c => `<div class="hq-row"><span><b>${esc(c.name)}</b><br><small>Contract expired: renew or release</small></span>${stamp('Review', 'nav', 'data-go="facilities"')}</div>`).join('');
    const total = wages + owed.reduce((n, o) => n + o.balance, 0);
    const right = page('Commitments', `${list || empty('No outstanding payments.')}<h3>Summary</h3>${kv('Next Cycle salaries', wages)}${kv('Outstanding', owed.reduce((n, o) => n + o.balance, 0))}${kv('Total identified', total)}${kv(s.career.treasury - total < 0 ? 'Projected shortfall' : 'Projected remaining', signed(s.career.treasury - total))}`, 'hq-scroll');
    return [left, right];
  }
  function treasuryLedger(s) {
    const rows = periodRows(s), shown = rows.filter(e => ui.filter === 'all' || (ui.filter === 'in' ? e.d > 0 : e.d < 0)).slice().reverse();
    const idx = Math.min(ui.sel.ledger ?? 0, Math.max(0, shown.length - 1)), sel = shown[idx];
    const left = page('Ledger', `${periodPicker(s)}<div class="hq-filters">${[['all', 'All'], ['in', 'Income'], ['out', 'Expenses']].map(([k, n]) => `<button type="button" class="hq-filter ${ui.filter === k ? 'hq-sel' : ''}" data-hq-filter="${k}">${n}</button>`).join('')}</div>
      <div class="hq-list">${shown.map((e, i) => `<button type="button" class="hq-item ${i === idx ? 'hq-sel' : ''}" data-hq-sel="ledger:${i}"><span>Cycle ${e.c} · ${esc(LABEL(e.t))}</span>${signed(e.d)}</button>`).join('') || empty(ui.period === 'current' && !active(s) ? 'No Series is active.' : 'No matching transactions.')}</div>`, 'hq-scroll');
    const open = rows.length ? rows[0].b - rows[0].d : s.career.treasury, inc = rows.filter(e => e.d > 0).reduce((n, e) => n + e.d, 0), out = -rows.filter(e => e.d < 0).reduce((n, e) => n + e.d, 0);
    const detail = sel ? `<h3>${esc(LABEL(sel.t))}</h3><p class="hq-big">${signed(sel.d)} Gold</p>${kv('Category', esc(CATEGORY(sel.t)[0]))}${kv('Cycle', sel.c)}${kv('Series', sel.n || '—')}${kv('Balance after', sel.b)}` : empty('No transaction selected.');
    const right = page('Entry', `${detail}<h3>Period summary</h3>${kv('Opening balance', open)}${kv('Income', '+' + inc)}${kv('Expenditure', '−' + out)}${kv('Net', signed(inc - out))}${kv('Closing balance', open + inc - out)}<p class="hq-muted">Only the most recent Gold movements are kept.</p>`, 'hq-scroll');
    return [left, right];
  }

  // ---------------------------------------------------------------- Facilities (GF-002.01.07)
  function facilities(s) {
    if (hasStaff(s) && ui.sel.facility === 'staff') return staffRoster(s, ui, between(s), page);
    const sel = STAFF_FACILITIES.find(f => f.id === ui.sel.facility) ?? STAFF_FACILITIES[0]; ui.sel.facility = sel.id;
    let left = page('Facilities', `<div class="hq-list">${STAFF_FACILITIES.map(f => `<button type="button" class="hq-item ${f === sel ? 'hq-sel' : ''}" data-hq-sel="facility:${f.id}"><span><b>${esc(f.name)}</b><br><small>${esc(f.job)}</small></span><small>${esc(facilityStatus(s, f))}</small></button>`).join('')}</div>${facilitiesSummary(s)}`, 'hq-scroll');
    let body;
    if (hasStaff(s)) left = left.replace('</div>', `<button type="button" class="hq-item" data-hq-sel="facility:staff"><span><b>Staff Roster</b><br><small>Specialists, posts, Work Capacity and projects.</small></span><small>${Object.keys(s.m6.staff.people).length} on staff</small></button></div>`);
    if (sel.build) body = facilityDetail(s, sel, between(s));
    else { const pic = {hq: 'ov-hq', rock: 'ov-rock'}[sel.id]; body = `<p class="hq-feature">${esc(sel.job)}</p>${pic ? `<img class="hq-fac-art" src="${art(pic)}" alt="">` : ''}<p class="hq-muted">No improvements are available yet.</p>`; }
    if (sel.page) body += stamp('Visit Facility', 'nav', `data-go="${sel.page}"`);
    return [left, page(sel.name, body, 'hq-scroll')];
  }

  // ---------------------------------------------------------------- frame
  function html(s, v) {
    if (!s?.m6?.renown) return '<section class="hs-panel"><h2>Headquarters</h2><p>Load or create a career to open Headquarters.</p></section>';
    if (ui.tree && ui.tab === 'mastery') return treeHtml(s) + (ui.overlay === 'presets' ? presetsOverlay(s) : '');
    const t = ui.tab, b = sub(t);
    const pages = t === 'overview' ? overview(s, v) : t === 'daytoday' ? (b === 'Maintenance' ? maintenance(s) : b === 'Events' ? events(s) : agenda(s, v))
      : t === 'goals' ? (b === 'Long Term' ? catalog(s, 'long') : b === 'Short Term' ? catalog(s, 'short') : activeGoals(s))
      : t === 'mastery' ? masteryLanding(s) : t === 'renown' ? (b === 'Factions' ? renownFactions(s) : b === 'Upgrades' ? renownUpgrades(s) : b === 'Goals' ? renownGoals(s) : renownOverview(s))
      : t === 'treasury' ? (b === 'Expenses' ? treasuryExpenses(s) : b === 'Ledger' ? treasuryLedger(s) : treasuryOverview(s)) : facilities(s);
    const tabs = HQ_TABS.map(([k, n], i) => `<button type="button" class="hq-tab ${k === t ? 'hq-tab-on' : ''}" data-hq-tab="${k}" aria-pressed="${k === t}">${tabInner(esc(n), i)}</button>`).join('');
    const marks = BOOKMARKS[t] ? `<nav class="hq-marks" aria-label="${esc(HQ_TABS.find(x => x[0] === t)[1])} pages">${BOOKMARKS[t].map(n => `<button type="button" class="hq-mark-btn ${n === b ? 'hq-mark-on' : ''}" data-hq-sub="${esc(n)}" aria-pressed="${n === b}">${esc(n)}</button>`).join('')}</nav>` : '';
    return `<section class="hq" aria-label="Headquarters"><h1 class="bt-sr">Headquarters</h1><div class="hq-book" style="background-image:url(${art('ledger')})">
      <div class="hq-page hq-left">${pages[0]}</div><div class="hq-page hq-right">${pages[1]}</div><nav class="hq-tabs" aria-label="Headquarters sections">${tabs}</nav>${marks}</div>
      ${ui.overlay === 'exchange' ? exchangeOverlay(s) : ''}</section>`;
  }

  function bind(root, s) {
    if (!s?.m6?.renown) return;
    const q = (sel, fn) => { for (const el of root.querySelectorAll(sel)) el.onclick = e => { e.preventDefault(); fn(el); }; };
    q('[data-hq-tab]', el => { open(el.dataset.hqTab); render(); });
    q('[data-hq-sub]', el => { ui.sub[ui.tab] = el.dataset.hqSub; render(); });
    q('[data-hq-open]', el => { const [tab, p] = el.dataset.hqOpen.split(':'); open(tab, p); const sel = el.dataset.hqSel; if (sel) { const [k, ...v] = sel.split(':'); ui.sel[k] = v.join(':'); } render(); });
    q('[data-hq-sel]:not([data-hq-open])', el => { const [k, ...v] = el.dataset.hqSel.split(':'); ui.sel[k] = k === 'ledger' ? Number(v[0]) : v.join(':'); if (k === 'ambshort' || k === 'amblong') ui.sel[k] = v.join(':'); render(); });
    for (const el of root.querySelectorAll('[data-hq-pick]')) el.onchange = () => { const k = el.dataset.hqPick; if (k === 'period') ui.period = el.value; else ui.sel[k] = el.value; ui.sel.ledger = 0; render(); };
    q('[data-hq-filter]', el => { ui.filter = el.dataset.hqFilter; ui.sel.ledger = 0; render(); });
    q('[data-hq-overlay]', el => { ui.overlay = el.dataset.hqOverlay || null; render(); });
    q('[data-hq-tree]', () => { ui.tree = true; ui.draft = null; render(); });
    q('[data-hq-advance]', async () => { const c = advanceCycleCheck(port.store.state); if (await confirmAction(`Advance one Cycle?\nSalaries of ${c.wages} Gold are paid, facilities give their care and injuries ease one step. Timed commitments move on by one Cycle. This cannot be undone.`)) e5('m6.advanceCycle', {}, 'Cycle advanced.'); });
    q('[data-hq-amb-accept]', el => e5('m6.ambitionAccept', {goalId: el.dataset.hqAmbAccept}, 'Goal accepted.'));
    q('[data-hq-amb-drop]', async el => { if (await confirmAction('Drop this Goal? Its progress is lost.')) e5('m6.ambitionDrop', {goalId: el.dataset.hqAmbDrop}, 'Goal dropped.'); });
    q('[data-hq-raccept]', el => e5('m6.goalAccept', {goalId: el.dataset.hqRaccept}, 'Renown Goal accepted.'));
    q('[data-hq-rdrop]', async el => { if (await confirmAction('Drop this Renown Goal? There is no Renown penalty.')) e5('m6.goalDrop', {goalId: el.dataset.hqRdrop}, 'Renown Goal dropped.'); });
    q('[data-hq-buy]', el => { const u = UPGRADES[el.dataset.hqBuy]; e5('m6.renownBuy', {upgradeId: u.id}, 'Upgrade purchased.'); });
    q('[data-hq-build]', el => e5('m6.buildFacility', {facilityId: el.dataset.hqBuild}, 'Facility improved.'));
    q('[data-hq-imp]', el => e5('m6.buildImprovement', {improvementId: el.dataset.hqImp}, 'Improvement built.'));
    q('[data-hq-post]', el => { const [id, fac] = el.dataset.hqPost.split(':'); e5('m6.staffAssign', {specialistId: id, facilityId: fac}, 'Posted.'); });
    q('[data-hq-unpost]', el => e5('m6.staffAssign', {specialistId: el.dataset.hqUnpost, facilityId: ''}, 'Taken off post.'));
    q('[data-hq-staff-cancel]', async el => { if (await confirmAction('Cancel this project? Gold and Work Capacity already spent are not refunded.')) e5('m6.staffCancel', {specialistId: el.dataset.hqStaffCancel}, 'Project cancelled.'); });
    q('[data-hq-staff-act]', async el => {
      const [sid, capId] = el.dataset.hqStaffAct.split(':'), p = formPayload(s, ui, sid, capId), cap = CAPABILITIES[capId];
      const option = el.dataset.replace ? 'replace' : p.option;
      if (cap.hook === 'project' && !await confirmAction(`Begin “${cap.name}”? It runs for ${cap.cycles} Cycles, the person’s passive abilities are off meanwhile, and Gold spent is not refunded.`)) return;
      e5('m6.staffAct', {specialistId: sid, capabilityId: capId, targetId: p.targetId, option}, 'Done.');
    });
    q('[data-hq-recommission]', el => e5('m6.recommissionFacility', {facilityId: el.dataset.hqRecommission}, 'Facility recommissioned.'));
    // Mastery tree
    const m = s.m6.mastery, draft = () => (ui.draft ??= structuredClone(m.owned));
    q('[data-mt-node]', el => { ui.node = el.dataset.mtNode; render(); });
    q('[data-mt-invest]', el => { const d = draft(), id = el.dataset.mtInvest; d[id] = (d[id] ?? 0) + 1; render(); });
    q('[data-mt-refund]', el => { const d = draft(), id = el.dataset.mtRefund; if ((d[id] ?? 0) > 1) d[id]--; else delete d[id]; render(); });
    q('[data-mt-reset]', async () => { if (await confirmAction('Reset the build? Every talent is refunded into this draft. Nothing changes until you confirm the build.')) { ui.draft = {}; render(); } });
    q('[data-mt-discard]', () => { ui.draft = null; render(); });
    q('[data-mt-close]', async () => { if (ui.draft && JSON.stringify(ui.draft) !== JSON.stringify(m.owned) && !await confirmAction('Leave the tree? Unconfirmed changes are discarded.')) return; ui.tree = false; ui.draft = null; ui.overlay = null; render(); });
    q('[data-mt-commit]', async () => { const owned = ui.draft, rv = review(m, owned); ui.draft = null; e5('m6.masteryCommit', {owned}, 'Mastery build confirmed.'); });
    q('[data-mt-preset]', el => { ui.preset = el.dataset.mtPreset; render(); });
    const typed = () => (root.querySelector('#mt-preset-name')?.value ?? '').trim().slice(0, 30);
    q('[data-mt-save]', () => { const name = typed(); if (name) e5('m6.masteryPresetSave', {name, owned: structuredClone(ui.draft ?? m.owned)}, 'Preset saved.'); ui.preset = name; });
    q('[data-mt-rename]', () => { const name = typed(); if (name && name !== ui.preset) { const old = ui.preset; ui.preset = name; e5('m6.masteryPresetRename', {name: old, newName: name}, 'Preset renamed.'); } });
    q('[data-mt-delete]', async () => { if (await confirmAction(`Delete the preset “${ui.preset}”? Your active build is not changed.`)) { const name = ui.preset; ui.preset = null; e5('m6.masteryPresetDelete', {name}, 'Preset deleted.'); } });
    q('[data-mt-load]', async () => { const p = m.presets.find(x => x.name === ui.preset), rv = review(m, p.build); { ui.overlay = null; ui.draft = null; e5('m6.masteryCommit', {owned: structuredClone(p.build)}, 'Preset loaded.'); } });
    q('[data-mt-exchange]', el => e5('m6.masteryExchange', {itemId: el.dataset.mtExchange}, 'Exchange complete.'));
  }
  return {html, bind, open, get tab() { return ui.tab; }, get tree() { return ui.tree && ui.tab === 'mastery'; }};
}
const BRANCH_GLYPH = Object.freeze({patron: '&#9819;', beastmaster: '&#9822;', engineer: '&#9881;', trainer: '&#9873;', strategist: '&#9816;', tactician: '&#9876;'});
