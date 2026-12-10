// Reusable check (Stage 1a): opens the arcade test page with a consumable and weapon chosen,
// screenshots the intro card, HUD (with the consumable art slot), pause menu and results,
// and fails on page errors. Usage: node scripts/browser/arcade-restyle-check.cjs [outDir]
// (run `npm run build:arcade-test` first; mkdir dist if missing).
const {chromium}=require('playwright'),path=require('path');
(async()=>{const out=process.argv[2]||'/tmp/restyle';require('fs').mkdirSync(out,{recursive:true});
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve('dist/arcade-race-test.html'));await p.waitForTimeout(2500);
await p.evaluate(()=>{localStorage.setItem('bnt-arcade-test-setup2',JSON.stringify({item:'potion'}));});
await p.reload();await p.waitForTimeout(2500);await p.screenshot({path:out+'/0-setup.png'});
await p.keyboard.press('Enter');await p.waitForTimeout(8000);
let fr=null;for(const f of p.frames()){const ok=await f.evaluate(()=>!!document.getElementById('introGo')).catch(()=>false);if(ok)fr=f;}
if(!fr){console.log('no viewer frame');await b.close();process.exit(1);}
await p.screenshot({path:out+'/1-intro.png'});
await fr.evaluate(()=>document.getElementById('introGo').click());await p.waitForTimeout(12000);
await p.screenshot({path:out+'/2-hud.png'});
await p.keyboard.press('Escape');await p.waitForTimeout(800);await p.screenshot({path:out+'/3-pause.png'});
const item=await fr.evaluate(()=>!!document.querySelector('.pip.art img'));
console.log({errs,itemArt:item});await b.close();process.exit(errs.length?1:0);})();
