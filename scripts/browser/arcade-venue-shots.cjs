// Build-prep (Stage 1b): screenshots each Arcade Mode venue on an oval for the picker images.
// Usage: node scripts/browser/arcade-venue-shots.cjs [outDir]   (run `npm run build:arcade-test` first)
const {chromium}=require('playwright'),path=require('path');
const V=[['classic','wild','classic'],['N1','wild','n1'],['N2','wild','n2'],['N3','wild','n3'],['N4','wild','n4'],['N5','wild','n5'],['N6','wild','n6'],['N7','wild','n7'],['N8','wild','n8'],['N4','cwild','n4caverns'],['N5','pwild','n5prestige']];
(async()=>{const out=process.argv[2]||'/tmp/venues';require('fs').mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const [venue,setting,name] of V){const p=await b.newPage({viewport:{width:960,height:540}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+path.resolve('dist/arcade-race-test.html'));
 await p.evaluate(c=>localStorage.setItem('bnt-arcade-test-setup2',JSON.stringify(c)),{venue,setting,track:'oval',laps:1,rivals:2,tod:'day',weather:'Clear',format:'Pure'});
 await p.reload();await p.waitForTimeout(1500);await p.keyboard.press('Enter');
 let fr=null;for(let i=0;i<40&&!fr;i++){await p.waitForTimeout(500);for(const f of p.frames()){if(await f.evaluate(()=>!!document.getElementById('introGo')).catch(()=>false))fr=f;}}
 if(!fr){console.log(name,'no frame');await p.close();continue;}
 await fr.evaluate(()=>document.getElementById('introGo').click());await p.waitForTimeout(9000);
 await fr.addStyleTag({content:'#arcade-root{display:none!important}'}).catch(()=>{});
 await p.screenshot({path:out+'/'+name+'.png'});console.log(name,errs.length?errs:'ok');await p.close();}
await b.close();})();
