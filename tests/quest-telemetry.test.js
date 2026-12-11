import './support/levels-open.js';
// Pre-balance M4a: race telemetry for faction Goals, the quest template format and the events `quest` effect hook.
import test from 'node:test';import assert from 'node:assert/strict';
import {FIXTURES} from '../scripts/godot/fixtures.js';
import {runNode} from '../scripts/godot/parity.mjs';
import {GOALS,initialGoals,offersFor,progress,validateGoals,grantGoal,lapseGoals,goalText,accept} from '../src/career/renown/goals.js';
import {QUEST_TEMPLATES,validateTemplate} from '../src/career/renown/quests.js';
import {raceMetrics,seriesMetrics,holds} from '../src/career/renown/telemetry.js';
import {validateTelemetry} from '../src/sim/arcade.js';
import {initialRenown} from '../src/career/renown/ledger.js';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {validateM6} from '../src/career/m6/schema.js';
import {createM6} from '../src/career/m6/current.js';
import {questEffect,renownAfterSeries} from '../src/career/renown/career.js';

// a player row as raceTelemetry() gives it (the race's telemetry row plus place, field and rival teams)
const tm=o=>({id:'me',time:100,grid:4,half:5,late:3,best:1,worst:6,lead:20,attacks:0,hits:0,taken:2,kills:0,wrecked:false,wreckedBy:null,passes:4,debris:0,abilities:1,items:0,chariot:80,driver:90,end:40,nerve:60,wear:70,place:1,field:6,teams:[{team:'Red Ruin',place:2,wrecked:false},{team:'Grey Hand',place:null,wrecked:true}],...o});
const race=(seq,o={},t=tm())=>({kind:'race',seq,region:'N4',seriesId:'s1',format:'Combat',type:'Oval',place:t?.place??1,dnf:false,tm:t,...o});
const ctx=(o={})=>({renown:initialRenown(),region:'N4',cycle:0,...o});

test('the race core reports telemetry for every starter, the same on every run (it never changes the race)',async()=>{
 const fx=FIXTURES.find(f=>f.name==='contacts');
 const a=(await runNode(fx)).result,b=(await runNode(fx)).result,t=a.outcome.telemetry;
 assert.deepEqual(a.outcome,b.outcome);
 assert.equal(t.version,1);assert.equal(t.racers.length,a.outcome.placings.length);
 for(const r of t.racers){assert.ok(r.grid>=1&&r.best<=r.worst,r.id);assert.ok(r.time>0);for(const k of ['chariot','driver','end','nerve','wear'])assert.ok(r[k]>=0&&r[k]<=100,k);}
 assert.ok(t.racers.reduce((n,r)=>n+r.lead,0)>0);
 assert.ok(t.racers.some(r=>r.half!==null&&r.late!==null));
 // the career validator accepts it, and rejects a tampered row
 const s={entrants:t.racers.map(r=>({id:r.id,status:'Racing'}))};
 validateTelemetry(s,t);
 assert.throws(()=>validateTelemetry(s,{...t,racers:[{...t.racers[0],grid:99}]}),/values/);
 assert.throws(()=>validateTelemetry(s,{...t,racers:[{...t.racers[0],extra:1}]}),/row/);
});

test('race metrics: places gained, lead share, clean race, bound rival; missing telemetry never counts',()=>{
 const m=raceMetrics(tm(),'Red Ruin');
 assert.equal(m.gainedGrid,3);assert.equal(m.gainedHalf,4);assert.equal(m.gainedLate,2);assert.equal(m.leadShare,0.2);assert.equal(m.clean,1);assert.equal(m.beatTarget,1);
 assert.equal(raceMetrics(tm(),'Grey Hand').beatTarget,1);                  // a wrecked rival counts as behind
 assert.equal(raceMetrics(tm(),'Nobody').beatTarget,null);                  // not in that race: the race does not count
 assert.equal(raceMetrics(tm({place:null,wrecked:true}),'Red Ruin').beatTarget,0);
 assert.equal(raceMetrics(tm({hits:1})).clean,0);
 assert.equal(holds([['gainedHalf','>=',3]],null),false);assert.equal(holds([],null),true);
 const sm=seriesMetrics([{finished:true,place:1,dnf:false,tm:tm()},{finished:true,place:3,dnf:false,tm:tm({chariot:55})}],{placement:1,dnf:0},false);
 assert.deepEqual([sm.races,sm.wins,sm.podiums,sm.minChariot,sm.cleanRaces,sm.lost],[2,1,2,55,2,0]);
 assert.equal(seriesMetrics([{finished:true,place:1,dnf:false,tm:null}],{placement:1,dnf:0},false).minChariot,null);
});

