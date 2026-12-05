import test from 'node:test';
import assert from 'node:assert/strict';
import {METER_RULES, endurance, nerve, wearLeft, meterColour, nerveLoss, enduranceTop, whipBurst, wearTop, wearTaken} from '../src/arcade/meters.js';
import {beastReach, beastFightAllowed, strikeDamage, strikeChance, preferredStrike} from '../src/arcade/beast-fight.js';
import {arcadeSetting, prestigeRace} from '../src/management/career-race/arcade-setting.js';
import {validateArcadeOutcome} from '../src/sim/arcade.js';
import {arcadeField} from '../src/arcade/field.js';
import {meterText} from '../src/management/meters.js';

test('Endurance, Nerve and Wear read full at 100 and drain as the internal field grows', () => {
  assert.equal(endurance(0), 100); assert.equal(endurance(30), 70); assert.equal(nerve(100), 0); assert.equal(wearLeft(140), 0);
  assert.equal(meterText(25.4), '75 / 100');
  assert.equal(meterColour(90), '#6fbf5a'); assert.equal(meterColour(50), '#e8c832'); assert.equal(meterColour(10), '#e8772a');
  // effects keep their direction: spent meters cost pace and let damage bite harder
  assert.ok(enduranceTop(100) < enduranceTop(0)); assert.equal(enduranceTop(100), 0.9);
  assert.equal(whipBurst(50), 1); assert.equal(whipBurst(0), 0.5);
  assert.ok(wearTop(0) < wearTop(100) && wearTaken(0) > wearTaken(100));
  // a steadier driver loses less Nerve to the same blow
  assert.ok(nerveLoss(10, 80) < nerveLoss(10, 30));
});

test('Endurance costs (item 48): lower than Step 1, and the whip, rival hits and abilities are the big ones', () => {
  assert.ok(METER_RULES.endWhip < 0.9 && METER_RULES.endBase < 0.04, 'below the Step 1 costs');
  assert.ok(METER_RULES.endWhip >= METER_RULES.endBase * 10, 'the whip stays the biggest running cost');
  assert.ok(METER_RULES.endAbility.thunder < 6 && METER_RULES.endAbility.savage < 4 && METER_RULES.endBeastAttack < 1.5);
  assert.ok(METER_RULES.endAbility.thunder > 0 && METER_RULES.endAbility.savage > 0);
  assert.ok(!METER_RULES.endAbility.breath && !METER_RULES.endAbility.secondwind);
  assert.ok(METER_RULES.endHit > 0, 'being rammed or hit by a rival costs Endurance');
  for (const src of ['ram', 'bump', 'weapon', 'beast']) assert.ok(METER_RULES.endHitFrom.includes(src));
  for (const src of ['wall', 'debris', 'wreck']) assert.ok(!METER_RULES.endHitFrom.includes(src), src + ' costs health only');
});

test('beasts bite rivals level alongside and kick rivals pressing from behind, only in Combat', () => {
  assert.equal(beastReach({f: 0.5, l: 2}), 'bite');
  assert.equal(beastReach({f: -3.5, l: -2.4}), 'kick');
  assert.equal(beastReach({f: 3.5, l: 2}), null, 'a rival ahead is out of reach');
  assert.equal(beastReach({f: 0, l: 0.5}), null, 'same lane is a collision, not a bite');
  assert.equal(beastReach({f: 0, l: 5}), null, 'two lanes over is too far');
  assert.equal(beastFightAllowed({combat: false, joust: false}), false, 'off in Honors Racing');
  assert.equal(beastFightAllowed({combat: true, joust: true}), false, 'off in jousts');
  assert.equal(beastFightAllowed({combat: true, joust: false}), true);
  assert.equal(preferredStrike('B07'), 'bite'); assert.equal(preferredStrike('B01'), 'kick');
  const wolf = {species: 'B07', power: 50}, horse = {species: 'B01', power: 50}, target = {toughness: 50};
  assert.ok(strikeDamage(wolf, target, 'bite') > strikeDamage(wolf, target, 'kick'));
  assert.ok(strikeDamage(horse, target, 'kick') > strikeDamage(horse, target, 'bite'));
  assert.ok(strikeDamage({species: 'B01', power: 80}, target, 'kick') > strikeDamage(horse, target, 'kick'));
  assert.ok(strikeDamage(horse, {toughness: 90}, 'kick') < strikeDamage(horse, target, 'kick'));
  assert.ok(strikeChance(20, 1) > strikeChance(80, 1), 'an unruly pair lashes out more often');
});

