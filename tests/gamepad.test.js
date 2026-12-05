// Controller layer (Step 2 phase 6): the pure parts of the focus layer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pickNeighbor, stepTab, stepNumber, oskApply, hintsFor, BTN} from '../src/presentation/frame/gamepad.js';

const R = (left, top, w, h) => ({left, top, right: left + w, bottom: top + h});

test('spatial focus prefers the control in the same row over a wide one below', () => {
  // Prestige Events filters: Region | Type | Sort, with a full-width event row just below.
  const region = R(274, 131, 86, 36), type = R(401, 131, 113, 36), sort = R(551, 131, 87, 36), row = R(230, 173, 426, 57);
  assert.equal(pickNeighbor(sort, [region, type, null, row], 'left'), 1);
  assert.equal(pickNeighbor(type, [region, null, sort, row], 'right'), 2);
  assert.equal(pickNeighbor(region, [null, type, sort, row], 'down'), 3);
});

test('spatial focus walks a vertical list in order and stops at the end', () => {
  const rows = [0, 1, 2, 3].map(i => R(100, 100 + i * 60, 400, 50));
  assert.equal(pickNeighbor(rows[1], rows.map((r, i) => i === 1 ? null : r), 'down'), 2);
  assert.equal(pickNeighbor(rows[1], rows.map((r, i) => i === 1 ? null : r), 'up'), 0);
  assert.equal(pickNeighbor(rows[3], rows.map((r, i) => i === 3 ? null : r), 'down'), -1);
  assert.equal(pickNeighbor(rows[0], rows.map((r, i) => i === 0 ? null : r), 'left'), -1);
});

test('tabs step and wrap; no active tab starts at an end', () => {
  assert.equal(stepTab(0, 4, 1), 1);
  assert.equal(stepTab(3, 4, 1), 0);
  assert.equal(stepTab(0, 4, -1), 3);
  assert.equal(stepTab(-1, 4, 1), 0);
  assert.equal(stepTab(-1, 4, -1), 3);
  assert.equal(stepTab(0, 0, 1), -1);
});

test('number picker clamps to min/max and snaps to the step', () => {
  assert.equal(stepNumber(10, 1, {min: 1, max: 78, step: 1}), 11);
  assert.equal(stepNumber(75, 10, {min: 1, max: 78, step: 1}), 78);
  assert.equal(stepNumber(3, -10, {min: 1, max: 78, step: 1}), 1);
  assert.equal(stepNumber(0.5, 1, {min: 0, max: 1, step: 0.1}), 0.6);
  assert.equal(stepNumber(NaN, 1, {min: 5, max: 9}), 6);
});

test('on-screen keyboard types, deletes and respects maxlength', () => {
  assert.equal(oskApply('Ann', 'BACK'), 'An');
  assert.equal(oskApply('An', 'SPACE'), 'An ');
  assert.equal(oskApply('', 'Q'), 'Q');
  assert.equal(oskApply('abc', 'd', 3), 'abc');
  assert.equal(oskApply('abc', 'CLEAR'), '');
});

test('hint bar names the buttons for each context and never offers Y', () => {
  const page = hintsFor({tabs: true, marks: true, guide: true});
  assert.deepEqual(page.map(h => h[0]), ['DPAD', 'A', 'B', 'LBRB', 'LTRT', 'RS', 'VIEW', 'MENU']);
  assert.equal(hintsFor({modal: true}).find(h => h[0] === 'B')[1], 'Close');
  assert.ok(!hintsFor({modal: true}).some(h => h[0] === 'MENU'));
  assert.equal(hintsFor({kind: 'text'})[1][1], 'Type');
  assert.deepEqual(hintsFor({editing: 'keyboard'}).map(h => h[0]), ['A', 'X', 'B', 'MENU']);
  for (const ctx of [{}, {tabs: true}, {editing: 'picker'}, {editing: 'number'}, {editing: 'keyboard'}]) assert.ok(!hintsFor(ctx).some(h => h[0] === 'Y'));
  assert.equal(BTN.Y, 3);
});
