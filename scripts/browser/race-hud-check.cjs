// Reusable check: starts a race on the arcade test page and reads the Condition/Fatigue HUD bars.
// Usage: node scripts/browser/race-hud-check.cjs (after npm run build:arcade)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve('dist/arcade-race-test.html')+'');await p.waitForTimeout(3000);
await p.keyboard.press('Enter');await p.waitForTimeout(8000);
for(const f of p.frames()){const ok=await f.evaluate(()=>{const g=document.getElementById('introGo');if(g){g.click();return true;}return false;}).catch(()=>false);if(ok){console.log('started');var fr=f;}}
await p.waitForTimeout(25000);await p.screenshot({path:'/tmp/race-hud.png'});
const w=id=>fr.evaluate(id=>{const e=document.getElementById(id);return e&&[e.style.width,e.style.background];},id);
console.log(errs, await w('fatBeasts'), await w('fatDriver'), await w('hpBeasts'));await b.close();})();
