import test from 'node:test';
import assert from 'node:assert/strict';
import {initialRenown,settleSeries,settleBonus,settleGoal,spend,wallet,overall,factionTotal,raceEarned,regionUnlocked,validateRenown,canSpend,standing,invitationalUnlocked} from '../src/career/renown/ledger.js';

const fresh=()=>initialRenown();
const series=(r,seq,place,host='house-N4',complete=true)=>settleSeries(r,{seq,host,place,complete});

test('Series placements pay 20/10/5/1 to wallet, Overall, host total and host race subset only',()=>{
 for(const [place,b] of [[1,20],[2,10],[3,5],[4,1],[8,1]]){
  const r=fresh();series(r,1,place);
  assert.equal(wallet(r),b);assert.equal(overall(r),b);assert.equal(factionTotal(r,'house-N4'),b);assert.equal(raceEarned(r,'house-N4'),b);
  assert.equal(factionTotal(r,'authority'),0);assert.equal(factionTotal(r,'ring'),0);validateRenown(r);
 }
});
test('Ironhold win plus a standard CRA Goal: wallet +28, Overall +38, Ironhold +20 both counters, CRA +10',()=>{
 const r=fresh();series(r,1,1);
 settleGoal(r,{seq:1,faction:'house-N4',renown:10,bonus:8});
 // the issue example: an Ironhold Goal of +8 bonus, +10 direct Renown, then a CRA Goal
 settleGoal(r,{seq:2,faction:'authority',renown:10,bonus:0});
 assert.equal(wallet(r),28);assert.equal(overall(r),48);
 const r2=fresh();series(r2,1,1);settleGoal(r2,{seq:1,faction:'authority',renown:10,bonus:8});
 assert.equal(wallet(r2),28);assert.equal(overall(r2),38);assert.equal(factionTotal(r2,'house-N4'),20);assert.equal(raceEarned(r2,'house-N4'),20);assert.equal(factionTotal(r2,'authority'),10);validateRenown(r2);
});
test('Goal-only Renown never raises the race-earned total and never opens a Championship',()=>{
 const r=fresh();for(let i=1;i<=10;i++)settleGoal(r,{seq:i,faction:'house-N4',renown:10,bonus:8});
 assert.equal(factionTotal(r,'house-N4'),100);assert.equal(raceEarned(r,'house-N4'),0);assert.equal(regionUnlocked(r,'house-N4'),false);validateRenown(r);
});
test('99 race-earned then 1 unlocks permanently, even with an empty wallet',()=>{
 const r=fresh();for(let i=1;i<=4;i++)series(r,i,1);for(let i=5;i<=23;i++)series(r,i,4);
 assert.equal(raceEarned(r,'house-N4'),99);assert.equal(regionUnlocked(r,'house-N4'),false);
 series(r,24,4);assert.equal(regionUnlocked(r,'house-N4'),true);
 spend(r,wallet(r));assert.equal(wallet(r),0);assert.equal(regionUnlocked(r,'house-N4'),true);assert.equal(overall(r),100);validateRenown(r);
});
test('Spending changes only the wallet',()=>{
 const r=fresh();series(r,1,1);settleGoal(r,{seq:1,faction:'house-N4',renown:5,bonus:4});
 const before=structuredClone(r);spend(r,12);
 assert.equal(wallet(r),12);assert.equal(overall(r),overall(before));assert.equal(factionTotal(r,'house-N4'),factionTotal(before,'house-N4'));
 assert.throws(()=>spend(r,13),/Not enough/);assert.equal(canSpend(r,12),true);assert.equal(canSpend(r,13),false);
});
test('Bonus Reputation touches wallet and Overall only; a negative bonus is capped at the wallet and costs no Renown',()=>{
 const r=fresh();settleBonus(r,{seq:1,amount:4});
 assert.equal(wallet(r),4);assert.equal(overall(r),4);assert.equal(factionTotal(r,'authority')+factionTotal(r,'house-N4'),0);
 const out=settleBonus(r,{seq:2,amount:-10});
 assert.equal(out.bonus,-4);assert.equal(wallet(r),0);assert.equal(overall(r),4);validateRenown(r);
});
test('Withdrawn or incomplete Series pay nothing; replays are ignored',()=>{
 const r=fresh();series(r,1,1,'house-N4',false);assert.equal(overall(r),0);
 series(r,2,1);const snap=structuredClone(r);
 assert.equal(series(r,2,1),null);assert.equal(series(r,1,1),null);assert.deepEqual(r,snap);
 assert.equal(settleGoal(r,{seq:1,faction:'ring',renown:5,bonus:4}).renown,5);
 assert.equal(settleGoal(r,{seq:1,faction:'ring',renown:5,bonus:4}),null);assert.equal(factionTotal(r,'ring'),5);
});
test('Series award must go to a national faction; unknown factions are rejected',()=>{
 const r=fresh();assert.throws(()=>series(r,1,1,'authority'),/national/);assert.throws(()=>settleGoal(r,{seq:1,faction:'nope',renown:5,bonus:0}),/Unknown/);
});
test('The validator rejects tampered ledgers',()=>{
 const base=()=>{const r=fresh();series(r,1,1);settleGoal(r,{seq:1,faction:'ring',renown:5,bonus:4});return r;};
 validateRenown(base());
 let r=base();r.spent=999;assert.throws(()=>validateRenown(r));
 r=base();r.factions['house-N4'].race=99;assert.throws(()=>validateRenown(r));
 r=base();r.factions.ring.total=0;assert.throws(()=>validateRenown(r));
 r=base();r.factions.ring.race=1;r.factions.ring.total=6;assert.throws(()=>validateRenown(r));
 r=base();r.base=-1;assert.throws(()=>validateRenown(r));
 r=base();r.extra=1;assert.throws(()=>validateRenown(r));
});
test('Standing labels and Invitational threshold',()=>{
 assert.equal(standing(0),'Unknown');assert.equal(standing(25),'Known');assert.equal(standing(299),'Honoured');assert.equal(standing(300),'Legend');
 const r=fresh();settleGoal(r,{seq:1,faction:'house-N2',renown:50,bonus:0});assert.equal(invitationalUnlocked(r,'house-N2'),true);
});
test('Base-only pace: five wins reach 100 race-earned and 100 wallet; ten seconds also reach 100',()=>{
 let r=fresh();for(let i=1;i<=5;i++)series(r,i,1);assert.equal(wallet(r),100);assert.equal(regionUnlocked(r,'house-N4'),true);
 r=fresh();for(let i=1;i<=10;i++)series(r,i,2);assert.equal(wallet(r),100);assert.equal(regionUnlocked(r,'house-N4'),true);
});
