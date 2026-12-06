// Practice Track on the Arcade build (Mack 2026-11-30): a solo run on the practice oval,
// started from management. Management picks Honors Practice or Combat Practice and passes
// it in the race setup as `practice`. Nothing here touches the career: the arcade viewer
// reads one packet and sends back a lap summary, which is shown and thrown away.
import {coatIndex} from '../../career/coats.js';
import {practiceSetup} from '../../career/m6/practice.js';
import {portraitFor,personFacts} from '../../presentation/media/portraits.js';

const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
export const arcadePracticeAvailable=()=>typeof globalThis.__BNT_ARCADE_VIEWER_HTML__==='string';
export const PRACTICE_MODES=Object.freeze({honors:{label:'Honors Practice',text:'Clean racing rules: no weapons, no ramming. Test your turnout’s speed and handling.'},combat:{label:'Combat Practice',text:'Rams, weapons and abilities are on, with two sparring turnouts to hit.'}});

// The race packet the arcade viewer reads. Combat Practice adds two sparring turnouts that
// copy the player's own build.
export function practicePacket(state,selection,{mode,look={}}){
 if(!PRACTICE_MODES[mode])throw Error('Choose Honors Practice or Combat Practice');
 const base=practiceSetup(state,selection,{mode}),player=base.entrants[0],r=state.management.registries,driver=r.personnel[selection.driverId];
 const entrants=[player];
 if(mode==='combat')for(let i=1;i<=2;i++){const ru=structuredClone(player.ru);ru.id=ru.id+'-spar-'+i;entrants.push({...structuredClone(player),ru});}
 const facts=personFacts(state,selection.driverId,'driver')??{},speciesId=state.m6?.identities?.[selection.beastIds[0]]?.speciesId??null;
 const name=state.career.name,driverName=state.m6?.identities?.[selection.driverId]?.name??driver?.name??'Driver';
 const arcade={[player.ru.id]:{driver:driverName,species:typeof speciesId==='string'?speciesId:null,coat:coatIndex(state.m6?.identities?.[selection.beastIds[0]],selection.beastIds[0]),ancestry:facts.ancestry??null,sex:facts.sex??null,...(look.emblem?{emblem:look.emblem}:{}),...(look.primary?{primary:look.primary,secondary:look.secondary??'#dfb863'}:{})},
  $venue:{nationId:null,series:'Practice Track',setting:'rural',tod:'midday'}};
 return {setup:{...base,entrants,practice:mode,playerId:player.ru.id},frames:[{tick:0,time:0}],base:{track:{name:'Practice Track'}},
  display:{radio:null,runRewards:[],endowments:[],driverPortrait:portraitFor(facts)?.src??null,stableName:name,driverName,trackName:'Practice Track',raceKind:PRACTICE_MODES[mode].label,
   entries:entrants.map((e,i)=>({id:e.ru.id,stableName:i?'Sparring partner '+i:name,label:i?'Spar '+i:name,trackName:i?'Spar '+i:name})),arcade}};
}

export class ArcadePracticeHost{
 constructor({onReturn=()=>{}}={}){this.onReturn=onReturn;this.root=null;}
 open(packet,mode){
  this.close(false);
  const token='practice-'+Math.random().toString(36).slice(2),root=this.root=document.createElement('section');root.id='careerRace';
  root.innerHTML=`<header class="career-toolbar"><strong>Practice Track · ${esc(PRACTICE_MODES[mode].label)}</strong><span id="careerRaceStatus" role="status">Nothing is saved: damage and spent Endurance, Nerve and Wear are not kept.</span><button id="careerRaceContinue" hidden>Return to Stable</button><button id="careerRaceReturn">Leave practice</button></header><iframe title="Practice Track" id="careerRaceFrame"></iframe>`;
  root.classList.add('race-fullscreen');document.body.append(root);document.body.classList.add('career-race-open');
  const iframe=root.querySelector('iframe');iframe.dataset.padOwner='frame'; // the arcade viewer reads the controller itself
  this.listener=e=>{if(e.source!==iframe.contentWindow||e.data?.kind!=='BNT-career-connect'||e.data.token!==token)return;removeEventListener('message',this.listener);const channel=new MessageChannel();this.connection=channel.port1;
   this.connection.onmessage=({data})=>{if(data.type==='read')this.connection.postMessage({id:data.id,result:packet});
    else if(data.type==='practice'){this.summary=data.payload?.outcome?.practice??null;const b=root.querySelector('#careerRaceContinue');b.hidden=false;this.connection.postMessage({id:data.id,result:{accepted:true,kept:false}});}
    else this.connection.postMessage({id:data.id,error:'Practice runs have no career actions'});};
   iframe.contentWindow.postMessage({kind:'BNT-career-port',token},'*',[channel.port2]);};
  addEventListener('message',this.listener);
  const html=globalThis.__BNT_ARCADE_VIEWER_HTML__;
  iframe.srcdoc=html.replace('<!-- CAREER TOKEN -->','<script>globalThis.__BNT_CAREER_TOKEN__='+JSON.stringify(token)+';<\/script>');
  root.querySelector('#careerRaceReturn').onclick=()=>this.close();
  root.querySelector('#careerRaceContinue').onclick=()=>this.close();
 }
 close(returnTo=true){if(!this.root)return;removeEventListener('message',this.listener);this.connection?.close();this.connection=null;this.root.remove();this.root=null;document.body.classList.remove('career-race-open');if(returnTo)this.onReturn();}
}
