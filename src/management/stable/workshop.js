import {meterText} from '../meters.js';
// Workshop (Game Flow Bible v1.0 GF-002.03): Overview, Chariots, Gear and Weapons. Inventory, condition, repairs
// and improvements live on each asset's profile. Repairs are the existing service work (service.apply) and
// improvements the existing chariot engineering (engineering.apply), both behind the shared parchment confirmation.
// Gear = chariot fittings (Market equipment) and race supplies; Weapons = the stable's weapon rack (s.m6.gear).
// Putting gear and weapons on the Turnout happens in Barn Assembly: the Equip stamps here open it with the item
// already placed in the draft.
import {esc, stamp, art, kv, picture, capacity, turnout, rowsOf, statusLine, fitness, conditionBlock, plainReasons, WEAPON_ART, SUPPLY_ICON, supplyImg, WEAPON_CLASS} from './parts.js';
import {empty, item, list, filters, sortBy, stats, overlay, gold} from '../town/common.js';
import {recipients} from '../town/services.js';
import {compare as compareAssets, renameRow, draftOf} from './barn.js';
import {GEAR} from '../../career/gear.js';
import {gearOf} from '../../career/m6/gear-state.js';
import {statLabel} from '../help-tips.js';
import {fittingIds, fittingsOf, itemsOn, fittingView} from '../../career/m6/fittings.js';
import {hasFit, fitChariotId, fitChariotPage, fitStorePage, fitSellSpec} from './fit.js';

export const WORKSHOP_TABS = Object.freeze([['overview', 'Overview'], ['chariots', 'Chariots'], ['fittings', 'Fittings'], ['gear', 'Gear'], ['weapons', 'Weapons']]);
const FLAVOR = 'Sawdust, hot iron and the ring of the anvil. Every Chariot, fitting and weapon the Stable owns passes through the Workshop to be inspected, mended and improved.';
// Arcade race engine weapon figures (src/arcade/race.js WEAPONS; tests/stable-pages.test.js keeps them in step).
// Damage is before the blow's rating, protection and Endowment scaling.
export const WEAPON_STATS = Object.freeze({
  mace: {dmg: 6.5, reach: 1.5, stamina: 10, use: 'Swung to either side', targets: 'Driver, Beasts and Chariot'},
  lance: {dmg: 5.5, reach: 2.6, stamina: 12, use: 'Held lowered to the side; strikes what it meets', targets: 'Driver, Beasts and Chariot'},
  sword: {dmg: 7.5, reach: 0.7, stamina: 8, use: 'Swung close in', targets: 'Driver from behind, Beasts from in front; never the Chariot'},
  javelin: {dmg: 13.5, range: 15, ammo: 5, stamina: 5, use: 'Aimed while held, thrown on release', targets: 'Half to the Driver, half to the Beasts'},
  crossbow: {dmg: 8.5, range: 26, ammo: 10, stamina: 4, use: 'Aimed while held, one bolt loaded at a time', targets: 'Half to the Driver, half to the Beasts'},
});

export function workshopPage(c) {
  const t = c.ui.tab;
  if (t === 'chariots') return chariots(c);
  if (t === 'fittings') { const cid = fitChariotId(c, turnout(c).team.chariotId); return {left: fitChariotPage(c, cid), right: fitStorePage(c, cid)}; }
  if (t === 'gear') return gearTab(c);
  if (t === 'weapons') return weapons(c);
  return overview(c);
}

