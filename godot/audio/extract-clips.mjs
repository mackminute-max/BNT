import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { SFX } from '../bnt/src/arcade/sfx-data.js';
import { TRIGGERS } from '../bnt/src/arcade/sfx-triggers.js';
import { ABILITIES } from '../bnt/src/arcade/abilities.js';
import { ITEMS, WEAPONS } from '../bnt/src/arcade/race-rules.js';

const here = (path) => new URL(path, import.meta.url);
const sound = here('../../4Codex/sound/');
const tuning = JSON.parse(await readFile(new URL('bnt-sound-tuning-2026-12-05.json', sound), 'utf8'));
const excluded = new Set(['shout_0', 'snort_0', 'snort_1']);
// The bundled snort names collide with the excluded takes. Use the cleared bison huff
// for bison only, and omit the horse snort until a cleared cut is supplied.
const triggers = Object.fromEntries(TRIGGERS.map(({id, clips, vol, rate, jit, gap, off, loop}) => {
  const trigger = {clips, vol, rate, jit, gap, off, loop, ...tuning.tuning[id]};
  return [id, {...trigger, clips: trigger.clips.filter((name) => !excluded.has(name))}];
}));
const clips = new Set(Object.values(triggers).flatMap((trigger) => trigger.clips));
await mkdir(here('clips/'), { recursive: true });
for (const name of clips) {
  if (!SFX[name]) throw Error('Missing cut clip: ' + name);
  await writeFile(here('clips/' + name + '.mp3'), Buffer.from(SFX[name], 'base64'));
}
await writeFile(here('triggers.json'), JSON.stringify({master: tuning.master, triggers}, null, 2) + '\n');

const names = (defs) => Object.fromEntries(Object.entries(defs).map(([id, d]) => [id, d.name]));
const abilities = Object.fromEntries(Object.entries(ABILITIES).map(([id, a]) => [id, {
  name: a.name, duration: a.dur ?? [1.2, 1.2, 1.2],
}]));
await writeFile(here('../ui/equipment.json'), JSON.stringify({
  abilities, items: names(ITEMS), weapons: names(WEAPONS),
}, null, 2) + '\n');
const licence = await readFile(new URL('sound-licences-to-confirm.md', sound), 'utf8');
const credits = licence.match(/^Sound effects: ".+$/m)?.[0].trim();
if (!credits) throw Error('Missing required sound attribution block');
const horse = await readFile(here('../Horse Motion Credit.txt'), 'utf8');
await writeFile(here('../ui/credits.txt'), credits.replaceAll('; "', '\n\n"') + '\n\n' + horse.trim() + '\n');
console.log(`Extracted ${clips.size} licensed cut clips.`);
