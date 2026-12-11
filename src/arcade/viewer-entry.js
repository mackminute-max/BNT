// Career race viewer for the Arcade build. It connects to the career host the same
// way the sim viewer does, runs the live race, and sends the finish order back.
import {startArcade} from './race.js';
import {careerRaceOptions} from './career-options.js';
import {arcadeModeOptions} from './arcade-mode.js';

class CareerRPC {
 constructor(){this.seq=0;this.pending=new Map();this.ready=new Promise((resolve,reject)=>{this.timer=setTimeout(()=>reject(Error('Career connection unavailable; reopen the race')),15000);const listen=e=>{if(e.source!==parent||e.data?.kind!=='BNT-career-port'||e.data.token!==globalThis.__BNT_CAREER_TOKEN__||!e.ports[0])return;removeEventListener('message',listen);clearTimeout(this.timer);this.port=e.ports[0];this.port.onmessage=({data})=>{const p=this.pending.get(data.id);if(!p)return;this.pending.delete(data.id);data.error?p.reject(Error(data.error)):p.resolve(data.result);};resolve();};addEventListener('message',listen);parent.postMessage({kind:'BNT-career-connect',token:globalThis.__BNT_CAREER_TOKEN__},'*');});}
 async call(type,payload={}){await this.ready;const id=++this.seq;return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.port.postMessage({id,type,payload});});}
}

// Arcade Mode: the menu injects __BNT_ARCADE_MODE__ (a config); no career connection is made.
function arcadeMode(cfg){
 const o=arcadeModeOptions(cfg),host=()=>parent.__BNT_ARCADE_MODE_HOST__;
 globalThis.__bntArcade=startArcade({...o,continueLabel:'Race again',altLabel:'Return to Arcade menu',onFinish:async out=>{globalThis.__bntArcadeOutcome=out;return out;},
  onContinue:()=>host()?.again(),onAlt:()=>host()?.menu(),onLeave:()=>host()?.menu()});
}
// Gambling Den spectator race (plan B1): the host injects __BNT_DEN_SPECTATOR__ ({packet, seed, maxTime, follow}).
// Every turnout races on the AI from the event's own seed, the same race the career settles headless; the
// camera follows the turnout you backed. Nothing is sent back: the Den's betting rail reads this race as it plays.
function denSpectator(cfg){
 const {opts}=careerRaceOptions(cfg.packet),host=()=>{try{return parent.document;}catch{return null;}};
 globalThis.__bntArcade=startArcade({...opts,seed:cfg.seed,spectator:true,broadcast:true,maxTime:cfg.maxTime,follow:cfg.follow,autoStart:1800,difficulty:'easy',
  continueLabel:'Back to the Den',savedLabel:'Race over. Your tickets settle in the betting rail.',onFinish:async out=>out,
  onContinue:()=>host()?.getElementById('denRaceLeave')?.click(),onLeave:()=>host()?.getElementById('denRaceLeave')?.click()});
}
async function main(){
 if(globalThis.__BNT_ARCADE_MODE__)return arcadeMode(globalThis.__BNT_ARCADE_MODE__);
 if(globalThis.__BNT_DEN_SPECTATOR__)return denSpectator(globalThis.__BNT_DEN_SPECTATOR__);
 const rpc=new CareerRPC(),p=await rpc.call('read');globalThis.__bntPacket=p;
 const {opts,practice,view}=careerRaceOptions(p);
 globalThis.__bntArcade=startArcade({...opts,
  continueLabel:'Return to the stable',
  onFinish:async outcome=>{if(practice){try{await rpc.call('practice',{outcome});}catch{}return outcome;}const r=await rpc.call('arcade',{id:globalThis.__BNT_CAREER_TOKEN__+'-arcade',view,outcome});if(!r?.completion?.clearance?.cleared)throw Error('Race not cleared');return r;},
  onLeave:()=>{try{parent.document.getElementById('careerRaceReturn')?.click();}catch{}},
  status:()=>{try{return parent.document.getElementById('careerRaceStatus')?.textContent??'';}catch{return '';}},
  onContinue:()=>{try{parent.document.getElementById('careerRaceContinue')?.click();}catch{}},
 });
}
main().catch(e=>{document.body.insertAdjacentHTML('beforeend',`<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#f6e8c8;font:16px Verdana">${String(e.message).replace(/</g,'&lt;')}</div>`);});
