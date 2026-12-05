import test from 'node:test';
import assert from 'node:assert/strict';
import {initialGear,gearBuy,gearEquip,raceLoadout,spendRaceItem,validateGear} from '../src/career/m6/gear-state.js';
const career=(gold=1000)=>({career:{treasury:gold},championshipFoundation:{activeId:null},m6:{}});
test('buying a weapon equips it, a consumable fills the slot, both cost Gold',()=>{
 const s=career();gearBuy(s,{gearId:'crossbow'});gearBuy(s,{gearId:'potion'});gearBuy(s,{gearId:'potion'});
 assert.equal(s.career.treasury,1000-380-120);assert.deepEqual(raceLoadout(s),{weapon:'crossbow',item:'potion'});validateGear(s);
});
test('gear cannot be bought twice or without Gold, nor changed during a Series',()=>{
 const s=career(200);assert.throws(()=>gearBuy(s,{gearId:'lance'}),/costs/);gearBuy(s,{gearId:'javelin'});assert.throws(()=>gearBuy(s,{gearId:'javelin'}),/already own/);
 s.championshipFoundation.activeId='x';assert.throws(()=>gearBuy(s,{gearId:'potion'}),/between Series/);assert.throws(()=>gearEquip(s,{kind:'weapon',gearId:null}),/between Series/);
});
test('equip falls back to the mace; the consumable is spent once per race',()=>{
 const s=career();gearBuy(s,{gearId:'sword'});gearEquip(s,{kind:'weapon',gearId:null});assert.equal(raceLoadout(s).weapon,'mace');
 gearBuy(s,{gearId:'repair'});assert.equal(spendRaceItem(s),'repair');assert.equal(raceLoadout(s).item,null);assert.equal(spendRaceItem(s),null);validateGear(s);
});
test('no gear state means the mace and nothing else',()=>{assert.deepEqual(raceLoadout(career()),{weapon:'mace',item:null});assert.equal(initialGear().version,1);});
