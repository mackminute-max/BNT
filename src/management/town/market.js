// Marketplace (Game Flow Bible v1.0 GF-004.02): Overview, Beasts, Chariots, Gear and Weapons, each commercial tab
// with Buy and Sell bookmarks. Beasts, Chariots and chariot equipment are the career's generated market offers
// (market.acquire / asset.sell); Weapons and race supplies are the career gear in s.m6.gear (m6.gearBuy), which the
// arcade race reads. Gear here = the Market equipment fitted to the chariot plus race supplies (Mack 2026-12-04).
import {esc, stamp, art, kv, gold, empty, item, list, filters, sortBy, stats, picture, overlay} from './common.js';
import {recruitIdentity} from '../../presentation/content/m3-bc.js';
import {compatibilityText} from '../m5-d2.js';
import {GEAR, GEAR_PRICE} from '../../career/gear.js';
import {gearOf} from '../../career/m6/gear-state.js';
import {NATION_NAME} from '../hq/text.js';
import {supplyImg} from '../stable/parts.js';
import {fittingIds} from '../../career/m6/fittings.js';
import {hasFit, marketFitRows, marketFitProfile, fitSellSpec} from '../stable/fit.js';

export const MARKET_TABS = Object.freeze([['overview', 'Overview'], ['beasts', 'Beasts'], ['chariots', 'Chariots'], ['gear', 'Gear'], ['weapons', 'Weapons'], ['supplies', 'Race supplies']]);
export const BUY_SELL = Object.freeze([['buy', 'Buy'], ['sell', 'Sell']]);
const CAT = {beasts: 'beast', chariots: 'chariot'};
const WEAPON_ART = {mace: 'wp-mace', sword: 'wp-sword', lance: 'wp-lance', javelin: 'wp-javelin', crossbow: 'wp-crossbow'};
const SUPPLY_GROUPS = ['Heals', 'Incident answers'];
const FLAVOR = 'Merchants call their wares across the cobbles: racing stock in the pens, chariots on the stands and the forges’ latest weapons on the racks. Look closely before you pay. Something that shines in a merchant’s yard might not be what your Turnout needs.';

function supplyRows(c, mode) {
  const g = gearOf(c.s);
  return Object.entries(GEAR).filter(([id, d]) => d.kind === 'consumable' && (mode === 'buy' || g.items[id] > 0)).map(([id, d]) => {
    const carried = g.equipped.item === id;
    const row = {id: 'gear:' + id, gearId: id, name: d.name, category: 'Race supplies', text: d.text,
      group: d.wave === 1 ? 'Incident answers' : 'Heals', answers: d.answers, tier: d.tier, stock: g.items[id] ?? 0};
    return mode === 'buy' ? {...row, price: GEAR_PRICE[id], reason: c.gearReason(id)}
      : {...row, price: null, status: carried ? 'Carried into races' : 'In store', assigned: carried, reason: 'The merchants do not buy race supplies back.'};
  });
}

