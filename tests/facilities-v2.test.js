import './support/levels-open.js';
// Facilities v2 (Stage 2a): doc 16 acceptance rows that the first wave covers.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';import {validateM6} from '../src/career/m6/schema.js';import {createM6,transactM6} from '../src/career/m6/current.js';import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {renewHome} from '../src/career/m6/markets.js';import {refreshPresentationMetadata} from '../src/career/m6/presentation.js';import {advanceCycle} from '../src/career/stable/career.js';
import {FACILITIES,FACILITY_IDS,ALL_FACILITY_IDS,IMPROVEMENTS,IMPROVEMENT_IDS,maxLevel,facilityCapacity,assignmentSlots,upkeepFor,facilityUpkeep,facilitiesAfterSeries,careDiscount,repairDiscount,survivalBonus,seriesSnapshot,operationalLevels,improvementBlock,hallWeights,bunkHouse,ROOMS} from '../src/career/m6/facilities.js';
import {actionCommand} from '../src/management/model.js';import {buildFacility} from '../src/career/m6/facilities.js';
const owner={version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'};
const fresh=()=>createM6(fixture('veteran','facility-v2').store.state,owner);
const rich=(s=fresh())=>{s.career.treasury+=40000;s.m6.finance.credits+=40000;return validateM6(s);};
let n=0;const run=(s,type,payload)=>transactM6(s,makeE5Command(s,type,{...payload,confirmed:true},'cmd-'+(++n))).state;
const build=(s,id,times=1)=>{for(let i=0;i<times;i++)s=run(s,'m6.buildFacility',{facilityId:id});return s;};
const caps=s=>Object.values(s.management.registries.properties)[0].capacities;
const pay=(s,gold)=>{const d=s.career.treasury-gold;s.career.treasury=gold;s.m6.finance.debits+=d;};
const settle=(s,before)=>{s.m6.finance.debits+=before-s.career.treasury;validateM6(s);};

test('catalog: 8 facilities at 5/5/5/4/3/5/3/3 levels; 7 live (Chamber since Stage 4); 27 improvements, all live but the Lab ones',()=>{
 assert.deepEqual(ALL_FACILITY_IDS.map(maxLevel),[5,5,5,4,3,5,3,3]);
 assert.deepEqual(FACILITY_IDS,['bunkhouse','barn','workshop','yard','infirmary','hall','chamber']);
 assert.equal(ALL_FACILITY_IDS.reduce((t,id)=>t+FACILITIES[id].levels.reduce((a,l)=>a+l.cost,0),0),31850);
 assert.equal(IMPROVEMENT_IDS.length,27);
 assert.deepEqual(IMPROVEMENT_IDS.filter(k=>!IMPROVEMENTS[k].live),['IMP22','IMP23','IMP24']);
 assert.equal(IMPROVEMENTS.IMP13.live,true);
});
test('new career starts with v2 facilities and 1 Specialist room; validates',()=>{const s=fresh();assert.equal(s.m6.facilities.version,2);assert.equal(caps(s).specialists,ROOMS[0]);assert.equal(bunkHouse(s).rooms,1);});
test('L0 core building purchase: correct Gold, L1 benefits, no duplicate capacity, no automatic care',()=>{
 let s=rich();const gold=s.career.treasury,c0={...caps(s)},b=Object.values(s.management.registries.beasts)[0];b.fatigue=40;
 s=build(s,'barn');const b2=s.management.registries.beasts[b.id];
 assert.equal(s.career.treasury,gold-300);assert.equal(caps(s).beasts,c0.beasts+2);assert.equal(b2.fatigue,40);assert.equal(assignmentSlots(s,'barn'),1);
 s=build(s,'bunkhouse');assert.equal(caps(s).drivers,c0.drivers+1);assert.equal(caps(s).specialists,3);
});
test('upgrade L2 Workshop to L3 charges only that level; upkeep replaced, not summed',()=>{
 let s=build(rich(),'workshop',2);const gold=s.career.treasury;assert.equal(facilityUpkeep(s,'workshop'),20);
 s=build(s,'workshop');assert.equal(gold-s.career.treasury,800);assert.equal(facilityUpkeep(s,'workshop'),25);assert.equal(assignmentSlots(s,'workshop'),2);
 s=build(s,'workshop',2);assert.equal(caps(s).chariots,2);assert.throws(()=>build(s,'workshop'),/top level/);
});
test('Lab stays in the data but cannot be built; the Chamber needs Workshop level 3 (Stage 4)',()=>{let s=rich();assert.throws(()=>build(s,'lab'),/later update/);assert.throws(()=>build(s,'chamber'),/Workshop level 3/);s=build(s,'workshop',3);s=build(s,'chamber');assert.equal(s.m6.facilities.levels.chamber,1);});
test('improvements: unique, level-gated, legacy-free; buying twice is rejected with no change',()=>{
 let s=rich();assert.match(improvementBlock(s,'IMP05'),/Barn level 1/);s=build(s,'barn');
 const beasts=caps(s).beasts;s=run(s,'m6.buildImprovement',{improvementId:'IMP05'});assert.equal(caps(s).beasts,beasts+2);
 const gold=s.career.treasury;assert.throws(()=>run(s,'m6.buildImprovement',{improvementId:'IMP05'}),/Already installed/);assert.equal(s.career.treasury,gold);assert.equal(caps(s).beasts,beasts+2);
 assert.match(improvementBlock(s,'IMP07'),/Master Builder/);assert.match(improvementBlock(s,'IMP13'),/Training Yard level 1/);
 assert.equal(facilityUpkeep(s,'barn'),15);
});
test('old one-time purchases are retired for new careers',()=>{const s=rich();const property=Object.keys(s.management.registries.properties)[0];assert.throws(()=>transactM6(s,actionCommand(s,'facility.purchase',{propertyId:property,upgradeId:'staff-quarters'},'legacy-sq')),/Replaced by facility improvements/);});
test('active Series mutation is rejected',()=>{const s=rich();s.championshipFoundation.activeId='x';assert.throws(()=>buildFacility(s,{facilityId:'barn'}),/between Series/);});
test('closure: one invoice per facility, care once per closure, save/reload repeats nothing',()=>{
 const s=build(rich(),'barn',3);s.m6.facilities.levels;const r=s.management.registries,b=Object.values(r.beasts)[0];b.fatigue=60;b.injury='Minor';const gold=s.career.treasury;
 facilitiesAfterSeries(s,null,{sequence:7,name:'Cup',starts:0});
 assert.equal(gold-s.career.treasury,25);assert.equal(b.fatigue,25);assert.equal(b.injury,'Healthy');settle(s,gold);
 const again=structuredClone(s),g2=again.career.treasury;facilitiesAfterSeries(again,null,{sequence:7,name:'Cup',starts:0});assert.equal(again.career.treasury,g2);assert.equal(again.management.registries.beasts[b.id].fatigue,25);
});
test('Critical injury is never cured by natural recovery',()=>{const s=build(rich(),'barn',5);const b=Object.values(s.management.registries.beasts)[0];b.injury='Critical';facilitiesAfterSeries(s,null,{sequence:1,name:'Cup',starts:0});assert.equal(b.injury,'Critical');});
test('unpaid facility: suspended, no care, capacity kept; recommission once restores future service',()=>{
 let s=build(build(rich(),'barn',2),'workshop',3);const c={...caps(s)},b=Object.values(s.management.registries.beasts)[0];b.fatigue=60;
 pay(s,22);validateM6(s);facilitiesAfterSeries(s,null,{sequence:3,name:'Cup',starts:0});
 // Bunk/barn order: Barn (20) paid, Workshop (25) unpaid with 2 Gold left.
 assert.equal(b.fatigue,32);assert.equal(s.m6.facilities.owed.workshop,25);assert.equal(s.career.treasury,2);assert.deepEqual(caps(s),c);
 assert.equal(operationalLevels(s).workshop,0);assert.equal(repairDiscount(seriesSnapshot(s)),0);
 s.m6.finance.debits+=20;validateM6(s);assert.throws(()=>build(s,'workshop'),/suspended/);
 s.career.treasury+=1000;s.m6.finance.credits+=1000;validateM6(s);const gold=s.career.treasury;
 s=run(s,'m6.recommissionFacility',{facilityId:'workshop'});assert.equal(gold-s.career.treasury,25);assert.equal(repairDiscount(seriesSnapshot(s)),20);
 assert.throws(()=>run(s,'m6.recommissionFacility',{facilityId:'workshop'}),/not suspended/);
});
test('a later paid closure restores a suspended facility and gives that closure\'s care',()=>{const s=build(rich(),'barn');pay(s,0);validateM6(s);facilitiesAfterSeries(s,null,{sequence:1,name:'A',starts:0});assert(s.m6.facilities.owed.barn);s.career.treasury=500;s.m6.finance.credits+=500;validateM6(s);const b=Object.values(s.management.registries.beasts)[0];b.fatigue=50;facilitiesAfterSeries(s,null,{sequence:2,name:'B',starts:0});assert.equal(s.m6.facilities.owed.barn,undefined);assert.equal(b.fatigue,30);});
test('Cycle advance gives no facility care or upkeep',()=>{const s=build(rich(),'barn',3);const b=Object.values(s.management.registries.beasts)[0];b.fatigue=90;const gold=s.career.treasury,wages=advanceCycle(s).wages;assert.equal(gold-s.career.treasury,wages);assert(b.fatigue>=90-30);assert.equal(s.m6.facilities.closure,null);});
test('Training Yard: only the raced Turnout grows, capped at 100; Conditioning Course rests them',()=>{
 let s=build(rich(),'yard',3);s=run(s,'m6.buildImprovement',{improvementId:'IMP15'});const r=s.management.registries,[d,d2]=Object.values(r.personnel),[b]=Object.values(r.beasts);
 const sum=a=>Object.values(a.attributes).reduce((x,v)=>x+v,0),before=[sum(d),sum(d2),sum(b)];d.fatigue=30;
 facilitiesAfterSeries(s,{entrants:[{player:true,assetIds:{driver:d.id,beasts:[b.id]}}]},{sequence:1,name:'Cup',starts:2});
 assert.equal(sum(d),before[0]+1);assert.equal(sum(b),before[2]+1);if(d2)assert.equal(sum(d2),before[1]);assert.equal(d.fatigue,25);
 for(const k of Object.keys(d.attributes)){d.training[k]=100;}const flat=sum(d);facilitiesAfterSeries(s,{entrants:[{player:true,assetIds:{driver:d.id,beasts:[]}}]},{sequence:2,name:'Cup',starts:2});assert.equal(sum(d),flat);
});
test('Infirmary: survival and treatment discount frozen at entry; Treatment Ward +5 up to 35',()=>{
 let s=build(rich(),'infirmary',3);assert.equal(survivalBonus(seriesSnapshot(s)),50);assert.equal(careDiscount(seriesSnapshot(s)),30);
 s=run(s,'m6.buildImprovement',{improvementId:'IMP16'});assert.equal(careDiscount(seriesSnapshot(s)),35);
 const s1=build(rich(),'infirmary');const t=run(s1,'m6.buildImprovement',{improvementId:'IMP16'});assert.equal(careDiscount(seriesSnapshot(t)),15);
});
test('Recruitment Hall: extra offers only at the next renewal, from the snapshot; weights favour higher grades',()=>{
 let s=build(rich(),'hall',2);const count=()=>Object.values(s.management.registries.marketOffers).filter(o=>s.m6.identities[o.id]?.m6Purpose==='hall').length;
 assert.equal(count(),0);s=run(s,'m6.buildImprovement',{improvementId:'IMP20'});
 renewHome(s);refreshPresentationMetadata(s);validateM6(s);assert.equal(count(),1+2);
 s=build(s,'hall');validateM6(s);assert.equal(count(),3);
 const w=hallWeights(4,{quality:25,exceptional:10}),base=hallWeights(4,{quality:0,exceptional:0});assert.deepEqual(base,[1,1,1,1,1]);assert(w[4]>w[1]&&w[1]>w[0]);
});
test('upkeep: level upkeep plus improvements, Builders discounts apply once per facility',()=>{let s=build(rich(),'bunkhouse',3);s=run(s,'m6.buildImprovement',{improvementId:'IMP04'});assert.equal(upkeepFor(s),40);assert.equal(facilityCapacity(s).specialists,7);});
