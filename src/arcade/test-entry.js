// Standalone arcade race for quick testing: no career, no saves. Pick the race
// settings, race, then go back to the setup screen. The result is shown on the
// results screen but never written anywhere.
import {SUPPLIES,SUPPLY_IDS} from './consumables.js';
import {startArcade} from './race.js';
import {DIFFICULTY,DIFFICULTY_IDS} from '../config/difficulty.js';
import {readDifficulty} from '../presentation/difficulty-pref.js';
import {ABILITIES,ABILITY_IDS,TIER_NAMES} from './abilities.js';
import {LOOKS,LOOK_IDS,TIMES,TIME_IDS} from './look.js';
import {ANCESTRIES,ANCESTRY_IDS,EMBLEM_IDS} from './people.js';
import {settingFor} from './venues.js';
import {arcadeHandling,fieldMean} from './handling.js';
import {fight} from './field.js';
import {NO_MASTERY,withStaff,fitRatings} from './mastery.js';
import {BOONS,BOON_IDS,boonLabel,randomBoons} from './boons.js';
import {randomPersonality} from './strategies.js';
import {buildPath,shapeFromSetup,testSetup,TEST_SHAPES,TERRAIN,VENUES} from './tracks.js';
import {buildArena,TEST_ARENAS} from './arenas.js';