const series = (id, nationId, {i = 0, n = 5, type = 'foundation', ctx = 'dustroad', special = null} = {}) => ({id, raceIndex: i, economicContextId: ctx, m6: {type, nationId, competition: {events: Array(n).fill({}), special}}});
test('the career picks the arcade setting: all three base sets, Ironhold caverns, Sundaran prestige', () => {
  const picks = new Set(), caverns = [];
  for (let k = 0; k < 60; k++) { picks.add(arcadeSetting(series('x' + k, 'N1'), {}, 'N1')); caverns.push(arcadeSetting(series('x' + k, 'N4'), {}, 'N4')); }
  assert.deepEqual([...picks].sort(), ['rural', 'urban', 'wild']);
  const under = caverns.filter(t => t.startsWith('c')).length;
  assert.ok(under > 15 && under < 45, 'about half of Ironhold races are in the caverns: ' + under);
  assert.equal(arcadeSetting(series('a', 'N4'), {}, 'N4'), arcadeSetting(series('a', 'N4'), {}, 'N4'), 'stable on retry');
  assert.ok(!arcadeSetting(series('b', 'N5', {i: 0}), {}, 'N5').startsWith('p'), 'an ordinary Sundaran race uses the general sets');
  assert.ok(arcadeSetting(series('b', 'N5', {i: 4}), {}, 'N5').startsWith('p'), 'the Championship finale is a prestige race');
  assert.ok(arcadeSetting(series('b', 'N5', {ctx: 'bannerfall'}), {}, 'N5').startsWith('p'), 'high-tier Series run at the palace');
  assert.equal(prestigeRace(series('b', 'N5', {i: 2, n: 3, type: 'intro'})), false, 'not the opening cup finale');
  assert.ok(!arcadeSetting(series('b', 'N1', {i: 4}), {}, 'N1').startsWith('p'), 'other nations have no prestige set');
  assert.equal(arcadeSetting(series('b', 'N4'), {setting: 'urban'}, 'N4'), 'urban', 'an event that names its setting keeps it');
});

const ru = (id, strain = 10, wear = 20) => ({id, driver: {condition: 90, strain}, chariot: {condition: 90, wear}, beasts: [{condition: 90, fatigue: 5}, {condition: 90, fatigue: 5}]});
const race = () => ({entrants: [{id: 'p', status: 'Racing', ru: ru('p')}, {id: 'r', status: 'Racing', ru: ru('r')}]});
const cond = (o = {}) => ({driver: 80, chariot: 80, beasts: [{condition: 80, fatigue: 30}, {condition: 80, fatigue: 30}], ...o});
test('the arcade result carries Nerve and Wear back, and can never restore them', () => {
  const out = c => ({version: 1, placings: [{id: 'p', time: 60, condition: c}, {id: 'r', time: 61}]});
  validateArcadeOutcome(race(), out(cond()));
  validateArcadeOutcome(race(), out(cond({strain: 25, wear: 30})));
  assert.throws(() => validateArcadeOutcome(race(), out(cond({strain: 5, wear: 30}))), /nerve or wear/);
  assert.throws(() => validateArcadeOutcome(race(), out(cond({strain: 25, wear: 10}))), /nerve or wear/);
  assert.throws(() => validateArcadeOutcome(race(), out(cond({strain: 25}))), /condition/);
});

test('the arcade field starts each turnout from its career strain, wear, power and discipline', () => {
  const r = ru('p', 40, 60); r.beasts.forEach(b => { b.power = 70; b.discipline = 30; });
  const f = arcadeField({setup: {playerId: 'p', format: 'Combat', entrants: [{ru: r}, {ru: ru('r', 0, 0)}]}, display: {}});
  assert.equal(f[0].strain, 40); assert.equal(f[0].wear, 60); assert.equal(f[0].power, 70); assert.equal(f[0].discipline, 30);
  assert.equal(f[1].strain, 0);
});
