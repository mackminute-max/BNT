import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// A withdrawn player must never be offered a live race (career play-through bug, 2026-12-10).
test('host refuses to open a live race for a withdrawn player', async () => {
  const el = () => ({append() {}, replaceChildren() {}, classList: {remove() {}}, querySelector: () => null, set hidden(v) {}});
  globalThis.document = {createElement: el, body: {append() {}, classList: {remove() {}}}};
  globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
  const {CareerRaceHost} = await import('../src/management/career-race/host.js');
  const state = {championshipFoundation: {activeId: 'c1', instances: {c1: {withdrawal: {kind: 'Forced'}}}}};
  const port = {store: {state}, game: async () => { throw Error('must not read a live race'); }};
  const host = new CareerRaceHost(port);
  await assert.rejects(() => host.open(), /Withdrawn player cannot race live/);
});

test('flow does not open the live race after start withdraws the player', () => {
  const f = fs.readFileSync(new URL('../src/management/career-race/flow.js', import.meta.url), 'utf8');
  assert.match(f, /await port\.game\('start'\);[^]*?\.withdrawal\)return;\}/);
  assert.match(f, /await port\.game\('birth'\);if\(active\(port\.store\.state\)\?\.withdrawal\)return;await host\.open\(\)/);
});

test('arcade result screen offers a way back when saving fails', () => {
  const r = fs.readFileSync(new URL('../src/arcade/race.js', import.meta.url), 'utf8');
  assert.match(r, /Back to the stable/);
});

test('test-only tune key blocks the player at a chosen race and is otherwise inert', () => {
  const f = fs.readFileSync(new URL('../src/career/championships/progression.js', import.meta.url), 'utf8');
  assert.match(f, /testBlockPlayerAtRace===x\.raceIndex/);
  assert.equal(JSON.stringify(globalThis.__BNT_TUNE__ ?? null).includes('testBlockPlayerAtRace'), false);
});
