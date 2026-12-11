import {scaleM6Awards} from '../../m6/rewards.js';
import {LOSER_NOTHING} from '../../m6/specials.js';
import {generateRewardOffer} from '../reward-offers.js';import {fingerprint,gold,plus} from '../../cycles/contracts.js';
export function runEligibility(x,r){const row=r.rows.find(row=>row.id===x.playerId);return !!(row?.started&&!['DNS','DQ','Disqualified','Withdrawn'].includes(row.status)&&!x.withdrawal&&r.eventIndex+1<x.offer.value.schedule.length&&(x.eligibility.find(e=>e.entrantId===x.playerId)?.mayStart||!!x.m6&&!(x.m6.casualties??[]).some(c=>c.player)));}
export function legacyEligibility(x,{versioned=true}={}){const started=x.raceResults.some(r=>r.participation.some(p=>p.entrantId===x.playerId&&p.started));const complete=x.raceResults.length===x.offer.value.schedule.length;return {version:1,eligible:versioned&&started&&complete&&x.withdrawal?.kind!=='Voluntary',started,complete,voluntary:x.withdrawal?.kind==='Voluntary',reason:!versioned?'Legacy offer without E5 reward terms':!started?'No legitimate start':!complete?'Schedule incomplete':x.withdrawal?.kind==='Voluntary'?'Voluntary withdrawal':'Earned participation'};}
export function offerFor(scope,s,x,sourceId,source){return generateRewardOffer({scope,profileId:s.profile.id,careerId:s.career.id,instanceId:x.id,sourceId,sourceFingerprint:fingerprint(source)});}
export function buildEntitlements(s,x,terms){
 if(!terms)return [];
 const out=[],add=(kind,entrantId,amount,source,assetId=null)=>{gold(amount);if(amount)out.push({id:'e5-award-'+fingerprint([s.career.id,x.id,source,entrantId,kind,assetId,terms.rulesVersion]).slice(0,40),kind,entrantId,assetId,amount,source});};
 for(const r of x.raceResults){for(const row of r.rows){if(!row.started)continue;const finish=row.status==='Finished',place=finish?row.place:null;
  add('Gold',row.id,finish?((terms.purses[r.eventIndex]??terms.purses.at(-1))[place-1]??0):row.status==='DNF'&&row.classified===true?terms.dnfPurse:0,r.resultId);
  if(row.id===x.playerId){const score=rules=>rules.start+(finish?rules.finish:0)+(finish&&place<=3?rules.podium:0)+(finish&&place===1?rules.win:0);const ids=x.entrants.find(e=>e.player).assetIds;for(const id of [ids.driver,...ids.beasts])add('XP',row.id,score(terms.xp),r.resultId,id);add('Reputation',row.id,score(terms.reputation),r.resultId);}
 }}
 x.standings.forEach((row,i)=>{add('Gold',row.id,terms.placement[i]??0,'placement');if(row.id===x.playerId)add('Reputation',row.id,terms.reputation.placement[i]??0,'placement');});
 if(x.officialFinal.championId){add('Gold',x.officialFinal.championId,terms.titleGold,'title');if(x.officialFinal.championId===x.playerId)add('Reputation',x.playerId,terms.titleRep,'title');}
 if(x.m4?.loadout.includes('patron')){const base=out.filter(e=>e.kind==='Gold'&&e.entrantId===x.playerId).reduce((n,e)=>n+e.amount,0);add('Gold',x.playerId,x.m6?Math.min(2000,Math.floor(base/5)):Math.min(1000,Math.floor(base/10)),'legacy-patron');}
 const frozen=x.m4?.terms;if(frozen){const mine=test=>out.filter(e=>e.kind==='Gold'&&e.entrantId===x.playerId&&test(e.source)).reduce((n,e)=>n+e.amount,0);add('Gold',x.playerId,Math.floor(mine(k=>!['placement','legacy-patron'].includes(k))*frozen.prize),'mastery-prize');add('Gold',x.playerId,Math.floor(mine(k=>k==='placement')*frozen.placement),'renown-placement');if(frozen.wins){const won=new Set(x.raceResults.filter(r=>r.rows.some(q=>q.id===x.playerId&&q.status==='Finished'&&q.place===1)).map(r=>r.resultId));add('Gold',x.playerId,Math.floor(mine(k=>won.has(k))*frozen.wins),'mastery-wins');}}
 if(x.m4?.loadout.includes('favourite')){const base=out.filter(e=>e.kind==='Reputation'&&e.entrantId===x.playerId).reduce((n,e)=>n+e.amount,0);add('Reputation',x.playerId,Math.floor(base/4),'legacy-favourite');}
 if(x.m6?.purse&&!x.withdrawal)add('Gold',x.playerId,x.m6.purse,'p3-purse');
 if(new Set(out.map(x=>x.id)).size!==out.length)throw Error('Duplicate E5 entitlement');
 // Duels: the loser walks away with nothing (Mack 2026-11-27).
 const duel=LOSER_NOTHING.includes(x.m6?.special?.kind),won=x.raceResults.some(r=>r.rows.some(row=>row.id===x.playerId&&row.status==='Finished'&&row.place===1));
 return scaleM6Awards(s,x,duel&&!won?out.filter(e=>e.entrantId!==x.playerId):out);
}
export const sumAwards=(awards,kind,entrantId)=>awards.filter(e=>e.kind===kind&&e.entrantId===entrantId).reduce((n,e)=>plus(n,e.amount),0);
