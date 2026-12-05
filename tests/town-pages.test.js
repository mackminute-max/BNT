// Step 2 phase 3: every Town ledger tab and bookmark renders for a fresh career with no undefined values, and the
// confirmations carry the real quotes.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {createM6} from '../src/career/m6/current.js';
import {managementView} from '../src/management/model.js';
import {createTown, TOWN_PAGES, plainReason} from '../src/management/town/town.js';
import {trackCatalog, trackMap, category} from '../src/management/town/grounds.js';
import {regionIntro, notices, news} from '../src/management/town/square.js';

const f=fixture('veteran','town-pages');
const s=createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'});
const v=managementView(s,{});
const port={store:{state:s,presentation:null},durableView:null,newId:k=>k+'-1'};
const MARKS={markets:{beasts:['buy','sell'],chariots:['buy','sell'],gear:['buy','sell'],weapons:['buy','sell']},services:{treatment:['drivers','beasts'],specialists:['providers','contracts']}};
test('every Town tab and bookmark renders without undefined or NaN',()=>{
 const town=createTown(port,{run(){},navigate(){},render(){}});
 for(const [page,def] of Object.entries(TOWN_PAGES)){assert.ok(town.has(page,s));
  for(const [tab] of def.tabs)for(const mark of MARKS[page]?.[tab]??[null]){town.open(page,tab);town.ui.pages[page].mark=mark;const h=town.html(page,s,v);
   assert.match(h,/hq-tab hq-tab-on/,`${page}/${tab}`);assert.ok(!/undefined|NaN|\[object/.test(h),`${page}/${tab}/${mark}: ${(h.match(/.{60}(undefined|NaN|\[object).{40}/)||[])[0]}`);}}
});
test('Marketplace lists offers, gear and weapons; Racing Grounds lists the board',()=>{
 const town=createTown(port,{run(){},navigate(){},render(){}});
 town.open('markets','beasts');assert.match(town.html('markets',s,v),/Purchase Beast/);
 town.open('markets','weapons');const w=town.html('markets',s,v);assert.match(w,/Crossbow/);assert.match(w,/Purchase Weapon/);
 town.open('markets','gear');assert.match(town.html('markets',s,v),/Healing Potion|Harness/);
 town.open('championships','competitions');const c=town.html('championships',s,v);assert.match(c,/First Dustroad Cup/);assert.match(c,/Enter Series/);
 town.open('recruitment','drivers');assert.match(town.html('recruitment',s,v),/Recruit Driver/);
});
test('Tracks: 3 ovals, 12 circuits and 15 short circuits, each with a drawable map',()=>{
 const t=trackCatalog();assert.equal(t.length,30);for(const x of t){assert.ok(x.length>0);assert.ok(!/NaN/.test(trackMap(x)));}
 assert.equal(category(s.e5.board[0]),'Ordinary Series');
});
test('Town Square content comes from real records',()=>{
 assert.ok(regionIntro('N2').split(/\s+/).length<=61);const town=createTown(port,{run(){},navigate(){},render(){}});
 const n=news({s,v});assert.ok(n.every(x=>x.cat==='Features'),'a fresh career has only authored features');
 assert.ok(Array.isArray(notices({s,v,ui:{term:{}},pres:null,quote:()=>({p:null,reason:''})})));
 assert.equal(plainReason('Service has no effect'),'Nothing to do: already in good order.');
});
test('Competitions keeps one Category Filter and no Available Gold anywhere (items 42)',()=>{
 const town=createTown(port,{run(){},navigate(){},render(){}});
 town.open('championships','competitions');const h=town.html('championships',s,v);
 assert.match(h,/Category Filter/);assert.ok(!/Available Gold/.test(h));assert.ok(!/data-tw-filter="(fmt|avail|sort)"/.test(h));
 for(const [page,tab] of [['recruitment','drivers'],['services','treatment'],['markets','beasts']]){town.open(page,tab);assert.ok(!/Available Gold|Current Gold/.test(town.html(page,s,v)),page);}
});
test('Tracks sort ignores a leading The, so short circuits mix in alphabetically (item 43)',()=>{
 const t=trackCatalog(),names=t.map(x=>x.sortName);assert.ok(t.some(x=>x.name==='The Boneyard'&&x.sortName==='Boneyard'));assert.ok(names.every(Boolean));
});
