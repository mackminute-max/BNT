import './support/levels-open.js';
// Renown wired into the career (Step 1, 2026-12-03): replaces the old faction quests/favors and the general
// upgrade trees. These checks run real M6 careers through the real command path.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {validateM6} from '../src/career/m6/schema.js';
import {createM6,transactM6} from '../src/career/m6/current.js';
import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {wallet,factionDiscount,factionBoons,usePending,stockedNations,stockUnique} from '../src/career/m6/factions.js';
import {marketCut,signingCut,noSigningFee,buildCut,upkeepCut,gradeBonus} from '../src/career/m6/upgrades.js';
import {marketGrade,reputationGrade,MARKET_GRADES} from '../src/career/m6/markets.js';
import {invitedFactions} from '../src/career/m6/specials.js';
import {settleGoal,overall,factionTotal,raceEarned} from '../src/career/renown/ledger.js';
import {renownAfterSeries,bonusReputation,prestigeOpen,completionReputation} from '../src/career/renown/career.js';
import {nationalBoard} from '../src/career/m6/world.js';

const f=fixture('veteran','renown-career');
const initial=()=>validateM6(createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'}));
const grant=(s,faction,renown,bonus=0)=>{const l=s.m6.renown.ledger;settleGoal(l,{seq:l.through.goal+1,faction,renown,bonus});s.championshipFoundation.facts.reputation=overall(l);return s;};
let n=0;const run=(s,type,payload)=>transactM6(s,makeE5Command(s,type,{...payload,confirmed:true},'rc'+(n++))).state;
const buy=(s,upgradeId)=>run(s,'m6.renownBuy',{upgradeId});
const summary=(s,o={})=>({id:'sum',sequence:s.m6.summaries.length+1,nationId:'N1',type:'local',name:'Test',placement:1,won:true,starts:5,raceWins:5,raceLosses:0,dnf:0,podiums:5,grossGold:0,netGold:0,reputation:0,withdrawal:null,...o});
const x={id:'test-series'};

test('A new career starts with an empty Renown ledger, home region only and Goal offers',()=>{
 const s=initial(),r=s.m6.renown;
 assert.equal(overall(r.ledger),0);assert.equal(wallet(s),0);assert.equal(r.regions.start,'N1');
 assert.equal(r.goals.offers['house-N1'].length,3);assert.equal(r.goals.offers['house-N2'],undefined);
 assert.equal(s.championshipFoundation.facts.reputation,0);
});
test('Series settlement pays the placement base once, opens the Championship at 100 race-earned, and stays in sync',()=>{
 const s=initial();
 for(let i=0;i<5;i++){const m=summary(s,{sequence:i+1});s.m6.summaries.push(m);renownAfterSeries(s,x,m,{races:[]});}
 const l=s.m6.renown.ledger;assert.equal(raceEarned(l,'house-N1'),100);assert.equal(overall(l),100);assert.equal(wallet(s),100);
 assert.equal(s.championshipFoundation.facts.reputation,100);assert.equal(prestigeOpen(s,'N1'),true);
 const again=summary(s,{sequence:5});renownAfterSeries(s,x,again,{races:[]});assert.equal(overall(l),100,'replayed Series pays nothing');
 const w=summary(s,{sequence:6,withdrawal:'voluntary',starts:2});renownAfterSeries(s,x,w,{races:[]});assert.equal(overall(l),100,'withdrawal pays nothing');
 assert.equal(s.m6.renown.regions.cycle,5);
});
test('Nemesis bonus is capped at 6 and single-race specials pay a small bonus only',()=>{
 const s=initial(),l=s.m6.renown.ledger;
 renownAfterSeries(s,x,summary(s,{sequence:1,placement:2}),{races:[],nemesis:10});assert.equal(l.base,10);assert.equal(l.bonus,6);
 renownAfterSeries(s,x,summary(s,{sequence:2,placement:1,type:'drag'}),{races:[],seriesFormat:false});assert.equal(l.base,10);assert.equal(l.bonus,9);
 assert.equal(factionTotal(l,'house-N1'),10);
});
test('Goals complete from race events, pay Renown, bonus Reputation and Gold once',()=>{
 let s=initial();const id='house-N1:NAT-01';s.m6.renown.goals.offers['house-N1']=[id];s=run(s,'m6.goalAccept',{goalId:id});
 const gold=s.career.treasury,notes=renownAfterSeries(s,x,summary(s,{sequence:1,placement:2}),{races:[{format:'Pure',type:'Oval',place:1,finished:true}]});
 assert.equal(notes.length,1);assert.equal(s.career.treasury,gold+50);
 const l=s.m6.renown.ledger;assert.equal(factionTotal(l,'house-N1'),10+5);assert.equal(raceEarned(l,'house-N1'),10);assert.equal(l.bonus,4);
 assert.equal(s.m6.renown.goals.active.length,0);
});
test('Faction upgrades replace the general trees: Velmora haggling, CRA agents, VLA handshake, Ironhold building, Frosthall upkeep',()=>{
 let s=initial();for(const fid of ['house-N7','authority','ring','house-N4','house-N2'])grant(s,fid,150,400);s=validateM6(s);
 const before=wallet(s);s=buy(s,'house-N7:haggler');assert.equal(marketCut(s),5);assert.equal(wallet(s),before-25);
 s=buy(s,'authority:agent-s-cut');assert.equal(signingCut(s),5);s=buy(s,'authority:trusted-agent');assert.equal(signingCut(s),10);
 s=buy(s,'ring:handshake-deals');assert.equal(noSigningFee(s),true);
 s=buy(s,'house-N4:guild-rates');assert.equal(buildCut(s),10);s=buy(s,'house-N2:lean-upkeep');assert.equal(upkeepCut(s),25);
 const r=MARKET_GRADES.indexOf(reputationGrade(s));s=buy(s,'ring:trader-s-eye');assert.equal(gradeBonus(s),1);assert.equal(MARKET_GRADES.indexOf(marketGrade(s)),Math.min(MARKET_GRADES.length-1,r+1));
 assert.throws(()=>buy(s,'house-N7:haggler'),/Already owned/);
});
test('House Trade Terms and Preferred Buyer give the origin discount; House Stock stocks that nation',()=>{
 let s=initial();grant(s,'house-N1',150,300);s=validateM6(s);
 s=buy(s,'house-N1:trade-terms');assert.equal(factionDiscount(s,'N1'),10);s=buy(s,'house-N1:preferred-buyer');assert.equal(factionDiscount(s,'N1'),20);
 s=buy(s,'house-N1:house-stock');assert.deepEqual(stockedNations(s),[],'arrives at the next renewal');stockUnique(s);assert.deepEqual(stockedNations(s),['N1']);
});
test('Signature Endowment tiers unlock in order and feed the Endowment offers',()=>{
 let s=initial();grant(s,'ring',160,300);s=validateM6(s);
 assert.throws(()=>buy(s,'ring:signature-endowment-ii'),/first/);
 s=buy(s,'ring:signature-endowment-i');s=buy(s,'ring:signature-endowment-ii');
 assert.deepEqual(factionBoons(s),[{factionId:'ring',boonId:'house-edge',tier:2}]);
});
test('Steward’s Leniency waits as one pending refund; regional services need presence',()=>{
 let s=initial();grant(s,'authority',0,100);grant(s,'house-N2',0,100);s=validateM6(s);
 s=buy(s,'authority:steward-s-leniency');assert.throws(()=>buy(s,'authority:steward-s-leniency'),/pending/);
 assert.equal(usePending(s,'authority'),true);assert.equal(usePending(s,'authority'),false);
 assert.throws(()=>buy(s,'house-N2:local-mechanic'),/in this region/);
});
test('Old quest, favor and general-upgrade commands are refused in Renown careers',()=>{
 const s=initial();grant(s,'ring',100,200);
 assert.throws(()=>run(s,'m6.takeQuest',{questId:'high-roller',factionId:'ring'}),/Renown/);
 assert.throws(()=>run(s,'m6.callFavor',{factionId:'ring',unlockId:'favor'}),/Renown/);
 assert.throws(()=>run(s,'m6.buyUpgrade',{upgradeId:'haggle-1'}),/Renown/);
});
test('Events and the completion card pay bonus Reputation only; negative events spend the wallet without lowering Renown',()=>{
 const s=initial();assert.equal(bonusReputation(s,4,'Event'),4);assert.equal(bonusReputation(s,-10,'Event'),-4);
 assert.equal(wallet(s),0);assert.equal(overall(s.m6.renown.ledger),4);assert.equal(factionTotal(s.m6.renown.ledger,'house-N1'),0);
 assert.deepEqual([1,2,3,4,8].map(completionReputation),[10,6,4,2,2]);
});
test('The home Invitational appears at 50 faction Renown; the Championship joins the board at 100 race-earned',()=>{
 const s=initial();assert.deepEqual(invitedFactions(s,'N1'),[]);grant(s,'house-N1',50);assert.deepEqual(invitedFactions(s,'N1'),['house-N1']);
 const w=s.m6.world,n=w.nations.N1;w.introCompleted=true;
 n.prestigeOpen=prestigeOpen(s,'N1');assert(!nationalBoard(s.career.id,'N1',n,true).some(d=>d.m6.type==='prestige'));
 for(let i=0;i<5;i++)renownAfterSeries(s,x,summary(s,{sequence:i+1}),{races:[]});
 n.prestigeOpen=prestigeOpen(s,'N1');assert(nationalBoard(s.career.id,'N1',n,true).some(d=>d.m6.type==='prestige'));
});