// Gear rows: chariot fittings and race supplies; Weapon rows: the rack (flail-mace always present).
export function gearRows(c) {
  const {s} = c, r = c.v.registries ?? {}, g = gearOf(s), t = turnout(c);
  return [
    ...Object.values(r.equipment ?? {}).map(e => { const on = e.references?.installedOn?.[0], ch = on && r.chariots?.[on]; return {id: e.id, e, name: e.name, category: 'Chariot fittings', equipped: !!ch && t.team.chariotId === on, where: ch ? 'Fitted to ' + c.name(ch) : 'Unassigned', props: [['Mass', e.mass], ['Combat', e.combat]], text: 'Rigging, harness and spares fitted to a Chariot.', slot: 'fit'}; }),
    ...Object.entries(g.items).filter(([, n]) => n > 0).map(([id, n]) => ({id: 'gear:' + id, gearId: id, name: GEAR[id].name, category: 'Race supplies', equipped: g.equipped.item === id, where: g.equipped.item === id ? 'Carried into races' : 'In store', stock: n, props: [['In store', n]], text: GEAR[id].text, slot: 'item'})),
  ];
}
export function weaponRows(c) {
  const g = gearOf(c.s);
  return ['mace', ...g.weapons].map(id => ({id: 'gear:' + id, gearId: id, name: GEAR[id].name, category: WEAPON_CLASS[id], equipped: g.equipped.weapon === id, where: g.equipped.weapon === id ? 'Carried into races' : 'On the rack', text: GEAR[id].text, slot: 'weapon'}));
}

// ------------------------------------------------------------------------------------ Overview (GF-002.03.01)
function overview(c) {
  const {s, v} = c, ch = rowsOf(c, 'chariots'), gr = gearRows(c), wp = weaponRows(c), cap = v.capacity?.chariots;
  const summary = (label, n, line, tab) => `<div class="hq-row"><span><b>${esc(label)}</b> <b class="st-count">${n}</b><br><small>${esc(line)}</small></span>${stamp('View ' + label, 'nav', `data-tw-tab="${tab}"`)}</div>`;
  const left = `<h2 class="hq-title">The Workshop</h2><img class="tw-scene" src="${art('ov-workshop')}" alt="The Workshop"><p class="hq-feature">${esc(FLAVOR)}</p>
    <h3>Workshop Inventory</h3>${capacity('Chariot places', ch.length, cap)}
    ${summary('Chariots', ch.length, `${ch.filter(x => x.fit).length} raceworthy · ${ch.filter(x => !x.fit).length} damaged`, 'chariots')}
    ${hasFit(s) ? summary('Fittings', fittingIds(s).length, `${fittingIds(s).filter(id => fittingsOf(s).items[id].chariot).length} fitted · ${fittingIds(s).filter(id => !fittingsOf(s).items[id].chariot).length} in store`, 'fittings') : ''}
    ${summary('Gear', gr.length, `${gr.filter(x => x.equipped).length} equipped · ${gr.filter(x => !x.equipped).length} unassigned`, 'gear')}
    ${summary('Weapons', wp.length, `${wp.filter(x => x.equipped).length} carried · ${wp.filter(x => !x.equipped).length} on the rack`, 'weapons')}
    ${stamp('Visit Marketplace', 'nav', 'data-tw-goto="markets|overview"')}`;
  const staff = Object.values(v.registries?.specialists ?? {}).filter(p => p.role === 'Mechanic');
  const notices = [];
  for (const x of ch) if (!x.fit) notices.push([`${x.name}: ${fitness(x)} (integrity ${Math.round(x.a.integrity ?? 100)}, wear ${Math.round(x.a.wear ?? 0)}).`, 'Review', `data-tw-goto="workshop|chariots|chariots:${esc(x.id)}"`, 'cond']);
  if (cap != null && ch.length >= cap) notices.push(['Every Chariot place is taken.', 'View Facilities', 'data-tw-hq="facilities"', 'nav']);
  const right = `<h2 class="hq-title">Workshop Activity</h2><div class="hq-scroll"><h3>Workshop Personnel</h3>
    ${staff.length ? staff.map(p => `<div class="hq-row">${picture(s, p.id, 'staff', 'hq-thumb', c.name(p))}<span><b>${esc(c.name(p))}</b><br><small>Mechanic · Available</small></span>${stamp('View Staff', 'nav', `data-tw-goto="facilities|staff|staff:${esc(p.id)}"`)}</div>`).join('') : '<p class="hq-muted">No Workshop personnel employed. A Mechanic makes repairs cheaper.</p>' + stamp('Find Staff', 'nav', 'data-tw-goto="recruitment|staff"')}
    <h3>Ongoing Work</h3><p class="hq-muted">No ongoing Workshop work. Repairs and improvements are finished as soon as they are confirmed.</p>
    <h3>Workshop Notices</h3>${notices.length ? notices.map(([txt, l, a, k]) => `<div class="hq-row"><span>${esc(txt)}</span>${stamp(l, k, a)}</div>`).join('') : '<p class="hq-muted">No outstanding Workshop notices.</p>'}</div>`;
  return {left, right};
}

