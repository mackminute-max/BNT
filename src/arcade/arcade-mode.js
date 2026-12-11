// Arcade Mode (Stage 1b): one-off races from the main menu. The menu (management layer) picks a
// config; this module turns it into the entrants and race options for the arcade viewer. Nothing is
// saved to any career. The menu lists live in ARCADE_PICKS so both layers read one table.
import {ANCESTRIES,ANCESTRY_IDS,EMBLEM_IDS} from './ancestries.js';
import {ABILITIES,ABILITY_IDS} from './abilities.js';
import {arcadeHandling,fieldMean} from './handling.js';
import {fight} from './field.js';
import {randomPersonality} from './strategies.js';
import {buildPath,shapeFromSetup,testSetup,arcadeLapsFor,TEST_SHAPES,VENUES} from './tracks.js';
import {settingFor} from './venue-settings.js';
import {RACE_LENGTHS,RACE_LENGTH_IDS} from './race-length.js';
import {SUPPLIES,SUPPLY_IDS} from './consumables.js';

export const SPECIES=[['B01','Horse','Horse'],['B02','Storm Elk','StormElk'],['B03','Crown Boar','CrownBoar'],['B04','Meadowstrider','Meadowstrider'],['B05','Racing Ram','RacingRam'],['B06',"Grun'Jho",'GrunJho'],['B07','Dire Wolf','DireWolf'],['B08','Wingless Drake','WinglessDrake'],['B09','Sunhorn','Sunhorn']];
export const WEAPONS=[['mace','Flail-mace','A flail-mace swung to either side. The default close weapon.'],['sword','Sword','Driver and beasts can be struck at close range.'],['lance','Combat Lance','Couched on either side; hits hard at speed.'],['javelin','Javelins','Five throwing javelins. Hold to aim, release to throw.'],['crossbow','Crossbow','Ten bolts at long range. Hold to aim, release to loose.']];
export const CONSUMABLES=[['potion','Healing Potion','Restores half of the driver’s health. One use (D-pad right).'],['salve','Animal Salve','Restores half of the worst-hurt beast’s health.'],['stimulant','Stimulant','+20% speed for four seconds.'],['repair','Repair Kit','Restores half of the chariot’s health.'],
 // wave-1 race supplies that answer incidents (consumables.js)
 ...SUPPLY_IDS.map(id=>[id,SUPPLIES[id].name,SUPPLIES[id].answers+': '+SUPPLIES[id].text+'.'])];
export const CHARIOTS=[['basic','Basic Chariot','Balanced and sturdy enough for any course.'],['speed','Speed Chariot','Light and quick, easily broken.'],['combat','Combat Chariot','Heavy and armoured, slower on the straights.']];
// 30 circuit tracks: the 3 ovals, 12 circuits and 15 short circuits (no rally, arena, joust, practice or drag)
export const TRACK_IDS=()=>TEST_SHAPES.filter(t=>!/^(joust|practice|mixed-rally|technical-rally|hill-rally|drag)$/.test(t.id)).map(t=>t.id);
// 11 venues: the Imperial Circus, the eight nations, Ironhold's caverns and Sundaran's prestige course
export const VENUE_PICKS=[['classic','wild','Imperial Circus','classic'],['N1','wild','Northreach highlands','n1'],['N2','wild','Frosthall wilds','n2'],['N3','wild','Greenvale woods','n3'],['N4','wild','Ironhold mountains','n4'],['N5','wild','Sundaran coast','n5'],['N6','wild','Karthen steppe','n6'],['N7','wild','Velmora plains','n7'],['N8','wild','Zarashi desert','n8'],['N4','cwild','Ironhold caverns','n4caverns'],['N5','pwild','Sundaran prestige course','n5prestige']];
export const ABILITY_PICKS=()=>ABILITY_IDS.map(id=>[id,ABILITIES[id].name]);
export const RACE_TYPES=[['Pure','Honors Racing'],['Combat','Combat']];
// race length and direction (Mack 2026-12-10): Short/Medium/Long/Epic, each forwards or in reverse
export const RACE_PICKS=RACE_LENGTH_IDS.flatMap(length=>[false,true].map(reverse=>({length,reverse,label:RACE_LENGTHS[length].label+(reverse?' · Reverse':'')})));
export const DEFAULT_PICKS={driver:0,beast:0,chariot:0,weapon:0,item:0,track:0,venue:0,ability:0,type:1,race:0,difficulty:0};

