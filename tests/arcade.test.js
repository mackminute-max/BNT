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
test('Arcade wrecks and damage become a DNF, injuries and chariot loss through the normal consequence path',()=>{
 const f=fixture(),v=new ChampionshipViewer(f.runner,f.store),p=v.init('arcade-viewer'),ids=starters(p);
 const player=f.x.entrants.find(e=>e.player).id,others=ids.filter(id=>id!==player);
 const beasts=n=>p.setup.entrants.find(e=>e.ru.id===n).ru.beasts.map(b=>({condition:Math.min(b.condition,50),fatigue:Math.max(b.fatigue,40)}));
 const placings=[{id:others[0],time:70},{id:player,time:71,condition:{driver:70,chariot:60,beasts:beasts(player)}},{id:others[1],time:73},{id:others[2],time:30,status:'Retired',progress:0.4,condition:{driver:3,chariot:2,beasts:beasts(others[2]).map(b=>({...b,condition:4}))}}];
 v.execute(arcade(p,placings));
 f.runner.publish('arcade-damage');
 const rec=f.x.raceResults[0];
 assert.deepEqual(rec.rows.map(r=>r.id),placings.map(r=>r.id));
 assert.equal(rec.rows[3].status,'DNF');
 const me=rec.mappings.find(m=>m.entrantId===player);assert.equal(me.chariotLoss,40);
 assert.equal(f.x.conditionState[player].driver.injury,'Minor');
 assert.ok(f.x.conditionState[player].beasts.every(b=>b.injury==='Major'));
});
test('Arcade outcome cannot heal a turnout or put a wreck ahead of a finisher',()=>{
 const f=fixture(),v=new ChampionshipViewer(f.runner,f.store),p=v.init('arcade-viewer'),ids=starters(p),before=[...f.map];
 const heal=ids.map((id,i)=>({id,time:10+i,...(i===0?{condition:{driver:100.5,chariot:50,beasts:p.setup.entrants[0].ru.beasts.map(()=>({condition:50,fatigue:0}))}}:{})}));
 const order=ids.map((id,i)=>i===0?{id,time:5,status:'Retired',progress:0.2}:{id,time:10+i});
 for(const bad of [heal,order])assert.throws(()=>v.execute(arcade(p,bad)));
 assert.deepEqual([...f.map],before);
});

// Arcade tracks: every sim shape becomes a raceable arcade path with its surfaces.
import {buildPath,shapeFromSetup,testSetup,TEST_SHAPES,arcadeLapsFor,terrainOf} from '../src/arcade/tracks.js';
test('arcade tracks: every course shape closes, keeps bends raceable and carries its surfaces', () => {
  for (const {id} of TEST_SHAPES) {
    const shape = shapeFromSetup(testSetup(id, null)), path = buildPath(shape);
    if (path.closed) { const a = path.tp(0), b = path.tp(path.LEN - 1e-6); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.01, id + ' closes'); }
    for (const g of path.segs) if (g.k) assert.ok(1 / Math.abs(g.k) >= (shape.kind === 'Joust' ? 30 : shape.compress === false || !shape.compress ? 28 : 49), id + ' bend radius');
    const laps = arcadeLapsFor({}, shape, path);
    assert.ok(laps >= 1 && laps <= (/^C\d\d$/.test(id) ? 8 : 40) && (path.closed || laps === 1), id + ' laps');
    // arcade circuits are squeezed well below the sim's length and never cross themselves
    if (shape.kind === 'Circuit' && shape.compress) { assert.ok(path.LEN < 3200, id + ' length ' + path.LEN); assert.ok(path.squeeze > 0, id + ' squeezed'); }
  }
  const mud = shapeFromSetup(testSetup('C05', 'mud'));
  assert.ok(mud.pieces.every((p) => p.terrain === 'mud'));
  assert.equal(terrainOf({ grip: 0.7, roughness: 0.4, rollingResistance: 1.2, hazardModifier: 0.9 }), 'sand');
  // sim turns are positive to the right; arcade curvature is positive to the left
  const c01 = buildPath(shapeFromSetup({ course: 'C01' }));
  assert.ok(c01.segs.some((g) => g.k < 0));
});