// ------------------------------------------------------------------------------------ Chariots (GF-002.03.02)
const CH_ATTRS = ['stability', 'durability', 'protection', 'rollingEfficiency', 'maneuverability'];
function chariots(c) {
  const {s, v, ui} = c, all = rowsOf(c, 'chariots'), f = c.filter(), st = f.status ?? 'all', cap = v.capacity?.chariots;
  let rows = all.filter(x => st === 'all' || (st === 'raceworthy' ? x.fit : st === 'damaged' ? !x.fit : st === 'assigned' ? x.assigned : !x.assigned));
  const sort = f.sort ?? 'name';
  rows = sort === 'name' ? sortBy(rows, 'name') : sort === 'class' ? sortBy(rows, 'sub') : sortBy(rows.map(x => ({...x, k: -(x.attrs[sort] ?? 0)})), 'k');
  const selId = ui.sel.chariots && rows.some(x => x.id === ui.sel.chariots) ? ui.sel.chariots : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const fl = filters([['status', 'Show', [['all', 'All'], ['raceworthy', 'Raceworthy'], ['damaged', 'Damaged'], ['assigned', 'Assigned'], ['unassigned', 'Unassigned']], st],
    ['sort', 'Sort', [['name', 'Name'], ['class', 'Class'], ...CH_ATTRS.map(k => [k, statLabel(k)])], sort]], st !== 'all' || sort !== 'name');
  const lines = rows.map(x => item('chariots', x.id, x.id === selId, {thumb: picture(s, x.id, 'chariot', 'hq-thumb', x.name), name: x.name, sub: x.sub, note: `<span class="${x.fit ? '' : 'hq-cond'}">${esc(statusLine(x))}</span>`}));
  const left = `<h2 class="hq-title">Chariots</h2>${capacity('Chariot places', all.length, cap)}${fl}${list(lines, all.length ? 'No matching Chariots.' : 'Your Workshop has no Chariots.')}
    <div>${stamp('Find Chariots', 'go', 'data-tw-goto="markets|chariots"')}${stamp('Compare', all.length >= 2 ? 'nav' : 'off', 'data-tw-ov="compare"', all.length < 2)}</div>`;
  const right = sel ? chariotProfile(c, sel) : `<h2 class="hq-title">Chariots</h2>${empty('No Chariot selected.')}`;
  let ov = '';
  const o = ui.overlay;
  if (o?.kind === 'compare' && all.length >= 2) ov = compareAssets(c, all, sel ?? all[0], 'chariot');
  if (o?.kind === 'repair' && sel) ov = repairOverlay(c, sel);
  if (o?.kind === 'upgrade' && sel) ov = upgradeOverlay(c, sel);
  return {left, right, overlay: ov};
}
function chariotProfile(c, x) {
  const {s} = c, r = c.v.registries ?? {}, a = x.a, fits = [...(a.references?.equipment ?? []).map(id => r.equipment?.[id]?.name), ...(hasFit(s) ? itemsOn(s, x.id).map(id => fittingView(s, id).name) : [])].filter(Boolean);
  const damaged = (a.integrity ?? 100) < 100, worn = (a.wear ?? 0) > 0;
  const state = a.status !== 'Functional' ? `${a.status}.` : damaged || worn ? [damaged && `Integrity ${Math.round(a.integrity)} of 100`, worn && `Wear ${meterText(a.wear)}`].filter(Boolean).join(', ') + ': repairs required.' : 'No repairs required.';
  return `<h2 class="hq-title">${esc(x.name)}</h2><div class="tw-prof">${picture(s, x.id, 'chariot', 'tw-art', x.name)}<div>
    <p><b>${esc(x.sub)}</b></p>${s.m6?.identities?.[x.id]?.manufacturer ? kv('Manufacturer', esc(s.m6.identities[x.id].manufacturer)) : ''}${kv('Weight', String(a.weight ?? '—'))}${kv('Load capacity', String(a.capacity ?? '—'))}${kv('Crew', 'Driver and two Beasts')}
    ${kv('Turnout', x.assigned ? esc(turnout(c).name) : 'Unassigned')}</div></div>
    <div class="hq-scroll"><h3>Chariot Attributes</h3><div class="tw-stats">${stats(x.attrs)}</div>
    <h3>Equipment and Assignment</h3>${kv('Fittings', esc(fits.join(', ') || 'None'))}<p class="hq-muted">Fittings are changed on the Fittings tab or in Barn Assembly; the carried weapon is set in Barn Assembly.</p>${hasFit(s) ? stamp('Open Fittings', 'nav', `data-tw-goto="workshop|fittings"`) : ''}
    ${x.assigned ? stamp('View Turnout', 'nav', 'data-tw-goto="roster|turnouts||roster"') : stamp('View Turnouts', 'nav', 'data-tw-goto="roster|turnouts||roster"')}
    ${conditionBlock(x).replace('<h3>Condition</h3>', '<h3>Condition and Development</h3>')}<p>${esc(state)}</p>
    <div>${stamp('Repair', damaged || worn ? 'cond' : 'off', 'data-tw-ov="repair"', !(damaged || worn))}${stamp('View Upgrades', 'nav', 'data-tw-ov="upgrade"')}${stamp('Find Repair Service', 'nav', `data-tw-goto="services|repairs|repairs-chariots:${esc(x.id)}"`)}</div>
    <div>${stamp('Sell', x.assigned ? 'off' : 'urgent', `data-tw-goto="markets|chariots|chariots-sell:${esc(x.id)}|sell"`, x.assigned)}</div>${x.assigned ? '<p class="hq-muted">Take a Chariot out of the Turnout before selling it.</p>' : ''}
    ${renameRow(x.id, a.name ?? x.name)}</div>`;
}

