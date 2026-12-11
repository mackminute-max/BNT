import test from 'node:test';
import assert from 'node:assert/strict';
import {GOALS,initialGoals,offersFor,refreshOffers,accept,acceptCheck,drop,progress,progressOf,validateGoals,enabled} from '../src/career/renown/goals.js';
import {GOAL_CATALOG} from '../src/career/renown/goals.generated.js';
import {initialRenown,settleGoal,settleSeries,factionTotal,overall,wallet} from '../src/career/renown/ledger.js';

const F=['authority','ring','house-N1','house-N2','house-N3','house-N4','house-N5','house-N6','house-N7','house-N8'];
const race=(seq,o)=>({kind:'race',seq,region:'N4',seriesId:'s1',format:'Combat',type:'Short Oval',place:1,dnf:false,...o});
const series=(seq,o)=>({kind:'series',seq,region:'N4',seriesId:'s'+seq,completed:true,place:1,dnf:0,lost:false,allRaces:true,...o});
const ctx=(r,o={})=>({renown:r,region:'N4',cycle:0,...o});

test('The catalog covers ten factions; every enabled Goal has a machine-readable predicate',()=>{
 assert.equal(new Set(GOAL_CATALOG.map(g=>g.faction)).size,10);
 for(const g of GOAL_CATALOG)if(!g.conditional)assert.ok(g.spec,g.id);
 assert.ok(GOAL_CATALOG.filter(enabled).length>100);
});
test('Offers: three per faction, deterministic, tier-gated, no travel reroll',()=>{
 const r=initialRenown();
 const a=offersFor('c1',0,r,'house-N4'),b=offersFor('c1',0,r,'house-N4');
 assert.equal(a.length,3);assert.deepEqual(a,b);
 assert.ok(a.every(id=>['B','S'].includes(GOALS[id].tier)));
 const g=initialGoals();assert.equal(refreshOffers(g,'c1',0,r,F),true);const snap=structuredClone(g.offers);
 assert.equal(refreshOffers(g,'c1',0,r,F),false);assert.deepEqual(g.offers,snap);
 for(const f of F)assert.equal(g.offers[f].length,f==='ring'?2:3);   // VLA Goals are all wager Goals (disabled until settled-bet events are wired); the Ring's two starting board offers are quest templates (quests.js)
 assert.notDeepEqual(offersFor('c1',1,r,'house-N4'),a);
 settleGoal(r,{seq:1,faction:'house-N4',renown:100,bonus:0});
 const many=new Set();for(let c=0;c<40;c++)for(const id of offersFor('c1',c,r,'house-N4'))many.add(GOALS[id].tier);
 assert.ok(many.has('A')&&many.has('E'));
});
test('Accept: several from one faction, three at most, between Series, national only in its own region',()=>{
 const r=initialRenown(),g=initialGoals();refreshOffers(g,'c1',0,r,F);
 const id4=g.offers['house-N4'][0];
 assert.match(acceptCheck(g,id4,ctx(r,{region:'N1'})).reason,/own region/);
 assert.match(acceptCheck(g,id4,ctx(r,{inChampionship:true})).reason,/between/);
 accept(g,id4,ctx(r));
 accept(g,g.offers['house-N4'][0],ctx(r));                       // a second Goal from the same faction is allowed
 assert.equal(g.active.filter(a=>a.faction==='house-N4').length,2);validateGoals(g);
 const n=GOALS[g.offers['authority'][0]];accept(g,n.id,ctx(r,{region:'N1'}));
 assert.match(acceptCheck(g,g.offers['house-N1'][0],ctx(r,{region:'N1'})).reason,/three active/);
 drop(g,id4);assert.equal(g.active.length,2);validateGoals(g);
});
test('Win 2 Combat races: counts only after acceptance, once per event, and completes once with its bundle',()=>{
 const r=initialRenown(),g=initialGoals();
 const id='house-N4:IRG-02';g.offers['house-N4']=[id];accept(g,id,ctx(r));
 assert.deepEqual(progress(g,race(1,{place:2})),[]);assert.deepEqual(progress(g,race(2,{format:'Pure'})),[]);
 assert.deepEqual(progress(g,race(3)),[]);assert.deepEqual(progress(g,race(3)),[]);   // replay of the same event
 assert.equal(progressOf(g.active[0]).have,1);
 const out=progress(g,race(4));assert.equal(out.length,1);
 assert.deepEqual([out[0].renown,out[0].bonus,out[0].gold],[10,8,100]);assert.equal(g.active.length,0);assert.deepEqual(progress(g,race(5)),[]);
});
test('A national Goal is suspended outside its region with its counter kept',()=>{
 const r=initialRenown(),g=initialGoals(),id='house-N4:IRG-02';g.offers['house-N4']=[id];accept(g,id,ctx(r));
 progress(g,race(1));assert.equal(g.active[0].count,1);
 progress(g,race(2,{region:'N1'}));assert.equal(g.active[0].count,1);          // away: no progress
 assert.equal(progress(g,race(3)).length,1);                                    // home again: completes
});
test('A neutral Goal progresses in any region and gives the issuing faction the Renown',()=>{
 const r=initialRenown(),g=initialGoals();g.offers.authority=['authority:CRA-01'];accept(g,'authority:CRA-01',ctx(r,{region:'N1'}));
 const out=progress(g,race(1,{region:'N1'}));assert.equal(out.length,1);
 settleGoal(r,{seq:out[0].seq,faction:out[0].faction,renown:out[0].renown,bonus:out[0].bonus});
 assert.equal(factionTotal(r,'authority'),5);assert.equal(factionTotal(r,'house-N1'),0);assert.equal(overall(r),9);assert.equal(wallet(r),4);
});
test('Series Goals: clean, no-DNF and distinct Series wins',()=>{
 const r=initialRenown(),g=initialGoals();settleGoal(r,{seq:1,faction:'house-N4',renown:100,bonus:0});
 g.offers['house-N4']=['house-N4:NAT-07','house-N4:NAT-08'];accept(g,'house-N4:NAT-07',ctx(r));
 assert.deepEqual(progress(g,series(1,{dnf:1})),[]);assert.deepEqual(progress(g,series(2,{lost:true})),[]);
 assert.equal(progress(g,series(3)).length,1);
 g.offers['house-N4']=['house-N4:NAT-08'];accept(g,'house-N4:NAT-08',ctx(r));
 assert.deepEqual(progress(g,series(4,{place:3})),[]);progress(g,series(5));assert.equal(g.active[0].count,1);assert.equal(progress(g,series(6)).length,1);
});
test('Distinct track types and the mixed Honors/Combat Goal',()=>{
 const r=initialRenown(),g=initialGoals();settleGoal(r,{seq:1,faction:'authority',renown:60,bonus:0});g.offers.authority=['authority:CRA-09','authority:CRA-11'];accept(g,'authority:CRA-09',ctx(r));
 progress(g,race(1,{type:'Oval'}));progress(g,race(2,{type:'Oval'}));progress(g,race(3,{type:'Circuit'}));assert.equal(g.active[0].types.length,2);
 assert.equal(progress(g,race(4,{type:'Long Rally'})).length,1);
});
test('Conditional Goals are never offered',()=>{
 const r=initialRenown();settleGoal(r,{seq:1,faction:'ring',renown:200,bonus:0});
 for(let c=0;c<30;c++)for(const f of F)for(const id of offersFor('c',c,r,f))assert.ok(enabled(GOALS[id]),id);
});