const SPECIES=[['B01','Horse'],['B02','Storm Elk'],['B03','Crown Boar'],['B04','Meadowstrider'],['B05','Racing Ram'],['B06',"Grun'Jho"],['B07','Dire Wolf'],['B08','Wingless Drake'],['B09','Sunhorn']];
const COLOURS=[['Royal purple','#5e2b82','#f0b030'],['Blood red','#7a1f1f','#d8c070'],['Deep blue','#1f3f7a','#e6dcc4'],['Forest','#2f5a2a','#c08a45'],['Teal','#16756e','#eadfc8'],['Amber','#c8781e','#1b1b1b'],['Black','#2a2a2a','#c0241e'],['Sky','#3c6a8a','#f0d070']];
const HOUSES=['Ironwatch','Stormriders','Wayfarers','Red Lantern','Ashgate','Grey Wardens','Sunreach','Hollow Crown'];
const DRIVERS=['Drik Thornfell','Halgar Ironwood','Gren Greyvale','Mara Coldbrook','Oskar Vane','Tilde Rook','Bram Ashby','Yselle Marr'];
// rival fields: the spread of ratings the career deals out (a first Series runs about 55 +/- 15)
const SKILL=[['Easy',46,12],['Even',55,15],['Hard',66,13]];
const PLAYER_LEVEL=[['Starter (all 50, a new career)',50,0],['Seasoned (about 62)',62,6],['Elite (about 75)',75,6]];
const BOON_OPTS=[['','None'],...BOON_IDS.map(id=>[id,BOONS[id].name+' ('+BOONS[id].style+')'])];
const WEAPON_OPTS=[['mace','Flail-mace (default)'],['lance','Lance (combat, either side)'],['sword','Sword (driver and beasts only)'],['javelin','Javelins (5, hold to aim)'],['crossbow','Crossbow (10 bolts, long range, hold to aim)']];
const OPTS=[
 {key:'camera',label:'Camera (C in race)',values:[['chase','Chase (you drive)'],['broadcast','WBNT broadcast (you drive)'],['watch','WBNT broadcast (autopilot, just watch)']]},
 {key:'look',label:'Look (T in race)',values:LOOK_IDS.map(id=>[id,LOOKS[id].name])},
 {key:'tod',label:'Time of day',values:[['random','Random'],...TIME_IDS.map(id=>[id,TIMES[id].name])]},
 {key:'format',label:'Race type',values:[['Pure','Honors Racing (clean: rams, no weapons)'],['Combat','Combat (weapons, wrecks)']]},
 {key:'track',label:'Track',values:[...TEST_SHAPES,...TEST_ARENAS].map(t=>[t.id,t.label])},
 {key:'practice',label:'Practice mode',values:[['honors','Honors (clean racing)'],['combat','Combat (weapons, 2 sparring turnouts)']]},
 {key:'respawn',label:'Arena respawns',values:[[0,'Off (last one standing wins)'],[1,'On (3 minutes, most kills wins)']]},
 {key:'surface',label:'Surface',values:[['','Course default'],...Object.entries(TERRAIN).map(([k,t])=>[k,t.label])]},
 {key:'venue',label:'Venue',values:Object.entries(VENUES).map(([k,v])=>[k,v.label])},
 {key:'setting',label:'Setting',values:[['wild','Wilderness'],['rural','Rural'],['urban','Urban'],['cwild','Caverns: wilderness (Ironhold)'],['crural','Caverns: rural (Ironhold)'],['curban','Caverns: urban (Ironhold)'],['pwild','Prestige: wilderness (Sundaran)'],['prural','Prestige: rural (Sundaran)'],['purban','Prestige: urban (Sundaran)']]},
 {key:'weather',label:'Weather',values:['Clear','Rain','Heavy Rain/Mud','Dust/Wind','Extreme Heat'].map(w=>[w,w])},
 {key:'difficulty',label:'Difficulty',values:DIFFICULTY_IDS.map(k=>[k,DIFFICULTY[k].name])},
 {key:'laps',label:'Laps (loops)',values:[1,2,3,4,5].map(n=>[n,String(n)])},
 {key:'rivals',label:'Rivals',values:[1,2,3,4,5,6,7].map(n=>[n,String(n)])},
 {key:'skill',label:'Rival skill',values:SKILL.map(([n],i)=>[i,n])},
 {key:'ancestry',label:'Your driver',values:ANCESTRY_IDS.map(id=>[id,ANCESTRIES[id].label])},
 {key:'sex',label:'Driver sex',values:[['male','Male'],['female','Female']]},
 {key:'hand',label:'Your driver\'s hand',values:[['right','Right-handed'],['left','Left-handed']]},
 {key:'rivalHand',label:'Rival hands',values:[['mixed','Mixed (1 in 8 left)'],['right','All right'],['left','All left']]},
 {key:'species',label:'Your beasts',values:SPECIES},
 {key:'coat',label:'Beast coat',values:[[0,'Coat 1'],[1,'Coat 2'],[2,'Coat 3']]},
 {key:'weapon',label:'Your weapon',values:WEAPON_OPTS},
 {key:'rivalWeapon',label:'Rival weapons',values:[['mixed','Mixed (random)'],...WEAPON_OPTS]},
 {key:'item',label:'Your consumable (D-pad right)',values:[['','None'],['potion','Healing Potion (driver +50%)'],['salve','Animal Salve (worst beast +50%)'],['stimulant','Stimulant (+20% speed, 4 s)'],['repair','Repair Kit (chariot +50%)'],...SUPPLY_IDS.map(id=>[id,SUPPLIES[id].name+' ('+SUPPLIES[id].answers.toLowerCase()+')'])]},
 {key:'chariot',label:'Your chariot',values:[['basic','Basic'],['speed','Speed'],['combat','Combat']]},
 {key:'emblem',label:'Your emblem',values:EMBLEM_IDS.map(e=>[e,e[0].toUpperCase()+e.slice(1)])},
 {key:'colour',label:'Your colours',values:COLOURS.map(([n],i)=>[i,n])},
 {key:'level',label:'Your turnout ratings',values:PLAYER_LEVEL.map(([n],i)=>[i,n])},
 {key:'condition',label:'Your turnout condition',values:[[100,'Fresh'],[75,'Worn'],[45,'Battered']]},
 {key:'nerve',label:'Your driver\'s nerve',values:[[25,'Shaky'],[50,'Steady'],[80,'Iron']]},
 {key:'ability',label:'Your ability 1',values:[['','None'],...ABILITY_IDS.map(id=>[id,ABILITIES[id].name])]},
 {key:'ability2',label:'Your ability 2',values:[['','None'],...ABILITY_IDS.map(id=>[id,ABILITIES[id].name])]},
 {key:'ability3',label:'Your ability 3',values:[['','None'],...ABILITY_IDS.map(id=>[id,ABILITIES[id].name])]},
 {key:'abTier',label:'Ability tier',values:[1,2,3].map(n=>[n,TIER_NAMES[n-1]])},
 {key:'abUses',label:'Uses of each ability',values:[1,2,3].map(n=>[n,String(n)])},
 {key:'boon1',label:'Your Boon 1',values:BOON_OPTS},
 {key:'boon2',label:'Your Boon 2',values:BOON_OPTS},
 {key:'boon3',label:'Your Boon 3',values:BOON_OPTS},
 {key:'boonLv',label:'Boon level',values:[1,2,3,4].map(n=>[n,['I','II','III','IV'][n-1]])},
 {key:'boonRarity',label:'Boon rarity',values:['Common','Rare','Epic'].map(r=>[r,r])},
 {key:'rivalBoons',label:'Rival Boons and abilities',values:[[0,'None'],[1,'Some (1-2 Boons, 1 ability)'],[2,'Many (3-5 Boons, 2-3 abilities)']]},
];
const STORE='bnt-arcade-test-setup2';
let cfg={camera:'chase',hand:'right',rivalHand:'mixed',practice:'honors',respawn:0,item:'',weapon:'mace',rivalWeapon:'mace',ancestry:'A01',sex:'male',emblem:'wheel',look:'saturday',tod:'day',track:'oval',surface:'',venue:'classic',setting:'wild',coat:0,chariot:'basic',weather:'Clear',format:'Combat',laps:3,rivals:5,skill:1,species:'B01',colour:0,condition:100,ability:'thunder',ability2:'',ability3:'',abTier:1,abUses:1,nerve:50,level:0,boon1:'',boon2:'',boon3:'',boonLv:1,boonRarity:'Common',rivalBoons:1,difficulty:readDifficulty()};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(STORE)||'{}'));}catch{}
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(cfg));}catch{}};
const rnd=(a,b)=>a+Math.random()*(b-a);