// Repair: the existing repair work for this Chariot, each with its cost; confirmation follows.
function repairOverlay(c, x) {
  const rec = recipients(c, 'chariots').find(y => y.id === x.id);
  const rows = (rec?.offers ?? []).map((o, i) => `<div class="hq-row"><span><b>${esc(o.label)}</b> · ${esc(o.provider)}<br><small>${esc(o.text)}${o.amount ? ` Restores ${o.amount} integrity.` : ''}</small>${o.reason ? `<br><small class="hq-reason">${esc(o.reason)}</small>` : ''}</span><span>${o.cost != null ? `<b>${gold(o.cost)}</b>` : ''}${stamp('Review', o.reason ? 'off' : 'go', `data-tw-act="repair:${esc(x.id)}|${i}"`, !!o.reason)}</span></div>`).join('');
  return overlay('Chariot Repairs', `<p>${esc(x.name)}: integrity ${Math.round(x.a.integrity ?? 100)}, wear ${Math.round(x.a.wear ?? 0)}.</p>${rows || empty('No repairs available.')}<p class="hq-muted">Work completes as soon as it is confirmed. Your own Mechanic makes it cheaper.</p>`);
}
// Upgrades: the existing chariot engineering, one point at a time with Gold.
function upgradeOverlay(c, x) {
  const rows = Object.entries(x.attrs).map(([k, n]) => { const q = c.quote('engineering.apply', {assetId: x.id, attribute: k, points: 1}), cost = q.p ? -q.p.quote.delta : null;
    return `<div class="hq-row"><span><b>${esc(statLabel(k))}</b><br><small>${Math.round(n)} → ${Math.round(n) + 1}</small>${q.reason ? `<br><small class="hq-reason">${esc(q.reason)}</small>` : ''}</span><span>${cost != null ? `<b>${gold(cost)}</b>` : ''}${stamp('Review', q.reason ? 'off' : 'go', `data-tw-act="engineer:${esc(x.id)}|${esc(k)}"`, !!q.reason)}</span></div>`; }).join('');
  return overlay('Chariot Upgrades', `<p>Engineering raises one of ${esc(x.name)}’s attributes by a point. The price rises with the attribute.</p>${rows}<p class="hq-muted">No other upgrade catalog exists for Chariots.</p>`);
}