// A joust can be decided live: the winner finishes, the loser is wrecked or loses on points.
import {createRace} from '../src/sim/race.js';
import {joustCourse,isJoust} from '../src/sim/joust.js';
import {concludeArcade} from '../src/sim/arcade.js';
import {classification} from '../src/sim/race.js';
test('arcade joust: a live joust closes the native race with the winner first', () => {
  for (const loser of [{status: 'Retired', progress: 0.3, time: 60}, {time: 185}]) {
    const st = createRace({course: joustCourse('joust-test', 'Test Lists'), format: 'Combat', entrants: createRace().setup.entrants.slice(0, 2).map((e) => ({ru: e.ru}))});
    assert.ok(isJoust(st));
    const [a, b] = st.entrants.map((r) => r.id);
    concludeArcade(st, {version: 1, placings: [{id: b, time: 70}, {id: a, ...loser}]});
    assert.equal(st.status, 'Ended');
    assert.equal(st.entrants.find((r) => r.id === b).status, 'Finished');
    assert.equal(st.entrants.find((r) => r.id === a).status, loser.status ? 'Retired' : 'Finished');
    assert.equal(classification(st)[0].id, b);
  }
});

// Career abilities and Boons reach the live race, and Boons fire on their triggers.
import {careerAbilities,careerBoons} from '../src/arcade/field.js';
import {boonState,boonFire,boonBonus} from '../src/arcade/boons.js';
test('arcade kit: career abilities map to arcade ids and Boons fire with cooldowns and capstones', () => {
  assert.deepEqual(careerAbilities({abilities: [{id: 'thunder-burst', level: 2}, {id: 'catch-breath', level: 3}, {id: 'nope', level: 1}]}),
    [{id: 'thunder', tier: 2, uses: 1}, {id: 'breath', tier: 3, uses: 1}]);
  assert.deepEqual(careerAbilities({abilityId: 'brace'}), [{id: 'brace', tier: 1, uses: 1}]);
  assert.deepEqual(careerAbilities(undefined), []);
  const boons = careerBoons({rules: 'p3-endowments-v1', boons: [{id: 'iron-hide', level: 1, rarity: 'Common'}, {id: 'grudge', level: 2, rarity: 'Rare'}, {id: 'blood-rush', level: 1, rarity: 'Common'}]});
  const B = boonState(boons);
  assert.deepEqual(B.caps, ['Bruiser']);
  const fired = boonFire(B, new Set(['hurt']), 10, () => false);
  assert.deepEqual(fired.map((f) => f.id).sort(), ['grudge', 'iron-hide']);
  assert.ok(boonBonus(B, 'shield', 11) > 0 && boonBonus(B, 'combat', 11) > 0.1);
  // on cooldown a moment later, and the buffs run out
  assert.equal(boonFire(B, new Set(['hurt']), 12, () => false).length, 0);
  assert.equal(boonBonus(B, 'shield', 60), 0);
  assert.ok(Math.abs(boonBonus(B, 'combat', 60) - 0.1) < 1e-9); // Butcher capstone stays
});
import {ARENAS,ARENA_IDS,buildArena} from '../src/arcade/arenas.js';
test('arcade arenas: every arena has walls, open ground and clear, spread-out start points', () => {
 assert.equal(ARENA_IDS.length,9);
 for(const id of ARENA_IDS){
  const p=buildArena(id),a=p.arena;
  assert.equal(p.kind,'Arena');
  assert.ok(a.outline().length>0,id+' has walls');
  for(const n of [2,6,8]){
   const sp=a.spawns(n);assert.equal(sp.length,n);
   for(const s of sp)assert.ok(a.free(s.u,s.v)< -4,id+' start point on open ground');
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)assert.ok(Math.hypot(sp[i].u-sp[j].u,sp[i].v-sp[j].v)>9,id+' start points apart');
  }
  // the engine's path is the plain x axis
  assert.equal(p.tp(12.5).x,12.5);
  for(const o of ARENAS[id].obstacles)assert.ok(a.free(o.u,o.v)>0,id+' obstacles are solid');
 }
});