// Everything a market line or profile needs about one offer or owned asset.
export function marketRows(c, kind, mode) {
  const {s, v} = c, r = v.registries ?? {}, regional = new Set(Object.keys(s.m6?.market?.regional?.offers ?? {}));
  if (kind === 'beasts' || kind === 'chariots') {
    const cat = CAT[kind];
    if (mode === 'buy') return Object.values(r.marketOffers ?? {}).filter(o => o.category === cat).map(o => {
      const id = recruitIdentity(o, c.pres, s), q = c.quote('market.acquire', {offerId: o.id, term: null});
      return {id: o.id, offer: o, name: id.name, ident: id, kind: cat, attrs: o.template.attributes, price: o.price, tier: o.tier, regional: regional.has(o.id), condition: o.template.condition, integrity: o.template.integrity, injury: o.template.injury, available: o.available, reason: o.available ? q.reason : 'Sold.', quote: q, species: id.cosmeticSpecies ?? 'Draft beast'};
    }).filter(x => x.available);
    const team = c.team();
    return Object.values(r[kind] ?? {}).map(a => {
      const id = recruitIdentity(a, c.pres, s), q = c.quote('asset.sell', {assetId: a.id}), inTeam = team.includes(a.id);
      return {id: a.id, asset: a, name: id.name, ident: id, kind: cat, attrs: a.attributes, price: q.p?.quote?.delta ?? null, condition: a.condition, integrity: a.integrity, injury: a.injury, status: inTeam ? 'In your Turnout' : a.references?.assignment?.length ? 'Assigned' : 'Unassigned', assigned: inTeam || !!a.references?.assignment?.length, reason: q.reason && (inTeam || a.references?.assignment?.length) ? 'It is part of a Turnout. Take it out of the Turnout first, then it can be sold.' : q.reason, quote: q, species: id.cosmeticSpecies ?? 'Draft beast'};
    });
  }
  if (kind === 'supplies') return supplyRows(c, mode);
  if (kind === 'gear') {
    if (mode === 'buy') return [
      ...(hasFit(s) ? marketFitRows(c, 'buy') : []),
      ...Object.values(r.marketOffers ?? {}).filter(o => o.category === 'equipment' && o.available).map(o => { const q = c.quote('market.acquire', {offerId: o.id, term: null}); return {id: o.id, offer: o, name: o.name, category: 'Chariot equipment', price: o.price, tier: o.tier, regional: regional.has(o.id), reason: q.reason, quote: q}; }),
      ...supplyRows(c, mode),
    ];
    return [
      ...(hasFit(s) ? marketFitRows(c, 'sell') : []),
      ...Object.values(r.equipment ?? {}).map(a => { const q = c.quote('asset.sell', {assetId: a.id}), on = a.references?.installedOn?.[0], ch = on && r.chariots?.[on]; return {id: a.id, asset: a, name: a.name, category: 'Chariot equipment', price: q.p?.quote?.delta ?? null, status: ch ? 'Fitted to ' + recruitIdentity(ch, c.pres, s).name : 'Unassigned', assigned: !!ch, reason: q.reason && ch ? 'It is fitted to a chariot. Remove it in the Workshop first, then it can be sold.' : q.reason, quote: q}; }),
      ...supplyRows(c, mode),
    ];
  }
  // weapons
  const g = gearOf(s);
  if (mode === 'buy') return Object.entries(GEAR).filter(([, d]) => d.kind === 'weapon' && !d.free).map(([id, d]) => ({id: 'gear:' + id, gearId: id, name: d.name, category: 'Weapon', price: GEAR_PRICE[id], text: d.text, owned: g.weapons.includes(id), reason: c.gearReason(id)}));
  return ['mace', ...g.weapons].map(id => ({id: 'gear:' + id, gearId: id, name: GEAR[id].name, category: 'Weapon', price: null, text: GEAR[id].text, status: g.equipped.weapon === id ? 'Carried into races' : 'On the rack', assigned: g.equipped.weapon === id, reason: id === 'mace' ? 'Every chariot keeps its standard flail-mace.' : 'The merchants do not buy weapons back.'}));
}

const thumbOf = (c, x) => x.gearId ? (GEAR[x.gearId].kind === 'weapon' ? `<img class="hq-thumb" src="${art(WEAPON_ART[x.gearId])}" alt="">` : supplyImg(x.gearId, 'hq-thumb'))
  : x.kind ? picture(c.s, x.id, x.kind, 'hq-thumb', x.name) : `<span class="hq-thumb tw-glyph" aria-hidden="true">&#9881;</span>`;
const bigArt = (c, x) => x.gearId ? (GEAR[x.gearId].kind === 'weapon' ? `<img class="tw-art" src="${art(WEAPON_ART[x.gearId])}" alt="${esc(x.name)}">` : supplyImg(x.gearId, 'tw-art'))
  : x.kind ? picture(c.s, x.id, x.kind, 'tw-art', x.name) : `<span class="tw-art tw-glyph tw-glyph-big" aria-hidden="true">&#9881;</span>`;

