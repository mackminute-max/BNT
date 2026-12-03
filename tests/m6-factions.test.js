import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../scripts/e5-d/m4/fixture.mjs';import {validateM6} from '../src/career/m6/schema.js';import {createM6,transactM6} from '../src/career/m6/current.js';import {makeE5Command} from '../src/career/championships/e5/contracts.js';
import {FACTION_IDS,FACTIONS,standing,factionsAfterSeries,addFavor,addEarned,stockUnique,factionDiscount,initialFactions,wallet,credit,factionBoons,matchShare,validateFactions} from '../src/career/m6/factions.js';
import {drawBoon} from '../src/career/p3/boons.js';
import {fingerprint} from '../src/career/cycles/contracts.js';
import {BOONS} from '../src/sim/endowments.js';
import {renewHome} from '../src/career/m6/markets.js';
import {refreshPresentationMetadata} from '../src/career/m6/presentation.js';
import {wagerResult,layOdds} from '../src/career/m6/gambling.js';
import {m6FactionsPage} from '../src/management/m6-factions.js';
const f=fixture('veteran','faction-test');const initial=()=>validateM6(createM6(f.store.state,{version:1,nationality:'N1',ancestry:'A01',sex:'female',startingNation:'N1'}));
test('Authority, the Ring and a House for every nation; standings by earned Reputation',()=>{assert(FACTION_IDS.includes('authority')&&FACTION_IDS.includes('ring'));assert.equal(FACTION_IDS.filter(id=>id.startsWith('house-')).length,8);for(const id of FACTION_IDS)assert.equal(BOONS[FACTIONS[id].boon]?.style,'Faction');assert.equal(standing(0),'Unknown');assert.equal(standing(30),'Known');assert.equal(standing(80),'Respected');assert.equal(standing(150),'Honoured');assert.equal(standing(300),'Legend');});
test('Series Reputation is shared by how well the races match each faction',()=>{assert.equal(matchShare('authority',[{format:'Pure',kind:'Oval',type:'Oval'},{format:'Combat',kind:'Oval',type:'Oval'}],'N1'),.5);assert.equal(matchShare('authority',[{format:'Pure',kind:'Oval',type:'Short Oval'}],'N1'),.5,'right format, other track type: half credit');assert.equal(matchShare('house-N1',[{format:'Pure',kind:'Oval',type:'Oval'}],'N1'),.5);assert.equal(matchShare('house-N1',[{format:'Pure',kind:'Circuit',type:'Circuit'}],'N1'),1);assert.equal(matchShare('house-N1',[{format:'Pure',kind:'Circuit'}],'N2'),0);});
test('old favor meters carry positive favor over as earned Reputation',()=>{const s=initial();s.m6.factions={version:1,favor:Object.fromEntries(FACTION_IDS.map(id=>[id,id==='ring'?40:-20])),quests:{},done:[],banner:null,pending:[],stocked:[],log:[]};validateFactions(s);addEarned(s,'ring',0,'touch');assert.equal(s.m6.factions.version,2);assert.equal(s.m6.factions.earned.ring,40);assert.equal(s.m6.factions.earned.authority,0);validateFactions(s);});
test('a bet against your own turnout pays when it does not win',()=>{const rows=[{id:'rival',status:'Finished',place:1},{id:'me',status:'Finished',place:2}],w={entrantId:'me',stake:10,odds:layOdds(.3),lay:true};assert.equal(wagerResult(w,rows).outcome,'Won');assert.equal(wagerResult({...w,lay:false},rows).outcome,'Lost');assert(layOdds(.3)<2);});

