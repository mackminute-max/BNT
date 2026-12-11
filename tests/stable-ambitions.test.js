import './support/levels-open.js';
// Step 2 phase 1: Cycle clock, manual Advance Cycle and the Long/Short Term Goals (Game Flow Bible v1.0 sections 7-8).
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {validateM6} from '../src/career/m6/schema.js';
import {createM6,transactM6} from '../src/career/m6/current.js';
import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {initialAmbitions,acceptAmbition,dropAmbition,ambitionEvent,availability,AMBITIONS,REWARDS} from '../src/career/stable/ambitions.js';
import {stableAfterSeries,advanceCycleCheck,cycleSalaries} from '../src/career/stable/career.js';

const f=fixture('veteran','stable-ambitions');
const initial=()=>validateM6(createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'}));
let n=0;const run=(s,type,payload={})=>transactM6(s,makeE5Command(s,type,{...payload,confirmed:true},'sa'+(n++))).state;

test('Catalog: the 15 approved Goals, 5 Long Term and 10 Short Term',()=>{
 assert.equal(AMBITIONS.length,15);assert.equal(AMBITIONS.filter(a=>a.slot==='long').length,5);
 assert.deepEqual(AMBITIONS.map(a=>a.id).slice(0,2),['LT-001','LT-002']);
});
test('One Long and one Short slot; browsing never replaces; between Series only',()=>{
 const a=initialAmbitions();acceptAmbition(a,'ST-002');
 assert.match(availability(a,'ST-001').reason,/slot is in use/);assert.ok(availability(a,'LT-001').ok);
 assert.match(availability(a,'LT-001',{inSeries:true}).reason,/between Series/);
 assert.match(availability(a,'ST-003').reason,/later update/);
 assert.throws(()=>dropAmbition(a,'ST-002',{inSeries:true}),/between/);dropAmbition(a,'ST-002');assert.equal(a.short,null);
});
test('Events count once each; rewards paid; Short Term can repeat, Long Term cannot',()=>{
 const a=initialAmbitions();acceptAmbition(a,'ST-002');acceptAmbition(a,'LT-002');
 assert.deepEqual(ambitionEvent(a,{kind:'race',finished:true,place:2,type:'Oval'}),[]);
 const done=ambitionEvent(a,{kind:'race',finished:true,place:1,type:'Short Oval Oval'});
 assert.deepEqual(done.map(d=>[d.id,d.gold,d.mp]),[['ST-002',REWARDS.short.gold,REWARDS.short.mp]]);
 assert.equal(a.long.have,1);ambitionEvent(a,{kind:'race',finished:true,place:1,type:'Grand Oval'});assert.equal(a.long.have,1,'same kind twice');
 ambitionEvent(a,{kind:'race',finished:true,place:1,type:'Circuit'});
 assert.equal(ambitionEvent(a,{kind:'race',finished:true,place:1,type:'Medium Rally'})[0].id,'LT-002');
 assert.ok(availability(a,'ST-002').ok);assert.match(availability(a,'LT-002').reason,/Already/);
});
test('From Prospect to Champion needs three trainings with one recruited driver, then a Series win with them',()=>{
 const a=initialAmbitions();acceptAmbition(a,'LT-005');
 for(let i=0;i<3;i++)ambitionEvent(a,{kind:'training',driverId:'d1',recruited:true});
 assert.deepEqual(ambitionEvent(a,{kind:'series',won:true,driverId:'d2'}),[]);
 assert.equal(ambitionEvent(a,{kind:'series',won:true,driverId:'d1'})[0].id,'LT-005');
});
test('Career: Goals accepted by command; Series close pays Gold and Mastery Points',()=>{
 let s=initial();assert.equal(s.m6.stable.cycle,0);
 s=run(s,'m6.ambitionAccept',{goalId:'ST-001'});assert.equal(s.m6.stable.ambitions.short.id,'ST-001');
 const g=s.career.treasury,mp=s.m6.mastery.earned;
 const x={playerId:'p',entrants:[{player:true,assetIds:{driver:'d'}}],offer:{value:{schedule:[{format:'Combat',course:{kind:'Oval',name:'Hearthvale'}}]}},raceResults:[{rows:[{id:'p',started:true,status:'Finished',place:3}]}],m6:{nationId:'N1'}};
 const notes=stableAfterSeries(s,x,{starts:1,won:false,nationId:'N1'});
 assert.equal(notes.length,1);assert.equal(s.career.treasury,g+REWARDS.short.gold);assert.equal(s.m6.mastery.earned,mp+REWARDS.short.mp);
 assert.deepEqual(s.m6.stable.tracks,['N1:Hearthvale']);s.m6.finance.credits+=REWARDS.short.gold;validateM6(s);   // inside a transaction the close books this credit
});
test('Advance Cycle: refused during a Series, pays salaries, eases injuries, keeps the save valid',()=>{
 let s=initial();const wages=Math.ceil(cycleSalaries(s));assert.ok(wages>0);
 const d=Object.values(s.management.registries.personnel)[0];d.injury='Minor';
 const g=s.career.treasury;s=run(s,'m6.advanceCycle');
 assert.equal(s.m6.stable.cycle,1);assert.ok(s.career.treasury<=g-wages);
 assert.equal(s.management.registries.personnel[d.id].injury,'Healthy');
 const busy=structuredClone(s);busy.championshipFoundation.activeId='x';assert.match(advanceCycleCheck(busy).reason,/Series is under way/);
 const poor=structuredClone(s);poor.career.treasury=0;assert.match(advanceCycleCheck(poor).reason,/Salaries/);
 validateM6(s);
});
test('Back in the Saddle completes when an injury is healed by Advance Cycle',()=>{
 let s=initial();s=run(s,'m6.ambitionAccept',{goalId:'ST-006'});
 const d=Object.values(s.management.registries.personnel)[0];
 s=structuredClone(s);s.management.registries.personnel[d.id].injury='Minor';
 const mp=s.m6.mastery.earned;s=run(s,'m6.advanceCycle');
 assert.equal(s.m6.stable.ambitions.short,null);assert.equal(s.m6.mastery.earned,mp);// Renown Levels: Short Term Goals pay Gold only
});
test('Gold journal records each command that moves Gold, with the Cycle',()=>{
 let s=initial();s=run(s,'m6.advanceCycle');const j=s.m6.stable.journal.at(-1);
 assert.equal(j.t,'m6.advanceCycle');assert.ok(j.d<0);assert.equal(j.b,s.career.treasury);assert.equal(j.c,1);
});