// ------------------------------------------------------------------------------------ Gear (GF-002.03.03)
function gearTab(c) {
  const {ui} = c, all = gearRows(c), f = c.filter(), cat = f.cat ?? 'all', st = f.status ?? 'all';
  const rows = sortBy(all.filter(x => (cat === 'all' || x.category === cat) && (st === 'all' || (st === 'equipped') === x.equipped)), 'name');
  const selId = ui.sel.gear && rows.some(x => x.id === ui.sel.gear) ? ui.sel.gear : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const fl = filters([['cat', 'Category', [['all', 'All'], ['Chariot fittings', 'Chariot fittings'], ['Race supplies', 'Race supplies']], cat], ['status', 'Status', [['all', 'All'], ['equipped', 'Equipped'], ['unassigned', 'Unassigned']], st]], cat !== 'all' || st !== 'all');
  const lines = rows.map(x => item('gear', x.id, x.id === selId, {thumb: gearThumb(x), name: x.name, sub: x.category + (x.stock ? ` · ×${x.stock}` : ''), note: esc(x.equipped ? 'Equipped' : 'Unassigned')}));
  const left = `<h2 class="hq-title">Gear</h2>${kv('Owned', all.length)}${fl}${list(lines, all.length ? 'No matching gear.' : 'No gear owned.')}
    <div>${stamp('Find Gear', 'go', 'data-tw-goto="markets|gear"')}${stamp('Compare', comparable(all, sel) ? 'nav' : 'off', 'data-tw-ov="compare"', !comparable(all, sel))}</div>`;
  const right = sel ? itemProfile(c, sel) : `<h2 class="hq-title">Gear</h2>${empty('No gear selected.')}`;
  const ov = ui.overlay?.kind === 'compare' && comparable(all, sel) ? compareItems(c, all.filter(x => x.category === sel.category), sel) : '';
  return {left, right, overlay: ov};
}
const comparable = (all, sel) => !!sel && all.filter(x => x.category === sel.category).length >= 2;
const gearThumb = (x, cls = 'hq-thumb') => x.slot === 'weapon' ? `<img class="${cls}" src="${art(WEAPON_ART[x.gearId])}" alt="">` : x.gearId ? supplyImg(x.gearId, cls) : `<span class="${cls} tw-glyph${cls === 'tw-art' ? ' tw-glyph-big' : ''}" aria-hidden="true">&#9881;</span>`;

