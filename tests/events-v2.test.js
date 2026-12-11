import './support/levels-open.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';import {validateM6} from '../src/career/m6/schema.js';import {createM6,transactM6} from '../src/career/m6/current.js';import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {EVENTS,EVENT_IDS,drawEvent,chooseEvent,initialEvents,validateCatalog,applyEffect,eventsAtEntry,endowmentFlavor,seriesFacts,familyOf} from '../src/career/m6/events.js';
import {CARD_SOURCES,ENDOWMENT_FLAVORS} from '../src/career/m6/event-catalog/index.js';
import {initialRivalry,faceFor} from '../src/career/m6/rivalry.js';import {teamProfile} from '../src/career/m5/d2/generation.js';
import {m6EventPanel} from '../src/management/m6-events.js';
const f=fixture('veteran','events-v2');
const initial=()=>validateM6(createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'}));
const rival=s=>{s.m6.rivalry=initialRivalry();const p=teamProfile(s.career.id,'dustroad',[s.career.id,'m6-national-fixed','N1',0],{nationId:'N1'});faceFor(s,p,'N1');return p.id;};
const turnout=s=>{const r=s.management.registries;return {driver:Object.values(r.personnel).find(p=>p.role==='driver').id,beasts:Object.keys(r.beasts).slice(0,2),chariot:Object.keys(r.chariots)[0]};};
const pend=(s,id,extra={})=>{s.m6.events=initialEvents();s.m6.events.pending={id,sequence:4,rival:null,bound:null,...extra};};

test('the whole catalog passes the content validator',()=>{assert.deepEqual(validateCatalog(EVENTS,ENDOWMENT_FLAVORS,CARD_SOURCES),[]);});
test('the validator catches free declines, bad effects, stray tokens and old wording',()=>{
 const bad={badCard:{title:'Bad Card',text:'{driver} sulks in the racing unit shed.',choices:[{label:'Decline',text:'Nothing happens.'},{label:'Pay (30 Gold)',cost:30,effects:[['explode',3]],text:'Boom.'}]}};
 const errs=validateCatalog(bad,[]).join('\n');
 assert.match(errs,/costs nothing/);assert.match(errs,/unknown effect/);assert.match(errs,/\{driver\} but the card has no rival/);assert.match(errs,/say Turnout/);
 assert.match(validateCatalog({a:EVENTS.brokenGate,brokenGate:EVENTS.brokenGate},[],{one:{a:1,brokenGate:1},two:{brokenGate:1}}).join(),/id used twice/);
});
test('a driver death takes the closure slot over ordinary cards and binds the fallen and the culprit',()=>{
 const s=initial(),org=rival(s);s.m6.events=initialEvents();
 const x={playerId:'P',standings:[{id:'P'},{id:'R'}],conditionState:{},m6:{casualties:[{player:true,member:'driver',name:'Hedda Vane',entrantId:'P'}],feud:{wrecks:[['R','P']]},names:{R:{organizationId:org}}}};
 const facts=seriesFacts(s,x,{starts:2,won:false});assert(facts.triggers.has('driverDied')&&facts.triggers.has('wreckedByRival'));
 drawEvent(s,7,{x,summary:{starts:2}});
 assert.equal(s.m6.events.pending.id,'emptySeat');assert.equal(s.m6.events.pending.rival,org);assert.equal(s.m6.events.pending.bound.fallen,'Hedda Vane');
 validateM6(s);assert.match(m6EventPanel(s),/Hedda Vane/);assert.match(m6EventPanel(s),/After the Series/);
 const face=s.m6.rivalry.faces[org];s.career.treasury+=500;s.m6.finance.credits+=500;
 const n=transactM6(s,makeE5Command(s,'m6.eventChoose',{choice:1,confirmed:true},'ev-vengeance')).state;
 assert.equal(n.m6.rivalry.faces[org].grudge,Math.min(3,face.grudge+2));assert.equal(n.m6.events.statuses.length,1);assert.match(m6EventPanel(n),/Crew shaken/);
});
test('ordinary draws respect guards, never repeat within 20, and relax the oldest when the deck runs dry',()=>{
 const s=initial();for(const b of Object.values(s.management.registries.beasts))b.available=false;
 const seen=[];for(let q=1;q<=12;q++){drawEvent(s,q);const id=s.m6.events.pending.id;assert(!EVENTS[id].requires?.includes('beast'),id);assert(!seen.includes(familyOf(id)));seen.push(familyOf(id));}
 // Every ordinary family already seen: the next draw still finds a card, the oldest first.
 const ordinary=EVENT_IDS.filter(id=>!EVENTS[id].when&&!EVENTS[id].nations);s.m6.events.seen=ordinary.slice(-20).map(familyOf);
 drawEvent(s,40);assert(s.m6.events.pending,'a card is drawn after relaxing');validateM6(s);
});
test('regional cards only appear in their nation',()=>{const s=initial();for(let q=1;q<=60;q++){s.m6.events=initialEvents();drawEvent(s,q);assert(!EVENTS[s.m6.events.pending.id].nations||EVENTS[s.m6.events.pending.id].nations.includes(s.m6.world.currentNation));}});
test('statuses hit the next Series entry, then count down; race keys reach the race layer',()=>{
 const s=initial();pend(s,'ironholdRumble');s.career.treasury+=500;s.m6.finance.credits+=500;
 const n=transactM6(s,makeE5Command(s,'m6.eventChoose',{choice:1,confirmed:true},'ev-rumble')).state;
 n.m6.events.statuses.push({kind:'nerve',amount:12,series:2,source:'emptySeat'});validateM6(n);
 const t=turnout(n),d=n.management.registries.personnel[t.driver],before=d.strain??0,x={m6:{rewardFactor:{gold:100,reputation:100}}};
 const out=eventsAtEntry(n,x,t);
 assert.equal(out.flags['setpiece.ironhold-collapse'],1);assert.equal(x.m6.rewardFactor.reputation,115);assert.equal(d.strain,Math.min(100,before+12));
 assert.deepEqual(n.m6.events.statuses.map(st=>[st.kind,st.series]),[['nerve',1]]);validateM6(n);
});
test('item, offer, facility and quest effects land in the systems that own them',()=>{
 const s=initial();s.career.treasury+=500;s.m6.finance.credits+=500;
 s.m6.facilities.levels.barn=1;s.m6.events=initialEvents();const p={id:'brokenGate',sequence:4,rival:null,bound:null};
 const r=[['item','gear','salve',2],['item','fitting','FIT-001'],['offer','beast',25],['facility','any',60],['quest','authority',null]].map(e=>applyEffect(s,e,p,'Test'));
 assert(r.every(Boolean),r.join());assert.equal(s.m6.gear.items.salve,2);assert(Object.values(s.m6.fittings.items).some(it=>it.src==='event'&&it.paid===0));
 assert.equal(s.m6.staff.vouchers.beast.pct,25);assert.equal(s.m6.facilities.owed.barn,60);assert.equal(s.m6.renown.goals.active[0].faction,'authority');s.m6.facilities.levels.barn=0;delete s.m6.facilities.owed.barn;validateM6(s);
});
test('guarded choices are hidden and refused until the player qualifies',()=>{
 const s=initial();pend(s,'brokenGate');assert.doesNotMatch(m6EventPanel(s),/Security Specialist/);assert.throws(()=>chooseEvent(s,{choice:2}),/not open/);
});
test('a version 1 save still loads and upgrades on its next card',()=>{
 const s=initial();s.m6.events={version:1,rules:'bnt-events-v1',pending:{id:'storm',sequence:2,rival:null},seen:['storm'],log:[]};validateM6(s);
 chooseEvent(s,{choice:1});assert.equal(s.m6.events.version,2);assert.deepEqual(s.m6.events.statuses,[]);validateM6(s);
});
test('Endowment flavor lines match by Endowment and nation',()=>{assert.match(endowmentFlavor('iron-nerves','N1','x'),/Northreach/);assert.equal(endowmentFlavor('iron-nerves','N5','x'),null);});