function capacityLine(c, key, label) {
  const cap = c.v.capacity?.[key]; if (cap == null) return '';
  const owned = Object.keys(c.v.registries?.[key] ?? {}).length;
  return `<div class="tw-cap">${kv(label, `${owned} / ${cap}${owned >= cap ? ' · <span class="hq-cond">Full</span>' : ` · ${cap - owned} free`}`)}</div>`;
}

export function marketPage(c) {
  const {s, ui} = c, tab = ui.tab;
  if (tab === 'overview') return overview(c);
  const mode = ui.mark ?? 'buy', f = c.filter(), rowsAll = marketRows(c, tab, mode);
  // Filters: category/species, eligibility, sort.
  const groupKey = tab === 'beasts' ? 'species' : tab === 'gear' ? 'category' : tab === 'chariots' ? 'tier' : null;
  const groups = groupKey ? [...new Set(rowsAll.map(x => x[groupKey]).filter(Boolean))].sort() : [];
  let rows = rowsAll.filter(x => (!groupKey || !f.group || f.group === 'all' || x[groupKey] === f.group) && (!f.elig || f.elig === 'all' || (f.elig === 'eligible') === !x.reason));
  const sort = f.sort ?? (mode === 'buy' ? 'price' : 'name');
  rows = sort === 'price' ? sortBy(rows.map(x => ({...x, p: x.price ?? 1e9})), 'p') : sort === 'price-desc' ? sortBy(rows.map(x => ({...x, p: x.price ?? -1})), 'p', -1) : sortBy(rows, 'name');
  const bySupplyGroup = tab === 'supplies' || (tab === 'gear' && f.group === 'Race supplies');
  const sections = bySupplyGroup ? SUPPLY_GROUPS.map(group => [group, rows.filter(x => x.group === group)]) : [];
  if (bySupplyGroup) rows = sections.flatMap(([, entries]) => entries);
  const fl = filters([
    ...(groupKey ? [['group', tab === 'beasts' ? 'Species' : tab === 'gear' ? 'Category' : 'Class', [['all', 'All'], ...groups.map(g => [g, g])], f.group ?? 'all']] : []),
    ['elig', mode === 'buy' ? 'Availability' : 'Sale', [['all', 'All'], ['eligible', 'Eligible'], ['restricted', 'Restricted']], f.elig ?? 'all'],
    ['sort', 'Sort', mode === 'buy' ? [['price', 'Price, low to high'], ['price-desc', 'Price, high to low'], ['name', 'Name']] : [['name', 'Name'], ['price', 'Sale value'], ['price-desc', 'Sale value, high first']], sort],
  ], Object.values(f).some(v => v && v !== 'all' && v !== 'price' && v !== 'name'));
  const listKey = tab + '-' + mode, selId = ui.sel[listKey] && rows.some(x => x.id === ui.sel[listKey]) ? ui.sel[listKey] : rows[0]?.id, sel = rows.find(x => x.id === selId);
  const noun = {beasts: 'Beasts', chariots: 'Chariots', gear: 'Gear', weapons: 'Weapons', supplies: 'Race supplies'}[tab];
  const none = mode === 'buy'
    ? (rowsAll.length ? 'No matching ' + (tab === 'gear' ? 'equipment' : noun.toLowerCase()) + '.' : {beasts: 'The Beast pens are empty.', chariots: 'The merchants have no Chariots to offer.', gear: 'The equipment racks are empty.', weapons: 'The weapon racks are empty.', supplies: 'The supply shelves are empty.'}[tab])
    : (rowsAll.length ? 'No matching ' + noun + '.' : `No ${noun} to sell.`);
  const line = x => {
    const stock = x.stock == null ? '' : mode === 'buy' ? `${x.stock} in store` : `×${x.stock}`;
    const sub = [bySupplyGroup ? '' : x.species ?? x.category, x.tier, x.answers,
      x.regional ? 'Regional stock' : '', x.status, stock].filter(Boolean).join(' · ');
    const note = x.price != null ? (mode === 'sell' ? 'Sells for ' + gold(x.price) : gold(x.price))
      : x.owned ? 'Owned' : mode === 'sell' ? 'Not bought here' : '';
    return item(listKey, x.id, x.id === selId, {thumb: thumbOf(c, x), name: x.name, sub, note, off: !!x.reason});
  };
  const lines = bySupplyGroup ? sections.flatMap(([group, entries]) => entries.length ? [`<h3>${esc(group)}</h3>`, ...entries.map(line)] : []) : rows.map(line);
  const owned = tab === 'weapons' ? `${gearOf(s).weapons.length + 1} owned (standard flail-mace included)` : tab === 'gear' ? `${Object.keys(c.v.registries?.equipment ?? {}).length + (hasFit(s) ? fittingIds(s).length : 0)} fittings · ${Object.values(gearOf(s).items).reduce((n, k) => n + k, 0)} race supplies` : '';
  const left = `<h2 class="hq-title">${esc(noun)} · ${mode === 'buy' ? 'Buy' : 'Sell'}</h2>
    ${tab === 'beasts' ? capacityLine(c, 'beasts', 'Beast capacity') : tab === 'chariots' ? capacityLine(c, 'chariots', 'Chariot capacity') : owned ? kv('Owned', esc(owned)) : ''}
    ${fl}${list(lines, none)}
    <div>${tab === 'beasts' || tab === 'chariots' ? stamp('View Facilities', 'nav', 'data-tw-hq="facilities"') : ''}${stamp(tab === 'beasts' ? 'View Owned Beasts' : 'View in Workshop', 'nav', `data-tw-go="${tab === 'beasts' ? 'roster' : 'workshop'}"`)}${mode === 'buy' && (tab === 'beasts' || tab === 'chariots') && rows.length ? stamp('Compare', 'nav', 'data-tw-ov="compare"') : ''}</div>`;
  const right = sel ? profile(c, tab, mode, sel) : `<h2 class="hq-title">${esc(noun)}</h2>${empty(mode === 'buy' ? 'Nothing selected.' : `No ${noun.toLowerCase()} to sell.`)}${mode === 'sell' ? stamp('Browse Market', 'nav', 'data-tw-mark="buy"') : stamp('Sell ' + noun, 'nav', 'data-tw-mark="sell"')}`;
  let ov = '';
  if (ui.overlay?.kind === 'compare' && (tab === 'beasts' || tab === 'chariots')) ov = compare(c, tab, sel);
  return {left, right, overlay: ov, marks: BUY_SELL, mark: mode};
}

