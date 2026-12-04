// Step 2 phase 5: every World ledger tab and overlay renders for a fresh career and for a travelled career with
// known rivals, with no undefined values; Regional Travel uses the existing m6.selectNation rules; the World map
// opens national profiles; rival counts never include temporary entrants.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {createM6} from '../src/career/m6/current.js';
import {managementView} from '../src/management/model.js';
import {createTown} from '../src/management/town/town.js';
import {WORLD_PAGES, travelStatus, knownRivals, worldFacts} from '../src/management/world/world.js';
import {landingHtml} from '../src/management/hq/shell.js';
import {selectNation} from '../src/career/m6/world.js';

const f=fixture('veteran','world-pages');
const fresh=createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'});
const port={store:{state:fresh,presentation:null},durableView:null,newId:k=>k+'-1'};
const mk=()=>createTown(port,{run(){},navigate(){},render(){}});
const clean=(h,where)=>assert.ok(!/undefined|NaN|\[object/.test(h),`${where}: ${(h.match(/.{60}(undefined|NaN|\[object).{40}/)||[])[0]}`);
// A travelled career: home title won, two known rivals (one in no Series), a face from another nation.
function travelled(){
 const s=structuredClone(fresh);
 s.m6.renown.regions.victories.N1=1;s.m6.world.nations.N1.prestigeWon=true;
 s.m6.rivalry={version:1,rules:'bnt-rivalry-v1',log:['Ironjaw Racing\'s Bo Vell wrecked you. Bad blood.'],faces:{
  'org-a':{nationId:'N1',team:'Ironjaw Racing',style:'brutal',driver:'Bo Vell',ancestryId:'A02',nickname:'the Hammer',age:27,form:2,series:3,met:3,ahead:4,behind:6,theyWrecked:1,youWrecked:0,grudge:1,out:0,heirs:0,reserve:null},
  'org-b':{nationId:'N3',team:'Willow Wheels',style:'precise',driver:'Ana Lo',ancestryId:null,nickname:'Silk',age:24,form:0,series:0,met:0,ahead:0,behind:0,theyWrecked:0,youWrecked:0,grudge:0,out:0,heirs:1,reserve:null}}};
 return s;
}

test('every World tab and overlay renders without undefined or NaN, fresh and travelled',()=>{
 for(const s of [fresh,travelled()]){const town=mk(),v=managementView(s,{});
  for(const [page,def] of Object.entries(WORLD_PAGES)){assert.ok(town.has(page,s),page);
   for(const [tab] of def.tabs)for(const ov of [null,'profile','breed','atlas','champ','conditions','turnout']){
    town.open(page,tab);town.ui.pages[page].overlay=ov?{kind:ov}:null;const h=town.html(page,s,v);
    assert.match(h,/hq-tab hq-tab-on/,`${page}/${tab}`);clean(h,`${page}/${tab}/${ov}`);}}}
});
test('Nations shows the canonical register, regional Renown and the national profile',()=>{
 const town=mk(),v=managementView(fresh,{});town.open('world','overview');const h=town.html('world',fresh,v);
 for(const n of ['Northreach Confederation','Frosthall Kingdom','Zarashi Dominion','Sundaran League'])assert.match(h,new RegExp(n));
 assert.match(h,/Accessible nations<\/span><b>1 \/ 8/);assert.match(h,/National titles<\/span><b>0 \/ 7/);
 town.open('world','N2');const p=town.html('world',fresh,v);assert.match(p,/Twin Crown Racing Authority/);assert.match(p,/Two Crowns\. One Kingdom\./);assert.match(p,/Win your home Championship/);
 town.open('world','N1');assert.match(town.html('world',fresh,v),/Visit Town/);
});
test('Regional Travel follows the existing selectNation rules and confirms with no invented cost',()=>{
 assert.equal(travelStatus(fresh,'N3').ok,false);assert.equal(travelStatus(fresh,'N1').here,true);
 const s=travelled(),c={s,v:managementView(s,{}),ui:{}};
 assert.equal(travelStatus(s,'N3').ok,true);assert.equal(travelStatus(s,'N5').ok,false);assert.match(travelStatus(s,'N5').reason,/1 of 7/);
 const spec=WORLD_PAGES.world.confirm(c,'travel','N3');assert.deepEqual(spec.act,{t:'e5',type:'m6.selectNation',payload:{nationId:'N3'}});assert.equal(spec.delta,0);assert.equal(spec.reason,'');
 const busy=structuredClone(s);busy.championshipFoundation.activeId='x';assert.match(travelStatus(busy,'N3').reason,/Finish your current Series/);
});
test('Continental Racing: seven Championships, 100 race-earned Renown, Prestige filters, reference-only leagues',()=>{
 const town=mk(),v=managementView(fresh,{});town.open('continental','championships');const h=town.html('continental',fresh,v);
 assert.equal((h.match(/data-tw-sel="champ:/g)||[]).length,7);assert.match(h,/0 \/ 100/);assert.match(h,/Six Banners Championship/);
 town.open('continental','prestige');town.ui.pages.continental.f['prestige-']={type:'Invitational'};const p=town.html('continental',fresh,v);
 assert.equal((p.match(/data-tw-sel="event:/g)||[]).length,7);assert.match(p,/50 total/);
 town.open('continental','professional');const pr=town.html('continental',fresh,v);assert.match(pr,/Standings unavailable/);assert.ok(!/Rank|Points<\/span>/.test(pr));
});
test('Rival Stables counts only known persistent rivals and shows head to head from retained facts',()=>{
 const s=travelled(),town=mk(),v=managementView(s,{});
 assert.equal(knownRivals(s).length,2);assert.equal(knownRivals(fresh).length,0);
 town.open('rivals','overview');const o=town.html('rivals',s,v);assert.match(o,/Known rival Stables<\/span><b>2/);assert.match(o,/Nations represented<\/span><b>2/);
 town.open('rivals','encounters');const e=town.html('rivals',s,v);assert.match(e,/You finished ahead in 6 of 10 shared races/);assert.match(e,/VS/);assert.ok(!/Willow Wheels/.test(e.split('Previously Encountered')[1].split('Head to Head')[0]),'never-met rivals are not encounters');
 town.open('rivals','stables');town.ui.pages.rivals.f['stables-']={origin:'N3'};assert.match(town.html('rivals',s,v),/Willow Wheels/);
});
test('the World map marks Home and current location and opens national profiles',()=>{
 const h=landingHtml('vaern',fresh);assert.equal((h.match(/data-world-nation=/g)||[]).length,8);assert.match(h,/bt-marker-both/);
 const s=travelled();selectNation(s,'N3');const t=landingHtml('vaern',s);assert.match(t,/bt-marker-home/);assert.match(t,/bt-marker-here/);
 assert.equal(worldFacts(s).current,'N3');assert.match(h,/data-go="continental"/);
});
