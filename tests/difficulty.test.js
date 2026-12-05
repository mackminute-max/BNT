import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCreation} from '../src/management/creation/model.js';
import {M6CareerStore} from '../src/persistence/m6/store.js';
import {makeE5Command,validateE5Command} from '../src/career/championships/e5/contracts.js';
import {toughenRival} from '../src/career/m6/rival-strength.js';
import {DIFFICULTY,DIFFICULTY_IDS,difficultyId,difficultyRules} from '../src/config/difficulty.js';
import {readDifficulty,saveDifficulty} from '../src/presentation/difficulty-pref.js';

const request = {version: 5, id: 'diff-t', slotId: 'slot-22222222-2222-2222-2222-222222222222', profileId: 'diff-owner', careerId: 'diff-career', ownerName: 'Owner', careerName: 'Stable', packageId: 'veteran', emblem: 'wheel', primary: '#203944', secondary: '#dfb863', recruitIdentities: true, ownerIdentity: {version: 1, nationality: 'N1', ancestry: 'A01', sex: 'female', startingNation: 'N1'}};

function register(difficulty) {
  const c = prepareCreation(request), map = new Map(c.records), storage = {getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k)}, store = new M6CareerStore(storage);
  store.open();
  const s = store.state, d = s.e5.board[0], a = Object.values(s.management.registries.assignments)[0];
  const payload = {templateId: d.id, instanceId: 'ignored', selection: {assignmentId: a.id, driverId: a.driverId, beastIds: a.beastIds, chariotId: a.chariotId}};
  if (difficulty) payload.difficulty = difficulty;
  store.transaction(makeE5Command(s, 'e5.register', payload, 'diff-entry'));
  const after = store.state;
  return after.championshipFoundation.instances[after.championshipFoundation.activeId];
}
const rivalDriving = x => x.entrants.filter(e => !e.player).map(e => e.native.driver.driving);

test('Difficulty: Easy changes nothing, unknown values fall back to Easy', () => {
  assert.deepEqual(DIFFICULTY_IDS, ['easy', 'hard', 'champion']);
  assert.equal(difficultyId('nonsense'), 'easy');
  const e = DIFFICULTY.easy;
  assert.deepEqual([e.stats, e.introStats, e.pace, e.margin, e.care, e.whip, e.attack, e.hunt, e.ability, e.bandUp], [0, 0, 0, 0, 0, 0, 1, 0, 1, 0]);
  for (const k of ['stats', 'pace', 'attack', 'ability', 'top', 'grip']) assert.ok(difficultyRules('easy')[k] < difficultyRules('hard')[k] && difficultyRules('hard')[k] < difficultyRules('champion')[k], k);
});

test('Difficulty: the preference is saved and read back', () => {
  const m = new Map(), st = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)};
  assert.equal(readDifficulty(st), 'easy');
  assert.equal(saveDifficulty('champion', st), 'champion');
  assert.equal(readDifficulty(st), 'champion');
  assert.equal(readDifficulty({getItem() { throw Error('blocked'); }}), 'easy');
});

test('Difficulty: rival ratings rise by the tier offset, never past 100', () => {
  const rival = () => ({driver: {driving: 60, condition: 90, combat: 98}, beasts: [{speed: 50, fatigue: 10}], chariot: {protection: 40, wear: 5}});
  const easy = toughenRival(rival(), 'local', false, 'easy'), hard = toughenRival(rival(), 'local', false, 'hard'), champ = toughenRival(rival(), 'local', false, 'champion');
  assert.equal(easy.driver.driving, 60);
  assert.equal(hard.driver.driving, 62);
  assert.equal(champ.driver.driving, 63);
  assert.equal(toughenRival(rival(), 'local', false, 'champion').driver.combat, 100);
  assert.equal(champ.driver.condition, 90);
  assert.equal(champ.beasts[0].fatigue, 10);
  assert.equal(toughenRival(rival(), 'dustroad', false, 'hard').driver.driving, 66);
  assert.equal(toughenRival(rival(), 'dustroad', true, 'champion').driver.driving, 62);
});

test('Difficulty: Series entry locks the setting and toughens its rival stables', () => {
  const easy = register(), champ = register('champion');
  assert.equal(easy.m6.difficulty, 'easy');
  assert.equal(champ.m6.difficulty, 'champion');
  const a = rivalDriving(easy), b = rivalDriving(champ);
  assert.equal(a.length, b.length);
  assert.ok(b.every((v, i) => v === Math.min(100, a[i] + DIFFICULTY.champion.introStats)), JSON.stringify({a, b}));
});

test('Difficulty: Series entry rejects an unknown difficulty', () => {
  assert.throws(() => register('nightmare'), /difficulty/i);
});
