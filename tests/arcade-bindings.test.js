import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTIONS,defaultBindings,sanitizeBindings,assign,resetBindings,indexBindings,describe,isDefault} from '../src/arcade/bindings.js';
import {SHORT_TRACKS,shortTrackShape} from '../src/arcade/short-tracks.js';
import {buildPath} from '../src/arcade/tracks.js';
test('defaults match the shipped control scheme',()=>{
 const d=defaultBindings();
 assert.deepEqual(d.pad.abCycle,[14]);assert.deepEqual(d.pad.ability,[3]);assert.deepEqual(d.pad.item,[15]);assert.equal(d.pad.stratUp,undefined,'no in-race Strategy ladder for the player (F3)');assert.ok(!ACTIONS.some(a=>a.ctx==='race'&&(d.pad[a.id].includes(12)||d.pad[a.id].includes(13))),'d-pad up/down free in a race');
 assert.ok(d.key.abCycle.includes('KeyG'));assert.ok(d.key.pause.includes('Escape'));
 assert.ok(isDefault(d));
});
test('d-pad right no longer double-wires: in a race it is the consumable only, the menu keeps it',()=>{
 const d=defaultBindings(),race=ACTIONS.filter(a=>a.ctx==='race'&&d.pad[a.id].includes(15)).map(a=>a.id);
 assert.deepEqual(race,['item']);
 for(const ctx of ['race','menu'])for(const dev of ['key','pad']){const seen=new Map();for(const a of ACTIONS.filter(x=>x.ctx===ctx))for(const c of d[dev][a.id]){assert.ok(!seen.has(c),`${dev} ${c} used by ${seen.get(c)} and ${a.id}`);seen.set(c,a.id);}}
});
test('rebinding moves a button, takes it from the old action and survives a save',()=>{
 const t=defaultBindings(),taken=assign(t,'pad','abCycle',3);
 assert.deepEqual(t.pad.abCycle,[3]);assert.deepEqual(t.pad.ability,[]);assert.deepEqual(taken,['Fire Active Power']);
 const back=sanitizeBindings(JSON.parse(JSON.stringify(t)));assert.deepEqual(back,t);
 assert.equal(indexBindings(t,'pad')[3][0]!==undefined,true);
 assert.ok(!isDefault(t));resetBindings(t);assert.ok(isDefault(t));
});
test('menu and race actions can share a button',()=>{const t=defaultBindings();assign(t,'pad','back',14);assert.deepEqual(t.pad.menuLeft,[]);assert.deepEqual(t.pad.abCycle,[14]);assert.deepEqual(t.pad.back,[14]);});
test('damaged saves fall back to defaults and the pause menu cannot be lost',()=>{
 assert.ok(isDefault(sanitizeBindings(null)));assert.ok(isDefault(sanitizeBindings('x')));
 const s=sanitizeBindings({key:{whip:[5,'KeyJ'],pause:[]},pad:{whip:[99,2.5,1],pause:[]}});
 assert.deepEqual(s.key.whip,['KeyJ']);assert.deepEqual(s.pad.whip,[1]);assert.deepEqual(s.key.pause,['Escape']);assert.deepEqual(s.pad.pause,[9]);
 assert.equal(describe(defaultBindings(),'pad','steerL'),'Left stick');assert.equal(describe(defaultBindings(),'pad','abCycle'),'D-pad Left');
});
test('corner size: a chicane is small, a U-turn is large',()=>{
 const cs=[];for(const t of SHORT_TRACKS){const P=buildPath(shortTrackShape(t.id,'dirt'));for(let s=0;s<P.LEN;s+=4){const p=P.tp(s);assert.ok(Number.isFinite(p.ta)&&p.ta>=0);cs.push([t.id,p.ta]);}}
 assert.ok(Math.max(...cs.map(c=>c[1]))>2.5,'some track has a U-turn sized corner');
 assert.ok(cs.some(c=>c[1]>0&&c[1]<0.9),'some track has a small corner');
});
