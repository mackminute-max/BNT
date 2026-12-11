// Arcade build: the race is driven live by the player in the arcade race screen.
// The arcade screen reports the finish order, any wrecks, and each turnout's
// condition and fatigue at the end. This module closes the native race with that
// outcome as one journaled, replayable input, so the normal finalize -> official
// result -> career consequences path (injuries, chariot damage, wreck deaths)
// stays unchanged.
import {emit} from '../events/events.js';
import {finishQ} from '../track/oval.js';
import {step,startRace,classification} from './race.js';
import {pack,unpack} from './foundation/codec.js';

export const ARCADE_OUTCOME_VERSION=1;
const MAX_TIME=3600;
const keys=o=>Object.keys(o).sort().join();
const pct=v=>Number.isFinite(v)&&v>=0&&v<=100;

function validateCondition(r,c){
 if(c===undefined)return;
 // strain and wear (the Nerve and Wear meters, Mack 2026-12-05) are optional so older results still validate
 const k=c&&keys(c);
 if(!c||(k!=='beasts,chariot,driver'&&k!=='beasts,chariot,driver,strain,wear')||!Array.isArray(c.beasts)||c.beasts.length!==r.ru.beasts.length)throw Error('Invalid arcade condition');
 // Live racing can only wear a turnout down, never heal it.
 if(!pct(c.driver)||c.driver>r.ru.driver.condition||!pct(c.chariot)||c.chariot>r.ru.chariot.condition)throw Error('Invalid arcade driver or chariot condition');
 if('strain' in c&&(!pct(c.strain)||c.strain<(r.ru.driver.strain??0)||!pct(c.wear)||c.wear<(r.ru.chariot.wear??0)))throw Error('Invalid arcade nerve or wear');
 c.beasts.forEach((b,i)=>{if(!b||keys(b)!=='condition,fatigue'||!pct(b.condition)||b.condition>r.ru.beasts[i].condition||!pct(b.fatigue)||b.fatigue<r.ru.beasts[i].fatigue)throw Error('Invalid arcade beast condition');});
}

// Race telemetry (M4a, src/arcade/telemetry.js): optional, so older results and a client that does not
// send it still validate. Checked field by field; the career keeps only what passes.
const TELEMETRY_FIELDS='abilities,attacks,best,chariot,debris,driver,end,grid,half,hits,id,items,kills,late,lead,nerve,passes,taken,time,wear,worst,wrecked,wreckedBy';
const count=v=>Number.isSafeInteger(v)&&v>=0&&v<=10000;
const rank=(v,n)=>v===null||(Number.isInteger(v)&&v>=1&&v<=n);
export function validateTelemetry(s,t){
 if(!t||typeof t!=='object'||Array.isArray(t)||keys(t)!=='racers,version'||t.version!==1||!Array.isArray(t.racers))throw Error('Invalid arcade telemetry');
 const starters=new Set(s.entrants.filter(r=>r.status!=='DNS').map(r=>r.id)),n=starters.size,seen=new Set();
 for(const r of t.racers){
  if(!r||typeof r!=='object'||keys(r)!==TELEMETRY_FIELDS||!starters.has(r.id)||seen.has(r.id))throw Error('Invalid arcade telemetry row');seen.add(r.id);
  if(!['grid','half','late','best','worst'].every(k=>rank(r[k],n))||!['attacks','hits','taken','kills','passes','debris','abilities','items'].every(k=>count(r[k]))||!['chariot','driver','end','nerve','wear'].every(k=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<=100)||!(Number.isFinite(r.lead)&&r.lead>=0&&r.lead<=MAX_TIME)||!(Number.isFinite(r.time)&&r.time>=0&&r.time<=MAX_TIME)||typeof r.wrecked!=='boolean'||!(r.wreckedBy===null||starters.has(r.wreckedBy)))throw Error('Invalid arcade telemetry values');
 }
 return t;
}
export function validateArcadeOutcome(s,o){
 if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Invalid arcade outcome');
 // an arena (Death Match) result also carries a kill tally; the career does not score it yet
 const k=keys(o).replace(/(^|,)telemetry(?=,|$)/,'').replace(/^,/,'');
 if(k!=='placings,version'&&k!=='arena,placings,version')throw Error('Invalid arcade outcome fields');
 if('telemetry' in o)validateTelemetry(s,o.telemetry);
 if('arena' in o&&(!o.arena||typeof o.arena!=='object'||!Array.isArray(o.arena.kills)))throw Error('Invalid arcade arena tally');
 if(o.version!==ARCADE_OUTCOME_VERSION||!Array.isArray(o.placings))throw Error('Invalid arcade outcome version');
 const racing=s.entrants.filter(r=>r.status!=='DNS').map(r=>r.id).sort();
 const ids=o.placings.map(p=>p?.id);
 if(ids.length!==racing.length||new Set(ids).size!==ids.length||[...ids].sort().join()!==racing.join())throw Error('Arcade outcome must place every starter exactly once');
 let last=0,retired=false;
 for(const p of o.placings){
  const k=keys(p),status=p.status??'Finished';
  if(!['id,time','condition,id,time','id,status,time','condition,id,status,time','id,progress,status,time','condition,id,progress,status,time'].includes(k))throw Error('Invalid arcade placing fields');
  if(!['Finished','Retired'].includes(status))throw Error('Invalid arcade placing status');
  if(!Number.isFinite(p.time)||p.time<=0||p.time>MAX_TIME)throw Error('Arcade times must be positive');
  if(status==='Finished'){if(retired||p.time<last||'progress' in p)throw Error('Finishers come first, in finishing order');last=p.time;}
  else{retired=true;if(!(p.progress>=0&&p.progress<1))throw Error('Wrecked progress must be a fraction of the race');}
  validateCondition(s.entrants.find(r=>r.id===p.id),p.condition);
 }
 return o;
}

