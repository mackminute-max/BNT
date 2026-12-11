import {tuneGroup} from '../config/tuning.js';
import {SUPPLIES,SUPPLY_IDS} from '../arcade/consumables.js';
// Weapons and consumables as Market gear (Mack 2026-12-04, option A): bought in the Marketplace
// (Gear and Weapons tabs), equipped on the stable's chariot, and read by the arcade race.
// The generated chariot/beast/equipment market stays untouched (its golden vectors are frozen);
// gear lives in its own career section, s.m6.gear.
// Race supplies wave 1 (pre-balance C1): each answers an incident and has a fallback (arcade/consumables.js)
const SUPPLY_GEAR=Object.fromEntries(SUPPLY_IDS.map(id=>{const d=SUPPLIES[id];return [id,{kind:'consumable',name:d.name,text:d.text[0].toUpperCase()+d.text.slice(1)+'.',answers:d.answers,tier:d.tier,wave:1}];}));
export const GEAR=Object.freeze({
 mace:{kind:'weapon',name:'Flail-mace',text:'The standard weapon. Every chariot has one.',free:true},
 sword:{kind:'weapon',name:'Sword',text:'Short reach; strikes the driver or the beasts, never the chariot.'},
 lance:{kind:'weapon',name:'Combat Lance',text:'Longest reach; hold it lowered to the side and strike what it meets.'},
 javelin:{kind:'weapon',name:'Javelins',text:'Five thrown javelins a race.'},
 crossbow:{kind:'weapon',name:'Crossbow',text:'Ten bolts, long range, lighter hits.'},
 potion:{kind:'consumable',name:'Healing Potion',text:'Heals the driver 50% once, in the race.'},
 salve:{kind:'consumable',name:'Animal Salve',text:'Heals the most injured beast 50% once.'},
 stimulant:{kind:'consumable',name:'Stimulant',text:'+20% speed for 4 seconds.'},
 repair:{kind:'consumable',name:'Repair Kit',text:'Mends the chariot 50% once.'},
 ...SUPPLY_GEAR,
});
export const GEAR_PRICE=Object.freeze(tuneGroup('economy','gear','Market gear prices (Gold)',{sword:220,lance:360,javelin:180,crossbow:380,potion:60,salve:60,stimulant:80,repair:70,...Object.fromEntries(SUPPLY_IDS.map(id=>[id,SUPPLIES[id].price]))},[['sword','Sword',0,2000,5],['lance','Combat Lance',0,2000,5],['javelin','Javelins',0,2000,5],['crossbow','Crossbow',0,2000,5],['potion','Healing Potion',0,500,5],['salve','Animal Salve',0,500,5],['stimulant','Stimulant',0,500,5],['repair','Repair Kit',0,500,5],...SUPPLY_IDS.map(id=>[id,SUPPLIES[id].name,0,500,5])]));
export const isGear=id=>typeof id==='string'&&Object.hasOwn(GEAR,id);
export const gearName=id=>GEAR[id]?.name??null;
