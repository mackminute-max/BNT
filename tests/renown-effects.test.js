// Faction upgrade and Mastery effects in the career (Step 1, 2026-12-03).
import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';
import {validateM6} from '../src/career/m6/schema.js';
import {createM6,transactM6} from '../src/career/m6/current.js';
import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {actionCommand} from '../src/management/model.js';
import {settleGoal,overall} from '../src/career/renown/ledger.js';
import {purchaseDiscount,trainingDiscount,championshipTerms,entryDiscount,effectReport,applyService} from '../src/career/renown/effects.js';
import {upkeepCut,buildCut,gradeBonus} from '../src/career/m6/upgrades.js';
import {trainingQuote} from '../src/career/m6/stable-care.js';
import {UPGRADE_CATALOG} from '../src/career/renown/upgrades.generated.js';
import {TALENTS} from '../src/career/mastery/catalog.js';

const f=fixture('veteran','renown-effects');
const initial=()=>validateM6(createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'}));
const grant=(s,faction,renown,bonus)=>{const l=s.m6.renown.ledger;settleGoal(l,{seq:l.through.goal+1,faction,renown,bonus});s.championshipFoundation.facts.reputation=overall(l);return s;};
let n=0;const run=(s,type,payload)=>transactM6(s,makeE5Command(s,type,{...payload,confirmed:true},'fx'+(n++))).state;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} vs ${b}`);

test('Purchase discounts: strongest per category, categories multiply, 40% cap',()=>{
 let s=initial();grant(s,'house-N1',200,600);grant(s,'house-N5',200,600);grant(s,'house-N7',200,600);s=validateM6(s);
 const beast={category:'beast',price:100},combat={category:'equipment',template:{combat:2}};
 near(purchaseDiscount(s,beast),0);
 for(const id of ['house-N1:breeder-s-connections','house-N1:preferred-breeder','house-N5:international-stock-exchange'])s=run(s,'m6.renownBuy',{upgradeId:id});
 near(purchaseDiscount(s,beast),.10);near(purchaseDiscount(s,beast,{origin:20}),1-.8*.9);near(purchaseDiscount(s,combat),0);
 s.m6.mastery.owned={'shrewd-negotiator':3};near(purchaseDiscount(s,beast,{origin:20}),1-.8*.9*.94);
 near(purchaseDiscount(s,beast,{origin:20,tree:30}),.4);
});
test('A real market purchase charges the stacked price',()=>{
 let s=initial();grant(s,'house-N7',100,100);s=validateM6(s);s=run(s,'m6.renownBuy',{upgradeId:'house-N7:haggler'});
 const r=s.management.registries,offer=Object.values(r.marketOffers).find(o=>o.available&&['beast','chariot','equipment'].includes(o.category)&&o.price<=s.career.treasury);
 const g=s.career.treasury,d=purchaseDiscount(s,offer,{origin:0,tree:5});
 s=transactM6(s,actionCommand(s,'market.acquire',{offerId:offer.id,term:null},'fx-buy')).state;assert.equal(s.career.treasury,g-Math.ceil(offer.price*(1-d)-1e-9));
});
test('Training discounts follow kind and attribute and lower the quote',()=>{
 let s=initial();grant(s,'house-N3',100,100);grant(s,'authority',100,100);s=validateM6(s);
 s=run(s,'m6.renownBuy',{upgradeId:'house-N3:turf-school'});s=run(s,'m6.renownBuy',{upgradeId:'authority:accredited-instructor'});
 near(trainingDiscount(s,'driver','nerve'),.1);near(trainingDiscount(s,'driver','driving'),.1);near(trainingDiscount(s,'beast','speed'),0);
 s.m6.mastery.owned={'accelerated-training':2};near(trainingDiscount(s,'driver','nerve'),1-.9*.9);
 const rec={training:{},attributes:{nerve:50}};assert.equal(trainingQuote(rec,'nerve',2,'rep').rep,20);assert.equal(trainingQuote(rec,'nerve',2,'rep',.19).rep,17);
});
test('Mastery feeds upkeep, building and market grade; championship terms freeze prizes and repairs',()=>{
 const s=initial();assert.equal(upkeepCut(s),0);assert.equal(gradeBonus(s),0);
 s.m6.mastery.owned={'frugal-management':3,'workshop-efficiency':2,'preferred-customer':1,'purse-collector':0,'lucrative-contracts':2,'influential-patron':1};
 assert.equal(upkeepCut(s),12);assert.equal(buildCut(s),10);assert.equal(gradeBonus(s),1);
 const t=championshipTerms(s);assert.deepEqual(t.race,{});assert.equal(t.abilitySlots,1);s.m6.mastery.owned['second-ability']=1;assert.equal(championshipTerms(s).abilitySlots,2);delete s.m6.mastery.owned['second-ability'];s.m6.mastery.owned['beast-whisperer']=2;near(championshipTerms(s).race['race.beast.handling.pct'],.04);delete s.m6.mastery.owned['beast-whisperer'];near(t.placement,.1);near(t.repair,.1);near(t.prize,0);// Influential Patron pays through the capped Legacy patron hook only (M1: was counted twice)
 grant(s,'ring',100,100);s.m6.renown.upgrades.owned.push('ring:commercial-patronage');near(championshipTerms(s).placement,.2);
 grant(s,'authority',100,100);s.m6.renown.upgrades.owned.push('authority:professional-accreditation');near(entryDiscount(s),.1);
});
test('Regional services restore owned assets, capped at 100',()=>{
 const s=initial(),c=Object.values(s.management.registries.chariots)[0],b=Object.values(s.management.registries.beasts)[0];
 c.condition=40;c.integrity=90;b.condition=95;applyService(s,'house-N4:local-mechanic');assert.equal(c.condition,70);assert.equal(c.integrity,100);assert.equal(b.condition,100);
});
test('The effect report covers every upgrade and talent',()=>{
 const r=effectReport();assert.equal(r.upgrades.length,UPGRADE_CATALOG.length);assert.equal(r.talents.length,TALENTS.length);
 assert.equal(r.upgrades.filter(u=>u.where==='not yet placed').length,0,r.upgrades.filter(u=>u.where==='not yet placed').map(u=>u.id).join());
});
