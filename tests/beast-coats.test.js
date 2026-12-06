import test from 'node:test';
import assert from 'node:assert/strict';
import {COAT_INFO,coatIndex,coatLine} from '../src/career/coats.js';
import {COATS} from '../src/arcade/beasts.js';
import {generateIdentity} from '../src/career/m5/generation.js';
test('coat info matches the arcade engine coats',()=>{
 for(const sp of Object.keys(COATS)){assert.equal(COAT_INFO[sp].length,COATS[sp].length);COATS[sp].forEach((c,i)=>assert.equal(COAT_INFO[sp][i][0],c.name));}
});
test('beast identities carry a stable coat number',()=>{
 const a=generateIdentity(['t','beast',1],{category:'beast',tier:'Standard',speciesId:'B01'}),b=generateIdentity(['t','beast',1],{category:'beast',tier:'Standard',speciesId:'B01'});
 assert.ok([0,1,2].includes(a.coatIndex));assert.equal(a.coatIndex,b.coatIndex);
 const seen=new Set();for(let i=0;i<30;i++)seen.add(generateIdentity(['t','beast',i],{category:'beast',tier:'Standard',speciesId:'B01'}).coatIndex);assert.equal(seen.size,3);
});
test('fallback and line text',()=>{assert.equal(coatIndex({coatIndex:2},'x'),2);assert.ok([0,1,2].includes(coatIndex({},'x')));assert.match(coatLine('B01',0),/^Bay: /);});
