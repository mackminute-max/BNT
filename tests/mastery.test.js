import test from 'node:test';
import assert from 'node:assert/strict';
import {TALENTS,TALENT_BY_ID,BRANCHES,fullCost,talentsOf,COSTS} from '../src/career/mastery/catalog.js';
import {initialMastery,buildCost,buildProblems,review,commit,earn,available,savePreset,recallPreset,buyExchange,maxLegalBuildCost,exchangeExcess,exchangeUnlocked,validateMastery,branchInvested,EXCHANGE} from '../src/career/mastery/build.js';

const rich=()=>{const m=initialMastery();earn(m,1000);return m;};
// A strong legal Patron path: foundation, specialization, a Shared Mastery, a Keystone, then the Capstone.
const patronPath=()=>({'established-stable':1,'shrewd-negotiator':3,'purse-collector':3,'lucrative-contracts':2,'preferred-customer':1,'financial-reserve':1,'commercial-network':1,'fortune-favors':1,'influential-patron':1,'renowned-patron':1,'merchant-prince':1});

test('Catalog: six branches, unique ids, one Capstone per branch, six Shared Masteries, valid group members',()=>{
 assert.equal(new Set(TALENTS.map(t=>t.id)).size,TALENTS.length);
 for(const b of BRANCHES){const ts=talentsOf(b);assert.equal(ts.filter(t=>t.tier==='capstone').length,1,b);assert.ok(ts.filter(t=>t.tier===3).length>=2,b);}
 assert.equal(TALENTS.filter(t=>t.tier==='shared').length,6);
 for(const t of TALENTS){assert.ok(t.effect.length&&t.effect.every(e=>typeof e[0]==='string'&&Number.isFinite(e[1])),t.id);if(t.tier!=='shared'&&t.tier!=='capstone')assert.ok([1,2,3].includes(t.tier),t.id);}
 for(const t of TALENTS)if(t.group)assert.ok(TALENTS.filter(x=>x.group===t.group).length>=2,t.group);
});
test('Race-engine effects are relative percentages (MAST-030)',()=>{
 for(const t of TALENTS)for(const [k,v] of t.effect)if(k.startsWith('race.')&&!/\.(pct|uses)$/.test(k))assert.fail(t.id+' '+k);
});
test('Every branch can reach its Capstone and a complete legal build is affordable to define',()=>{
 for(const b of BRANCHES){
  const ts=talentsOf(b),owned={};
  // greedy: take every non-excluded talent at full rank, preferring cheaper group members, then add a shared mastery
  const used=new Set();
  for(const t of ts.filter(t=>t.tier!=='capstone')){if(t.group&&used.has(t.group))continue;if(t.group)used.add(t.group);owned[t.id]=t.ranks;}
  owned['racing-dynasty']=1;owned[ts.find(t=>t.tier==='capstone').id]=1;
  assert.deepEqual(buildProblems(owned),[],b);
 }
 assert.ok(maxLegalBuildCost()>150&&maxLegalBuildCost()<400,String(maxLegalBuildCost()));
});
test('The Patron path is legal; exclusive choices, one Shared and one Capstone are enforced',()=>{
 assert.deepEqual(buildProblems(patronPath()),[]);
 assert.match(buildProblems({...patronPath(),'frugal-management':1})[0],/cannot be owned together/);
 assert.match(buildProblems({...patronPath(),'the-long-game':1})[0],/one Shared/i);
 assert.match(buildProblems({...patronPath(),'lord-of-beasts':1}).join(' '),/one Capstone/i);
 const noShared=patronPath();delete noShared['fortune-favors'];assert.match(buildProblems(noShared).join(' '),/Shared Mastery first/);
 assert.match(buildProblems({'lucrative-contracts':2}).join(' '),/foundation/);
 assert.match(buildProblems({'shrewd-negotiator':9}).join(' '),/invalid rank/);
});
test('Capstones need branch depth and a Keystone, not just points',()=>{
 const o={'fortune-favors':1,'merchant-prince':1};assert.match(buildProblems(o).join(' '),/needs 20 MP/);
 const p=patronPath();delete p['influential-patron'];delete p['renowned-patron'];assert.match(buildProblems(p).join(' '),/Keystone|needs 20/);
});
test('A draft changes nothing until confirmed; confirm validates the whole build and the budget',()=>{
 const m=initialMastery();earn(m,10);
 const r=review(m,patronPath());assert.equal(r.ok,false);assert.match(r.problems.join(' '),/costs/);
 assert.throws(()=>commit(m,patronPath()));assert.deepEqual(m.owned,{});
 const ok=commit(m,{'shrewd-negotiator':3,'purse-collector':3});assert.deepEqual(ok.grants,[]);assert.equal(available(m),4);validateMastery(m);
 assert.throws(()=>commit(m,{},{inChampionship:true}),/championship/);
});
test('Free respecialization; one-time grants pay once and never again after refund and repurchase',()=>{
 const m=rich();
 assert.deepEqual(commit(m,{'established-stable':1}).grants,['gold-300']);
 assert.deepEqual(commit(m,{}).grants,[]);assert.equal(available(m),1000);
 assert.deepEqual(commit(m,{'established-stable':1}).grants,[]);assert.deepEqual(m.claims,['gold-300']);validateMastery(m);
});
test('Presets store builds only; recall gives a reviewed draft and cannot bypass claims or budget',()=>{
 const m=rich();commit(m,patronPath());savePreset(m,'Merchant',m.owned);commit(m,{});
 const {draft,review:r}=recallPreset(m,'Merchant');assert.equal(r.ok,true);assert.deepEqual(m.owned,{});
 assert.deepEqual(r.grants,[]);                       // established-stable was already claimed
 assert.throws(()=>savePreset(m,'Bad',{'lucrative-contracts':2}));
 for(let i=0;i<7;i++)savePreset(m,'p'+i,{});assert.throws(()=>savePreset(m,'one more',{}),/up to/);
 m.owned=structuredClone(draft);validateMastery(m);
});
test('Exchange: closed until a complete legal build is affordable, then only genuinely spare points',()=>{
 const m=initialMastery();earn(m,maxLegalBuildCost()-1);assert.equal(exchangeUnlocked(m),false);assert.throws(()=>buyExchange(m,'supply-cache'),/legal build/);
 earn(m,1);assert.equal(exchangeUnlocked(m),true);assert.equal(exchangeExcess(m),0);assert.throws(()=>buyExchange(m,'supply-cache'),/spare/);
 earn(m,7);buyExchange(m,'supply-cache');assert.equal(m.spent,6);assert.equal(exchangeExcess(m),1);
 earn(m,30);buyExchange(m,'founders-mark');assert.throws(()=>buyExchange(m,'founders-mark'),/Already/);validateMastery(m);
 commit(m,{});assert.equal(exchangeExcess(m),m.earned-m.spent-maxLegalBuildCost());   // refunding never raises excess
});
test('Pacing: a focused path to the first Capstone costs about what the existing LP earning supports',()=>{
 const c=buildCost(patronPath());assert.ok(c>=30&&c<=60,String(c));
});
