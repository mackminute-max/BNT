import test from 'node:test';import assert from 'node:assert/strict';
import {fixtureE3} from './m2-e-e3-helpers.js';
import {ChampionshipViewer} from '../src/career/championships/viewer.js';
const fixture=(o={})=>{const f=fixtureE3({courses:[null],fieldSize:4,...o});f.start();f.runner.ensure();return f;};
const arcade=(p,placings,extra={})=>({binding:p.binding,channel:'arcade-viewer',id:'arcade-result',view:{tick:p.frames[0].tick,time:p.frames[0].time},action:'arcade',outcome:{version:1,placings},...extra});
const starters=p=>p.setup.entrants.map(e=>e.ru.id);
test('Arcade outcome closes the native race and becomes the official result in that order',()=>{
 const f=fixture(),v=new ChampionshipViewer(f.runner,f.store),p=v.init('arcade-viewer');
 const ids=starters(p).reverse(),placings=ids.map((id,i)=>({id,time:60+i*0.7}));
 const packet=v.execute(arcade(p,placings));
 assert.equal(packet.completion?.clearance?.cleared,true);
 f.runner.publish('arcade-publish');
 const rows=f.x.raceResults[0].rows;
 assert.deepEqual(rows.map(r=>r.id),ids);
 assert.deepEqual(rows.map(r=>r.place),ids.map((_,i)=>i+1));
 assert.ok(rows.every(r=>r.status==='Finished'));
 // the committed race reopens and replays to the same ended state
 const again=f.runner.session();again.open();assert.equal(again.state.status,'Ended');
});
test('Arcade outcome rejects missing, duplicate or out-of-order placings without writes',()=>{
 const f=fixture(),v=new ChampionshipViewer(f.runner,f.store),p=v.init('arcade-viewer'),ids=starters(p),before=[...f.map];
 for(const bad of [ids.slice(1).map((id,i)=>({id,time:10+i})),[...ids,ids[0]].map((id,i)=>({id,time:10+i})),ids.map((id,i)=>({id,time:50-i})),ids.map((id,i)=>({id,time:10+i,extra:1}))])
  assert.throws(()=>v.execute(arcade(p,bad)));
 assert.deepEqual([...f.map],before);
});
import {createWorkerService} from '../src/persistence/e4/worker-service.js';
import {parseEnvelope,SAVE_KEY} from '../src/persistence/envelope.js';
test('Arcade outcome through the unsaved-attempt worker path prepares and publishes the official result',async()=>{
 const f=fixture(),snapshot={generation:1,records:[...f.map]},service=createWorkerService();
 const a=await service({version:1,type:'attemptRead',snapshot,channel:'arcade'}),v=a.frames.at(-1);
 const ids=a.setup.entrants.map(e=>e.ru.id).sort().reverse();
 const p=await service({version:1,type:'attemptExecute',channel:'arcade',binding:a.binding,view:{tick:v.tick,time:v.time},action:'arcade',id:'arcade-finish',outcome:{version:1,placings:ids.map((id,i)=>({id,time:95+i*1.3}))}});
 assert.equal(p.completion.clearance.cleared,true);
 const prep=await service({version:1,type:'prepare',snapshot,operation:'memoryPrepare',id:'native'});await service({version:1,type:'ack',token:prep.token});
 const pub=await service({version:1,type:'prepare',snapshot:{generation:2,records:prep.records},operation:'official',id:'official'});
 const state=parseEnvelope(new Map(pub.records).get(SAVE_KEY)).primary,x=state.championshipFoundation.instances[f.x.id];
 assert.deepEqual(x.raceResults[0].rows.map(r=>r.id),ids);
});
