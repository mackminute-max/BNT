// Career race viewer for the Arcade build. It connects to the career host the same
// way the sim viewer does, runs the live race, and sends the finish order back.
import {startArcade} from './race.js';
import {arcadeField} from './field.js';
import {buildPath,shapeFromSetup,arcadeLapsFor,VENUES} from './tracks.js';

class CareerRPC {
 constructor(){this.seq=0;this.pending=new Map();this.ready=new Promise((resolve,reject)=>{this.timer=setTimeout(()=>reject(Error('Career connection unavailable; reopen the race')),15000);const listen=e=>{if(e.source!==parent||e.data?.kind!=='BNT-career-port'||e.data.token!==globalThis.__BNT_CAREER_TOKEN__||!e.ports[0])return;removeEventListener('message',listen);clearTimeout(this.timer);this.port=e.ports[0];this.port.onmessage=({data})=>{const p=this.pending.get(data.id);if(!p)return;this.pending.delete(data.id);data.error?p.reject(Error(data.error)):p.resolve(data.result);};resolve();};addEventListener('message',listen);parent.postMessage({kind:'BNT-career-connect',token:globalThis.__BNT_CAREER_TOKEN__},'*');});}
 async call(type,payload={}){await this.ready;const id=++this.seq;return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.port.postMessage({id,type,payload});});}
}

async function main(){
 const rpc=new CareerRPC(),p=await rpc.call('read'),d=p.display??{};globalThis.__bntPacket=p;
 const shape=shapeFromSetup(p.setup),nation=d.arcade?.$venue?.nationId;
 const view={tick:p.frames.at(-1).tick,time:p.frames.at(-1).time};
 globalThis.__bntArcade=startArcade({
  entrants:arcadeField(p),laps:arcadeLapsFor(p.setup,shape),format:p.setup.format,weather:p.setup.weather,path:buildPath(shape),venue:VENUES[nation]?nation:'classic',title:d.raceKind??'Race day',banner:d.arcade?.$venue?.series??null,tod:d.arcade?.$venue?.tod??'random',setting:d.arcade?.$venue?.setting??'wild',trackName:d.trackName??p.base?.track?.name,
  continueLabel:'Return to the stable',
  onFinish:async outcome=>{const r=await rpc.call('arcade',{id:globalThis.__BNT_CAREER_TOKEN__+'-arcade',view,outcome});if(!r?.completion?.clearance?.cleared)throw Error('Race not cleared');return r;},
  onContinue:()=>{try{parent.document.getElementById('careerRaceContinue')?.click();}catch{}},
 });
}
main().catch(e=>{document.body.insertAdjacentHTML('beforeend',`<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#f6e8c8;font:16px Verdana">${String(e.message).replace(/</g,'&lt;')}</div>`);});
