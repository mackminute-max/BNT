import {tuneGroup} from '../config/tuning.js';
// Turns a turnout's career ratings into arcade handling. Differences inside the
// field count most (better beasts, drivers and chariots are felt on the track),
// while the field's overall level only nudges pace, so early races are not slow.
const avg=(list,k)=>list.length?list.reduce((t,x)=>t+(Number.isFinite(Number(x?.[k]))?Number(x[k]):50),0)/list.length:50;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// The rating formula's numbers (Dev Tools, item 46: Turnouts page). Rating points count from the field's
// average (rel), and the field's own level above 50 adds level x that (lvl).
export const HANDLING=tuneGroup('turnout','handling','How ratings become handling',{
 level:0.3,fatiguePace:0.001,
 top:39,topSpeed:0.14,topRolling:0.04,topDriving:0.03,topMin:30,topMax:48,
 accel:13,accelPower:0.12,accelHandling:0.03,accelMin:8,accelMax:19,
 grip:18,gripAgility:0.08,gripManoeuvre:0.05,gripHandling:0.04,gripStability:0.03,gripMin:13,gripMax:24,
 steerManoeuvre:0.006,steerAgility:0.003,steerMin:0.8,steerMax:1.25,
 pace:0.95,paceDriving:0.0015,paceAwareness:0.0008,aggroNerve:0.01,
},[
 ['level','Field level weight (how much a strong field speeds everyone)',0,1,0.01],['fatiguePace','Pace lost per point of beast fatigue',0,0.005,0.0001],
 ['top','Top speed base',25,55,0.1],['topSpeed','Top speed per beast Speed point',0,0.5,0.005],['topRolling','Top speed per chariot Rolling point',0,0.2,0.005],['topDriving','Top speed per Driving point',0,0.2,0.005],
 ['topMin','Top speed floor',15,45,0.5],['topMax','Top speed ceiling',35,70,0.5],
 ['accel','Acceleration base',5,25,0.1],['accelPower','Acceleration per beast Power point',0,0.5,0.005],['accelHandling','Acceleration per Beast Handling point',0,0.2,0.005],
 ['accelMin','Acceleration floor',2,15,0.5],['accelMax','Acceleration ceiling',10,35,0.5],
 ['grip','Grip base',8,30,0.1],['gripAgility','Grip per beast Agility point',0,0.3,0.005],['gripManoeuvre','Grip per chariot Manoeuvrability point',0,0.2,0.005],
 ['gripHandling','Grip per Beast Handling point',0,0.2,0.005],['gripStability','Grip per chariot Stability point',0,0.2,0.005],['gripMin','Grip floor',5,20,0.5],['gripMax','Grip ceiling',15,40,0.5],
 ['steerManoeuvre','Steering per Manoeuvrability point',0,0.03,0.0005],['steerAgility','Steering per Agility point',0,0.03,0.0005],['steerMin','Steering floor',0.4,1,0.01],['steerMax','Steering ceiling',1,2,0.01],
 ['pace','Rival push base (AI)',0.8,1.05,0.005],['paceDriving','Rival push per Driving point',0,0.006,0.0001],['paceAwareness','Rival push per Awareness point',0,0.006,0.0001],['aggroNerve','Rival aggression per Nerve point',0,0.03,0.001],
]);
export function ratings(ru){
 const beasts=ru?.beasts??[],driver=ru?.driver??{},chariot=ru?.chariot??{},v=(o,k)=>Number.isFinite(Number(o?.[k]))?Number(o[k]):50;
 return {speed:avg(beasts,'speed'),power:avg(beasts,'power'),agility:avg(beasts,'agility'),driving:v(driver,'driving'),handling:v(driver,'beastHandling'),awareness:v(driver,'awareness'),nerve:v(driver,'nerve'),
  rolling:v(chariot,'rollingEfficiency'),manoeuvre:v(chariot,'maneuverability'),stability:v(chariot,'stability'),
  condition:(avg(beasts,'condition')+v(chariot,'condition'))/2,fatigue:beasts.length?beasts.reduce((t,b)=>t+(Number(b?.fatigue)||0),0)/beasts.length:0};
}
export function arcadeHandling(ru,field=null){
 const r=ratings(ru),m=field??r,rel=k=>r[k]-m[k],lvl=k=>(m[k]-50)*H.level,H=HANDLING;
 // worn or tired beasts and a damaged chariot lose pace
 const health=clamp(0.85+0.15*(r.condition/100)-r.fatigue*H.fatiguePace,0.75,1);
 return {
  top:+clamp((H.top+(rel('speed')+lvl('speed'))*H.topSpeed+(rel('rolling')+lvl('rolling'))*H.topRolling+(rel('driving')+lvl('driving'))*H.topDriving)*health,H.topMin,H.topMax).toFixed(2),
  accel:+clamp(H.accel+(rel('power')+lvl('power'))*H.accelPower+rel('handling')*H.accelHandling,H.accelMin,H.accelMax).toFixed(2),
  grip:+clamp(H.grip+(rel('agility')+lvl('agility'))*H.gripAgility+rel('manoeuvre')*H.gripManoeuvre+rel('handling')*H.gripHandling+rel('stability')*H.gripStability,H.gripMin,H.gripMax).toFixed(2),
  steer:+clamp(1+rel('manoeuvre')*H.steerManoeuvre+rel('agility')*H.steerAgility,H.steerMin,H.steerMax).toFixed(3),
  // AI only: how hard the rival's driver pushes toward the turnout's limit
  pace:+clamp(H.pace+(r.driving-50)*H.paceDriving+(r.awareness-50)*H.paceAwareness,0.88,1.02).toFixed(4),
  aggro:+clamp(0.5+(r.nerve-50)*H.aggroNerve,0.1,1).toFixed(3),
 };
}
export function fieldMean(rus){const list=rus.map(ratings),out={};for(const k of Object.keys(list[0]??{}))out[k]=list.reduce((t,x)=>t+x[k],0)/list.length;return list.length?out:null;}
