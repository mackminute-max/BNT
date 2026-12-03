import test from 'node:test';
import assert from 'node:assert/strict';
import {UPGRADES,stockAtRenewal,initialUpgrades,purchaseCheck,buy,activeUpgrades,combineDiscounts,priced,validateUpgrades,superseded,upgradesOf} from '../src/career/renown/upgrades.js';
import {UPGRADE_CATALOG} from '../src/career/renown/upgrades.generated.js';
import {initialRenown,settleGoal,settleSeries,wallet,factionTotal,validateRenown} from '../src/career/renown/ledger.js';

const rich=(faction,renown=300,bonus=1000)=>{const r=initialRenown();settleGoal(r,{seq:1,faction,renown,bonus});return r;};
test('The catalog has 132 unique upgrades and every prerequisite exists',()=>{
 assert.equal(UPGRADE_CATALOG.length,132);assert.equal(new Set(UPGRADE_CATALOG.map(u=>u.id)).size,132);
 for(const u of UPGRADE_CATALOG){for(const a of u.after)assert.ok(UPGRADES[a],u.id+' needs '+a);assert.ok(Number.isInteger(u.renown)&&Number.isInteger(u.rep)&&u.rep>0,u.id);}
});
test('Approved prices: Trade Terms 25/20, Preferred Buyer 75/40, House Stock 100/50, Kingmaker 100/100',()=>{
 const p=id=>[UPGRADES[id].renown,UPGRADES[id].rep];
 assert.deepEqual(p('house-N4:trade-terms'),[25,20]);assert.deepEqual(p('house-N4:preferred-buyer'),[75,40]);assert.deepEqual(p('house-N4:house-stock'),[100,50]);
 assert.deepEqual(p('house-N5:kingmaker'),[100,100]);assert.deepEqual(p('house-N5:private-stockyards'),[100,120]);assert.deepEqual(p('authority:steward-s-leniency'),[0,15]);
});
test('A purchase needs faction Renown, the wallet and the earlier tier; spending leaves Renown alone',()=>{
 const r=initialRenown(),st=initialUpgrades();
 assert.match(purchaseCheck(r,st,'house-N4:trade-terms',{}).reason,/Renown/);
 settleGoal(r,{seq:1,faction:'house-N4',renown:100,bonus:0});assert.match(purchaseCheck(r,st,'house-N4:trade-terms',{}).reason,/Costs 20/);
 const r2=rich('house-N4',100,200),s2=initialUpgrades();
 assert.match(purchaseCheck(r2,s2,'house-N4:preferred-buyer',{}).reason,/Trade Terms first/);
 buy(r2,s2,'house-N4:trade-terms');assert.equal(wallet(r2),180);assert.equal(factionTotal(r2,'house-N4'),100);
 buy(r2,s2,'house-N4:preferred-buyer');assert.deepEqual(activeUpgrades(s2),['house-N4:preferred-buyer']);assert.equal(superseded(s2,'house-N4:trade-terms'),true);
 assert.match(purchaseCheck(r2,s2,'house-N4:trade-terms',{}).reason,/Already/);validateUpgrades(s2);validateRenown(r2);
});
test('Regional services need presence; neutral services work anywhere; leniency allows one pending',()=>{
 const r=rich('house-N4',0,500),st=initialUpgrades();
 assert.match(purchaseCheck(r,st,'house-N4:local-mechanic',{present:false}).reason,/in this region/);
 buy(r,st,'house-N4:local-mechanic',{present:true});buy(r,st,'house-N4:local-mechanic',{present:true});assert.deepEqual(st.owned,[]);
 buy(r,st,'authority:steward-s-leniency');assert.equal(st.pending.leniency,true);assert.match(purchaseCheck(r,st,'authority:steward-s-leniency').reason,/pending/);
});
test('Cross-faction chains: Kingmaker needs CRA Trusted Agent and its predecessor',()=>{
 const r=initialRenown();settleGoal(r,{seq:1,faction:'authority',renown:100,bonus:500});settleGoal(r,{seq:2,faction:'house-N5',renown:100,bonus:500});
 const st=initialUpgrades();assert.match(purchaseCheck(r,st,'house-N5:kingmaker').reason,/Trusted Agent first/);
 buy(r,st,'authority:agent-s-cut');buy(r,st,'authority:trusted-agent');buy(r,st,'house-N5:kingmaker');
 assert.deepEqual(activeUpgrades(st),['house-N5:kingmaker']);
});
test('House Stock is limited to three nations',()=>{
 const r=initialRenown();for(const [i,f] of ['house-N1','house-N2','house-N3','house-N4'].entries())settleGoal(r,{seq:i+1,faction:f,renown:100,bonus:100});
 const st=initialUpgrades();for(const f of ['house-N1','house-N2','house-N3'])buy(r,st,f+':house-stock');stockAtRenewal(st);assert.deepEqual(st.stocked,['house-N1','house-N2','house-N3']);
 assert.match(purchaseCheck(r,st,'house-N4:house-stock').reason,/three nations/);validateUpgrades(st);
});
test('Discount stacking: strongest per category, categories multiply, 40% cap, rounding up with minimum 1',()=>{
 assert.ok(Math.abs(combineDiscounts([[.15],[.15],[.2]])-.4)<1e-9);                       // 1 - .85*.85*.8 = 42.2% capped at 40%
 assert.ok(Math.abs(combineDiscounts([[.2,.15]])-.2)<1e-9);                               // same category does not add
 assert.ok(Math.abs(combineDiscounts([[.1],[.1]])-(1-.81))<1e-9);
 assert.equal(priced(50,.2),40);assert.equal(priced(7,.15),6);assert.equal(priced(1,.4),1);assert.equal(priced(3,.4),2);
});
test('Validator rejects an upgrade owned without its prerequisite and an unknown id',()=>{
 const st=initialUpgrades();st.owned.push('house-N4:preferred-buyer');assert.throws(()=>validateUpgrades(st),/prerequisite/);
 const s2=initialUpgrades();s2.owned.push('nope');assert.throws(()=>validateUpgrades(s2));
});