function applyCondition(r,c){
 if(!c)return;
 r.ru.driver.condition=c.driver;r.ru.chariot.condition=c.chariot;
 if('strain' in c){r.ru.driver.strain=c.strain;r.ru.chariot.wear=c.wear;}
 c.beasts.forEach((b,i)=>{r.ru.beasts[i].condition=b.condition;r.ru.beasts[i].fatigue=b.fatigue;});
}

export function concludeArcade(s,outcome){
 validateArcadeOutcome(s,outcome);
 if(s.status==='Ready'){
  // The formal start tick lets rivals attack on the grid. Native combat is superseded by the live race, but a wreck made
  // there would contradict the finish the live race reports (Mack 2026-12-11: second race could not be cleared).
  // Only a start that wrecks someone takes the second path, so every race already saved replays exactly as before.
  const opening=pack(s);step(s,[]);
  if(Object.keys(s.wrecks).length){const fresh=unpack(opening);for(const k of Object.keys(s))delete s[k];Object.assign(s,fresh);startRace(s);}
 }
 if(s.status!=='Running')throw Error('Arcade outcome needs a running race');
 const dt=s.config.dt,gapMin=Math.max(s.config.finishTolerance*2,dt);
 const fq=finishQ(s),laps=s.track.course&&!s.track.closed?0:s.config.laps,cells=s.track.cells;
 const finishers=outcome.placings.filter(p=>(p.status??'Finished')==='Finished');
 const wrecks=outcome.placings.filter(p=>p.status==='Retired');
 // Wrecks happen during the race, so they are recorded first, at their own times.
 for(const p of wrecks){
  const r=s.entrants.find(e=>e.id===p.id),t=Math.max(s.time,+(Math.round(p.time/dt)*dt).toFixed(6));
  s.time=t;s.tick=Math.max(s.tick,Math.round(t/dt));
  applyCondition(r,p.condition);
  const q=Math.max(0,Math.min(fq-1,Math.floor(p.progress*fq)));
  r.q=q;r.hasEnteredCourse=true;if(laps)r.completedLaps=Math.floor(q/cells);r.speed=0;
  r.status='Retired';r.physical='Exited';
  r.retirement={time:t,progress:q,reason:'Wrecked in the arcade race',cause:null};
  if(s.championshipContext)r.progressEvidence={version:1,progress:q,firstTime:t,firstTick:s.tick};
  if(r.signs)r.signs.pending=null;
  emit(s,'RU_RETIRED',[r.id],{...r.retirement,arcade:true});
 }
 // Finish times are snapped to native ticks, kept strictly apart so places never tie.
 let prev=s.time;
 const placed=finishers.map(p=>{const t=Math.max(Math.round(p.time/dt)*dt,prev+gapMin);prev=t;return {...p,time:+t.toFixed(6)};});
 for(const p of placed){
  const r=s.entrants.find(e=>e.id===p.id);
  s.time=p.time;s.tick=Math.max(s.tick,Math.round(p.time/dt));
  applyCondition(r,p.condition);
  r.q=fq;r.hasEnteredCourse=true;if(laps)r.completedLaps=laps;
  if(s.championshipContext)r.progressEvidence={version:1,progress:fq,firstTime:p.time,firstTick:s.tick};
  r.speed=0;r.finishTime=p.time;
  const finishSnapshot=Object.freeze({time:p.time,beasts:Object.freeze(r.ru.beasts.map((b,index)=>Object.freeze({index,fatigue:b.fatigue})))});
  Object.defineProperty(r,'finishSnapshot',{value:finishSnapshot,enumerable:true,writable:false,configurable:false});
  r.status='Finished';r.physical='Exited';
  if(r.signs)r.signs.pending=null;
  emit(s,'RU_FINISHED',[r.id],{time:r.finishTime,finishSnapshot:r.finishSnapshot,arcade:true});
 }
 s.pendingImpacts.length=0;s.pendingOverrides.length=0;
 s.status='Ended';
 // the telemetry rides on the race-end event, so it is journaled with the race and reaches the official proof
 emit(s,'RACE_ENDED',[],{classification:classification(s),arcade:true,...(outcome.telemetry?{telemetry:structuredClone(outcome.telemetry)}:{})});
 return s;
}

// A Practice Track run (Mack 2026-11-30) never reaches the career: it is a test of a build, and
// damage and fatigue are not kept. The race hands back this note of lap times so management can
// show them; this check only confirms the shape, and nothing is written to the career.
export function validatePracticeOutcome(o){
 if(!o||typeof o!=='object'||Array.isArray(o)||keys(o)!=='practice,version'||o.version!==ARCADE_OUTCOME_VERSION)throw Error('Invalid practice outcome');
 const p=o.practice;
 if(!p||typeof p!=='object'||!['honors','combat'].includes(p.mode)||p.track!=='practice'||!Array.isArray(p.laps)||!p.laps.every(t=>Number.isFinite(t)&&t>0)||p.kept!==false)throw Error('Invalid practice result');
 return {mode:p.mode,laps:p.laps,best:p.laps.length?Math.min(...p.laps):null};
}
export const isPracticeOutcome=o=>!!o&&typeof o==='object'&&'practice' in o;
