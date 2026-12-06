// Career race viewer for the Arcade build. It connects to the career host the same
// way the sim viewer does, runs the live race, and sends the finish order back.
import {startArcade} from './race.js';
import {arcadeField} from './field.js';
import {arcadeModeOptions} from './arcade-mode.js';
import {buildArena} from './arenas.js';
import {buildPath,shapeFromSetup,arcadeLapsFor,VENUES} from './tracks.js';

class CareerRPC {
 constructor(){this.seq=0;this.pending=new Map();this.ready=new Promise((resolve,reject)=>{this.timer=setTimeout(()=>reject(Error('Career connection unavailable; reopen the race')),15000);const listen=e=>{if(e.source!==parent||e.data?.kind!=='BNT-career-port'||e.data.token!==globalThis.__BNT_CAREER_TOKEN__||!e.ports[0])return;removeEventListener('message',listen);clearTimeout(this.timer);this.port=e.ports[0];this.port.onmessage=({data})=>{const p=this.pending.get(data.id);if(!p)return;this.pending.delete(data.id);data.error?p.reject(Error(data.error)):p.resolve(data.result);};resolve();};addEventListener('message',listen);parent.postMessage({kind:'BNT-career-connect',token:globalThis.__BNT_CAREER_TOKEN__},'*');});}
 async call(type,payload={}){await this.ready;const id=++this.seq;return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.port.postMessage({id,type,payload});});}
}

// Arcade Mode: the menu injects __BNT_ARCADE_MODE__ (a config); no career connection is made.
function arcadeMode(cfg){
 const o=arcadeModeOptions(cfg),send=action=>parent.postMessage({kind:'BNT-arcade-action',action},'*');
 globalThis.__bntArcade=startArcade({...o,continueLabel:'Race again',altLabel:'Return to Arcade menu',onFinish:async out=>{globalThis.__bntArcadeOutcome=out;return out;},
  onContinue:()=>send('again'),onAlt:()=>send('menu'),onLeave:()=>send('menu')});
}
async function main(){
 if(globalThis.__BNT_ARCADE_MODE__)return arcadeMode(globalThis.__BNT_ARCADE_MODE__);
 const rpc=new CareerRPC(),p=await rpc.call('read'),d=p.display??{};globalThis.__bntPacket=p;
 // Practice Track (management's choice of 'honors' or 'combat' in setup.practice): the player's turnout alone,
 // plus two sparring turnouts in Combat Practice. The result is sent as a 'practice' call and changes nothing.
 const practice=['honors','combat'].includes(p.setup?.practice)?p.setup.practice:null;
 if(practice)p.setup={...p.setup,course:'practice'};
 const careerCourse=!practice?d.arcade?.$venue?.course:null;
 if(careerCourse?.id)p.setup={...p.setup,course:careerCourse.id};
 const arenaId=!practice?d.arcade?.$venue?.arenaId:null,shape=arenaId?null:shapeFromSetup(p.setup),nation=d.arcade?.$venue?.nationId,setting0=d.arcade?.$venue?.setting??'wild';
 const field=arcadeField(p),entrants=practice?field.filter(e=>e.player).concat(practice==='combat'?field.filter(e=>!e.player).slice(0,2).map(e=>({...e,sparring:true,weapon:'mace',item:null,abilities:[],boons:[]})):[]):field;
 const view={tick:p.frames.at(-1).tick,time:p.frames.at(-1).time};
 globalThis.__bntArcade=startArcade({
  entrants,practice:practice||undefined,laps:practice||arenaId?1:arcadeLapsFor(p.setup,shape),format:practice?(practice==='combat'?'Combat':'Pure'):arenaId?'Combat':p.setup.format,difficulty:practice?undefined:d.arcade?.$difficulty??'easy',weather:p.setup.weather,path:arenaId?buildArena(arenaId,/urban$/.test(setting0)?'stone':'dirt'):buildPath(shape),venue:VENUES[nation]?nation:'classic',title:arenaId?'Arena Death Match':d.raceKind??'Race day',banner:d.arcade?.$venue?.series??null,tod:d.arcade?.$venue?.tod??'random',setting:d.arcade?.$venue?.setting??'wild',trackName:careerCourse?.name?(d.trackName?d.trackName+' · '+careerCourse.name:careerCourse.name):(d.trackName??p.base?.track?.name),
  continueLabel:'Return to the stable',
  onFinish:async outcome=>{if(practice){try{await rpc.call('practice',{outcome});}catch{}return outcome;}const r=await rpc.call('arcade',{id:globalThis.__BNT_CAREER_TOKEN__+'-arcade',view,outcome});if(!r?.completion?.clearance?.cleared)throw Error('Race not cleared');return r;},
  onLeave:()=>{try{parent.document.getElementById('careerRaceReturn')?.click();}catch{}},
  status:()=>{try{return parent.document.getElementById('careerRaceStatus')?.textContent??'';}catch{return '';}},
  onContinue:()=>{try{parent.document.getElementById('careerRaceContinue')?.click();}catch{}},
 });
}
main().catch(e=>{document.body.insertAdjacentHTML('beforeend',`<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#f6e8c8;font:16px Verdana">${String(e.message).replace(/</g,'&lt;')}</div>`);});
