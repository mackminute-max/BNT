// Standalone arcade race for quick testing: no career, no saves. Pick the race
// settings, race, then go back to the setup screen. The result is shown on the
// results screen but never written anywhere.
import {startArcade} from './race.js';
import {ABILITIES,ABILITY_IDS,TIER_NAMES} from './abilities.js';
import {LOOKS,LOOK_IDS,TIMES,TIME_IDS} from './look.js';
import {ANCESTRIES,ANCESTRY_IDS,EMBLEM_IDS} from './people.js';
import {settingFor} from './venues.js';
import {buildPath,shapeFromSetup,testSetup,TEST_SHAPES,TERRAIN,VENUES} from './tracks.js';

const SPECIES=[['B01','Horse'],['B02','Storm Elk'],['B03','Crown Boar'],['B04','Meadowstrider'],['B05','Racing Ram'],['B06',"Grun'Jho"],['B07','Dire Wolf'],['B08','Wingless Drake'],['B09','Sunhorn']];
const COLOURS=[['Royal purple','#5e2b82','#f0b030'],['Blood red','#7a1f1f','#d8c070'],['Deep blue','#1f3f7a','#e6dcc4'],['Forest','#2f5a2a','#c08a45'],['Teal','#16756e','#eadfc8'],['Amber','#c8781e','#1b1b1b'],['Black','#2a2a2a','#c0241e'],['Sky','#3c6a8a','#f0d070']];
const HOUSES=['Ironwatch','Stormriders','Wayfarers','Red Lantern','Ashgate','Grey Wardens','Sunreach','Hollow Crown'];
const DRIVERS=['Drik Thornfell','Halgar Ironwood','Gren Greyvale','Mara Coldbrook','Oskar Vane','Tilde Rook','Bram Ashby','Yselle Marr'];
const SKILL=[['Easy',-8],['Even',0],['Hard',8]];
const OPTS=[
 {key:'look',label:'Look (T in race)',values:LOOK_IDS.map(id=>[id,LOOKS[id].name])},
 {key:'tod',label:'Time of day',values:[['random','Random'],...TIME_IDS.map(id=>[id,TIMES[id].name])]},
 {key:'format',label:'Race type',values:[['Pure','Honors Racing (clean: rams, no weapons)'],['Combat','Combat (weapons, wrecks)']]},
 {key:'track',label:'Track',values:TEST_SHAPES.map(t=>[t.id,t.label])},
 {key:'surface',label:'Surface',values:[['','Course default'],...Object.entries(TERRAIN).map(([k,t])=>[k,t.label])]},
 {key:'venue',label:'Venue',values:Object.entries(VENUES).map(([k,v])=>[k,v.label])},
 {key:'setting',label:'Setting',values:[['wild','Wilderness'],['urban','Urban']]},
 {key:'weather',label:'Weather',values:['Clear','Rain','Heavy Rain/Mud','Dust/Wind','Extreme Heat'].map(w=>[w,w])},
 {key:'laps',label:'Laps (loops)',values:[1,2,3,4,5].map(n=>[n,String(n)])},
 {key:'rivals',label:'Rivals',values:[1,2,3,4,5,6,7].map(n=>[n,String(n)])},
 {key:'skill',label:'Rival skill',values:SKILL.map(([n],i)=>[i,n])},
 {key:'ancestry',label:'Your driver',values:ANCESTRY_IDS.map(id=>[id,ANCESTRIES[id].label])},
 {key:'sex',label:'Driver sex',values:[['male','Male'],['female','Female']]},
 {key:'species',label:'Your beasts',values:SPECIES},
 {key:'coat',label:'Beast coat',values:[[0,'Coat 1'],[1,'Coat 2'],[2,'Coat 3']]},
 {key:'chariot',label:'Your chariot',values:[['basic','Basic'],['speed','Speed'],['combat','Combat']]},
 {key:'emblem',label:'Your emblem',values:EMBLEM_IDS.map(e=>[e,e[0].toUpperCase()+e.slice(1)])},
 {key:'colour',label:'Your colours',values:COLOURS.map(([n],i)=>[i,n])},
 {key:'condition',label:'Your turnout',values:[[100,'Fresh'],[75,'Worn'],[45,'Battered']]},
 {key:'nerve',label:'Your driver\'s nerve',values:[[25,'Shaky'],[50,'Steady'],[80,'Iron']]},
 {key:'ability',label:'Your ability',values:[['','None'],...ABILITY_IDS.map(id=>[id,ABILITIES[id].name])]},
 {key:'abTier',label:'Ability tier',values:[1,2,3].map(n=>[n,TIER_NAMES[n-1]])},
 {key:'abUses',label:'Ability uses',values:[1,2,3].map(n=>[n,String(n)])},
];
const STORE='bnt-arcade-test-setup2';
let cfg={ancestry:'A01',sex:'male',emblem:'wheel',look:'saturday',tod:'day',track:'oval',surface:'',venue:'classic',setting:'wild',coat:0,chariot:'basic',weather:'Clear',format:'Combat',laps:3,rivals:5,skill:1,species:'B01',colour:0,condition:100,ability:'thunder',abTier:1,abUses:1,nerve:50};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(STORE)||'{}'));}catch{}
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(cfg));}catch{}};
const rnd=(a,b)=>a+Math.random()*(b-a);