function profile(c, tab, mode, x) {
  const {s} = c, id = x.ident ?? {};
  const head = `<h2 class="hq-title">${esc(x.name)}</h2><div class="tw-prof">${bigArt(c, x)}<div>
    <p><b>${esc(x.species ?? x.category)}</b>${x.tier ? ` · ${esc(x.tier)}` : ''}${x.regional ? ' · <span class="hq-cond">Regional stock</span>' : ''}</p>
    ${id.nationalOrigin ? `<p class="hq-muted">From ${esc(id.nationalOrigin)}${id.stockStyle ? ` · ${esc(id.stockStyle)}` : ''}</p>` : ''}
    ${id.manufacturer ? kv('Manufacturer', esc(id.manufacturer)) : ''}
    ${x.condition != null ? kv('Condition', `${Math.round(x.condition)} / 100`) : ''}${x.integrity != null ? kv('Integrity', `${Math.round(x.integrity)} / 100`) : ''}${x.injury && x.injury !== 'Healthy' ? kv('Injury', `<span class="hq-neg">${esc(x.injury)}</span>`) : x.injury ? kv('Fitness', 'Healthy') : ''}
    ${x.status ? kv('Status', esc(x.status)) : ''}${x.stock != null ? kv('In store', String(x.stock)) : ''}</div></div>`;
  const effects = x.def ? marketFitProfile(x) : x.gearId ? `<h3>${GEAR[x.gearId].kind === 'weapon' ? 'Combat characteristics' : 'Effect'}</h3>${x.answers ? kv('Answers', esc(x.answers)) : ''}<p>${esc(x.text)}</p>${GEAR[x.gearId].kind === 'weapon' ? '<p class="hq-muted">Used by your driver in live races. One weapon is carried at a time.</p>' : '<p class="hq-muted">One supply is carried into each Series race and is used up by that race.</p>'}`
    : tab === 'gear' ? `<h3>Effect</h3><p>Chariot fittings: rigging, harness and spares fitted to a chariot. No measured race effect is recorded for this item.</p>`
    : `<h3>${tab === 'beasts' ? 'Racing attributes' : 'Chariot attributes'}</h3><div class="tw-stats">${stats(x.attrs)}</div>`;
  const compat = x.kind === 'beast' ? (() => { try { return compatibilityText(s, x.id, c.pres); } catch { return ''; } })() : '';
  let actions;
  if (mode === 'buy') {
    const label = {beasts: 'Purchase Beast', chariots: 'Purchase Chariot', gear: 'Purchase Gear', weapons: 'Purchase Weapon', supplies: 'Purchase Supply'}[tab];
    actions = `${kv('Asking price', gold(x.price))}${x.reason ? `<p class="hq-reason">${esc(x.reason)}</p>` : ''}${stamp(label, x.reason ? 'off' : 'go', `data-tw-buy="${esc(x.id)}"`, !!x.reason)}`;
  } else {
    const label = {beasts: 'Sell Beast', chariots: 'Sell Chariot', gear: 'Sell Gear', weapons: 'Sell Weapon', supplies: 'Sell Supply'}[tab];
    // Carrying a weapon or supply is set in the Workshop and Barn (Stable phase): link to the item's Workshop profile.
    const carry = x.gearId ? stamp('View in Workshop', 'nav', `data-tw-goto="workshop|${GEAR[x.gearId].kind === 'weapon' ? 'weapons|weapons' : 'gear|gear'}:${esc(x.id)}"`) : '';
    actions = `${x.price != null ? kv('Sale value', gold(x.price)) : ''}${x.reason ? `<p class="hq-reason">${esc(x.reason)}</p>` : ''}${stamp(label, x.reason ? 'off' : 'urgent', `data-tw-sell="${esc(x.id)}"`, !!x.reason)}${carry}
      ${x.kind ? stamp(tab === 'beasts' ? 'View Beast Profile' : 'View Chariot Profile', 'nav', `data-tw-goto="${tab === 'beasts' ? 'roster|beasts|beasts' : 'workshop|chariots|chariots'}:${esc(x.id)}"`) : ''}${x.assigned && x.kind ? stamp('View Turnout', 'nav', 'data-tw-goto="roster|turnouts||roster"') : ''}`;
  }
  return `${head}<div class="hq-scroll">${effects}${compat ? `<p class="hq-muted">${esc(compat)}</p>` : ''}${mode === 'buy' && x.gearId && GEAR[x.gearId].kind === 'weapon' && x.owned ? '<p class="hq-ok">Already owned.</p>' : ''}${actions}</div>`;
}

