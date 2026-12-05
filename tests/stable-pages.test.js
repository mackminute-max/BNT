// Step 2 phase 4: every Stable ledger tab, bookmark and overlay renders for a fresh career with no undefined values;
// Assembly drafts change nothing until saved; confirmations carry the real quotes; the Workshop's weapon figures
// match the arcade engine; the Memorial keeps a compact remembrance of the Stable's own dead.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {createM6} from '../src/career/m6/current.js';
import {managementView} from '../src/management/model.js';
import {createTown, LEDGER_PAGES, TOWN_PAGES} from '../src/management/town/town.js';
import {STABLE_PAGES, saveTurnout} from '../src/management/stable/stable.js';
import {WORLD_PAGES} from '../src/management/world/world.js';
import {WEAPON_STATS} from '../src/management/stable/workshop.js';
import {honors, memorial, record} from '../src/management/stable/rock.js';
import {buryFallen} from '../src/career/p3/stakes.js';

const f=fixture('veteran','stable-pages');
const s=createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'});
const v=managementView(s,{});
const port={store:{state:s,presentation:null},durableView:null,newId:k=>k+'-1'};
const mk=()=>createTown(port,{run(){},navigate(){},render(){}});
const clean=(h,where)=>assert.ok(!/undefined|NaN|\[object/.test(h),`${where}: ${(h.match(/.{60}(undefined|NaN|\[object).{40}/)||[])[0]}`);

test('every Stable tab, bookmark and overlay renders without undefined or NaN',()=>{
 const town=mk();assert.deepEqual(Object.keys(LEDGER_PAGES),[...Object.keys(TOWN_PAGES),...Object.keys(STABLE_PAGES),...Object.keys(WORLD_PAGES)]);
 for(const [page,def] of Object.entries(STABLE_PAGES)){assert.ok(town.has(page,s),page);
  for(const [tab] of def.tabs)for(const mark of tab==='turnouts'?['roster','assembly']:[null])for(const ov of [null,'compare','perf','repair','upgrade','employment','record','controls']){
   town.open(page,tab);const u=town.ui.pages[page];u.mark=mark;u.overlay=ov?{kind:ov}:null;const h=town.html(page,s,v);
   assert.match(h,/hq-tab hq-tab-on/,`${page}/${tab}`);clean(h,`${page}/${tab}/${mark}/${ov}`);}}
});
test('Barn shows the Turnout; Assembly drafts change nothing until Save Turnout',()=>{
 const town=mk(),r=s.management.registries,before=JSON.stringify(s);
 town.open('roster','turnouts',null,'roster');const h=town.html('roster',s,v);assert.match(h,/Ready/);assert.match(h,/Edit Turnout/);assert.match(h,/Flail-mace/);
 const ctx={s,v,ui:town.ui.pages.roster,pres:null,filter:()=>({}),facility:p=>town.ui.pages[p]};
 STABLE_PAGES.roster.act(ctx,'edit');STABLE_PAGES.roster.act(ctx,'slot','beast0');STABLE_PAGES.roster.act(ctx,'remove');
 assert.equal(town.ui.pages.roster.draft.beastIds[0],null);assert.equal(JSON.stringify(s),before,'the career is unchanged');
 const a=town.html('roster',s,v);assert.match(a,/Unsaved changes/);assert.match(a,/Still needs two Beasts/);
 STABLE_PAGES.roster.act(ctx,'assign',Object.keys(r.beasts)[0]);town.ui.pages.roster.f['turnouts-assembly']={show:'all'};assert.match(town.html('roster',s,v),/Already in Beast 2/);
 STABLE_PAGES.roster.act(ctx,'discard');assert.equal(town.ui.pages.roster.draft,null);
});
test('Save Turnout applies removals first, then additions, fittings and carried gear',async()=>{
 const calls=[],team={driverId:'d1',beastIds:['b1','b2'],chariotId:'c1'};
 const state={management:{registries:{chariots:{c1:{references:{equipment:['e1']}}},equipment:{e1:{references:{installedOn:['c1']}},e2:{references:{installedOn:[]}}}}},m6:{gear:{equipped:{weapon:'mace',item:null}}}};
 await saveTurnout({driverId:'d2',beastIds:['b1','b3'],chariotId:'c1',fittings:['e2'],weapon:'sword',item:null},{state:()=>state,team:()=>team,
  selectTeam:async(k,id)=>{calls.push(['team',k,id]);if(k==='beasts'){const i=team.beastIds.indexOf(id);if(i>=0)team.beastIds[i]=null;else team.beastIds[team.beastIds.indexOf(null)]=id;}if(k==='personnel')team.driverId=id;},
  ctx:async(t,p)=>calls.push([t,p.equipmentId]),e5:async(t,p)=>calls.push([t,p.gearId])});
 assert.deepEqual(calls,[['team','beasts','b2'],['team','personnel','d2'],['team','beasts','b3'],['equipment.detach','e1'],['equipment.install','e2'],['m6.gearEquip','sword']]);
});
test('confirmations carry real quotes: repair, upgrade, training, dismissal, Save Turnout',()=>{
 const town=mk(),r=s.management.registries,ch=Object.keys(r.chariots)[0],dr=Object.keys(r.personnel)[1];
 const c=p=>({s,v,ui:town.ui.pages[p]??(town.open(p,'overview'),town.ui.pages[p]),pres:null,filter:()=>({}),name:a=>a?.name??'—',team:()=>[],quote:()=>({p:null,reason:''}),facility:x=>town.ui.pages[x]});
 const up=STABLE_PAGES.workshop.confirm({...c('workshop'),quote:(t,pl)=>({p:{quote:{delta:-50},lines:['Cost: 50 Gold','stability: 50 → 51'],signature:'sig'},reason:''})},'engineer',ch+'|stability');
 assert.equal(up.act.type,'engineering.apply');assert.equal(up.delta,-50);assert.deepEqual(up.act.payload,{assetId:ch,attribute:'stability',points:1});
 const tr=STABLE_PAGES.yard.confirm(c('yard'),'train',dr+'|driving');assert.equal(tr.act.t,'train');assert.ok(tr.delta<0);assert.match(tr.lines[0],/Driving: \d+ → \d+/);
 const dm=STABLE_PAGES.facilities.confirm({...c('facilities'),quote:()=>({p:null,reason:'In your Turnout: take it out of the Turnout in the Barn first.'})},'dismiss',dr);assert.equal(dm.act.type,'personnel.terminate');assert.match(dm.reason,/Turnout/);
 assert.equal(STABLE_PAGES.roster.confirm(c('roster'),'assemble').act.t,'assemble');
});
test('Workshop weapon figures match the arcade engine',()=>{
 const src=readFileSync(new URL('../src/arcade/race.js',import.meta.url),'utf8');
 for(const [id,w] of Object.entries(WEAPON_STATS)){const line=src.match(new RegExp(`\\n  ${id}: \\{[^\\n]*`))?.[0];assert.ok(line,id);
  assert.equal(Number(line.match(/dmg: ([\d.]+)/)[1]),w.dmg,id+' damage');assert.equal(Number(line.match(/cost: ([\d.]+)/)[1]),w.stamina,id+' stamina');
  if(w.reach)assert.equal(Number(line.match(/reach: ([\d.]+)/)[1]),w.reach);if(w.range)assert.equal(Number(line.match(/range: ([\d.]+)/)[1]),w.range);if(w.ammo)assert.equal(Number(line.match(/ammo: ([\d.]+)/)[1]),w.ammo);}
});
test('Rock of Legend reads retained records; the Memorial keeps the Stable’s own dead',()=>{
 const x=structuredClone(s);assert.deepEqual(record(x),{races:0,wins:0,podiums:0,series:0,seriesWins:0,prestige:0});assert.equal(honors(x).length,0);
 x.m6.summaries.push({id:'i1',sequence:1,nationId:'N1',type:'local',name:'Dust Cup',placement:1,won:true,starts:5,raceWins:2,raceLosses:3,dnf:0,podiums:4,grossGold:0,netGold:0,reputation:0,withdrawal:null});
 x.m6.milestones.push({kind:'first-win',instanceId:'i1',nationId:'N1'});
 const h=honors(x);assert.ok(h.some(e=>e.cat==='Trophies'&&e.name==='Dust Cup'));assert.ok(h.some(e=>e.name==='First Series Victory'));assert.ok(h.some(e=>e.name==='First Race Victory'));
 const r=x.management.registries,bid=Object.keys(r.beasts)[0],did=Object.keys(r.personnel)[0];
 const inst={offer:{value:{name:'Dust Cup'}},m6:{nationId:'N1',casualties:[{name:'Flint',team:'Us',member:'beast-0',kind:'killed',raceIndex:2,player:true},{name:'Rival Rex',team:'Them',member:'driver',kind:'killed',raceIndex:2,player:false},{name:'Cart',team:'Us',member:'chariot',kind:'destroyed',raceIndex:2,player:true}]},entrants:[{player:true,assetIds:{driver:did,beasts:[bid,Object.keys(r.beasts)[1]],chariot:Object.keys(r.chariots)[0]}}]};
 buryFallen(x,inst,()=>{});const m=memorial(x);assert.equal(m.length,1,'only the Stable’s own Driver/Beast/Owner dead');assert.equal(m[0].name,'Flint');assert.equal(m[0].assetId,bid);assert.ok(m[0].art&&m[0].label);
 const town=mk(),vx=managementView(x,{});town.open('records','memorial');const page=town.html('records',x,vx);assert.match(page,/Faithful in service, remembered in honor\./);clean(page,'memorial');
 town.open('records','honors');clean(town.html('records',x,vx),'honors');
});
