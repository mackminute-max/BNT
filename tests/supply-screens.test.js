import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {GEAR} from '../src/career/gear.js';
import {createM6} from '../src/career/m6/current.js';
import {managementView} from '../src/management/model.js';
import {racedayPage} from '../src/management/town/raceday.js';
import {createTown} from '../src/management/town/town.js';

function career() {
  const {store} = fixture('veteran', 'supply-screens');
  const s = createM6(store.state, {version: 1, nationality: 'N1', ancestry: 'A01', sex: 'female', startingNation: 'N1'});
  s.m6.gear = {version: 1, weapons: [], items: {harness: 1}, equipped: {weapon: 'mace', item: 'harness'}};
  const v = managementView(s, {});
  const port = {store: {state: s, presentation: null}, durableView: null, newId: k => `${k}-1`};
  return {s, v, town: createTown(port, {run() {}, navigate() {}, render() {}})};
}

test('Marketplace groups the original and incident supplies and shows every answer and tier', () => {
  const {s, v, town} = career();
  town.open('markets', 'supplies');
  const html = town.html('markets', s, v);
  const [heals, incidents] = html.split('<h3>Incident answers</h3>');
  assert.match(heals, /<h3>Heals<\/h3>/);
  for (const [id, supply] of Object.entries(GEAR)) {
    if (supply.kind !== 'consumable') continue;
    const section = supply.wave === 1 ? incidents : heals;
    const row = section.split(`data-tw-sel="supplies-buy:gear:${id}"`)[1]?.split('</button>')[0];
    assert.ok(row?.includes(supply.name), supply.name);
    if (supply.wave === 1) {
      assert.ok(row.includes(supply.answers), supply.answers);
      assert.ok(row.includes(supply.tier), supply.tier);
    }
  }
  town.open('markets', 'supplies', 'supplies-sell:gear:harness', 'sell');
  assert.match(town.html('markets', s, v), /<button[^>]*data-tw-sell="gear:harness"[^>]*disabled/);
});

test('Stable loadout shows what the carried supply answers', () => {
  const {s, v, town} = career();
  town.open('roster', 'turnouts', null, 'roster');
  assert.match(town.html('roster', s, v), /Harness Oil \(1 in store\).*Purpose.*Tangled traces/s);
  town.open('roster', 'turnouts', null, 'assembly');
  assert.match(town.html('roster', s, v), /Supply purpose<\/span><b>Tangled traces<\/b>/);
});

test('Race Day warns only when stock is short for the remaining Series races', () => {
  const {s, v, town} = career();
  town.open('championships', 'competitions');
  assert.match(town.html('championships', s, v), /Races supplied<\/span><b>1 of [2-9]\d*<\/b>/);
  const active = {id: 'cup', playerId: 'P', raceIndex: 0, eligibility: [{entrantId: 'P', mayStart: true}],
    offer: {value: {name: 'Test Cup', schedule: Array.from({length: 3}, () => ({course: 'oval', format: 'Combat'}))}}};
  const render = () => racedayPage('prep', {s, v: {...v, active}, step: {label: 'Go Race'}});
  const warning = /will run without a supply/;
  const short = render();
  assert.match(short, /Races supplied<\/span><b>1 of 3<\/b>/);
  assert.match(short, /2 races will run without a supply/);
  assert.match(short, /<button[^>]*id="hs-career-continue"(?![^>]*disabled)[^>]*>/);
  active.raceIndex = 1;
  assert.match(render(), /1 race will run without a supply/);
  active.raceIndex = 2;
  assert.doesNotMatch(render(), warning);
  s.m6.gear.items.harness = 2;
  assert.match(render(), /Stock after Series<\/span><b>1<\/b>/);
  assert.doesNotMatch(render(), warning);
  s.m6.gear.equipped.item = null;
  assert.match(render(), /None equipped/);
  assert.doesNotMatch(render(), warning);
});