// Comparison: the selected market offer on the left, any other offer or owned asset on the right.
function compare(c, tab, sel) {
  if (!sel) return overlay('Compare', empty('Select an offering first.'));
  const pool = [...marketRows(c, tab, 'buy').map(x => ({...x, label: x.name + ' (market)'})), ...marketRows(c, tab, 'sell').map(x => ({...x, label: x.name + ' (owned)'}))];
  const other = pool.find(x => x.id === c.ui.overlay.other && x.id !== sel.id) ?? pool.find(x => x.id !== sel.id);
  const keys = Object.keys(sel.attrs ?? {});
  const cell = (a, b, k) => { const x = a.attrs?.[k], y = b?.attrs?.[k]; return `<b class="${Number.isFinite(x) && Number.isFinite(y) && x > y ? 'hq-pos' : ''}">${Number.isFinite(x) ? Math.round(x) : 'Unknown'}</b>`; };
  const col = (a, b) => `<div>${bigArt(c, a)}<h3>${esc(a.name)}</h3>${kv('Price', a.price != null && a.offer ? gold(a.price) : 'Owned')}${kv('Condition', a.condition != null ? String(Math.round(a.condition)) : 'Unknown')}${keys.map(k => kv(k.replace(/([A-Z])/g, ' $1').replace(/^./, m => m.toUpperCase()), cell(a, b, k))).join('')}</div>`;
  return overlay('Compare', `<label class="hq-select"><span>Compare with</span><select data-tw-other>${pool.filter(x => x.id !== sel.id).map(x => `<option value="${esc(x.id)}" ${x.id === other?.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>
    <div class="hq-ov-cols tw-cmp">${col(sel, other)}${other ? col(other, sel) : empty('Nothing else to compare with.')}</div><p class="hq-muted">Green marks the higher known value. Comparison changes nothing.</p>`);
}

function overview(c) {
  const {s, v} = c, r = v.registries ?? {}, nation = NATION_NAME[s.m6?.world?.currentNation ?? s.m6?.owner?.startingNation] ?? 'Home Region';
  const wages = Object.values(r.contracts ?? {}).filter(k => k.lifecycle === 'active').reduce((n, k) => n + (k.wage ?? 0), 0);
  const offers = Object.values(r.marketOffers ?? {}).filter(o => o.available), g = gearOf(s);
  const merchant = (key, label, count, ownedN, artHtml) => `<div class="hq-row">${artHtml}<span><b>${esc(label)}</b><br><small>${count} on offer · ${ownedN} owned</small></span>${stamp('Browse', 'nav', `data-tw-tab="${key}"`)}</div>`;
  const regional = Object.keys(s.m6?.market?.regional?.offers ?? {}).filter(id => r.marketOffers?.[id]?.available).length;
  const unique = offers.filter(o => s.m6?.identities?.[o.id]?.m6Purpose === 'faction-unique').length;
  const left = `<h2 class="hq-title">The Marketplace</h2><p class="hq-muted" style="text-align:center">${esc(nation)}</p><img class="tw-scene" src="${art('ov-market')}" alt="The Marketplace"><p class="hq-feature">${esc(FLAVOR)}</p>
    <h3>Available resources</h3>${kv('Salaries each Cycle', gold(wages))}${kv('Projected after salaries', gold(s.career.treasury - wages))}
    ${stamp('View Treasury', 'nav', 'data-tw-hq="treasury"')}
    <h3>Stable capacity</h3>${capacityLine(c, 'beasts', 'Beasts')}${capacityLine(c, 'chariots', 'Chariots')}${stamp('View Facilities', 'nav', 'data-tw-hq="facilities"')}`;
  const right = `<h2 class="hq-title">Local Merchants</h2><div class="hq-scroll">
    ${merchant('beasts', 'Beasts', offers.filter(o => o.category === 'beast').length, Object.keys(r.beasts ?? {}).length, '<span class="hq-thumb tw-glyph" aria-hidden="true">&#128014;</span>')}
    ${merchant('chariots', 'Chariots', offers.filter(o => o.category === 'chariot').length, Object.keys(r.chariots ?? {}).length, '<span class="hq-thumb tw-glyph" aria-hidden="true">&#9784;</span>')}
    ${merchant('gear', 'Gear', offers.filter(o => o.category === 'equipment').length + Object.values(GEAR).filter(d => d.kind === 'consumable').length, Object.keys(r.equipment ?? {}).length + Object.values(g.items).reduce((n, k) => n + k, 0), '<span class="hq-thumb tw-glyph" aria-hidden="true">&#9881;</span>')}
    ${merchant('weapons', 'Weapons', Object.values(GEAR).filter(d => d.kind === 'weapon' && !d.free).length, g.weapons.length + 1, `<img class="hq-thumb" src="${art('wp-sword')}" alt="">`)}
    <h3>Market notices</h3>
    ${regional ? `<p><b>Regional stock</b>: ${regional} limited offer${regional > 1 ? 's' : ''} from the ${esc(nation)} traders.</p>` : ''}${unique ? `<p><b>Unique stock</b>: ${unique} offer${unique > 1 ? 's' : ''} reserved by a racing house.</p>` : ''}
    ${regional || unique ? stamp('View Noticeboard', 'nav', 'data-tw-notice="Commercial"') : '<p class="hq-muted">No market notices.</p>'}
    <p class="hq-muted">Fresh stock arrives after every Series you race. Rivals shop here too: what you pass on may go to a rival team.</p></div>`;
  return {left, right};
}

// Purchase and sale confirmations.
export function marketConfirm(c, act, id) {
  const tab = c.ui.tab, rows = marketRows(c, tab, act === 'buy' ? 'buy' : 'sell'), x = rows.find(r => r.id === id);
  if (!x) return null;
  const thumb = bigArt(c, x);
  if (x.fitOffer) return act !== 'buy' ? null : {title: 'Confirm Purchase', art: thumb, name: x.name, sub: `${x.def.slotName} · ${x.tier}`, delta: -x.price, lines: x.def.text, label: 'Confirm Purchase', reason: x.reason, act: {t: 'fit', type: 'm6.fittingBuy', payload: {offerId: x.fitOffer}}, receipt: {title: 'Fitting Purchased', text: `${x.name} is in your store. Fit it in the Workshop or Barn Assembly.`, link: ['View in Workshop', 'data-tw-goto="workshop|fittings"']}};
  if (x.fitItem) return act !== 'sell' ? null : fitSellSpec(c, x.fitItem);
  if (x.gearId) {
    if (act !== 'buy') return null;
    const kind = GEAR[x.gearId].kind;
    return {title: 'Confirm Purchase', art: thumb, name: x.name, sub: x.category, delta: -x.price, lines: [x.text, kind === 'weapon' ? 'Added to your weapon rack. Change the carried weapon between Series.' : 'Added to your stores. One is carried into each Series race.'], label: 'Confirm Purchase', reason: x.reason, act: {t: 'gear', gearId: x.gearId}, receipt: {title: kind === 'weapon' ? 'Weapon Purchased' : 'Gear Purchased', text: `${x.name} is now in your stores.`, link: ['View in Workshop', 'data-tw-go="workshop"']}};
  }
  const p = x.quote.p, cap = x.kind === 'beast' ? 'beasts' : x.kind === 'chariot' ? 'chariots' : null, owned = cap ? Object.keys(c.v.registries?.[cap] ?? {}).length : 0;
  if (act === 'buy') return {title: 'Confirm Purchase', art: thumb, name: x.name, sub: [x.species ?? x.category, x.tier].filter(Boolean).join(' · '), delta: p?.quote?.delta ?? -x.price, lines: [...(p?.lines ?? []).filter(l => !/^Cost:/.test(l)), 'Arrives unassigned: assemble it into a Turnout in the Barn.'], extra: cap ? [['Capacity', `${owned} → ${owned + 1} of ${c.v.capacity?.[cap]}`]] : [], label: 'Confirm Purchase', reason: x.reason, act: {t: 'ctx', type: 'market.acquire', payload: {offerId: x.id, term: null}, sig: p?.signature}, receipt: {title: 'Purchase Complete', text: `${x.name} now belongs to your Stable.`, link: [x.kind === 'beast' ? 'View Beast in Barn' : 'View in Workshop', `data-tw-go="${x.kind === 'beast' ? 'roster' : 'workshop'}"`]}};
  return {title: 'Confirm Sale', art: thumb, name: x.name, sub: x.species ?? x.category, delta: p?.quote?.delta ?? 0, lines: [`${x.name} leaves your Stable and can no longer race, train or be assembled.`], extra: cap ? [['Capacity', `${owned} → ${owned - 1} of ${c.v.capacity?.[cap]}`]] : [], kind: 'urgent', label: 'Confirm Sale', reason: x.reason, act: {t: 'ctx', type: 'asset.sell', payload: {assetId: x.id}, sig: p?.signature}, receipt: {title: 'Sale Complete', text: `${x.name} has been sold.`}};
}
