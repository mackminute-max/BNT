import test from 'node:test';
import assert from 'node:assert/strict';
import {specialBoard} from '../src/career/m6/world.js';
import {ARENA_IDS} from '../src/arcade/arenas.js';
test('Arena Death Match appears on the special board with an arena id',()=>{
 let found=null;
 for(let i=0;i<40&&!found;i++)for(const d of specialBoard('arena-career-'+i,'N3',{tier:1,epoch:0,prestigeWon:false}))if(d.m6.special.kind==='arena')found=d;
 assert.ok(found,'arena should rotate onto the board');
 const e=found.m6.events[0];assert.ok(ARENA_IDS.includes(e.arenaId));assert.equal(found.offer.value.schedule.length,1);assert.match(found.offer.value.name,/Blood Ring|Last Chariot|Iron Pit|Sandpit|Bone Yard/);
});
