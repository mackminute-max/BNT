import test from 'node:test';
import assert from 'node:assert/strict';
import {masteryEffects,NO_MASTERY} from '../src/arcade/mastery.js';
import {pickShortTrack,pickSeriesTrack,SHORT_TRACKS} from '../src/arcade/short-tracks.js';
import {arcadeField} from '../src/arcade/field.js';
test('no Mastery changes nothing',()=>{assert.equal(NO_MASTERY.active,false);assert.equal(NO_MASTERY.top,1);assert.equal(NO_MASTERY.dealt,1);});
test('Mastery modifiers become bounded arcade multipliers',()=>{
 const m=masteryEffects({'race.beast.topSpeed.pct':.06,'race.chariot.topSpeed.pct':.04,'race.damageTaken.pct':-.06,'race.combat.damageDealt.pct':.06,'race.honors.handling.pct':.04},{format:'Combat'});
 assert.ok(Math.abs(m.top-1.1)<1e-9);assert.ok(Math.abs(m.taken-.94)<1e-9);assert.ok(Math.abs(m.dealt-1.06)<1e-9);assert.equal(m.grip,1);
 const h=masteryEffects({'race.honors.handling.pct':.04},{format:'Pure'});assert.ok(Math.abs(h.grip-1.04)<1e-9);
 assert.equal(masteryEffects({'race.beast.topSpeed.pct':5}).top,1.2);
});
test('short track pick is stable and valid',()=>{const a=pickShortTrack('x:1'),b=pickShortTrack('x:1');assert.deepEqual(a,b);assert.ok(SHORT_TRACKS.some(t=>t.id===a.id));assert.equal(SHORT_TRACKS.length,15);});
test('the player field carries Mastery, rivals do not',()=>{
 const ru=id=>({id,driver:{},beasts:[{}],chariot:{}}),packet={setup:{playerId:'p',format:'Pure',entrants:[{ru:ru('p')},{ru:ru('r')}]},display:{arcade:{$mods:{'race.beast.topSpeed.pct':.1}}}};
 const f=arcadeField(packet),base=arcadeField({...packet,display:{arcade:{}}});
 assert.ok(f[0].handling.top>base[0].handling.top);assert.equal(f[1].handling.top,base[1].handling.top);assert.ok(f[0].mast&&!f[1].mast);
});
test('the player carries the career weapon and consumable into the race',()=>{
 const ru=id=>({id,driver:{},beasts:[{}],chariot:{}}),packet={setup:{playerId:'p',format:'Combat',entrants:[{ru:ru('p')},{ru:ru('r')}]},display:{arcade:{p:{weapon:'crossbow',item:'repair'}}}};
 const f=arcadeField(packet);assert.equal(f[0].weapon,'crossbow');assert.equal(f[0].item,'repair');assert.equal(f[1].weapon,'mace');assert.equal(f[1].item,null);
});
test('the Series pool is the 15 originals plus the 15 short circuits, about half each',()=>{
 let short=0;const N=3000,seen=new Set();for(let i=0;i<N;i++){const t=pickSeriesTrack('s'+i+':'+(i%7));if(t){short++;seen.add(t.id);}}
 assert.ok(short/N>0.45&&short/N<0.55,'short share '+short/N);assert.equal(seen.size,15);assert.deepEqual(pickSeriesTrack('a:1'),pickSeriesTrack('a:1'));
});