const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));
// a turnout as the career deals it out: driver, two beasts and a chariot, with ratings
// around a level (the same ratings the career race reads)
function makeRu(id,level,spread,cond=100){
 const v=()=>Math.round(clampN(level+rnd(-spread,spread),15,95)),c=v();
 return {id,driver:{driving:v(),beastHandling:v(),combat:v(),awareness:v(),nerve:v(),condition:cond,strain:0,personality:randomPersonality()},
  beasts:[0,1].map(()=>({speed:v(),power:v(),agility:v(),endurance:v(),discipline:v(),toughness:v(),condition:cond,fatigue:cond<100?(100-cond)/2:0})),
  chariot:{stability:c,durability:c,protection:c,rollingEfficiency:c,maneuverability:c,condition:cond},equipment:{mass:0,combat:0}};
}
// the Practice Track is solo; Combat Practice adds two slow sparring turnouts to hit
function practiceField(){
 const all=entrants(),me=all.filter(e=>e.player);
 if(cfg.practice!=='combat')return me;
 return me.concat(all.filter(e=>!e.player).slice(0,2).map(e=>({...e,sparring:true,weapon:'mace',item:null,abilities:[],boons:[]})));
}
function entrants(){
 const [,lvl,spread]=SKILL[cfg.skill]??SKILL[1],[,plvl,pspread]=PLAYER_LEVEL[cfg.level]??PLAYER_LEVEL[0],list=[];
 const pc=COLOURS[cfg.colour]??COLOURS[0],cond=cfg.condition;
 // optional chariot fittings under test (Stage 4 check): signed race channels, as a Series freezes them
 let fitIn=null;try{fitIn=JSON.parse(localStorage.getItem('bnt-arcade-test-fit')||'null');}catch{}
 const fmast=fitIn?withStaff(NO_MASTERY,fitIn):null;
 const pru0=makeRu('P',plvl,pspread,cond);pru0.driver.nerve=cfg.nerve;const pru=fmast?fitRatings(pru0,fmast.fit):pru0;
 const rrus=Array.from({length:cfg.rivals},(_,i)=>makeRu('R'+i,lvl,spread));
 const mean=fieldMean([pru,...rrus]);
 const abil=[cfg.ability,cfg.ability2,cfg.ability3].filter((id,i,a)=>id&&ABILITIES[id]&&a.indexOf(id)===i).map(id=>({id,tier:cfg.abTier,uses:cfg.abUses}));
 const boons=[cfg.boon1,cfg.boon2,cfg.boon3].filter((id,i,a)=>id&&BOONS[id]&&a.indexOf(id)===i).map(id=>({id,level:cfg.boonLv,rarity:cfg.boonRarity}));
 list.push({id:'P',player:true,hand:cfg.hand,house:'Your stable',name:'Your driver',colors:{p:pc[1],s:pc[2]},species:cfg.species,coat:+cfg.coat,chariot:cfg.chariot,weapon:cfg.weapon,item:cfg.item||null,ancestry:cfg.ancestry,sex:cfg.sex,emblem:cfg.emblem,
  handling:(h=>fmast&&fmast.active?{...h,top:+(h.top*fmast.top).toFixed(2),accel:+(h.accel*fmast.accel).toFixed(2),grip:+(h.grip*fmast.grip).toFixed(2),steer:+(h.steer*fmast.steer).toFixed(3)}:h)(arcadeHandling(pru,mean)),...fight(pru),mast:fmast&&fmast.active?fmast:null,personality:null,abilities:abil,boons});
 const colours=COLOURS.filter((_,i)=>i!==cfg.colour);
 rrus.forEach((ru,i)=>{
  const c=colours[i%colours.length],rb=+cfg.rivalBoons;
  // rivals carry Boons and abilities like the career's rival loadouts; harder fields have better tiers
  const nAb=rb===0?0:rb===1?1:2+(Math.random()<0.5?1:0),ids=ABILITY_IDS.slice().sort(()=>Math.random()-0.5).slice(0,nAb);
  list.push({id:ru.id,player:false,hand:cfg.rivalHand==='mixed'?(Math.random()<0.125?'left':'right'):cfg.rivalHand,weapon:cfg.rivalWeapon==='mixed'?WEAPON_OPTS[Math.floor(Math.random()*WEAPON_OPTS.length)][0]:cfg.rivalWeapon,house:HOUSES[i],name:DRIVERS[i],colors:{p:c[1],s:c[2]},species:SPECIES[Math.floor(Math.random()*SPECIES.length)][0],ancestry:ANCESTRY_IDS[Math.floor(Math.random()*ANCESTRY_IDS.length)],sex:Math.random()<0.5?'male':'female',emblem:EMBLEM_IDS[Math.floor(Math.random()*EMBLEM_IDS.length)],coat:Math.floor(Math.random()*3),chariot:['basic','speed','combat'][Math.floor(Math.random()*3)],
   handling:arcadeHandling(ru,mean),...fight(ru),
   abilities:ids.map(id=>({id,tier:Math.max(1,Math.min(3,cfg.skill+Math.round(rnd(0,1)))),uses:1})),
   boons:rb===0?[]:randomBoons(rb===1?1+Math.floor(Math.random()*2):3+Math.floor(Math.random()*3),cfg.skill)});
 });
 // shuffle the grid
 for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
 return list;
}