function entrants(){
 const bias=SKILL[cfg.skill]?.[1]??0,list=[];
 const pc=COLOURS[cfg.colour]??COLOURS[0],cond=cfg.condition;
 list.push({id:'P',player:true,house:'Your stable',name:'Your driver',colors:{p:pc[1],s:pc[2]},species:cfg.species,coat:+cfg.coat,chariot:cfg.chariot,ancestry:cfg.ancestry,sex:cfg.sex,emblem:cfg.emblem,
  handling:{top:40,accel:14,grip:18,steer:1,pace:0.97,aggro:0.5},
  start:{driver:cond,chariot:cond,beasts:[{condition:cond,fatigue:100-cond>0?(100-cond)/2:5},{condition:cond,fatigue:100-cond>0?(100-cond)/2:5}]},
  endurance:50,combat:55,protection:50,toughness:50,nerve:cfg.nerve,ability:cfg.ability?{id:cfg.ability,tier:cfg.abTier,uses:cfg.abUses}:null});
 const colours=COLOURS.filter((_,i)=>i!==cfg.colour);
 for(let i=0;i<cfg.rivals;i++){
  const c=colours[i%colours.length],lvl=bias+rnd(-6,6);
  list.push({id:'R'+i,player:false,house:HOUSES[i],name:DRIVERS[i],colors:{p:c[1],s:c[2]},species:SPECIES[Math.floor(Math.random()*SPECIES.length)][0],ancestry:ANCESTRY_IDS[Math.floor(Math.random()*ANCESTRY_IDS.length)],sex:Math.random()<0.5?'male':'female',emblem:EMBLEM_IDS[Math.floor(Math.random()*EMBLEM_IDS.length)],coat:Math.floor(Math.random()*3),chariot:['basic','speed','combat'][Math.floor(Math.random()*3)],
   handling:{top:+(40+lvl*0.14).toFixed(2),accel:+(14+lvl*0.1).toFixed(2),grip:+(18+lvl*0.08).toFixed(2),steer:1,pace:+(0.95+lvl*0.003).toFixed(3),aggro:+rnd(0.25,0.8).toFixed(2)},
   start:{driver:100,chariot:100,beasts:[{condition:100,fatigue:5},{condition:100,fatigue:5}]},
   nerve:Math.round(rnd(25,85)),endurance:50+lvl,combat:Math.round(50+lvl+rnd(-10,10)),protection:Math.round(50+rnd(-10,10)),toughness:50+lvl,
   // rivals carry a random ability; harder rivals have better tiers
   ability:{id:ABILITY_IDS[Math.floor(Math.random()*ABILITY_IDS.length)],tier:Math.max(1,Math.min(3,cfg.skill+Math.round(rnd(0,1)))),uses:1}});
 }
 // shuffle the grid
 for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
 return list;
}

const CSS=`#setup{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:radial-gradient(#3a2414,#120c08);color:#f6e8c8;font-family:Impact,"Arial Black",sans-serif;letter-spacing:.04em;z-index:50}
#setup .panel{background:rgba(18,10,6,.9);border:4px solid #6b4a26;box-shadow:0 0 0 4px #000,8px 8px 0 #000;padding:18px 24px;max-width:560px;width:100%;box-sizing:border-box;max-height:100%;overflow-y:auto}
#setup h1{margin:0 0 4px;font-size:44px;color:#c0241e;line-height:.95;text-shadow:2px 2px 0 #000}
#setup h1 small{display:block;font-size:18px;color:#f0b030;letter-spacing:.25em}
#setup .row{display:flex;align-items:center;justify-content:space-between;padding:5px 12px;margin:4px 0;border:3px solid transparent;font-size:18px;cursor:pointer;background:rgba(255,255,255,.03)}
#setup .row.focus{border-color:#f0b030;background:rgba(240,176,48,.12)}
#setup .row .v{color:#fff}#setup .row .a{color:#bfae8a;font-size:16px;margin:0 8px}
#setup .go{justify-content:center;background:#c0241e;color:#fff;font-size:26px;margin-top:12px}
#setup .go.focus{border-color:#fff}
#setup .help{margin-top:12px;font:12px/1.6 Verdana,Arial,sans-serif;color:#bfae8a}
@media (max-width:600px){#setup h1{font-size:32px}#setup .row{font-size:16px}}`;

