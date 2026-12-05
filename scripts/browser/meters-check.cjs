// Reusable check (Step 1 rules, 2026-12-05): runs AI-only races on the arcade test page and reports
// per-turnout Endurance, Nerve and Wear spent, whip time, and beast bites/kicks, then plays a live
// race for 20 s holding the whip and reads the HUD meters.
// Usage: npm run build:arcade-test && node scripts/browser/meters-check.cjs [Combat|Pure] [runs]
const {chromium}=require('playwright');
const format=process.argv[2]||'Combat',runs=Number(process.argv[3]||3);
(async()=>{const b=await chromium.launch(),errs=[];
 for(let k=0;k<runs;k++){const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(f=>{try{localStorage.setItem('bnt-arcade-test-setup2',JSON.stringify({format:f}));}catch{}},format);
  await p.goto('file://'+require('path').resolve('dist/arcade-race-test.html'));await p.waitForTimeout(2500);
  let fr=null;for(const f of p.frames()){if(await f.evaluate(()=>!!globalThis.__bntArcade).catch(()=>false))fr=f;}
  if(!fr){await p.keyboard.press('Enter');await p.waitForTimeout(6000);for(const f of p.frames()){if(await f.evaluate(()=>!!globalThis.__bntArcade).catch(()=>false))fr=f;}}
  if(!fr){console.log('no arcade frame');continue;}
  const out=await fr.evaluate(()=>{const A=globalThis.__bntArcade,res=A.simulate({maxTime:400});return {time:res.time,rows:A.racers.map(r=>({house:r.house,fin:r.finished,wreck:r.wrecked,whip:+r.whipTime.toFixed(1),end:+r.endUsed.toFixed(1),nerve:+r.nerveUsed.toFixed(1),wear:+r.wearUsed.toFixed(1),beast:r.st.beast||0,hitDmg:+['ram','bump','weapon','beast'].reduce((t,k)=>t+(r.st.by[k]||0),0).toFixed(1)}))};});
  console.log(format,'run',k+1,'time',out.time);console.table(out.rows);await p.close();}
 // live HUD
 const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+require('path').resolve('dist/arcade-race-test.html'));await p.waitForTimeout(2500);await p.keyboard.press('Enter');await p.waitForTimeout(6000);
 let fr=null;for(const f of p.frames()){const ok=await f.evaluate(()=>{const g=document.getElementById('introGo');if(g){g.click();return true;}return false;}).catch(()=>false);if(ok)fr=f;}
 if(fr){for(let t=0;t<30&&await fr.evaluate(()=>globalThis.__bntArcade.state)!=='race';t++)await p.waitForTimeout(1000);await p.mouse.click(640,400);await p.keyboard.down('ArrowUp');await p.keyboard.down('Space');await p.waitForTimeout(20000);await p.keyboard.up('Space');await p.keyboard.up('ArrowUp');
  const w=id=>fr.evaluate(id=>{const e=document.getElementById(id);return e&&[e.style.width,e.style.background];},id);
  console.log('state',await fr.evaluate(()=>{const A=globalThis.__bntArcade,pl=A.racers.find(r=>r.player);return {state:A.state,whip:pl&&+pl.whipTime.toFixed(1),end:pl&&+pl.endUsed.toFixed(1)};}));console.log('HUD endBeasts',await w('endBeasts'),'nerveDriver',await w('nerveDriver'),'wearChariot',await w('wearChariot'));await p.screenshot({path:'/tmp/meters-hud.png'});}
 console.log('page errors',errs);await b.close();})();
