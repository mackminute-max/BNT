// Turns a turnout's career ratings into arcade handling. Differences inside the
// field count most (better beasts, drivers and chariots are felt on the track),
// while the field's overall level only nudges pace, so early races are not slow.
const avg=(list,k)=>list.length?list.reduce((t,x)=>t+(Number.isFinite(Number(x?.[k]))?Number(x[k]):50),0)/list.length:50;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function ratings(ru){
 const beasts=ru?.beasts??[],driver=ru?.driver??{},chariot=ru?.chariot??{},v=(o,k)=>Number.isFinite(Number(o?.[k]))?Number(o[k]):50;
 return {speed:avg(beasts,'speed'),power:avg(beasts,'power'),agility:avg(beasts,'agility'),driving:v(driver,'driving'),handling:v(driver,'beastHandling'),awareness:v(driver,'awareness'),nerve:v(driver,'nerve'),
  rolling:v(chariot,'rollingEfficiency'),manoeuvre:v(chariot,'maneuverability'),stability:v(chariot,'stability'),
  condition:(avg(beasts,'condition')+v(chariot,'condition'))/2,fatigue:beasts.length?beasts.reduce((t,b)=>t+(Number(b?.fatigue)||0),0)/beasts.length:0};
}
export function arcadeHandling(ru,field=null){
 const r=ratings(ru),m=field??r,rel=k=>r[k]-m[k],lvl=k=>(m[k]-50)*0.3;
 // worn or tired beasts and a damaged chariot lose pace
 const health=clamp(0.85+0.15*(r.condition/100)-r.fatigue*0.001,0.75,1);
 return {
  top:+clamp((39+(rel('speed')+lvl('speed'))*0.14+(rel('rolling')+lvl('rolling'))*0.04+(rel('driving')+lvl('driving'))*0.03)*health,30,48).toFixed(2),
  accel:+clamp(13+(rel('power')+lvl('power'))*0.12+rel('handling')*0.03,8,19).toFixed(2),
  grip:+clamp(18+(rel('agility')+lvl('agility'))*0.08+rel('manoeuvre')*0.05+rel('handling')*0.04+rel('stability')*0.03,13,24).toFixed(2),
  steer:+clamp(1+rel('manoeuvre')*0.006+rel('agility')*0.003,0.8,1.25).toFixed(3),
  // AI only: how hard the rival's driver pushes toward the turnout's limit
  pace:+clamp(0.95+(r.driving-50)*0.0015+(r.awareness-50)*0.0008,0.88,1.02).toFixed(4),
  aggro:+clamp(0.5+(r.nerve-50)*0.01,0.1,1).toFixed(3),
 };
}
export function fieldMean(rus){const list=rus.map(ratings),out={};for(const k of Object.keys(list[0]??{}))out[k]=list.reduce((t,x)=>t+x[k],0)/list.length;return list.length?out:null;}