function setup(){
 document.head.insertAdjacentHTML('beforeend','<title>Arcade race test</title><style>'+CSS+'</style>');
 const el=document.createElement('div');el.id='setup';document.body.appendChild(el);
 let focus=OPTS.length;
 const label=o=>(o.values.find(([v])=>v===cfg[o.key])??o.values[0])[1];
 const draw=()=>{el.innerHTML=`<div class="panel"><h1>BLOOD &amp; THUNDER<small>ARCADE RACE TEST</small></h1>
  ${OPTS.map((o,i)=>`<div class="row${focus===i?' focus':''}" data-i="${i}"><span>${o.label}</span><span><span class="a">&#9664;</span><span class="v">${label(o)}</span><span class="a">&#9654;</span></span></div>`).join('')}
  <div class="row go${focus===OPTS.length?' focus':''}" data-i="${OPTS.length}">TO THE GATE!</div>
  <div class="help">Test page only: nothing is saved to a career. Up/down or d-pad to choose, left/right to change, Enter or A to race.<br>
  <b>Controller:</b> stick steer &middot; RT drive &middot; LT rein in &middot; A whip &middot; X / B weapon left / right (Combat) &middot; LB / RB ram &middot; Y ability &middot; D-pad up/down strategy (offensive / defensive) &middot; Back (View) camera &middot; Start pause<br><b>Keyboard:</b> arrows steer and drive &middot; Space whip &middot; Z / X weapon &middot; Q / E ram &middot; F ability &middot; 1 / 2 strategy &middot; V radio &middot; C camera &middot; T look &middot; Esc pause</div></div>`;};
 const change=(i,dir)=>{const o=OPTS[i];if(!o)return;const k=o.values.findIndex(([v])=>v===cfg[o.key]);cfg[o.key]=o.values[(Math.max(0,k)+dir+o.values.length)%o.values.length][0];save();draw();};
 let done=false;
 const go=()=>{if(done)return;done=true;save();removeEventListener('keydown',key);el.remove();
  const shape=shapeFromSetup(testSetup(cfg.track,cfg.surface||null)),path=buildPath(shape);
  const joust=path.kind==='Joust';
  globalThis.__bntArcade=startArcade({entrants:joust?entrants().filter(e=>e.player).concat(entrants().filter(e=>!e.player).slice(0,1)):entrants(),laps:path.closed?cfg.laps:1,format:joust?'Combat':cfg.format,weather:cfg.weather,title:joust?'Joust':(cfg.format==='Pure'?'Honors Racing':'Combat race'),trackName:shape.name+' · '+settingFor(cfg.venue,cfg.setting).label,banner:shape.name,path,venue:cfg.venue,setting:cfg.setting,look:cfg.look,tod:cfg.tod,continueLabel:'Back to setup',savedLabel:'Test race: nothing saved.',
   onFinish:async o=>{globalThis.__bntArcadeOutcome=o;return o;},onContinue:()=>location.reload(),onConfigure:()=>location.reload()});};
 const key=e=>{const k=e.key;
  if(k==='ArrowUp'||k==='w'){focus=(focus+OPTS.length)%(OPTS.length+1);draw();}
  else if(k==='ArrowDown'||k==='s'){focus=(focus+1)%(OPTS.length+1);draw();}
  else if(k==='ArrowLeft'||k==='a')change(focus,-1);
  else if(k==='ArrowRight'||k==='d')change(focus,1);
  else if(k==='Enter'||k===' ')(focus===OPTS.length?go():change(focus,1));
  else return;e.preventDefault();};
 addEventListener('keydown',key);
 el.addEventListener('click',e=>{const r=e.target.closest('.row');if(!r)return;const i=+r.dataset.i;focus=i;if(i===OPTS.length)return go();
  const rect=r.getBoundingClientRect();change(i,e.clientX<rect.left+rect.width*0.4?-1:1);});
 // controller: d-pad / stick to move, A to choose
 let prev={};
 const poll=()=>{if(done)return;const p=[...(navigator.getGamepads?.()??[])].find(Boolean);
  if(p){const b=i=>!!p.buttons[i]?.pressed,ax=p.axes[0]??0,ay=p.axes[1]??0,now={u:b(12)||ay<-0.6,d:b(13)||ay>0.6,l:b(14)||ax<-0.6,r:b(15)||ax>0.6,a:b(0)||b(9)};
   if(now.u&&!prev.u){focus=(focus+OPTS.length)%(OPTS.length+1);draw();}
   if(now.d&&!prev.d){focus=(focus+1)%(OPTS.length+1);draw();}
   if(now.l&&!prev.l)change(focus,-1);
   if(now.r&&!prev.r)change(focus,1);
   if(now.a&&!prev.a){if(focus===OPTS.length){prev=now;return go();}change(focus,1);}
   prev=now;}
  requestAnimationFrame(poll);};
 draw();requestAnimationFrame(poll);
}
setup();
