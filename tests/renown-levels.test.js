// Renown Levels (Mack 2026-12-11): level maths, MP once per level, gates on commands and the Series board.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {validateM6} from '../src/career/m6/schema.js';
import {createM6,transactM6} from '../src/career/m6/current.js';
import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {bonusReputation,spendReputation} from '../src/career/renown/career.js';
import {initialRenown} from '../src/career/renown/ledger.js';
import {levelFor,thresholdOf,mpBetween,seriesGate,seriesShown,renownLevel,UNLOCK,PACE,levelProgress} from '../src/career/renown/levels.js';
import {gateCommand} from '../src/career/renown/level-gates.js';
import {REWARDS} from '../src/career/stable/ambitions.js';
import {LEVEL_SCRIPTS,REPLACES} from '../src/management/hq/wbnt-levels.js';

const f=fixture('veteran','renown-levels');
const initial=()=>validateM6(createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'}));
let n=0;const run=(s,type,payload={})=>transactM6(s,makeE5Command(s,type,{...payload,confirmed:true},'rl'+(n++))).state;
const at=renown=>{const l=initialRenown();l.bonus=renown;return {m6:{renown:{ledger:l}}};};
const series=(type,races)=>({m6:{type},offer:{value:{schedule:Array(races).fill({})}}});

test('levels: table to Level 10, then a flat step; never below 0',()=>{
 assert.deepEqual([0,2,3,11,12,199,200,229,230,260].map(levelFor),[0,0,1,1,2,9,10,10,11,12]);
 assert.equal(thresholdOf(10),200);assert.equal(thresholdOf(11),200+PACE.step);assert.equal(thresholdOf(0),0);
 for(let l=0;l<25;l++)assert.equal(levelFor(thresholdOf(l)),l);
});
test('Mastery Points: one per level from Level 10, none for 1 to 9',()=>{
 assert.equal(mpBetween(0,9),0);assert.equal(mpBetween(0,10),1);assert.equal(mpBetween(9,12),3);assert.equal(mpBetween(12,12),0);
 assert.equal(REWARDS.long.mp,1);assert.equal(REWARDS.short.mp,0);
});
test('Series board: 3-race until the 5-race opens, then 5; 7 and 9 are added; specials and the Cup never gated',()=>{
 const l0=at(0),l2=at(12),l9=at(160),l10=at(200);
 assert.equal(seriesGate(l0,series('local',3)),null);assert.ok(seriesShown(l0,series('local',3)));
 assert.match(seriesGate(l0,series('local',5)),/Renown Level 2/);
 assert.match(seriesGate(l2,series('local',3)),/replaced/);assert.ok(!seriesShown(l2,series('local',3)));
 assert.equal(seriesGate(l2,series('local',5)),null);assert.match(seriesGate(l2,series('local',7)),/Renown Level 9/);
 assert.equal(seriesGate(l9,series('local',7)),null);assert.match(seriesGate(l9,series('local',9)),/Renown Level 10/);
 assert.match(seriesGate(l9,series('prestige',9)),/Renown Level 10/);assert.equal(seriesGate(l10,series('prestige',9)),null);
 assert.equal(seriesGate(l10,series('local',5)),null);
 for(const t of ['intro','invitational','drag','buyin'])assert.equal(seriesGate(l0,series(t,3)),null);
});
test('a fresh career is Level 0: Goals, Renown Goals, Mastery and training are locked with a plain reason',()=>{
 const s=initial();
 assert.equal(renownLevel(s),0);
 assert.throws(()=>run(s,'m6.ambitionAccept',{goalId:'ST-002'}),/Long and Short Term Goals opens at Renown Level 1/);
 const gid=Object.values(s.m6.renown.goals.offers).flat()[0];
 assert.throws(()=>run(s,'m6.goalAccept',{goalId:gid}),/Renown Goals opens at Renown Level 3/);
 assert.throws(()=>run(s,'m6.masteryCommit',{owned:{}}),/Mastery opens at Renown Level 10/);
 assert.throws(()=>gateCommand(s,{type:'m6.train',payload:{}}),/Training opens at Renown Level 7/);
 assert.throws(()=>gateCommand(s,{type:'m6.buildFacility',payload:{facilityId:'barn'}}),/Barn opens at Renown Level 5/);
 assert.doesNotThrow(()=>gateCommand(s,{type:'m6.buildFacility',payload:{facilityId:'infirmary'}}));   // never level-gated
 const spec=Object.values(s.management.registries.marketOffers).find(o=>o.category==='specialist');
 if(spec)assert.throws(()=>gateCommand(s,{type:'market.acquire',payload:{offerId:spec.id}}),/Specialists opens at Renown Level [48]/);
});
test('levels open as Renown is earned; spending Reputation never lowers the level',()=>{
 let s=initial();bonusReputation(s,UNLOCK.goals===1?3:0,'test');
 assert.equal(renownLevel(s),1);s=run(s,'m6.ambitionAccept',{goalId:'ST-002'});assert.equal(s.m6.stable.ambitions.short.id,'ST-002');
 spendReputation(s,3);assert.equal(renownLevel(s),1);
 assert.equal(levelProgress(s).to,12);
});
test('MP: each level from 10 pays once, multi-level jumps pay all, reloads and replays pay nothing more',()=>{
 let s=initial();const mp=s.m6.mastery.earned;
 bonusReputation(s,199,'test');s=run(s,'m6.advanceCycle');assert.equal(s.m6.mastery.earned,mp);assert.equal(s.m6.renown.level.paid,9);
 bonusReputation(s,1+2*PACE.step,'test');s=run(s,'m6.advanceCycle');assert.equal(s.m6.mastery.earned,mp+3);assert.equal(s.m6.renown.level.paid,12);
 const again=validateM6(structuredClone(s));const t=run(again,'m6.advanceCycle');assert.equal(t.m6.mastery.earned,mp+3);
});
test('older careers: no level section loads, then levels 10+ are paid once and broadcasts start after the current level',()=>{
 let s=initial();bonusReputation(s,230,'test');delete s.m6.renown.level;validateM6(s);
 const mp=s.m6.mastery.earned;s=run(s,'m6.advanceCycle');
 assert.equal(s.m6.mastery.earned,mp+2);assert.deepEqual([s.m6.renown.level.paid,s.m6.renown.level.base],[11,11]);
 s=run(s,'m6.advanceCycle');assert.equal(s.m6.mastery.earned,mp+2);
});
test('WBNT level broadcasts: levels 1-10 only, Renown Level wording, replacing three first-visit broadcasts',()=>{
 assert.equal(Object.keys(LEVEL_SCRIPTS).length,10);
 assert.deepEqual(Object.values(LEVEL_SCRIPTS).map(s=>UNLOCK[s.key]),[1,2,3,4,5,6,7,8,9,10]);
 for(const sc of Object.values(LEVEL_SCRIPTS)){const text=sc.lines.flatMap(([,p])=>p).join(' ');assert.doesNotMatch(text,/Career Level|\brun\b|Level (One|Two|Three|Ten)/);for(const [who] of sc.lines)assert.ok(['ROOKS','MAGS'].includes(who));}
 for(const id of Object.values(REPLACES))assert.ok(LEVEL_SCRIPTS[id]);
});
