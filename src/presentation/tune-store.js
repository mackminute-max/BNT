// The saved Dev Tools tune (item 46) in browser storage. The game's HTML reads the same key into
// globalThis.__BNT_TUNE__ before any game code runs; see src/config/tuning.js.
import {TUNE_KEY, TUNE_SCHEMA, cleanTune, activeTune} from '../config/tuning.js';
import {readDifficulty} from './difficulty-pref.js';

export const tuneContext = (storage = globalThis.localStorage) => ({difficulty: readDifficulty(storage)});
export function readSavedTune(storage = globalThis.localStorage) {
  try {
    const doc = JSON.parse(storage?.getItem(TUNE_KEY) || 'null');
    return doc && typeof doc.values === 'object' && doc.values ? {...doc.values} : {};
  } catch { return {}; }
}
export function saveTune(values, storage = globalThis.localStorage) {
  const clean = cleanTune(values, tuneContext(storage));
  try {
    if (Object.keys(clean).length) storage?.setItem(TUNE_KEY, JSON.stringify({kind: 'BNT-tune', schema: TUNE_SCHEMA, values: clean}));
    else storage?.removeItem(TUNE_KEY);
  } catch { /* storage unavailable: the tune holds only while the Dev Tools stay open */ }
  return clean;
}
// The tune this page loaded with (what the open game is using right now)
export const loadedTune = () => ({...activeTune()});
