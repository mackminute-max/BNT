import './support/levels-open.js';
// Chariot Fittings v1 (Stage 4a): R1 acceptance rows EQ01 to EQ12, EQ19 to EQ22 and the resolver.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';import {validateM6} from '../src/career/m6/schema.js';import {createM6,transactM6} from '../src/career/m6/current.js';import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {actionCommand} from '../src/management/model.js';import {renewHome} from '../src/career/m6/markets.js';import {refreshPresentationMetadata} from '../src/career/m6/presentation.js';
import {FITTINGS,FITTING_IDS,ENHANCEMENTS,ENHANCEMENT_IDS,LIVE_FITTINGS,COMPONENT_SLOTS,MODEL_CAPACITY,channelOf,effectText} from '../src/career/m6/fittings-catalog.js';
import {fittingOffers,chariotFit,chariotModel,installCheck,compareFit,resolveLoadout,loadoutOf,equipmentEffects,combineRace,entryBlock,saleValue,fittingView,fabricatePrice,FITTING_TUNE,fittingsAfterCommand} from '../src/career/m6/fittings.js';
import {previewAction,staffEffects} from '../src/career/m6/staff.js';
import {withStaff,masteryEffects,fitRatings} from '../src/arcade/mastery.js';
const owner={version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'};
const fresh=()=>createM6(fixture('veteran','fit-v1').store.state,owner);
const rich=(s=fresh())=>{s.career.treasury+=60000;s.m6.finance.credits+=60000;return validateM6(s);};
let n=0;const run=(s,type,payload)=>transactM6(s,makeE5Command(s,type,{...payload,confirmed:true},'cmd-'+(++n))).state;
const build=(s,id,times=1)=>{for(let i=0;i<times;i++)s=run(s,'m6.buildFacility',{facilityId:id});return s;};
const chariot=s=>Object.values(s.management.registries.chariots)[0].id;
// Give the stable a fitting directly (tests pin the definition; buying is tested separately).
function give(s,def,paid=FITTINGS[def].price){const f=s.m6.fittings,id='fit-'+(++f.seq);f.items[id]={def,chariot:null,enh:null,paid,src:'market'};validateM6(s);return id;}
const install=(s,itemId,chariotId=chariot(s))=>run(s,'m6.fittingInstall',{itemId,chariotId});
const hire=s=>{const o=Object.values(s.management.registries.marketOffers).find(o=>o.category==='specialist'&&o.available);return transactM6(s,actionCommand(s,'market.acquire',{offerId:o.id,term:'standard'},'hire-'+(++n))).state;};
function staffWith(s,profession,quality,capabilities){s=hire(s);const id=Object.keys(s.m6.staff.people).at(-1);s.m6.staff.people[id].profile={profession,quality,expertise:'Test',capabilities:[...capabilities].sort()};s.management.registries.specialists[id].role=profession;return [validateM6(s),id];}
const act=(s,specialistId,capabilityId,targetId=null,option=null)=>run(s,'m6.staffAct',{specialistId,capabilityId,targetId,option});

test('catalog: 54 fittings (30 components, 24 hardware) and 15 enhancements; unsupported hooks stay out (FIT-052, FIT-054)',()=>{
 assert.equal(FITTING_IDS.length,54);assert.equal(ENHANCEMENT_IDS.length,15);
 assert.equal(FITTING_IDS.filter(id=>FITTINGS[id].kind==='component').length,30);
 for(const slot of COMPONENT_SLOTS)assert.equal(FITTING_IDS.filter(id=>FITTINGS[id].slot===slot).length,3,slot);
 assert.deepEqual(FITTING_IDS.filter(id=>!FITTINGS[id].live),['FIT-052','FIT-054']);assert.ok(ENHANCEMENT_IDS.every(id=>ENHANCEMENTS[id].live));
 for(const id of LIVE_FITTINGS)for(const r of FITTINGS[id].effects){assert.ok(channelOf(r),id);assert.ok(effectText(r).length>4);}
 assert.equal(FITTINGS['FIT-003'].productionGold,277);assert.deepEqual(MODEL_CAPACITY,{speed:4,basic:6,combat:8});
});
test('new career: fitting state, no old name-only equipment offers, 3 Budget + 3 Standard fittings per renewal (EQ22: never an unsupported one)',()=>{
 const s=rich();assert.equal(s.m6.fittings.version,1);
 assert.ok(!Object.values(s.management.registries.marketOffers).some(o=>o.category==='equipment'));
 const o=fittingOffers(s);assert.equal(o.filter(x=>FITTINGS[x.def].tier==='Budget').length,3);assert.equal(o.filter(x=>FITTINGS[x.def].tier==='Standard').length,3);
 let t=structuredClone(s),premium=0;for(let i=0;i<40;i++){t=renewHome(t);const list=fittingOffers(t);premium+=list.some(x=>FITTINGS[x.def].tier==='Premium');for(const x of list)assert.ok(LIVE_FITTINGS.includes(x.def));}
 assert.ok(premium>0&&premium<40,String(premium));
 assert.deepEqual(fittingOffers(s),fittingOffers(structuredClone(s)));
});
test('buying: price paid, offer sold once, failed buy changes nothing (EQ09)',()=>{
 let s=rich();const o=fittingOffers(s)[0],gold=s.career.treasury;
 s=run(s,'m6.fittingBuy',{offerId:o.id});assert.equal(gold-s.career.treasury,o.price);const id=Object.keys(s.m6.fittings.items)[0];
 assert.equal(s.m6.fittings.items[id].paid,o.price);assert.ok(fittingOffers(s)[0].sold);
 const before=JSON.stringify(s);assert.throws(()=>run(s,'m6.fittingBuy',{offerId:o.id}),/Already sold/);assert.equal(JSON.stringify(s),before);
 const poor=structuredClone(s);poor.m6.finance.debits+=poor.career.treasury;poor.career.treasury=0;validateM6(poor);assert.throws(()=>run(poor,'m6.fittingBuy',{offerId:fittingOffers(s)[1].id}),/costs/);
});
test('EQ01/EQ02: stock chariot is legal with baseline values; install then remove restores it exactly, item stays owned',()=>{
 let s=rich();const c=chariot(s),stock=resolveLoadout(s,[]);assert.deepEqual(stock.race,{});
 const id=give(s,'FIT-003');s=install(s,id);assert.equal(chariotFit(s,c).components.wheels,id);
 assert.deepEqual(resolveLoadout(s,loadoutOf(s,c)).race,{top:0.06,accel:0.05,wearRate:-0.08});
 s=run(s,'m6.fittingRemove',{itemId:id});assert.deepEqual(resolveLoadout(s,loadoutOf(s,c)),stock);assert.equal(s.m6.fittings.items[id].chariot,null);
});
test('EQ03: a second upgrade in the same slot swaps atomically; nothing lost or duplicated',()=>{
 let s=rich();const a=give(s,'FIT-001'),b=give(s,'FIT-002');s=install(s,a);s=install(s,b);
 assert.equal(s.m6.fittings.items[a].chariot,null);assert.equal(s.m6.fittings.items[b].chariot,chariot(s));assert.equal(Object.keys(s.m6.fittings.items).length,2);
});
test('EQ04/EQ05: capacity overflow and mount conflicts are rejected with no change; ram replaces the bumper (one front guard)',()=>{
 let s=rich();const c=chariot(s);assert.equal(chariotModel(s.management.registries.chariots[c]),'basic');assert.equal(chariotFit(s,c).capacity,6);
 const blades=give(s,'FIT-038'),guards=give(s,'FIT-033'),studs=give(s,'FIT-045');s=install(s,blades);
 const before=JSON.stringify(s.m6.fittings);assert.throws(()=>install(s,guards),/Conflicts with Wheel Blades/);assert.throws(()=>install(s,studs),/Conflicts with Wheel Blades/);assert.equal(JSON.stringify(s.m6.fittings),before);
 const mantlet=give(s,'FIT-032'),struts=give(s,'FIT-042');s=install(s,mantlet);// 2 + 3 = 5 of 6
 assert.throws(()=>install(s,struts),/Needs 2 hardware capacity: 1 of 6 free/);
 s=run(s,'m6.fittingStock',{chariotId:c});const bumper=give(s,'FIT-034'),ram=give(s,'FIT-037');s=install(s,bumper);s=install(s,ram);
 assert.equal(s.m6.fittings.items[bumper].chariot,null);assert.equal(s.m6.fittings.items[ram].chariot,c);
});
test('EQ06: combat-only parts block an Honors Series with a clear reason; a mixed Series is allowed; nothing is removed',()=>{
 let s=rich();const c=chariot(s),ram=give(s,'FIT-037');s=install(s,ram);
 assert.match(entryBlock(s,c,['Pure','Pure','Pure']),/Combat-only fittings cannot race in an Honors Series: remove Ramming Head/);
 assert.equal(entryBlock(s,c,['Pure','Combat','Pure']),'');assert.equal(entryBlock(s,c,['Combat']),'');
 assert.equal(s.m6.fittings.items[ram].chariot,c);
});
test('EQ07: a fitting is on one chariot at most; installing on another moves it explicitly; a new chariot carries nothing',()=>{
 let s=rich();const offer=Object.values(s.management.registries.marketOffers).find(o=>o.category==='chariot'&&o.available);
 s=build(s,'workshop',5);
 s=transactM6(s,actionCommand(s,'market.acquire',{offerId:offer.id,term:null},'buy-'+(++n))).state;
 const [c1,c2]=Object.keys(s.management.registries.chariots),id=give(s,'FIT-028');s=install(s,id,c1);
 assert.deepEqual(chariotFit(s,c2).hardware,[]);assert.equal(chariotFit(s,c2).components.controls,null);
 s=install(s,id,c2);assert.equal(chariotFit(s,c1).components.controls,null);assert.equal(chariotFit(s,c2).components.controls,id);
});
test('EQ08: save and reload keeps instances, enhancements and installation',()=>{
 let s=rich();const id=give(s,'FIT-014');s.m6.fittings.items[id].enh='ENH-005';s=install(s,id);
 const back=validateM6(JSON.parse(JSON.stringify(s)));assert.deepEqual(back.m6.fittings,s.m6.fittings);
 const bad=structuredClone(s);bad.m6.fittings.items[id].enh='ENH-006';assert.throws(()=>validateM6(bad),/enhancement/);
});
test('EQ11: no installing, removing, buying or selling during a Series',()=>{
 const s=rich(),id=give(s,'FIT-001');s.championshipFoundation.activeId='x';
 assert.match(installCheck(s,id,chariot(s)).block,/between Series/);
});
test('EQ20/sale: 50% of the lower of paid and base price; installed or reserved items cannot be sold',()=>{
 let s=rich();const a=give(s,'FIT-003',300),b=give(s,'FIT-001',100);assert.equal(saleValue(s,a),150);assert.equal(saleValue(s,b),50);
 s=install(s,b);assert.throws(()=>run(s,'m6.fittingSell',{itemId:b}),/Remove it/);
 const gold=s.career.treasury;s=run(s,'m6.fittingSell',{itemId:a});assert.equal(s.career.treasury-gold,150);assert.ok(!s.m6.fittings.items[a]);
 assert.equal(FITTING_TUNE.salePct,50);
});
test('EQ21: a destroyed chariot loses its fittings; store items are untouched',()=>{
 let s=rich();const c=chariot(s),on=give(s,'FIT-001'),store=give(s,'FIT-004');s=install(s,on);
 s.management.registries.chariots[c].status='Destroyed';s.management.registries.chariots[c].integrity=0;
 fittingsAfterCommand(s);validateM6(s);assert.ok(!s.m6.fittings.items[on]);assert.equal(s.m6.fittings.items[store].chariot,null);
 assert.ok(s.m6.fittings.log.some(l=>/lost with/.test(l)));
});
test('resolver: equipment sums per parameter, drawbacks after the cap, staff and equipment multiply, caps reported',()=>{
 const e={sum:{top:0.1,accel:-0.03,grip:0.12},pts:{absorb:10}};
 const {race,capped}=combineRace(e,{top:0.1,grip:0.05});
 assert.equal(race.top,0.15);assert.ok(capped.includes('top'));assert.equal(race.accel,-0.03);assert.equal(race.grip,+(1.05*1.12-1).toFixed(4));assert.equal(race.absorb,10);
 let s=rich();const a=give(s,'FIT-001'),b=give(s,'FIT-011'),c=give(s,'FIT-018');s=install(s,a);s=install(s,b);s=install(s,c);
 const eq=equipmentEffects(s,loadoutOf(s,chariot(s)));assert.equal(+eq.sum.accel.toFixed(4),0.16);assert.equal(+eq.sum.wear.toFixed(4),-0.08);
 assert.equal(resolveLoadout(s,loadoutOf(s,chariot(s))).race.accel,0.15);
 const cmp=compareFit(s,chariot(s));assert.deepEqual(cmp.stock.race,{});assert.ok(cmp.current.lines.some(l=>/Acceleration: \+15% \(capped\)/.test(l)));
});
test('Fitting Optimization scales only beneficial parts (strongest staff amplifier)',()=>{
 let s=build(rich(),'workshop');let id;[s,id]=staffWith(s,'Chariot Engineer','Premium',['ENG-P08']);s=run(s,'m6.staffAssign',{specialistId:id,facilityId:'workshop'});
 const it=give(s,'FIT-001');s=install(s,it);const eq=equipmentEffects(s,loadoutOf(s,chariot(s)));
 assert.equal(+eq.sum.accel.toFixed(4),+(0.04*1.08).toFixed(4));assert.equal(+eq.sum.wear.toFixed(4),-0.03);
});
test('Chariot Engineer fabricates in the Workshop for its producer rows only, at 75% price, WC and Gold once (EQ09/EQ10)',()=>{
 let s=build(rich(),'workshop');let id;[s,id]=staffWith(s,'Chariot Engineer','Budget',['ENG-A01','ENG-P10']);
 assert.match(previewAction(s,{specialistId:id,capabilityId:'ENG-A01',option:'FIT-001'}).block,/post in the Workshop/);
 s=run(s,'m6.staffAssign',{specialistId:id,facilityId:'workshop'});
 assert.match(previewAction(s,{specialistId:id,capabilityId:'ENG-A01',option:'FIT-002'}).block,/can make/);
 assert.match(previewAction(s,{specialistId:id,capabilityId:'ENG-A01',option:'FIT-039'}).block,/can make/);
 const gold=s.career.treasury;s=act(s,id,'ENG-A01',null,'FIT-001');assert.equal(gold-s.career.treasury,75);assert.equal(fabricatePrice(s,'FIT-001'),75);
 const made=Object.values(s.m6.fittings.items);assert.equal(made.length,1);assert.equal(made[0].src,'made');assert.equal(made[0].paid,75);
});
test('Enchanter: Chamber needed; a rune applies once; removal keeps the item; transfer reserves both and moves once (EQ19)',()=>{
 let s=build(rich(),'workshop',3);s=build(s,'chamber',3);let id;[s,id]=staffWith(s,'Enchanter','Premium',['ENC-A01','ENC-A07','ENC-A08']);
 s=run(s,'m6.staffAssign',{specialistId:id,facilityId:'chamber'});
 const body=give(s,'FIT-014'),plate=give(s,'FIT-031'),wheels=give(s,'FIT-001');
 assert.match(previewAction(s,{specialistId:id,capabilityId:'ENC-A01',targetId:wheels,option:'ENH-005'}).block,/does not fit/);
 s=act(s,id,'ENC-A01',body,'ENH-005');assert.equal(s.m6.fittings.items[body].enh,'ENH-005');
 assert.match(previewAction(s,{specialistId:id,capabilityId:'ENC-A01',targetId:body,option:'ENH-005'}).block,/already has/);
 s=run(s,'m6.advanceCycle',{});
 s=act(s,id,'ENC-A08',body,plate);assert.equal(s.m6.fittings.items[body].enh,'ENH-005');assert.equal(s.m6.fittings.items[plate].enh,null);
 assert.throws(()=>run(s,'m6.fittingSell',{itemId:plate}),/Specialist is working/);assert.throws(()=>install(s,body),/Specialist is working/);
 s=run(s,'m6.advanceCycle',{});assert.equal(s.m6.fittings.items[body].enh,null);assert.equal(s.m6.fittings.items[plate].enh,'ENH-005');
 s=act(s,id,'ENC-A07',plate);assert.equal(s.m6.fittings.items[plate].enh,null);assert.ok(s.m6.fittings.items[plate]);
 assert.ok(fittingView(s,plate).effects.length>=1);
});
test('race channel: Series entry freezes fittings with staff into x.m6.staff; arcade reads signed values and fitting hooks',()=>{
 let s=rich();const id=give(s,'FIT-027');s=install(s,id);
 const d=s.e5.board[0],a=Object.values(s.management.registries.assignments)[0];
 s=transactM6(s,makeE5Command(s,'e5.register',{templateId:d.id,instanceId:'x',selection:{assignmentId:a.id,driverId:a.driverId,beastIds:a.beastIds,chariotId:a.chariotId}},'reg-'+(++n))).state;
 const x=s.championshipFoundation.instances[s.championshipFoundation.activeId];
 assert.deepEqual(x.m6.staff.fittings,['FIT-027']);assert.equal(x.m6.staff.race.disrupt,0.15);assert.equal(x.m6.staff.race.stability,0.08);assert.equal(x.m6.staff.race.wearRate,-0.04);
 const m=withStaff(masteryEffects(null),x.m6.staff.race);assert.equal(m.fit.disrupt,0.15);assert.equal(m.fit.wearRate,-0.04);
 const ru=fitRatings({chariot:{stability:50,protection:60}},m.fit);assert.equal(ru.chariot.stability,54);assert.equal(ru.chariot.protection,60);
 const slow=withStaff(masteryEffects(null),{top:-0.03});assert.ok(Math.abs(slow.top-0.97)<1e-9);
 assert.throws(()=>run(s,'m6.fittingRemove',{itemId:id}),/between Series/);
});
