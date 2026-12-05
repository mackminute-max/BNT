import {fingerprint} from '../cycles/contracts.js';
import {tuneGroup} from '../../config/tuning.js';
// Dev Tools (item 46, Economy page): Series Gold and Reputation for the player, as a percentage.
// Applied when a Series is entered (the factor is frozen with the Series), so a Series pays out
// under the tune it started with.
export const REWARD_TUNE = tuneGroup('economy', 'series', 'Series rewards', {gold: 100, reputation: 100}, [['gold', 'Series Gold you earn (%)', 0, 500, 5], ['reputation', 'Series Reputation you earn (%)', 0, 500, 5]]);
export const tunedRewardFactor = f => ({...structuredClone(f), gold: Math.round(f.gold * REWARD_TUNE.gold / 100), reputation: Math.round(f.reputation * REWARD_TUNE.reputation / 100)});
// M6 completed-nation award amendment. Native old-rule awards are untouched.
// Allocate a single rounded aggregate across original immutable entitlement IDs.
export function scaleM6Awards(state,instance,awards){const factor=instance.m6?.rewardFactor;if(state.schema!==8||!factor)return awards;const sums=new Map();return awards.map(a=>{const percent=a.entrantId===instance.playerId?(a.kind==='Gold'?factor.gold:a.kind==='Reputation'?factor.reputation:100):100;if(percent===100)return a;const key=a.kind+'|'+a.entrantId,prior=sums.get(key)??0,next=prior+a.amount;sums.set(key,next);return {...a,amount:Math.round(next*percent/100)-Math.round(prior*percent/100)};}).filter(a=>a.amount>0);}
export function scaleM6Completion(state,instance,offer){if(state.schema!==8||!instance.m6?.rewardFactor)return offer;const f=instance.m6.rewardFactor;if(f.gold===100&&f.reputation===100&&f.completionLP)return offer;const choices=offer.choices.filter(c=>f.completionLP||c.kind!=='lp').map(c=>{const percent=c.kind==='gold'?f.gold:c.kind==='reputation'&&!state.m6?.renown?f.reputation:100,amount=Math.round(c.amount*percent/100);return {...c,amount,name:c.kind==='gold'?amount+' bonus Gold':c.kind==='reputation'?amount+' bonus Reputation':c.name};});return {...offer,choices,id:'m4-offer-'+fingerprint([offer.source,choices]).slice(0,48)};}