// the setup page is grouped into tabs so every setting fits on one screen with no scrolling
const TABS=[
 ['Race',['format','track','practice','respawn','laps','rivals','skill','difficulty','rivalWeapon']],
 ['Place',['venue','setting','surface','weather','tod','look']],
 ['Turnout',['ancestry','sex','hand','rivalHand','species','coat','chariot','emblem','colour']],
 ['Ratings',['level','condition','nerve','weapon','item']],
 ['Abilities',['ability','ability2','ability3','abTier','abUses']],
 ['Boons',['boon1','boon2','boon3','boonLv','boonRarity','rivalBoons']],
 ['Controls',[]],
];
const OPT_BY_KEY=Object.fromEntries(OPTS.map(o=>[o.key,o]));
const CONTROLS=`<b>Controller:</b> stick steer &middot; RT drive &middot; LT rein in &middot; A whip &middot; X / B weapon left / right (Combat; hold to aim javelins or the crossbow, release to loose; the combat lance is held down on either side) &middot; LB / RB ram &middot; D-pad right consumable &middot; Y ability (hold Y: next ability) &middot; Back (View) camera &middot; Start pause<br><br><b>Keyboard:</b> arrows steer and drive &middot; Space whip &middot; Z / X weapon &middot; Q / E ram &middot; H consumable &middot; F ability (G: next) &middot; C camera &middot; T look &middot; Esc pause<br><br><b>On this page:</b> up/down to choose a setting, left/right to change it, Enter or A to race. Tabs: Page Up / Page Down, [ and ], or LB / RB on a controller.`;
const CSS=`#setup{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box;background:radial-gradient(#3a2414,#120c08);color:#f6e8c8;font-family:Impact,"Arial Black",sans-serif;letter-spacing:.04em;z-index:50;overflow:hidden}
#setup .panel{background:rgba(18,10,6,.9);border:4px solid #6b4a26;box-shadow:0 0 0 4px #000,8px 8px 0 #000;padding:10px 20px 12px;max-width:600px;width:100%;box-sizing:border-box;max-height:100%;display:flex;flex-direction:column}
#setup h1{margin:0 0 6px;font-size:30px;color:#c0241e;line-height:.95;text-shadow:2px 2px 0 #000}
#setup h1 small{display:inline;font-size:14px;color:#f0b030;letter-spacing:.25em;margin-left:12px}
#setup .tabs{display:flex;gap:3px;margin-bottom:6px;flex-wrap:wrap}
#setup .tab{flex:1;text-align:center;padding:4px 6px;font-size:14px;border:2px solid #4a331a;background:rgba(255,255,255,.04);cursor:pointer;color:#bfae8a}
#setup .tab.on{background:#6b4a26;color:#fff;border-color:#f0b030}
#setup .body{flex:1;min-height:0}
#setup .row{display:flex;align-items:center;justify-content:space-between;padding:3px 12px;margin:3px 0;border:2px solid transparent;font-size:16px;cursor:pointer;background:rgba(255,255,255,.03)}
#setup .row.focus{border-color:#f0b030;background:rgba(240,176,48,.12)}
#setup .row .v{color:#fff}#setup .row .a{color:#bfae8a;font-size:14px;margin:0 8px}
#setup .go{justify-content:center;background:#c0241e;color:#fff;font-size:22px;margin-top:8px}
#setup .go.focus{border-color:#fff}
#setup .help{font:12px/1.6 Verdana,Arial,sans-serif;color:#bfae8a;padding:4px 8px}
#setup .note{margin-top:6px;font:11px Verdana,Arial,sans-serif;color:#8d7d5e;text-align:center}
@media (max-height:560px){#setup .row{padding:1px 12px;margin:1px 0;font-size:14px}#setup h1{font-size:22px}#setup .go{font-size:18px}}
@media (max-width:600px){#setup h1{font-size:24px}#setup .row{font-size:14px}}`;

