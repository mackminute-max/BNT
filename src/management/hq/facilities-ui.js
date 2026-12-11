// Headquarters > Facilities ledger (Stage 2b). Overview list of the buildings, and a detail page per building:
// what it does now and next, price after discounts, upkeep change, suspension and recommissioning, staff posts
// (Stage 3: assign and unassign Staff here), Bunk House beds and rooms, and the improvements catalog. Presentation only:
// every action goes through m6.buildFacility, m6.buildImprovement and m6.recommissionFacility.
import {FACILITIES, maxLevel, levelOf, levelInfo, facilityLevels, buildPrice, improvementsFor, improvementBlock, improvementPrice, hasImprovement, isSuspended, facilityUpkeep, upkeepFor, owedTotal, facilitiesOf, assignmentSlots, assignedTo, bunkHouse, hallBonus} from '../../career/m6/facilities.js';
import {esc, stamp} from './text.js';
import {art} from './shell.js';
import {postsBlock} from './staff-ui.js';
import {opened, lockText, FACILITY_UNLOCK} from '../../career/renown/levels.js';

const kv = (k, v) => `<div class="hq-kv"><span>${esc(k)}</span><b>${v}</b></div>`;
const PIC = {hq: 'ov-hq', barn: 'ov-barn', workshop: 'ov-workshop', bunkhouse: 'ov-bunk', rock: 'ov-rock', yard: null, infirmary: 'ov-service', hall: null};
const pips = (l, m) => '◆'.repeat(l) + '◇'.repeat(m - l);

export function facilityStatus(s, f) {
  if (!f.build) return 'No improvements yet';
  const l = levelOf(facilityLevels(s), f.build);
  return `Level ${l} of ${maxLevel(f.build)}${isSuspended(s, f.build) ? ' · Suspended' : ''}`;
}

export function facilitiesSummary(s) {
  const owed = owedTotal(s), rep = facilitiesOf(s)?.report;
  return `${kv('Upkeep each Series', upkeepFor(s) + ' Gold')}${owed ? kv('Unpaid upkeep', `<span class="hq-neg">${owed} Gold</span>`) : ''}
    ${rep ? `<p class="hq-muted">After ${esc(rep.series)}: upkeep paid ${rep.paid} of ${rep.upkeep} Gold.</p>` : ''}`;
}

// Detail body for one building. `between` is true when no Series is under way.
export function facilityDetail(s, f, between) {
  const id = f.build, d = FACILITIES[id], lv = facilityLevels(s), now = levelOf(lv, id), top = maxLevel(id);
  const pic = PIC[f.id], suspended = isSuspended(s, id), owed = facilitiesOf(s)?.owed?.[id];
  let h = `<p class="hq-feature">${esc(d.job)}</p>${pic ? `<img class="hq-fac-art" src="${art(pic)}" alt="">` : ''}`;
  h += kv('Level', `<span class="fac-pips" aria-label="Level ${now} of ${top}">${pips(now, top)}</span>`);
  if (!between) h += '<p class="hq-reason">Read-only while a Series is under way: buildings are improved between Series.</p>';
  if (suspended) {
    const ok = between && s.career.treasury >= owed;
    h += `<div class="fac-suspended"><h3>Suspended</h3><p>Last Series’ upkeep (${owed} Gold) was not paid. It gives no care, discounts or bonuses, but keeps its places. Pay once to reopen it.</p>${stamp('Recommission', ok ? 'go' : 'off', `data-hq-recommission="${id}"`, !ok)}${ok ? '' : `<p class="hq-reason">${between ? `Needs ${owed} Gold.` : 'Recommission between Series.'}</p>`}</div>`;
  }
  h += `<h3>Now</h3><p>${now ? esc(levelInfo(id, now).effect) : 'Not yet built.'}</p>`;
  h += kv('Upkeep each Series', facilityUpkeep(s, id) + ' Gold');
  if (id === 'bunkhouse') {
    const b = bunkHouse(s);
    h += kv('Driver beds', `${b.drivers} of ${b.beds} used`) + kv('Specialist rooms', `${b.specialists} of ${b.rooms} used`);
  }
  if (id === 'hall' && now) { const hb = hallBonus(s); h += kv('Extra offers each renewal', `${hb.specialists} Specialist${hb.drivers ? `, ${hb.drivers} driver` : ''}`); }
  const slots = assignmentSlots(s, id);
  if (d.posts.length && slots) {
    h += kv('Staff posts', `${assignedTo(s, id).length} of ${slots} filled`) + `<p class="hq-muted">Suited to: ${esc(d.posts.join(', '))}.</p>`;
    h += postsBlock(s, id, between) || '';
  }
  if (now < top) {
    const next = d.levels[now], price = buildPrice(s, id, now), why = FACILITY_UNLOCK[id] && !opened(s, FACILITY_UNLOCK[id]) ? lockText(FACILITY_UNLOCK[id]) : !between ? 'Improve between Series.' : suspended ? 'Recommission it first.' : s.career.treasury < price ? `Needs ${price} Gold.` : '';
    const upDelta = next.upkeep - (levelInfo(id, now)?.upkeep ?? 0);
    h += `<h3>${now ? `Next: level ${now + 1}` : 'Build it'}</h3><p>${esc(next.effect)}</p>${kv('Price', `${price < next.cost ? `<s>${next.cost}</s> ` : ''}${price} Gold`)}${kv('Upkeep change', `+${upDelta} Gold per Series`)}${kv('Gold after', s.career.treasury - price)}
      ${stamp(now ? 'Improve' : 'Build', why ? 'off' : 'go', `data-hq-build="${id}"`, !!why)}${why ? `<p class="hq-reason">${esc(why)}</p>` : ''}`;
  } else h += stamp('Fully improved', 'done');
  const imps = improvementsFor(id);
  if (imps.length) {
    h += '<h3>Improvements</h3>' + imps.map(i => {
      const have = hasImprovement(s, i.id), why = have ? '' : FACILITY_UNLOCK[id] && !opened(s, FACILITY_UNLOCK[id]) ? lockText(FACILITY_UNLOCK[id]) : improvementBlock(s, i.id), price = improvementPrice(s, i.id);
      return `<div class="hq-row fac-imp" data-imp="${i.id}"><span><b>${esc(i.name)}</b><br><small>${esc(i.text)} Upkeep +${i.upkeep} Gold per Series.</small>${why ? `<br><small class="hq-reason">${esc(why)}</small>` : ''}</span>${have ? stamp('Installed', 'done', '', true) : why ? `<b>${price}</b>` : stamp(`Build ${price}`, 'go', `data-hq-imp="${i.id}"`)}</div>`;
    }).join('');
  }
  return h;
}
