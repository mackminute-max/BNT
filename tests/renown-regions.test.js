import test from 'node:test';
import assert from 'node:assert/strict';
import {initialRegions,accessible,accessibleRegions,championshipStatus,invitationalStatus,completeSeries,completeChampionship,completeInvitational,validateRegions,ORDINARY} from '../src/career/renown/regions.js';
import {initialRenown,settleSeries,settleGoal} from '../src/career/renown/ledger.js';

const earn=(r,faction,n)=>{for(let i=0;i<n;i++)settleSeries(r,{seq:r.through.series+1,host:faction,place:1,complete:true});};
test('Only the start region is open at first; a Sundaran start is refused',()=>{
 const g=initialRegions('N4');assert.deepEqual(accessibleRegions(g),['N4']);assert.throws(()=>initialRegions('N5'),/ordinary/);
});
test('Winning the home Championship opens the six other ordinary regions; Sundaran needs all seven',()=>{
 const g=initialRegions('N4');completeChampionship(g,'N4',true);
 assert.equal(accessible(g,'N1'),true);assert.equal(accessible(g,'N8'),true);assert.equal(accessible(g,'N5'),false);
 for(const id of ORDINARY)completeChampionship(g,id,true);
 assert.equal(accessible(g,'N5'),true);validateRegions(g);
});
test('A Championship needs 100 race-earned Renown, not Goal Renown',()=>{
 const r=initialRenown(),g=initialRegions('N4');
 for(let i=1;i<=10;i++)settleGoal(r,{seq:i,faction:'house-N4',renown:10,bonus:0});
 assert.equal(championshipStatus(g,r,'N4').ok,false);
 earn(r,'house-N4',5);assert.equal(championshipStatus(g,r,'N4').ok,true);
 assert.equal(championshipStatus(g,r,'N1').ok,false);
});
test('After the first win the Championship returns five completed Series later; a miss keeps it on offer',()=>{
 const r=initialRenown(),g=initialRegions('N4');earn(r,'house-N4',5);
 completeChampionship(g,'N4',false);assert.equal(championshipStatus(g,r,'N4').ok,true);
 completeChampionship(g,'N4',true);assert.equal(championshipStatus(g,r,'N4').ok,false);
 for(let i=0;i<4;i++)completeSeries(g);assert.equal(championshipStatus(g,r,'N4').ok,false);
 completeSeries(g);assert.equal(championshipStatus(g,r,'N4').ok,true);
 for(let i=0;i<20;i++)completeSeries(g);assert.equal(championshipStatus(g,r,'N4').ok,true);   // missed availability stays
 completeChampionship(g,'N4',false);assert.equal(championshipStatus(g,r,'N4').ok,false);       // entered: clock resets
 assert.equal(g.victories.N4,1);
});
test('The Invitational unlocks at 50 total faction Renown and recurs three Series after it was run',()=>{
 const r=initialRenown(),g=initialRegions('N4');
 assert.equal(invitationalStatus(g,r,'N4').ok,false);
 settleGoal(r,{seq:1,faction:'house-N4',renown:50,bonus:0});assert.equal(invitationalStatus(g,r,'N4').ok,true);
 completeInvitational(g,'N4');assert.equal(invitationalStatus(g,r,'N4').ok,false);
 for(let i=0;i<3;i++)completeSeries(g);assert.equal(invitationalStatus(g,r,'N4').ok,true);
});
test('The validator rejects a victory in a region that was never opened',()=>{
 const g=initialRegions('N4');g.victories.N1=1;assert.throws(()=>validateRegions(g));
});
