// Reusable check (WBNT broadcast cameras, 2026-12-11): runs the arcade test page with the broadcast
// camera on autopilot, saves a screenshot every few seconds and reports page errors, the WBNT mark and the
// camera tags seen. Usage: npm run build:arcade-test && node scripts/browser/arcade-broadcast-check.cjs [track] [seconds]
const {chromium}=require('playwright');
const track=process.argv[2]||'oval',secs=+(process.argv[3]||40);
(async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),errs=[];
 const p=await b.newPage({viewport:{width:1280,height:720}});
 p.on('pageerror',e=>errs.push('page: '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text());});
 await p.addInitScript(c=>{try{localStorage.setItem('bnt-arcade-test-setup2',JSON.stringify(c));}catch{}},{laps:1,track,camera:process.env.CAM||'watch',format:'Combat',venue:'N2',setting:'wild',tod:'day'});
 await p.goto('file://'+require('path').resolve('dist/arcade-race-test.html'));await p.waitForTimeout(1500);
 await p.click('.go').catch(()=>errs.push('could not click the race button'));await p.waitForTimeout(2500);
 await p.evaluate(()=>{const g=document.getElementById('introGo');if(g)g.click();});
 const tags=new Set();
 for(let i=0;i<secs/4;i++){await p.waitForTimeout(4000);const t=await p.evaluate(()=>({tag:document.getElementById('wbntCam')?.textContent,logo:!!document.querySelector('#wbnt img'),bc:document.getElementById('hud')?.classList.contains('bc')}));tags.add(t.tag);if(i===0&&!t.logo)errs.push('no WBNT logo');await p.screenshot({path:`/tmp/bc-${track}-${i}.png`});}
 console.log(JSON.stringify({track,tags:[...tags],errors:errs}));await b.close();process.exit(errs.length?1:0);
})();
