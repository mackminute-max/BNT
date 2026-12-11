import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACK_IDS,VENUE_PICKS,SPECIES,WEAPONS,CONSUMABLES,CHARIOTS,ABILITY_PICKS,arcadeModeField,arcadeModeOptions,ANCESTRY_IDS} from '../src/arcade/arcade-mode.js';
import {SETTINGS} from '../src/arcade/venues.js';
const cfg={ancestry:'A04',sex:'female',species:'B03',chariot:'combat',weapon:'lance',item:'potion',track:'oval',venue:'N2',setting:'wild',ability:'thunder',format:'Combat',difficulty:'hard'};
test('picker lists: 30 tracks, 11 venues, 26 drivers worth of ancestries, 9 beasts, 3 chariots, 5 weapons, 12 consumables (4 + 8 wave-1 supplies)',()=>{
 const t=TRACK_IDS();assert.equal(t.length,30);assert.equal(new Set(t).size,30);assert.ok(!t.some(x=>/rally|drag|joust|practice|arena/.test(x)));
 assert.equal(VENUE_PICKS.length,11);assert.equal(ANCESTRY_IDS.length*2,26);assert.equal(SPECIES.length,9);assert.equal(CHARIOTS.length,3);assert.equal(WEAPONS.length,5);assert.equal(CONSUMABLES.length,12);assert.equal(ABILITY_PICKS().length,8);
 for(const [v,s] of VENUE_PICKS)assert.ok(SETTINGS[v]?.[s],'venue setting '+v+'/'+s);
});
test('field: player plus five rivals; Honors gives everyone the mace and no abilities to rivals',()=>{
 const f=arcadeModeField({...cfg,format:'Pure'});assert.equal(f.length,6);const me=f.find(e=>e.player);
 assert.equal(me.ancestry,'A04');assert.equal(me.sex,'female');assert.equal(me.chariot,'combat');assert.equal(me.weapon,'mace');assert.equal(me.item,'potion');assert.equal(me.abilities[0].tier,3);
 assert.ok(f.filter(e=>!e.player).every(e=>e.weapon==='mace'&&e.abilities.length===0));
 const c=arcadeModeField(cfg).find(e=>e.player);assert.equal(c.weapon,'lance');
});
test('options: every track builds a race',()=>{
 for(const id of TRACK_IDS()){const o=arcadeModeOptions({...cfg,track:id});assert.ok(o.path&&o.laps>=1,id);assert.equal(o.entrants.length,6);}
});
