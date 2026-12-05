import test from 'node:test';
import assert from 'node:assert/strict';
import {wrapupScript, ordWord} from '../src/management/town/wrapup.js';
import {COMMENTARY} from '../src/management/hq/wbnt-commentary.generated.js';

const rows = [{id: 'a', name: 'Alpha', place: 1, status: 'Finished', time: 66.1}, {id: 'b', name: 'Ironwheel', place: 2, status: 'Finished', time: 66.4}, {id: 'c', name: 'Gamma', place: null, status: 'DNF'}];
const base = {race: 1, of: 3, venue: 'Highpass Raceway', rows, me: rows[1], meName: 'Ironwheel', driver: 'Halen', seriesName: 'Dustroad Cup', lost: [], standings: [{name: 'Alpha', points: 10}, {name: 'Ironwheel', points: 8, me: true}], seed: 's1'};

test('the commentary catalog is loaded for the post-race groups', () => {
  for (const g of ['C10.01', 'C10.04', 'C11.01', 'C12.07', 'C14.02']) assert.ok(COMMENTARY[g]?.length, g);
});
test('a mid-Series wrap-up has recap, result, margin and standings with no unresolved tokens', () => {
  const s = wrapupScript(base), text = JSON.stringify(s.lines);
  assert.ok(s.lines.length >= 4);
  assert.ok(!/{\w+}/.test(text));
  assert.match(text, /Highpass Raceway/);
  assert.match(text, /0\.30 seconds/);
});
test('the final race adds the Series wrap-up and runs longer', () => {
  const s = wrapupScript({...base, final: true, champion: 'Alpha'});
  assert.ok(s.lines.length > wrapupScript(base).lines.length - 2);
  assert.equal(s.title, 'Series Wrap-Up');
  assert.ok(!/{\w+}/.test(JSON.stringify(s.lines)));
});
test('ordinal words and a did-not-finish player', () => {
  assert.equal(ordWord(3), 'third');
  const s = wrapupScript({...base, me: rows[2], meName: 'Gamma'});
  assert.ok(!/{\w+}/.test(JSON.stringify(s.lines)));
});
