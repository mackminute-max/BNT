// Career gear (s.m6.gear): the weapons the stable owns, its consumable stock, and what is equipped.
// Bought in the Marketplace, changed only between Series, and sent to the arcade race as the player's
// weapon and consumable. The equipped consumable is spent once per official Series race.
import {GEAR,GEAR_PRICE,isGear} from '../gear.js';
export const GEAR_VERSION=1;
export const initialGear=()=>({version:GEAR_VERSION,weapons:[],items:{},equipped:{weapon:'mace',item:null}});
export const gearOf=s=>s.m6.gear??initialGear();
const sealed=s=>{if(s.championshipFoundation.activeId)throw Error('Gear can only be changed between Series');};
export function validateGear(s){
 const g=s.m6.gear;if(g===undefined)return;
 if(!g||g.version!==GEAR_VERSION||!Array.isArray(g.weapons)||!g.items||typeof g.items!=='object'||!g.equipped)throw Error('Invalid gear state');
 for(const w of g.weapons)if(!isGear(w)||GEAR[w].kind!=='weapon'||GEAR[w].free)throw Error('Invalid owned weapon');
 for(const [id,n] of Object.entries(g.items))if(!isGear(id)||GEAR[id].kind!=='consumable'||!Number.isInteger(n)||n<0||n>99)throw Error('Invalid gear stock');
 const {weapon,item}=g.equipped;
 if(weapon!=='mace'&&!g.weapons.includes(weapon))throw Error('Equipped weapon not owned');
 if(item!==null&&!(g.items[item]>=0&&isGear(item)&&GEAR[item].kind==='consumable'))throw Error('Equipped consumable invalid');
}
export function gearBuy(s,{gearId}){
 sealed(s);if(!isGear(gearId)||GEAR[gearId].free)throw Error('Unknown gear');
 const price=GEAR_PRICE[gearId],g=s.m6.gear??=initialGear();
 if(GEAR[gearId].kind==='weapon'&&g.weapons.includes(gearId))throw Error('You already own the '+GEAR[gearId].name);
 if(s.career.treasury<price)throw Error(`${GEAR[gearId].name} costs ${price} Gold`);
 if(GEAR[gearId].kind==='consumable'&&(g.items[gearId]??0)>=99)throw Error('Stock is full');
 s.career.treasury-=price;
 if(GEAR[gearId].kind==='weapon'){g.weapons.push(gearId);if(g.equipped.weapon==='mace')g.equipped.weapon=gearId;}
 else{g.items[gearId]=(g.items[gearId]??0)+1;g.equipped.item??=gearId;}
 return {gearId,price};
}
// gearId null clears the consumable slot; the weapon slot falls back to the flail-mace
export function gearEquip(s,{kind,gearId}){
 sealed(s);const g=s.m6.gear??=initialGear();
 if(kind==='weapon'){const id=gearId??'mace';if(id!=='mace'&&!g.weapons.includes(id))throw Error('You do not own that weapon');g.equipped.weapon=id;}
 else if(kind==='item'){if(gearId!==null&&!((g.items[gearId]??0)>0))throw Error('None in stock');g.equipped.item=gearId;}
 else throw Error('Unknown gear slot');
 return {kind,gearId:gearId??null};
}
// The weapon and consumable the race gets for the player.
export function raceLoadout(s){const g=gearOf(s),item=g.equipped.item&&(g.items[g.equipped.item]??0)>0?g.equipped.item:null;return {weapon:g.equipped.weapon,item};}
// Called once per official Series race: the carried consumable is used up.
export function spendRaceItem(s){const g=s.m6?.gear;if(!g)return null;const id=g.equipped.item;if(!id||!((g.items[id]??0)>0))return null;g.items[id]--;if(g.items[id]===0)g.equipped.item=null;return id;}
// Race Day / Series entry preview (pre-balance C1, for the X5 screens): the equipped supply, the stock,
// the official races ahead and what will be left. One unit goes per official race, used or not; when
// the stock runs out the later races carry none (no substitute). short: races that will go without.
export function supplyPlan(s,races=1){
 const g=gearOf(s),id=g.equipped.item,stock=id?(g.items[id]??0):0,n=Math.max(0,Math.floor(Number(races)||0));
 return {item:id,name:id?GEAR[id]?.name??null:null,answers:id?GEAR[id]?.answers??null:null,stock,races:n,spend:Math.min(stock,n),left:Math.max(0,stock-n),short:id?Math.max(0,n-stock):0};
}
