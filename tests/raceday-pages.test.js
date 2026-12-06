import test from 'node:test';
import assert from 'node:assert/strict';
import {scriptFor} from '../src/management/hq/wbnt.js';
import {racedayStage} from '../src/management/town/raceday.js';

test('Race Day pages pick their WBNT broadcast', () => {
  assert.equal(scriptFor({page: 'championships', tab: 'prep'}), 'WBNT-RACEPREP-001');
  assert.equal(scriptFor({page: 'championships', tab: 'settlement'}), 'WBNT-RACERESULTS-001');
  assert.equal(scriptFor({page: 'championships', tab: 'series'}), 'WBNT-SERIESRESULTS-001');
  assert.equal(scriptFor({racing: true}), 'WBNT-LIVERACING-001');
  assert.equal(scriptFor({page: 'championships', tab: 'overview'}), 'WBNT-RACINGGROUNDS-001');
});

test('Race Day stage follows the Series step and the results already seen', () => {
  const x = {id: 'c1', raceResults: [], withdrawal: null};
  assert.equal(racedayStage({}, x, {action: 'start'}, {}), 'prep');
  assert.equal(racedayStage({}, x, {action: 'run'}, {}), null);
  const y = {id: 'c1', raceResults: [{}], withdrawal: null};
  assert.equal(racedayStage({}, y, {action: 'run'}, {}), 'post');
  assert.equal(racedayStage({}, y, {action: 'run'}, {c1: 1}), null);
  assert.equal(racedayStage({}, y, {action: 'legacy'}, {c1: 1}), 'series');
  assert.equal(racedayStage({}, y, {action: 'settle'}, {c1: 1}), 'series');
  assert.equal(racedayStage({}, {...y, withdrawal: {kind: 'Forced'}}, {action: 'start'}, {}), null);
  assert.equal(racedayStage({}, y, {action: 'recover'}, {}), null);
});
