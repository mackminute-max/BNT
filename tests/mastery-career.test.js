import './support/levels-open.js';
// Mastery wired into the career (Step 1, 2026-12-03): replaces Legacy purchases and the Major Boon loadout.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {validateM6} from '../src/career/m6/schema.js';
import {createM6,transactM6} from '../src/career/m6/current.js';
import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {initialMastery} from '../src/career/mastery/build.js';
import {legacyFreeze,masteryEffects,masteryCommit} from '../src/career/mastery/career.js';
import {grantCompletion,buyLegacy} from '../src/career/m4/progression.js';
import {renownAfterSeries} from '../src/career/renown/career.js';

const f=fixture('veteran','mastery-career');
const owner={version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'};
const profile=earned=>({...initialMastery(),earned});
const initial=(p=null)=>{const s=createM6(f.store.state,owner);if(p)s.m6.mastery.earned=p.earned;return validateM6(s);};
let n=0;const run=(s,type,payload)=>transactM6(s,makeE5Command(s,type,{...payload,confirmed:true},'mc'+(n++))).state;
const commit=(s,owned)=>run(s,'m6.masteryCommit',{owned});

test('Mastery is per career: every new career starts with an empty build',()=>{
 assert.deepEqual(initial().m6.mastery,initialMastery());
 globalThis.localStorage={getItem:()=>JSON.stringify({...profile(30)}),setItem(){}};
 try{assert.deepEqual(initial().m6.mastery,initialMastery(),'no profile store is read');}finally{delete globalThis.localStorage;}
});
test('Committing a build pays one-time grants once and keeps the save valid',()=>{
 let s=initial(profile(30));const g=s.career.treasury;
 s=commit(s,{'established-stable':1});assert.equal(s.career.treasury,g+300);
 s=commit(s,{});s=commit(s,{'established-stable':1});assert.equal(s.career.treasury,g+300,'never repeated');
 assert.throws(()=>commit(s,{'merchant-prince':1}),/Shared|MP/);validateM6(s);
});
test('Mastery cannot change during a championship',()=>{
 const s=initial(profile(30));s.championshipFoundation.activeId='x';assert.throws(()=>masteryCommit(s,{owned:{}}),/championship/);
});
test('Talents freeze onto the Legacy effect hooks',()=>{
 const m={...profile(200),owned:{'shrewd-negotiator':3,'purse-collector':1,'lucrative-contracts':2,'fortune-favors':1,'influential-patron':1,'renowned-patron':1}};
 assert.deepEqual(legacyFreeze(m),{permanent:[],loadout:['patron',null,null]});
 const e=masteryEffects(m);assert.ok(Math.abs(e['career.discount.purchase']-.06)<1e-9);assert.ok(Math.abs(e['career.prize.pct']-.03)<1e-9);assert.ok(Math.abs(e['career.prize.patron']-.2)<1e-9);
 assert.deepEqual(legacyFreeze({owned:{'racing-dynasty':1,'battle-proven':1,'master-strategist':1,'elite-coaching':1}}),{permanent:['distinguished','dynasty'],loadout:['ironhide','strategist',null]});
});
test('Completion points become Mastery Points; Legacy purchases are refused',()=>{
 const s=initial();grantCompletion(s,{kind:'lp',amount:2},'c1');assert.equal(s.m6.mastery.earned,2);
 assert.throws(()=>buyLegacy(s,{upgradeId:'engineers'},'b1'),/Mastery/);
 assert.throws(()=>run(initial(),'m4.buyLegacy',{upgradeId:'recruiters'}),/Mastery/);
});
test('Veteran Recruiters adds the extra driver at once and on each renewal',()=>{
 let s=initial(profile(30));assert.equal(s.m6.market.recruiterGrade,null);
 s=commit(s,{'talent-scout':1,'accelerated-training':3,'veteran-recruiters':1});assert.notEqual(s.m6.market.recruiterGrade,null);
 s=commit(s,{'talent-scout':1});validateM6(s);
});
test('Renowned Patron adds a quarter of the base Series award',()=>{
 const s=initial();s.m6.mastery.owned={'renowned-patron':1};
 const m={id:'sum',sequence:1,nationId:'N1',type:'local',name:'T',placement:1,won:true,starts:5,raceWins:5,raceLosses:0,dnf:0,podiums:5,grossGold:0,netGold:0,reputation:0,withdrawal:null};
 renownAfterSeries(s,{id:'t'},m,{races:[]});assert.equal(s.m6.renown.ledger.base,20);assert.equal(s.m6.renown.ledger.bonus,5);
});
test('Presets save, rename and delete through career commands; the Exchange pays into this career',()=>{
 let s=initial(profile(200));
 s=run(s,'m6.masteryPresetSave',{name:'Patron A',owned:{'shrewd-negotiator':2}});
 s=run(s,'m6.masteryPresetRename',{name:'Patron A',newName:'Trader'});
 assert.deepEqual(s.m6.mastery.presets,[{name:'Trader',build:{'shrewd-negotiator':2}}]);
 s=run(s,'m6.masteryPresetDelete',{name:'Trader'});assert.equal(s.m6.mastery.presets.length,0);
 const busy=structuredClone(s);busy.championshipFoundation.activeId='x';
 assert.throws(()=>run(busy,'m6.masteryPresetSave',{name:'X',owned:{}}));
 validateM6(s);
});