function itemProfile(c, x) {
  const weapon = x.slot === 'weapon', w = weapon ? WEAPON_STATS[x.gearId] : null;
  const props = weapon ? `<h3>Combat Properties</h3>${kv('Damage per hit', w.dmg)}${w.reach ? kv('Reach', `${w.reach} m`) : ''}${w.range ? kv('Range', `${w.range} m`) : ''}${w.ammo ? kv('Ammunition', `${w.ammo} a race`) : ''}${kv('Stamina per use', w.stamina)}${kv('Use', esc(w.use))}${kv('Strikes', esc(w.targets))}
      <p class="hq-muted">Figures from the race engine, before the Driver’s Combat rating, protection and Endowments.</p>
      <h3>Competition Restrictions</h3>${kv('Combat Racing', '<span class="hq-ok">Permitted</span>')}${kv('Honors Racing', '<span class="hq-cond">Not used: no weapons in clean racing</span>')}`
    : `<h3>Properties and Effects</h3>${x.gearId ? `<p class="hq-pos">${esc(x.text)}</p>` : x.props.map(([k, n]) => kv(k, String(n))).join('') + '<p class="hq-muted">No measured race effect beyond its mass and combat figures.</p>'}`;
  const compat = x.slot === 'fit' ? 'Fits on any Chariot.' : x.slot === 'item' ? 'Carried by the Turnout; one supply each Series race, used up by it.' : 'Carried by the Driver; one weapon at a time.';
  const assign = `<h3>Compatibility and Assignment</h3><p>${esc(compat)}</p>${kv('Assignment', `<span class="${x.equipped ? 'hq-ok' : ''}">${esc(x.where)}</span>`)}
    ${c.v.active ? '<p class="hq-muted">Committed to the current Series: equipment changes wait until it is over.</p>' : ''}
    <div>${x.equipped ? stamp('View Turnout', 'nav', 'data-tw-goto="roster|turnouts||roster"') : stamp(weapon ? 'Equip in Turnout' : 'Equip in Turnout', c.v.blocked ? 'off' : 'go', `data-tw-do="equip:${x.slot}:${esc(x.gearId ?? x.id)}"`, !!c.v.blocked || (x.slot === 'fit' && !turnout(c).team.chariotId))}${stamp('View Turnouts', 'nav', 'data-tw-goto="roster|turnouts||roster"')}</div>`;
  const sell = x.slot === 'fit' ? `<div>${stamp('Sell', x.equipped ? 'off' : 'urgent', `data-tw-goto="markets|gear|gear-sell:${esc(x.id)}|sell"`, x.equipped)}</div>` : '<p class="hq-muted">Merchants do not buy ' + (weapon ? 'weapons' : 'race supplies') + ' back.</p>';
  const answers = x.slot === 'item' ? GEAR[x.gearId].answers : null;
  return `<h2 class="hq-title">${esc(x.name)}</h2><div class="tw-prof">${gearThumb(x, 'tw-art')}<div><p><b>${esc(x.category)}</b></p>${kv('Position', x.slot === 'fit' ? 'Chariot' : x.slot === 'item' ? 'Race supply' : 'Driver’s weapon')}${kv('Condition', 'Serviceable')}${kv('Status', esc(x.equipped ? 'Equipped' : 'Unassigned'))}${answers ? kv('Answers', esc(answers)) : ''}</div></div>
    <div class="hq-scroll"><h3>Description</h3><p>${esc(x.text)}</p>${props}${assign}<h3>Condition and Development</h3><p class="hq-muted">${weapon ? 'Weapons' : 'Gear'} do not wear out and have no repairs or improvements.</p>${sell}</div>`;
}

