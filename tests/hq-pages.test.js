// Step 2 phase 1: every Headquarters tab and bookmark renders for a fresh career, and the landings render.
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {createM6} from '../src/career/m6/current.js';
import {createHeadquarters,HQ_TABS,BOOKMARKS} from '../src/management/hq/hq.js';
import {landingHtml,PARENT,LOCATIONS,TRAVEL} from '../src/management/hq/shell.js';

const f=fixture('veteran','hq-pages');
const s=createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'});
test('Every HQ tab and bookmark renders with seven tabs in the approved order',()=>{
 const hq=createHeadquarters({port:{},run(){},navigate(){},render(){}});
 assert.deepEqual(HQ_TABS.map(t=>t[1]),['Overview','Day to Day','Goals','Mastery','Renown','Treasury','Facilities']);
 for(const [tab] of HQ_TABS)for(const sub of BOOKMARKS[tab]??[null]){hq.open(tab,sub);const h=hq.html(s,{presentation:null,readiness:{eligible:true}});assert.match(h,/class="hq-tab hq-tab-on"/);assert.ok(!/undefined|NaN/.test(h),`${tab}/${sub} prints no undefined`);}
 hq.open('overview');assert.match(hq.html(s,{}),/Long Term Goal[\s\S]*Short Term Goal[\s\S]*Renown Goal I/);
 hq.open('daytoday','Events');assert.match(hq.html(s,{}),/data-hq-advance/);
});
test('Landings: World, Stable and Town with the approved travel arrows; every page has a parent location',()=>{
 assert.deepEqual(TRAVEL,{vaern:['town','stable'],stable:['vaern','town'],town:['stable','vaern'],training:[]});
 for(const loc of ['vaern','stable','town'])assert.match(landingHtml(loc,s),/bt-travel-left[\s\S]*bt-travel-right/);
 assert.match(landingHtml('training',s),/bt-travel-down" data-go="stable"/);assert.match(landingHtml('stable',s),/data-go="training"/);
 assert.match(landingHtml('stable',s),/data-go="overview"[\s\S]*data-go="roster"|data-go="roster"[\s\S]*data-go="overview"/);
 assert.match(landingHtml('town',s),/data-go="championships"/);
 for(const p of ['yard','practice','overview','roster','markets','gambling','world','rivals','championships'])assert.ok(LOCATIONS[PARENT[p]]);
});
