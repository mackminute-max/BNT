// The career's race packet (what the career host sends the race viewer) turned into the race
// options: the field with its Mastery, Staff and Fittings channel (x.m6.staff, applied by
// field.js), the course, venue, setting, laps and format. The browser viewer and the headless
// engine (Godot) both use this, so a career race is the same race in either.
import {arcadeField} from './field.js';
import {buildArena} from './arenas.js';
import {buildPath,shapeFromSetup,arcadeLapsFor,VENUES} from './tracks.js';
import {RACE_LENGTHS} from './race-length.js';

export function careerRaceOptions(packet) {
 const p = {...packet}, d = p.display ?? {};
 // Practice Track (management's choice of 'honors' or 'combat' in setup.practice): the player's turnout alone,
 // plus two sparring turnouts in Combat Practice. The result is sent as a 'practice' call and changes nothing.
 const practice = ['honors','combat'].includes(p.setup?.practice) ? p.setup.practice : null;
 if (practice) p.setup = {...p.setup, course: 'practice'};
 const careerCourse = !practice ? d.arcade?.$venue?.course : null;
 if (careerCourse?.id) p.setup = {...p.setup, course: careerCourse.id};
 // Mack 2026-12-10: the race's direction and length bracket ride with the course pick (series-tracks.js)
 if (careerCourse?.reverse) p.setup = {...p.setup, reverse: true};
 if (careerCourse?.length) p.setup = {...p.setup, length: careerCourse.length};
 const arenaId = !practice ? d.arcade?.$venue?.arenaId : null, shape = arenaId ? null : shapeFromSetup(p.setup), nation = d.arcade?.$venue?.nationId, setting0 = d.arcade?.$venue?.setting ?? 'wild';
 const spooked = d.arcade?.$venue?.flags?.['incident.beast-spooked'] ?? 0;
 const field = arcadeField(p).map(e => (e.player && spooked ? {...e, spooked} : e)), entrants = practice ? field.filter(e => e.player).concat(practice === 'combat' ? field.filter(e => !e.player).slice(0, 2).map(e => ({...e, sparring: true, weapon: 'mace', item: null, abilities: [], boons: []})) : []) : field;
 const view = {tick: p.frames.at(-1).tick, time: p.frames.at(-1).time};
 const opts = {
  entrants, practice: practice || undefined, laps: practice || arenaId ? 1 : arcadeLapsFor(p.setup, shape), format: practice ? (practice === 'combat' ? 'Combat' : 'Pure') : arenaId ? 'Combat' : p.setup.format,
  difficulty: practice ? undefined : d.arcade?.$difficulty ?? 'easy', weather: p.setup.weather,
  path: arenaId ? buildArena(arenaId, /urban$/.test(setting0) ? 'stone' : 'dirt') : buildPath(shape),
  venue: VENUES[nation] ? nation : 'classic', title: arenaId ? 'Arena Death Match' : d.raceKind ?? 'Race day', banner: d.arcade?.$venue?.series ?? null,
  circumstances: practice || arenaId ? [] : (d.arcade?.$venue?.circumstances ?? []),
  tod: d.arcade?.$venue?.tod ?? 'random', setting: d.arcade?.$venue?.setting ?? 'wild',
  // a national prestige race (the Ironhold one is certain to get its cave collapse, setpieces.js)
  prestige: !!d.arcade?.$venue?.prestige || (d.arcade?.$venue?.flags?.['setpiece.ironhold-collapse'] ?? 0) > 0,
  // event race keys (events v2 statuses, x.m6.events.flags): -1 shores the cavern tunnels; the spooked beast rides on the player's entrant
  ...((d.arcade?.$venue?.flags?.['setpiece.ironhold-collapse'] ?? 0) < 0 ? { setPieces: false } : {}),
  trackName: [careerCourse?.name ? (d.trackName ? d.trackName + ' · ' + careerCourse.name : careerCourse.name) : (d.trackName ?? p.base?.track?.name), careerCourse?.reverse ? 'Reverse' : null, RACE_LENGTHS[careerCourse?.length]?.label ? RACE_LENGTHS[careerCourse.length].label + ' race' : null].filter(Boolean).join(' · '),
 };
 // what the Godot side needs to know about the track and venue beyond the path
 const source = {course: careerCourse?.id ?? p.setup?.course ?? null, reverse: !!p.setup?.reverse, length: p.setup?.length ?? null, arenaId: arenaId ?? null, nation: opts.venue, setting: opts.setting};
 return {opts, practice, view, source};
}
