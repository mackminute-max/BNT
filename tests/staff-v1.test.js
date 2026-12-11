import './support/levels-open.js';
// Staff and Specialists v1 (Stage 3a): R1 runtime acceptance rows the first wave covers.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';import {validateM6} from '../src/career/m6/schema.js';import {createM6,transactM6} from '../src/career/m6/current.js';import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {actionCommand} from '../src/management/model.js';import {refreshPresentationMetadata} from '../src/career/m6/presentation.js';import {renewHome} from '../src/career/m6/markets.js';import {advanceCycle} from '../src/career/stable/career.js';
import {CAPABILITIES,CAPABILITY_IDS,PROFESSIONS,WAVE,QUALITIES,capabilitiesOf,capabilityText} from '../src/career/m6/staff-catalog.js';
import {generateProfile,staffEffects,freezeStaff,previewAction,staffView,wcLeft,trainingRoom,staffAfterSeries,staffCut,staffOffers,RACE_CAPS,maxWC} from '../src/career/m6/staff.js';
import {facilityUpkeep,improvementPrice,facilityCapacity,hallBonus} from '../src/career/m6/facilities.js';
import {withStaff,masteryEffects} from '../src/arcade/mastery.js';
const owner={version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'};
const fresh=()=>createM6(fixture('veteran','staff-v1').store.state,owner);
const rich=(s=fresh())=>{s.career.treasury+=60000;s.m6.finance.credits+=60000;return validateM6(s);};
let n=0;const run=(s,type,payload)=>transactM6(s,makeE5Command(s,type,{...payload,confirmed:true},'cmd-'+(++n))).state;
const act=(s,specialistId,capabilityId,targetId=null,option=null)=>run(s,'m6.staffAct',{specialistId,capabilityId,targetId,option});
const build=(s,id,times=1)=>{for(let i=0;i<times;i++)s=run(s,'m6.buildFacility',{facilityId:id});return s;};
const hire=s=>{const o=Object.values(s.management.registries.marketOffers).find(o=>o.category==='specialist'&&o.available);return transactM6(s,actionCommand(s,'market.acquire',{offerId:o.id,term:'standard'},'hire-'+(++n))).state;};
// Hire one Specialist and give them a chosen profile (tests pin the profile; generation is tested separately).
function staffWith(s,profession,quality,capabilities){s=hire(s);const id=Object.keys(s.m6.staff.people).at(-1);s.m6.staff.people[id].profile={profession,quality,expertise:'Test',capabilities:[...capabilities].sort()};s.management.registries.specialists[id].role=profession;return [validateM6(s),id];}
const turnoutId=s=>Object.keys(s.management.registries.assignments)[0];
const firstBeast=s=>Object.values(s.management.registries.beasts)[0];
const firstChariot=s=>Object.values(s.management.registries.chariots)[0];

test('catalog: 25 professions, 19 working (15 at Stage 3, Chariot Engineer, Weaponsmith, Enchanter and Mage at Stage 4) with working rows only, every row has text',()=>{
 assert.equal(PROFESSIONS.length,25);assert.equal(WAVE.length,19);assert.ok(!WAVE.includes('Scout')&&!WAVE.includes('Alchemist'));
 assert.ok(CAPABILITY_IDS.length>=140);for(const p of WAVE){assert.ok(capabilitiesOf(p).some(c=>c.min==='Budget'&&c.hook!=='wc'),p);}
 for(const id of CAPABILITY_IDS){const c=CAPABILITIES[id];for(const q of QUALITIES)if(c.v[QUALITIES.indexOf(q)]!==null)assert.ok(capabilityText(c,q).length>3,id);}
});
test('generation: 10,000 offers per quality give no empty profiles, counts near 45/35/15/5, every first-wave profession',()=>{
 for(const q of QUALITIES){const count=[0,0,0,0,0],prof=new Set();for(let i=0;i<10000;i++){const p=generateProfile('seed-'+q+i,q);count[p.capabilities.length]++;prof.add(p.profession);assert.ok(p.capabilities.length>=1&&p.capabilities.length<=4);assert.ok(p.capabilities.some(k=>CAPABILITIES[k].hook!=='wc'));assert.ok(p.capabilities.every(k=>CAPABILITIES[k].profession===p.profession&&CAPABILITIES[k].v[QUALITIES.indexOf(q)]!==null));}
  assert.equal(count[0],0);assert.equal(prof.size,19);assert.ok(count[1]>3800&&count[1]<5200,String(count));assert.ok(count[4]<800,String(count));}
 assert.deepEqual(generateProfile('same','Standard'),generateProfile('same','Standard'));
});
test('new career: 3 Specialist offers with first-wave professions; signing keeps the profile shown on the offer',()=>{
 let s=rich();const offers=Object.values(s.management.registries.marketOffers).filter(o=>o.category==='specialist');
 assert.equal(offers.length,3);for(const o of offers)assert.ok(WAVE.includes(o.template.role));
 s=hire(s);const id=Object.keys(s.m6.staff.people)[0],v=staffView(s,id),rec=s.management.registries.specialists[id];
 assert.equal(v.profession,rec.role);assert.equal(v.quality,rec.economics.tier);assert.ok(v.capabilities.length>=1);
 const again=renewHome(structuredClone(s));refreshPresentationMetadata(again);validateM6(again);assert.deepEqual(again.m6.staff.people[id].profile,s.m6.staff.people[id].profile);
});
test('Facility-Based staff need a post in their workplace; slots are respected; unassign frees the post',()=>{
 let s=rich();let id;[s,id]=staffWith(s,'Mechanic','Budget',['MEC-A01','MEC-P01']);
 assert.match(staffView(s,id).capabilities[0].block,/post in the Workshop/);
 assert.throws(()=>run(s,'m6.staffAssign',{specialistId:id,facilityId:'workshop'}),/Every staff post/);
 s=build(s,'workshop');assert.throws(()=>run(s,'m6.staffAssign',{specialistId:id,facilityId:'barn'}),/cannot take a post/);
 s=run(s,'m6.staffAssign',{specialistId:id,facilityId:'workshop'});assert.deepEqual(s.m6.facilities.assigned.workshop,[id]);assert.equal(staffView(s,id).capabilities[0].block,'');
 s=run(s,'m6.staffAssign',{specialistId:id,facilityId:''});assert.deepEqual(s.m6.facilities.assigned.workshop,[]);
});
test('directed service: WC per Cycle, no charge without benefit, refills next Cycle; amplifier applies',()=>{
 let s=build(rich(),'workshop');let id;[s,id]=staffWith(s,'Mechanic','Budget',['MEC-A01','MEC-P03']);s=run(s,'m6.staffAssign',{specialistId:id,facilityId:'workshop'});
 const c=firstChariot(s);c.wear=0;validateM6(s);assert.match(previewAction(s,{specialistId:id,capabilityId:'MEC-A01',targetId:c.id}).block,/Nothing to restore/);
 s.management.registries.chariots[c.id].wear=60;validateM6(s);
 assert.equal(maxWC(s.m6.staff.people[id].profile),2);s=act(s,id,'MEC-A01',c.id);assert.equal(s.management.registries.chariots[c.id].wear,60-22);// 20 x 1.10
 s=act(s,id,'MEC-A01',c.id);assert.equal(wcLeft(s,id),0);assert.match(previewAction(s,{specialistId:id,capabilityId:'MEC-A01',targetId:c.id}).block,/Work Capacity/);
 s=run(s,'m6.advanceCycle',{});assert.equal(wcLeft(s,id),2);
});
test('training budget: 3 per qualifying Cycle, then a race is needed; Practice Ring adds within the budget',()=>{
 let s=build(rich(),'yard');let id;[s,id]=staffWith(s,'Beast Trainer','Premium',['BTR-A01','BTR-A02']);s=run(s,'m6.staffAssign',{specialistId:id,facilityId:'yard'});
 const b=firstBeast(s);s.management.registries.beasts[b.id].attributes.speed=50;s.management.registries.beasts[b.id].economics.baseAttributes.speed=50;validateM6(s);
 s=act(s,id,'BTR-A01',b.id,'speed');assert.equal(s.management.registries.beasts[b.id].attributes.speed,53);assert.equal(trainingRoom(s,b.id),0);
 assert.match(previewAction(s,{specialistId:id,capabilityId:'BTR-A02',targetId:b.id,option:'power'}).block,/race again/);
 s.m6.staff.budget[b.id].race=-5;validateM6(s);// a race happened since
 assert.equal(trainingRoom(s,b.id),3);
});
test('medical: one injury step per asset per interval; projects go further and finish between Series',()=>{
 let s=build(rich(),'infirmary',2);let id;[s,id]=staffWith(s,'Beast Healer','Standard',['BHL-A01','BHL-A05']);s=run(s,'m6.staffAssign',{specialistId:id,facilityId:'infirmary'});
 const b=firstBeast(s);s.management.registries.beasts[b.id].injury='Minor';validateM6(s);
 s=act(s,id,'BHL-A01',b.id);assert.equal(s.management.registries.beasts[b.id].injury,'Healthy');
 s.management.registries.beasts[b.id].injury='Minor';validateM6(s);assert.match(previewAction(s,{specialistId:id,capabilityId:'BHL-A01',targetId:b.id}).block,/one injury step/);
 s.management.registries.beasts[b.id].injury='Major';validateM6(s);const gold=s.career.treasury;
 s=act(s,id,'BHL-A05',b.id);assert.equal(gold-s.career.treasury,50);assert.ok(s.m6.staff.people[id].project);assert.match(staffView(s,id).capabilities[0].block,/Busy/);
 s=run(s,'m6.advanceCycle',{});assert.ok(s.m6.staff.people[id].project);s.management.registries.beasts[b.id].injury='Major';validateM6(s);
 s=run(s,'m6.advanceCycle',{});assert.equal(s.management.registries.beasts[b.id].injury,'Healthy');assert.equal(s.m6.staff.people[id].project,null);
});
test('Master Builder project installs a builder improvement after its Cycles; speed-up once, never instant',()=>{
 let s=build(rich(),'barn',3);let b,w;[s,b]=staffWith(s,'Master Builder','Standard',['BLD-A07']);
 s=build(s,'bunkhouse');[s,w]=staffWith(s,'Stable Steward','Standard',['STW-A06']);
 const slots=facilityCapacity(s),gold=s.career.treasury;s=act(s,b,'BLD-A07',null,'IMP07');assert.equal(gold-s.career.treasury,improvementPrice(s,'IMP07'));
 assert.match(previewAction(s,{specialistId:b,capabilityId:'BLD-A07',option:'IMP07'}).block,/Busy/);
 s=act(s,w,'STW-A06',b);assert.equal(s.m6.staff.people[b].project.end-s.m6.staff.people[b].project.start,1);
 assert.match(previewAction(s,{specialistId:w,capabilityId:'STW-A06',targetId:b}).block,/already sped up|Work Capacity/);
 s=run(s,'m6.advanceCycle',{});assert.ok(s.m6.facilities.improvements.includes('IMP07'));assert.equal(s.m6.staff.people[b].project,null);
 const cancelled=act(build(s,'workshop',3),b,'BLD-A07',null,'IMP11');const back=run(cancelled,'m6.staffCancel',{specialistId:b});assert.ok(!back.m6.facilities.improvements.includes('IMP11'));assert.equal(back.m6.staff.people[b].project,null);
 void slots;
});
test('race channel: strongest passive per parameter, preparations multiply, R1 caps, frozen and used up at entry',()=>{
 let s=build(rich(),'barn');let a,b2,str;[s,a]=staffWith(s,'Beastmaster','Premium',['BMS-P03','BMS-P05']);s=run(s,'m6.staffAssign',{specialistId:a,facilityId:'barn'});
 s=build(s,'bunkhouse');[s,str]=staffWith(s,'Strategist','Premium',['STR-A03','STR-A01']);
 const t=turnoutId(s),ru=s.management.registries.assignments[t],turnout={driver:ru.driverId,chariot:ru.chariotId,beasts:[...ru.beastIds]};
 let e=staffEffects(s,turnout);assert.equal(e.race.drain,0.1);assert.equal(e.race.dealt,0.08);
 s=act(s,str,'STR-A03',t);e=staffEffects(s,turnout);assert.equal(e.race.drain,+(1.1*1.1-1).toFixed(4));
 s=act(s,str,'STR-A01',t);e=staffEffects(s,turnout);assert.equal(e.race.dealt,+(1.08*1.08-1).toFixed(4));
 assert.match(previewAction(s,{specialistId:str,capabilityId:'STR-A03',targetId:t}).block,/Replace|Work Capacity/);
 s.m6.staff.preps[0].params.drain=60;e=staffEffects(s,turnout);assert.equal(e.race.drain,RACE_CAPS.drain);
 const snap=freezeStaff(s,{driver:turnout.driver,chariot:turnout.chariot,beasts:turnout.beasts});assert.equal(snap.race.drain,0.25);assert.equal(s.m6.staff.preps.length,0);
 const m=withStaff(masteryEffects(null),snap.race);assert.equal(m.drain,0.75);assert.ok(m.active);
});
test('discounts: role 15% retired; strongest staff discount per category; voucher used once',()=>{
 let s=build(rich(),'bunkhouse');let id;[s,id]=staffWith(s,'Logistics Specialist','Standard',['LOG-P03','LOG-A02']);
 assert.equal(staffCut(s,['beast','market']),10);s=act(s,id,'LOG-A02');assert.equal(staffCut(s,['beast','market']),15);
 const o=Object.values(s.management.registries.marketOffers).find(o=>o.category==='beast'&&o.available);
 s=transactM6(s,actionCommand(s,'market.acquire',{offerId:o.id,term:null},'buy-'+(++n))).state;assert.equal(s.m6.staff.vouchers.beast,undefined);assert.equal(staffCut(s,['beast']),10);
});
test('upkeep, construction and recruitment hooks: Groundskeeper, Master Builder, Recruiter',()=>{
 let s=build(rich(),'barn',2);let g,m,r;const before=facilityUpkeep(s,'barn'),imp=improvementPrice(s,'IMP06');
 s=build(s,'bunkhouse',2);[s,g]=staffWith(s,'Groundskeeper','Premium',['GRD-P02']);[s,m]=staffWith(s,'Master Builder','Premium',['BLD-P03']);[s,r]=staffWith(s,'Recruiter','Premium',['REC-P03','REC-P01']);
 assert.equal(facilityUpkeep(s,'barn'),before-Math.floor(before*15/100));assert.equal(improvementPrice(s,'IMP06'),imp-Math.floor(imp*15/100));
 assert.deepEqual(staffOffers(s),{specialists:2,drivers:0,quality:15});assert.equal(hallBonus(s).specialists,2);
 s=renewHome(s);refreshPresentationMetadata(s);validateM6(s);assert.equal(Object.values(s.management.registries.marketOffers).filter(o=>o.category==='specialist').length,5);
});
test('Series close: staff recovery once for facilities in service; preparations and upkeep cuts expire',()=>{
 let s=build(rich(),'barn');let h;[s,h]=staffWith(s,'Beast Handler','Premium',['HND-P02','HND-A02']);s=run(s,'m6.staffAssign',{specialistId:h,facilityId:'barn'});
 const b=firstBeast(s);s.management.registries.beasts[b.id].fatigue=50;s.m6.staff.upkeepCuts.all=10;validateM6(s);
 staffAfterSeries(s,null,{sequence:1,name:'Cup',starts:0});assert.equal(s.management.registries.beasts[b.id].fatigue,35);assert.deepEqual(s.m6.staff.upkeepCuts,{});
});
test('legacy careers without staff state keep the old role discount and roles',()=>{
 const s=rich();delete s.m6.staff;assert.equal(staffCut(s,['beast']),0);
});