function setup(){
 document.head.insertAdjacentHTML('beforeend','<title>Arcade race test</title><style>'+CSS+'</style>');
 const el=document.createElement('div');el.id='setup';document.body.appendChild(el);
 let tab=0,focus=0;
 const rowsOf=()=>TABS[tab][1].map(k=>OPT_BY_KEY[k]);
 const goIdx=()=>rowsOf().length; // the race button is the last stop on every tab
 const label=o=>(o.values.find(([v])=>v===cfg[o.key])??o.values[0])[1];
 const draw=()=>{const rows=rowsOf();
  el.innerHTML=`<div class="panel"><h1>BLOOD &amp; THUNDER<small>ARCADE RACE TEST</small></h1>
  <div class="tabs">${TABS.map(([n],i)=>`<div class="tab${i===tab?' on':''}" data-tab="${i}">${n}</div>`).join('')}</div>
  <div class="body">${rows.length?rows.map((o,i)=>`<div class="row${focus===i?' focus':''}" data-i="${i}"><span>${o.label}</span><span><span class="a">&#9664;</span><span class="v">${label(o)}</span><span class="a">&#9654;</span></span></div>`).join(''):`<div class="help">${CONTROLS}</div>`}</div>
  <div class="row go${focus===goIdx()?' focus':''}" data-i="${goIdx()}">TO THE GATE!</div>
  <div class="note">Test page only: nothing is saved to a career.</div></div>`;};
 const setTab=t=>{tab=(t+TABS.length)%TABS.length;focus=goIdx();draw();};
 const change=(i,dir)=>{const o=rowsOf()[i];if(!o)return;const k=o.values.findIndex(([v])=>v===cfg[o.key]);cfg[o.key]=o.values[(Math.max(0,k)+dir+o.values.length)%o.values.length][0];save();draw();};
 let done=false;
 const go=()=>{if(done)return;done=true;save();removeEventListener('keydown',key);el.remove();
  // Arena Death Match: freeform ground, Combat rules; the surface follows the setting unless picked
  const arenaId=String(cfg.track).startsWith('arena-')?cfg.track.slice(6):null;
  const shape=arenaId?null:shapeFromSetup(testSetup(cfg.track,cfg.surface||null)),path=arenaId?buildArena(arenaId,cfg.surface||(cfg.setting==='urban'?'stone':'dirt')):buildPath(shape);
  const joust=path.kind==='Joust',arena=path.kind==='Arena',practice=path.kind==='Practice';
  globalThis.__bntArcade=startArcade({broadcast:cfg.camera==='broadcast'||cfg.camera==='watch',autopilot:cfg.camera==='watch',entrants:joust?entrants().filter(e=>e.player).concat(entrants().filter(e=>!e.player).slice(0,1)):practice?practiceField():entrants(),practice:practice?cfg.practice:undefined,laps:path.closed?cfg.laps:1,format:joust||arena?'Combat':cfg.format,difficulty:cfg.difficulty,respawn:arena&&!!+cfg.respawn,weather:cfg.weather,title:arena?'Arena Death Match':joust?'Joust':(cfg.format==='Pure'?'Honors Racing':'Combat race'),trackName:path.name+' · '+settingFor(cfg.venue,cfg.setting).label,banner:path.name,path,venue:cfg.venue,setting:cfg.setting,look:cfg.look,tod:cfg.tod,continueLabel:'Back to setup',savedLabel:'Test race: nothing saved.',
   onFinish:async o=>{globalThis.__bntArcadeOutcome=o;return o;},onContinue:()=>location.reload(),onConfigure:()=>location.reload()});};
 const stops=()=>goIdx()+1;
 const key=e=>{const k=e.key;
  if(k==='ArrowUp'||k==='w'){focus=(focus+stops()-1)%stops();draw();}
  else if(k==='ArrowDown'||k==='s'){focus=(focus+1)%stops();draw();}
  else if(k==='ArrowLeft'||k==='a')change(focus,-1);
  else if(k==='ArrowRight'||k==='d')change(focus,1);
  else if(k==='PageUp'||k==='[')setTab(tab-1);
  else if(k==='PageDown'||k===']')setTab(tab+1);
  else if(k==='Enter'||k===' ')(focus===goIdx()?go():change(focus,1));
  else return;e.preventDefault();};
 addEventListener('keydown',key);
 el.addEventListener('click',e=>{const t=e.target.closest('.tab');if(t)return setTab(+t.dataset.tab);
  const r=e.target.closest('.row');if(!r)return;const i=+r.dataset.i;focus=i;if(i===goIdx())return go();
  const rect=r.getBoundingClientRect();change(i,e.clientX<rect.left+rect.width*0.4?-1:1);});
 // controller: d-pad / stick to move, LB / RB for tabs, A to choose
 let prev={};
 const poll=()=>{if(done)return;const p=[...(navigator.getGamepads?.()??[])].find(Boolean);
  if(p){const b=i=>!!p.buttons[i]?.pressed,ax=p.axes[0]??0,ay=p.axes[1]??0,now={u:b(12)||ay<-0.6,d:b(13)||ay>0.6,l:b(14)||ax<-0.6,r:b(15)||ax>0.6,a:b(0)||b(9),lb:b(4),rb:b(5)};
   if(now.u&&!prev.u){focus=(focus+stops()-1)%stops();draw();}
   if(now.d&&!prev.d){focus=(focus+1)%stops();draw();}
   if(now.l&&!prev.l)change(focus,-1);
   if(now.r&&!prev.r)change(focus,1);
   if(now.lb&&!prev.lb)setTab(tab-1);
   if(now.rb&&!prev.rb)setTab(tab+1);
   if(now.a&&!prev.a){if(focus===goIdx()){prev=now;return go();}change(focus,1);}
   prev=now;}
  requestAnimationFrame(poll);};
 setTab(0);requestAnimationFrame(poll);
}
setup();