function compareItems(c, pool, sel) {
  const o = c.ui.overlay, a = pool.find(x => x.id === o.a) ?? sel, b = pool.find(x => x.id === o.b && x.id !== a.id) ?? pool.find(x => x.id !== a.id);
  const pick = (key, cur, other) => `<label class="hq-select"><span>${key === 'a' ? 'Left' : 'Right'}</span><select data-tw-ovset="${key}">${pool.filter(x => x.id !== other?.id).map(x => `<option value="${esc(x.id)}" ${x.id === cur?.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`;
  const nums = p => p.slot === 'weapon' ? Object.entries(WEAPON_STATS[p.gearId]).filter(([, n]) => typeof n === 'number') : p.props ?? [];
  const col = (p, q) => { const qn = Object.fromEntries(nums(q ?? {})); return `<div>${gearThumb(p, 'tw-art')}<h3>${esc(p.name)}</h3><p class="hq-muted">${esc(p.category)}</p><p>${esc(p.text)}</p>${nums(p).map(([k, n]) => kv({dmg: 'Damage', reach: 'Reach', range: 'Range', ammo: 'Ammunition', stamina: 'Stamina per use'}[k] ?? k, `<b class="${typeof qn[k] === 'number' && n > qn[k] && k !== 'stamina' && k !== 'Mass' ? 'hq-pos' : ''}">${n}</b>`)).join('')}${kv('Assignment', esc(p.where))}</div>`; };
  return overlay('Compare', `<div class="tw-filters">${pick('a', a, b)}${pick('b', b, a)}</div><div class="hq-ov-cols tw-cmp">${col(a, b)}${b ? col(b, a) : empty('Nothing comparable.')}</div><p class="hq-muted">Green marks the higher figure where more is better; trade-offs are left unmarked. Comparing changes nothing.</p>`);
}

// ------------------------------------------------------------------------------------ Weapons (GF-002.03.04)
function weapons(c) {
  const {ui} = c, all = weaponRows(c), f = c.filter(), cat = f.cat ?? 'all', st = f.status ?? 'all';
  const rows = all.filter(x => (cat === 'all' || x.category === cat) && (st === 'all' || (st === 'equipped') === x.equipped));
  const selId = ui.sel.weapons && rows.some(x => x.id === ui.sel.weapons) ? ui.sel.weapons : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const cats = [...new Set(all.map(x => x.category))];
  const fl = filters([['cat', 'Category', [['all', 'All'], ...cats.map(k => [k, k])], cat], ['status', 'Status', [['all', 'All'], ['equipped', 'Carried'], ['unassigned', 'On the rack']], st]], cat !== 'all' || st !== 'all');
  const lines = rows.map(x => item('weapons', x.id, x.id === selId, {thumb: gearThumb(x), name: x.name, sub: x.category, note: esc(x.equipped ? 'Carried' : 'On the rack')}));
  const left = `<h2 class="hq-title">Weapons</h2>${kv('Owned', all.length)}${fl}${list(lines, 'No matching weapons.')}
    <div>${stamp('Find Weapons', 'go', 'data-tw-goto="markets|weapons"')}${stamp('Compare', all.length >= 2 ? 'nav' : 'off', 'data-tw-ov="compare"', all.length < 2)}</div>`;
  const right = sel ? itemProfile(c, sel) : `<h2 class="hq-title">Weapons</h2>${empty('No weapon selected.')}`;
  const ov = ui.overlay?.kind === 'compare' && all.length >= 2 ? compareItems(c, all, sel ?? all[0]) : '';
  return {left, right, overlay: ov};
}

// Equip in Turnout: open Barn Assembly with the item placed in the draft (nothing changes until Save Turnout).
export function workshopDo(c, name, arg) {
  if (name !== 'equip') return;
  const [slot, ...rest] = arg.split(':'), id = rest.join(':'), barn = c.facility('roster'), bc = {...c, ui: barn};
  const d = draftOf(bc);
  if (slot === 'weapon') d.weapon = id; else if (slot === 'item') d.item = id; else if (slot === 'fit' && !d.fittings.includes(id)) d.fittings.push(id);
  barn.tab = 'turnouts'; barn.mark = 'assembly'; barn.slot = slot; barn.overlay = null;
  return 'roster';
}

export function workshopConfirm(c, kind, arg) {
  if (kind === 'fitsell') return fitSellSpec(c, arg);
  const r = c.v.registries ?? {};
  if (kind === 'repair') {
    const [id, i] = arg.split('|'), rec = recipients(c, 'chariots').find(y => y.id === id), o = rec?.offers?.[Number(i)];
    if (!o) return null;
    const payload = {assetId: id, service: o.service, amount: o.service === 'chariot-repair' ? Math.max(o.amount, 1) : null}, p = o.quote.p;
    return {title: 'Confirm Repairs', art: picture(c.s, id, 'chariot', 'tw-art', rec.name), name: rec.name, sub: `${o.label} · ${o.provider}`, delta: p?.quote?.delta ?? 0, lines: (p?.lines ?? []).filter(l => !/^Cost:/.test(l)), label: 'Confirm Repairs', reason: o.reason, act: {t: 'ctx', type: 'service.apply', payload, sig: p?.signature}, receipt: {title: 'Repairs Complete', text: `${rec.name} has been seen to.`}};
  }
  if (kind === 'engineer') {
    const [id, attribute] = arg.split('|'), a = r.chariots?.[id];
    if (!a) return null;
    const payload = {assetId: id, attribute, points: 1}, q = c.quote('engineering.apply', payload), p = q.p, name = c.name(a);
    return {title: 'Confirm Upgrade', art: picture(c.s, id, 'chariot', 'tw-art', name), name, sub: `${statLabel(attribute)} +1`, delta: p?.quote?.delta ?? 0, lines: (p?.lines ?? []).filter(l => !/^Cost:/.test(l)), label: 'Confirm Upgrade', reason: q.reason, act: {t: 'ctx', type: 'engineering.apply', payload, sig: p?.signature}, receipt: {title: 'Upgrade Complete', text: `${name}: ${statLabel(attribute)} improved.`}};
  }
  return null;
}