test('quest templates: format checked at import; board ones are drawn into offers, event-only ones never',()=>{
 for(const g of QUEST_TEMPLATES)assert.equal(GOALS[g.id],g);
 assert.throws(()=>validateTemplate({...QUEST_TEMPLATES[0],spec:{kind:'race',result:'win',n:1,when:[['nope','=',1]]}}),/when/);
 assert.throws(()=>validateTemplate({...QUEST_TEMPLATES[0],text:'Beat {rival}'}),/rival/);
 assert.throws(()=>validateTemplate({...QUEST_TEMPLATES[0],bind:'rival'}),/bind/);
 const seen=new Set();for(let c=0;c<30;c++)for(const id of offersFor('c1',c,initialRenown(),'ring'))seen.add(id);
 assert.ok(seen.has('ring:SPN-01'));assert.ok(!seen.has('ring:SPN-02'));
});

test('The Clean Victory and The Comeback count only races that pass their telemetry conditions',()=>{
 const g=initialGoals();g.offers.authority=['authority:SPN-01'];g.offers.ring=['ring:SPN-01'];
 accept(g,'authority:SPN-01',ctx());accept(g,'ring:SPN-01',ctx());
 assert.deepEqual(progress(g,race(1,{},tm({attacks:2,half:2}))),[]);         // won, but struck first; only 1 place gained from half
 assert.deepEqual(progress(g,race(2,{},null)),[]);                          // no telemetry: never counts
 const out=progress(g,race(3,{},tm({half:4})));                              // clean win, and only 3 gained from half
 assert.deepEqual(out.map(c=>c.id),['authority:SPN-01','ring:SPN-01']);
});

test('The Iron Chariot reads Series metrics',()=>{
 const g=initialGoals();grantGoal(g,'house-N4:SPN-01',ctx());
 const series=(seq,sm)=>({kind:'series',seq,region:'N4',seriesId:'s'+seq,completed:true,place:2,dnf:0,lost:false,allRaces:true,sm});
 assert.deepEqual(progress(g,series(1,{wrecked:0,minChariot:60})),[]);
 assert.deepEqual(progress(g,series(2,{wrecked:0,minChariot:null})),[]);
 assert.equal(progress(g,series(3,{wrecked:0,minChariot:72})).length,1);
});

test('grantGoal (the quest effect): binds the rival, starts at once, lapses after its Series, falls back to offers',()=>{
 const g=initialGoals();
 assert.equal(grantGoal(g,'ring:SPN-02',ctx()).reason,'no rival to bind');
 assert.equal(grantGoal(g,'ring:SPN-02',ctx({target:'Red Ruin'})).started,true);validateGoals(g);
 const a=g.active[0];assert.equal(a.target,'Red Ruin');assert.equal(a.left,1);assert.match(goalText(a.id,a),/ahead of Red Ruin/);
 assert.deepEqual(progress(g,race(1,{},tm({teams:[{team:'Red Ruin',place:1,wrecked:false}],place:2}))),[]);
 assert.deepEqual(lapseGoals(g).map(c=>c.id),['ring:SPN-02']);assert.equal(g.active.length,0);
 grantGoal(g,'ring:SPN-02',ctx({target:'Red Ruin'}));assert.equal(progress(g,race(2)).length,1);
 // slots full: a board Goal joins the offers, an event-only Goal lapses
 for(const id of ['house-N4:IRG-01','house-N4:IRG-02','house-N4:IRG-03'])grantGoal(g,id,ctx());
 assert.equal(g.active.length,3);
 assert.deepEqual(grantGoal(g,'ring:SPN-01',ctx()),{started:false,offered:true,reason:'no free Goal slot'});assert.ok(g.offers.ring.includes('ring:SPN-01'));
 assert.equal(grantGoal(g,'ring:SPN-02',ctx({target:'Red Ruin'})).offered,false);validateGoals(g);
});

test('questEffect on a real career: binds the card rival by team name; renownAfterSeries lapses it with a note',()=>{
 const f=fixture('veteran','quest-telemetry'),s=validateM6(createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'}));
 s.m6.rivalry={version:1,rules:'bnt-rivalry-v1',faces:{org1:{team:'Red Ruin'}},log:[]};
 assert.equal(questEffect(s,'ring:SPN-02',{rival:'org1'}),'Goal taken: The Duel');
 assert.equal(s.m6.renown.goals.active.at(-1).target,'Red Ruin');
 const notes=renownAfterSeries(s,{id:'test-series'},{id:'sum',sequence:1,nationId:'N1',type:'local',name:'Test',placement:4,won:false,starts:5,raceWins:0,raceLosses:5,dnf:0,podiums:0,reputation:0,withdrawal:null},{races:[]});
 assert.ok(notes.includes('Goal lapsed: The Duel (no penalty)'));
 assert.equal(questEffect(s,'ring:SPN-02',{}),'The Duel declined (no rival to bind)');
});
