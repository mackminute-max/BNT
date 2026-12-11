// Builds the arcade field from the career's race setup and display data.
import * as DM from './dmath.js';
import {arcadeHandling,fieldMean} from './handling.js';
import {masteryEffects,withStaff,fitRatings} from './mastery.js';
const ANCESTRIES=['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10','A11','A12','A13'],EMBLEMS=['wheel','shield','bolt','crown','skull','flame','star','sun','hammer','horseshoe','moon','tower','spears'];
// the chariot build from its ratings, as the management art picks it (see buildVariant in portraits.js)
const chariotKind=c=>{const n=k=>Number(c?.[k])||0,d=n('rollingEfficiency')+n('maneuverability')-n('protection')-n('durability');return d>=6?'speed':d<=-6?'combat':'basic';};
const HANDS=['left','right'];
const SPECIES=['B01','B02','B03','B04','B05','B06','B07','B08','B09'];
const hash=t=>{let h=2166136261;for(const c of String(t))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;};
const RIVAL_COLOURS=[['#7a1f1f','#d8c070'],['#1f3f7a','#e6dcc4'],['#2f5a2a','#c08a45'],['#4e2a6e','#e8b84a'],['#16756e','#eadfc8'],['#c8781e','#1b1b1b'],['#5a1a2a','#cfc3a6'],['#2a2a2a','#c0241e'],['#6b4a2b','#9fc0d8'],['#3c6a8a','#f0d070']];

const near=(a,b)=>{const c=h=>[1,3,5].map(i=>parseInt(String(h).slice(i,i+2),16)||0),x=c(a),y=c(b);return DM.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])<90;};
const num=(v,d=50)=>Number.isFinite(Number(v))?Number(v):d;
const mean=(list,k)=>list.length?list.reduce((t,b)=>t+num(b?.[k]),0)/list.length:50;
// Starting condition and the ratings that matter when turnouts collide.
// the career's Active Abilities (sim ids, levels 1-3) as arcade abilities, one use each
const AB_MAP={'thunder-burst':'thunder','second-wind':'secondwind',brace:'brace','perfect-line':'perfectline','savage-assault':'savage','absolute-focus':'focus','catch-breath':'breath','steady-team':'steady'};
export function careerAbilities(pc){
 const list=pc?.abilities??(pc?.abilityId?[{id:pc.abilityId,level:1}]:[]);
 return list.map(a=>({id:AB_MAP[a?.id],tier:Math.max(1,Math.min(3,Math.round(Number(a?.level)||1))),uses:1})).filter(a=>a.id).slice(0,3);
}
export const careerBoons=e=>(e?.boons??[]).map(b=>({id:b.id,level:b.level,rarity:b.rarity}));
export function fight(ru){
 const beasts=ru.beasts??[];
 return {start:{driver:num(ru.driver?.condition,100),chariot:num(ru.chariot?.condition,100),beasts:beasts.map(b=>({condition:num(b.condition,100),fatigue:num(b.fatigue,0)}))},
  endurance:mean(beasts,'endurance'),toughness:mean(beasts,'toughness'),power:mean(beasts,'power'),discipline:mean(beasts,'discipline'),
  // the driver's strain and the chariot's wear (Nerve and Wear meters, Mack 2026-12-05) start where the career left them
  strain:Math.max(0,Math.min(100,num(ru.driver?.strain,0))),wear:Math.max(0,Math.min(100,num(ru.chariot?.wear,0))),combat:num(ru.driver?.combat)+num(ru.equipment?.combat,0)*0.2,protection:num(ru.chariot?.protection),
  // the driver's temperament and nerve shape how the AI races and how stress tells
  nerve:num(ru.driver?.nerve),personality:ru.driver?.personality??null};
}
const withMastery=(h,m)=>m&&m.active?{...h,top:+(h.top*m.top).toFixed(2),accel:+(h.accel*m.accel).toFixed(2),grip:+(h.grip*m.grip).toFixed(2),steer:+(h.steer*m.steer).toFixed(3)}:h;
const shadowMast=(sh,format)=>{if(!sh||typeof sh!=='object')return null;const m=withStaff(masteryEffects(sh.mods,{format}),sh.staff);return m.active?m:null;};
export function arcadeField(packet){
 const d=packet.display??{},extra=d.arcade??{},entries=new Map((d.entries??[]).map(e=>[e.id,e]));
 const mast=withStaff(masteryEffects(extra.$mods,{format:packet.setup.format}),extra.$staff),playerId=packet.setup.playerId,used=[],mean=fieldMean(packet.setup.entrants.map(e=>e.ru));
 const player=extra[playerId];if(player?.primary)used.push(player.primary);
 // grudge levels against the player (0-3, from the career's rival faces via the radio context): grudge rivals in race-core
 const grudge=new Map((d.radio?.entrants??[]).map(r=>[r.id,Number.isInteger(r.grudge)?Math.max(0,Math.min(3,r.grudge)):0]));
 return packet.setup.entrants.map((e,i)=>{
  // a rival's hidden Staff, Fittings and Mastery package (career/m6/rival-shadow.js), through the player's own groups and caps
  const id=e.ru.id,x=extra[id]??{},entry=entries.get(id)??{},isPlayer=id===playerId,rm=isPlayer?mast:shadowMast(x.shadow,packet.setup.format),ru=rm?fitRatings(e.ru,rm.fit):e.ru;
  let colors;
  if(x.primary)colors={p:x.primary,s:x.secondary??'#dfb863'};
  else{let k=hash(entry.stableName??id)%RIVAL_COLOURS.length;for(let n=0;n<RIVAL_COLOURS.length&&used.some(u=>near(u,RIVAL_COLOURS[k][0]));n++)k=(k+1)%RIVAL_COLOURS.length;colors={p:RIVAL_COLOURS[k][0],s:RIVAL_COLOURS[k][1]};used.push(colors.p);}
  return {id,player:isPlayer,house:entry.trackName??entry.stableName??entry.label??('Rival '+(i+1)),name:x.driver??(isPlayer?d.driverName:null)??'Driver',
   colors,species:SPECIES.includes(x.species)?x.species:'B01',
   ancestry:ANCESTRIES.includes(x.ancestry)?x.ancestry:ANCESTRIES[hash('a:'+id)%ANCESTRIES.length],sex:x.sex==='female'||x.sex==='male'?x.sex:(hash('s:'+id)%2?'female':'male'),
   emblem:EMBLEMS.includes(x.emblem)?x.emblem:EMBLEMS[hash('e:'+(entry.stableName??id))%EMBLEMS.length],coat:Number.isInteger(x.coat)&&x.coat>=0&&x.coat<3?x.coat:hash('c:'+id)%3,chariot:chariotKind(e.ru.chariot),handling:withMastery(arcadeHandling(ru,mean),rm),mast:rm&&rm.active?rm:null,...fight(ru),
   // handedness: from management when it sends one (Mack 2026-11-30), else right-handed for
   // the player and about one rival in eight left-handed
   hand:HANDS.includes(x.hand)?x.hand:HANDS.includes(e.ru.driver?.hand)?e.ru.driver.hand:isPlayer?'right':hash('h:'+id)%8===0?'left':'right',
   weapon:x.weapon??'mace',item:x.item??(isPlayer?null:x.shadow?.item)??null,dfat:Number.isFinite(Number(x.driverFatigue))?Math.max(0,Math.min(100,Number(x.driverFatigue))):0,abilities:careerAbilities(e.progressionContext),boons:careerBoons(e.endowments),...(!isPlayer&&grudge.get(id)?{grudge:grudge.get(id)}:{})};
 });
}