const COLOURS=[['#5e2b82','#f0b030'],['#7a1f1f','#d8c070'],['#1f3f7a','#e6dcc4'],['#2f5a2a','#c08a45'],['#16756e','#eadfc8'],['#c8781e','#1b1b1b'],['#2a2a2a','#c0241e'],['#3c6a8a','#f0d070']];
const HOUSES=['Ironwatch','Stormriders','Wayfarers','Red Lantern','Ashgate','Grey Wardens','Sunreach','Hollow Crown'];
const NAMES=['Drik Thornfell','Halgar Ironwood','Gren Greyvale','Mara Coldbrook','Oskar Vane','Tilde Rook','Bram Ashby','Yselle Marr'];
// R: the random source (Math.random, or a seeded one so a headless race can rebuild the same field)
let R=Math.random;
const rnd=(a,b)=>a+R()*(b-a),pick=l=>l[Math.floor(R()*l.length)];
const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));
function makeRu(id,level,spread){
 const v=()=>Math.round(clampN(level+rnd(-spread,spread),15,95)),c=v();
 return {id,driver:{driving:v(),beastHandling:v(),combat:v(),awareness:v(),nerve:v(),condition:100,strain:0,personality:randomPersonality(R)},
  beasts:[0,1].map(()=>({speed:v(),power:v(),agility:v(),endurance:v(),discipline:v(),toughness:v(),condition:100,fatigue:0})),
  chariot:{stability:c,durability:c,protection:c,rollingEfficiency:c,maneuverability:c,condition:100},equipment:{mass:0,combat:0}};
}
// cfg: {ancestry,sex,species,chariot,weapon,item,ability,track,venue,setting,format,difficulty,length,reverse}
// a fair shuffle with the draw's RNG (a random sort comparator differs between JS engines, so the
// same seed would give Node and Chrome different fields)
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
export function arcadeModeField(cfg,rng=Math.random){
 R=rng;
 const pru=makeRu('P',60,5),rrus=Array.from({length:5},(_,i)=>makeRu('R'+i,55,12)),mean=fieldMean([pru,...rrus]);
 const pc=pick(COLOURS),list=[{id:'P',player:true,hand:'right',house:'Your stable',name:'Your driver',colors:{p:pc[0],s:pc[1]},species:cfg.species,coat:Math.floor(R()*3),chariot:cfg.chariot,weapon:cfg.format==='Pure'?'mace':cfg.weapon,item:cfg.item||null,ancestry:cfg.ancestry,sex:cfg.sex,emblem:pick(EMBLEM_IDS),
  handling:arcadeHandling(pru,mean),...fight(pru),personality:null,abilities:cfg.ability?[{id:cfg.ability,tier:3,uses:1}]:[],boons:[]}];
 const cols=shuffle(COLOURS.filter(c=>c!==pc));
 rrus.forEach((ru,i)=>{const c=cols[i%cols.length],ids=shuffle(ABILITY_IDS.slice()).slice(0,1);
  list.push({id:ru.id,player:false,hand:R()<0.125?'left':'right',weapon:cfg.format==='Pure'?'mace':pick(WEAPONS)[0],house:HOUSES[i],name:NAMES[i],colors:{p:c[0],s:c[1]},species:pick(SPECIES)[0],ancestry:pick(ANCESTRY_IDS),sex:R()<0.5?'male':'female',emblem:pick(EMBLEM_IDS),coat:Math.floor(R()*3),chariot:pick(CHARIOTS)[0],
   handling:arcadeHandling(ru,mean),...fight(ru),abilities:cfg.format==='Pure'?[]:ids.map(id=>({id,tier:2,uses:1})),boons:[]});});
 for(let i=list.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
 return list;
}
export const WEATHER=['Clear','Clear','Clear','Rain','Dust/Wind','Heavy Rain/Mud'];
// the full startArcade options for a config; the viewer adds its callbacks
export function arcadeModeOptions(cfg,rng=Math.random){
 R=rng;
 const setup={...testSetup(cfg.track,null),...(cfg.reverse?{reverse:true}:{})},shape=shapeFromSetup(setup),path=buildPath(shape);
 return {entrants:arcadeModeField(cfg,rng),laps:path.closed?arcadeLapsFor({length:RACE_LENGTHS[cfg.length]?cfg.length:'short'},shape,path):1,format:cfg.format,difficulty:cfg.difficulty,weather:pick(WEATHER),path,venue:VENUES[cfg.venue]?cfg.venue:'classic',setting:cfg.setting,tod:'random',
  title:cfg.format==='Pure'?'Honors Racing':'Combat race',trackName:path.name+' · '+settingFor(cfg.venue,cfg.setting).label,banner:path.name,savedLabel:'Arcade Mode: nothing is saved.'};
}
export {ANCESTRIES,ANCESTRY_IDS};
