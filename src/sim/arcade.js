// Arcade build: the race is driven live by the player in the arcade race screen.
// The arcade screen reports the finish order and times; this module closes the
// native race with that outcome as one journaled, replayable input, so the
// normal finalize -> official result -> career consequences path stays unchanged.
import {emit} from '../events/events.js';
import {finishQ} from '../track/oval.js';
import {step,classification} from './race.js';
import {isJoust} from './joust.js';

export const ARCADE_OUTCOME_VERSION=1;
const MAX_TIME=3600;

export function validateArcadeOutcome(s,o){
 if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Invalid arcade outcome');
 const keys=Object.keys(o).sort().join();if(keys!=='placings,version')throw Error('Invalid arcade outcome fields');
 if(o.version!==ARCADE_OUTCOME_VERSION||!Array.isArray(o.placings))throw Error('Invalid arcade outcome version');
 const racing=s.entrants.filter(r=>r.status!=='DNS').map(r=>r.id).sort();
 const ids=o.placings.map(p=>p?.id);
 if(ids.length!==racing.length||new Set(ids).size!==ids.length||[...ids].sort().join()!==racing.join())throw Error('Arcade outcome must place every starter exactly once');
 let last=0;
 for(const p of o.placings){
  if(Object.keys(p).sort().join()!=='id,time')throw Error('Invalid arcade placing fields');
  if(!Number.isFinite(p.time)||p.time<=0||p.time>MAX_TIME||p.time<last)throw Error('Arcade finish times must be positive and in finishing order');
  last=p.time;
 }
 return o;
}

export function concludeArcade(s,outcome){
 if(isJoust(s))throw Error('Arcade outcome does not apply to a joust');
 validateArcadeOutcome(s,outcome);
 if(s.status==='Ready')step(s,[]);
 if(s.status!=='Running')throw Error('Arcade outcome needs a running race');
 const dt=s.config.dt,gapMin=Math.max(s.config.finishTolerance*2,dt);
 const fq=finishQ(s),laps=s.track.course&&!s.track.closed?0:s.config.laps;
 // Finish times are snapped to native ticks, kept strictly apart so places never tie.
 let prev=s.time;
 const placed=outcome.placings.map(p=>{const t=Math.max(Math.round(p.time/dt)*dt,prev+gapMin);prev=t;return {id:p.id,time:+t.toFixed(6)};});
 for(const p of placed){
  const r=s.entrants.find(e=>e.id===p.id);
  s.time=p.time;s.tick=Math.max(s.tick,Math.round(p.time/dt));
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
 emit(s,'RACE_ENDED',[],{classification:classification(s),arcade:true});
 return s;
}
