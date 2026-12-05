// The saved difficulty preference (browser storage). Rules live in src/config/difficulty.js.
import {difficultyId} from '../config/difficulty.js';
export const DIFFICULTY_KEY = 'bnt-difficulty';
export function readDifficulty(storage = globalThis.localStorage) {
  try { return difficultyId(storage?.getItem(DIFFICULTY_KEY)); } catch { return 'easy'; }
}
export function saveDifficulty(v, storage = globalThis.localStorage) {
  const id = difficultyId(v);
  try { storage?.setItem(DIFFICULTY_KEY, id); } catch { /* storage unavailable: the choice holds for this session only */ }
  return id;
}