test('arcade heights: rallies get seeded hills, flat tracks stay flat, the figure 8 bridge clears the road below', async () => {
  const { buildPath, shapeFromSetup, testSetup } = await import('../src/arcade/tracks.js');
  const rally = buildPath(shapeFromSetup(testSetup('mixed-rally'))), again = buildPath(shapeFromSetup(testSetup('mixed-rally')));
  assert.ok(rally.hilly);
  let span = 0; for (let s = 0; s < rally.LEN; s += 10) { const a = rally.tp(s).y, b = again.tp(s).y; assert.equal(a, b); assert.ok(Number.isFinite(a)); span = Math.max(span, Math.abs(a)); }
  assert.ok(span > 1 && span < 8, 'gentle hills: ' + span);
  assert.equal(rally.tp(rally.START_S).y, 0, 'level start grid');
  assert.ok(!buildPath(shapeFromSetup(testSetup('oval'))).hilly);
  const f8 = buildPath(shapeFromSetup(testSetup('st-crossed-bridges')));
  // track rebuild (2026-12-10): unequal loops, so the crossing is found rather than assumed at the start
  const cross = f8.crossings[0], deck = f8.segs.find((g) => g.bridge), mid = f8.tp(cross.s2), low = f8.tp(cross.s1);
  assert.ok(deck.s0 <= cross.s2 && cross.s2 <= deck.s0 + deck.len && cross.s1 < 60, 'the bridge crosses the start straight');
  assert.ok(Math.hypot(mid.x - low.x, mid.z - low.z) < 0.5);
  assert.ok(mid.y - low.y >= 7, 'clearance under the bridge');
  const bowl = buildPath(shapeFromSetup(testSetup('st-sunken-bowl'))), q = bowl.tp(20);
  assert.ok(q.k > 0 && q.b < 0 && bowl.yAt(20, -13) > bowl.yAt(20, 13) + 5, 'the bowl banks up on the outside');
});

test('arcade practice: the Practice Track is a solo oval and its result changes nothing in the career', async () => {
  const { buildPath, shapeFromSetup, testSetup, lapEstimate } = await import('../src/arcade/tracks.js');
  const { SHORT_TRACKS } = await import('../src/arcade/short-tracks.js');
  const { validatePracticeOutcome, isPracticeOutcome } = await import('../src/sim/arcade.js');
  const p = buildPath(shapeFromSetup(testSetup('practice')));
  assert.equal(p.kind, 'Practice'); assert.ok(p.closed); assert.ok(lapEstimate(p) > 15 && lapEstimate(p) < 40);
  const ok = { version: 1, practice: { mode: 'combat', track: 'practice', laps: [24.1, 23.4], best: 23.4, lapCount: 2, time: 60, kept: false } };
  assert.ok(isPracticeOutcome(ok)); assert.deepEqual(validatePracticeOutcome(ok), { mode: 'combat', laps: [24.1, 23.4], best: 23.4 });
  assert.throws(() => validatePracticeOutcome({ ...ok, practice: { ...ok.practice, kept: true } }));
  assert.throws(() => validatePracticeOutcome({ version: 1, placings: [] }));
  // every designed short track closes, has a name and note for management, and a sensible lap
  assert.equal(SHORT_TRACKS.length, 15);
  for (const t of SHORT_TRACKS) { assert.ok(t.name && t.desc.length > 30, t.id); const q = buildPath(shapeFromSetup(testSetup(t.id))); const a = q.tp(0), b = q.tp(q.LEN - 1e-6); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.05, t.id + ' closes'); const lap = lapEstimate(q); assert.ok(lap > 9 && lap < 42, t.id + ' lap ' + lap); }
});
