// Practice Track preparation (Game Flow Bible v1.0 GF-002.05.02): one Practice tab. Pick an assembled Turnout,
// review it, choose the existing practice setting (Honors or Combat practice), read the Racing Controls and Begin
// Practice in the live arcade race. Practice keeps nothing: no damage, fatigue, Gold or Renown carries over.
import {esc, stamp, art, kv, turnout, gearLines, turnoutImg, plainReasons, readinessTag, perfBars} from './parts.js';
import {empty, overlay, filters} from '../town/common.js';
import {PRACTICE_MODES} from '../career-race/practice-host.js';
import {recruitIdentity} from '../../presentation/content/m3-bc.js';
import {picture} from '../town/common.js';

export const PRACTICE_TABS = Object.freeze([['practice', 'Practice']]);
// The arcade race's bindings (src/arcade/race.js pollInput): keyboard and controller.
export const CONTROLS = Object.freeze([
  ['Drive', 'W or Up arrow', 'Right trigger'], ['Rein in', 'S or Down arrow', 'Left trigger'], ['Steer', 'A / D or Left / Right arrows', 'Left stick'],
  ['Whip the team', 'Shift or Space', 'A'], ['Ram left / right', 'Q / E', 'Left / right bumper'], ['Weapon left / right', 'Z / X', 'X / B'],
  ['Active Ability (hold to cycle)', 'F (G cycles)', 'Y'], ['Use race supply', 'H', 'D-pad right'], ['Strategy previous / next', '1 / 2', 'D-pad up / down'],
  ['Camera', 'C', 'View'], ['Radio', 'V', 'Left stick press'], ['Pause', 'Esc', 'Menu'],
]);

export function practicePage(c) {
  const {s, v} = c, t = turnout(c), mode = c.filter().mode ?? 'honors';
  const reason = !v.assignment ? 'Assemble a complete Turnout in the Barn first.' : '';
  const left = `<h2 class="hq-title">Practice Track</h2><img class="tw-scene" src="${art('ov-track')}" alt="The Practice Track">
    <h3>Assembled Turnouts</h3>${t.exists ? `<div class="hq-list"><button type="button" class="hq-item tw-item hq-sel" aria-pressed="true"><span class="tw-li">${turnoutImg()}<span><b>${esc(t.name)}</b><br><small class="tw-sub">${esc(t.team.driverId ? c.name(v.registries.personnel[t.team.driverId]) : 'No Driver')}</small></span></span><small>${v.assignment ? 'Can practice' : 'Cannot practice'}</small></button></div>` : empty('No Turnouts assembled.')}
    ${stamp('View Turnouts', 'nav', 'data-tw-goto="roster|turnouts||roster"')}<p class="hq-muted">Practice develops your own feel for a Turnout; the Training Yard develops Drivers and Beasts.</p>`;
  if (!t.exists) return {left, right: `<h2 class="hq-title">Practice</h2>${empty('Nothing to practice with yet.')}${stamp('Assemble Turnout', 'go', 'data-tw-goto="roster|turnouts||assembly"')}`};
  const r = v.registries ?? {}, nm = (k, id) => id ? recruitIdentity(r[k][id], c.pres, s).name : 'Empty', gl = gearLines(c, t.team.chariotId);
  const cell = (label, k, id, pic) => `<div class="st-slot">${id ? picture(s, id, pic, 'st-quad-art', nm(k, id)) : '<span class="st-quad-art st-empty" aria-hidden="true">?</span>'}<span><small>${esc(label)}</small><br><b>${esc(nm(k, id))}</b></span></div>`;
  const right = `<h2 class="hq-title">${esc(t.name)}</h2><p>${readinessTag(t)}</p><div class="hq-scroll"><div class="st-quad">${cell('Driver', 'personnel', t.team.driverId, 'driver')}${cell('Chariot', 'chariots', t.team.chariotId, 'chariot')}${cell('Beast 1', 'beasts', t.team.beastIds[0], 'beast')}${cell('Beast 2', 'beasts', t.team.beastIds[1], 'beast')}</div>
    ${kv('Weapon', esc(gl.weapon))}${kv('Race supply', esc(gl.item))}${kv('Chariot fittings', esc(gl.fittings.join(', ') || 'None'))}
    <div>${stamp('View Turnout Profile', 'nav', 'data-tw-goto="roster|turnouts||roster"')}${stamp('Review Performance', 'nav', 'data-tw-ov="perf"')}</div>
    <h3>Session</h3>${kv('Track', 'Practice Track (home oval)')}${filters([['mode', 'Practice', Object.entries(PRACTICE_MODES).map(([k, m]) => [k, m.label]), mode]])}<p class="hq-muted">${esc(PRACTICE_MODES[mode].text)}</p>
    <p class="hq-muted">Nothing is kept: no damage, spent Endurance, Nerve or Wear, Gold or Renown carries over from practice.</p>
    ${reason ? `<p class="hq-reason">${esc(reason)}</p>` : t.ready.eligible ? '' : `<p class="hq-reason">${esc(plainReasons(t.ready.reasons))}</p>`}
    <div>${stamp('Racing Controls', 'nav', 'data-tw-ov="controls"')}${stamp('Begin Practice', reason ? 'off' : 'go', `data-tw-practice="${esc(mode)}"`, !!reason)}${reason ? stamp('Review Restriction', 'nav', 'data-tw-goto="roster|turnouts||assembly"') : ''}</div></div>`;
  let ov = '';
  if (c.ui.overlay?.kind === 'controls') ov = overlay('Racing Controls', `<table class="st-controls"><thead><tr><th>Action</th><th>Keyboard</th><th>Controller</th></tr></thead><tbody>${CONTROLS.map(([a, k, p]) => `<tr><td>${esc(a)}</td><td>${esc(k)}</td><td>${esc(p)}</td></tr>`).join('')}</tbody></table><p class="hq-muted">Controls are fixed for now; remapping will live in Options.</p>`);
  if (c.ui.overlay?.kind === 'perf') ov = overlay('Turnout Performance', `<h3>${esc(t.name)}</h3>${perfBars(t.ready.eligible ? t.ready.derived : null)}<p class="hq-muted">From the race model. Read only.</p>`);
  return {left, right, overlay: ov};
}
