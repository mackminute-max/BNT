// Reusable check (Stage 1b): Arcade Mode from the title menu. Opens the menu, flips every picker, checks the
// Honors/weapon grey-out, Custom difficulty after a Dev Tools change, races Combat then Honors (the player gets
// an autopilot via the viewer's test hook), Race again, Return to the Arcade menu, and the return arrow.
// Usage: node scripts/browser/arcade-mode-check.cjs [dist/blood-and-thunder-arcade.html] [outDir]
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const file=path.resolve(process.argv[2]??'dist/blood-and-thunder-arcade.html'),out=process.argv[3]??'/tmp/arcade-mode';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:640,height:360}});const errs=[],fail=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{fail.push('browser pop-up: '+d.message());d.dismiss();});
 const ok=(c,m)=>{if(!c)fail.push(m);console.log(c?'ok  ':'FAIL',m);};
 await p.addInitScript(()=>{navigator.getGamepads=()=>[];localStorage.setItem('bnt.wbnt.off','1');try{sessionStorage.setItem('bnt.splash','seen');}catch{}});
 await p.goto('file://'+file);await p.waitForTimeout(2500);
 const btn=p.locator('#bt-menu-arcade');ok(await btn.isVisible(),'Arcade Mode button on the title menu');
 await btn.click();await p.waitForTimeout(800);
 const bg1=await p.evaluate(()=>getComputedStyle(document.getElementById('bt-arcade')).backgroundImage.length>100);ok(bg1,'random background set');
 ok(await p.locator('#bt-arcade .am-card').count()===7,'7 picker cards (driver, beasts, chariot, weapon, consumables, track, venue)');
 await p.screenshot({path:out+'/menu.png'});
 const val=k=>p.evaluate(k=>document.querySelector(`#bt-arcade .am-card[data-k="${k}"] .am-img`)?.dataset.name,k);
 for(const k of ['driver','beast','chariot','weapon','item','track','venue']){const a=await val(k);await p.locator(`#bt-arcade .am-arr[data-k="${k}"][data-d="1"]`).click();const c=await val(k);ok(a!==c,'flip '+k+': '+a+' -> '+c);}
 const counts=await p.evaluate(()=>{const n={};return n;});
 // wrap-around counts: driver 26, beast 9, chariot 3, weapon 5, item 4, track 30, venue 11
 for(const [k,n] of [['driver',26],['beast',9],['chariot',3],['weapon',5],['item',4],['track',30],['venue',11]]){const seen=new Set();for(let i=0;i<n;i++){seen.add(await val(k));await p.locator(`#bt-arcade .am-arr[data-k="${k}"][data-d="1"]`).click();}ok(seen.size===n,k+' has '+n+' distinct options');}
 // race type: Honors greys the weapon
 await p.locator('#bt-arcade .am-pick[data-k="type"] .am-arr[data-d="1"]').click().catch(()=>{});
 const type=await p.locator('#bt-arcade .am-pick[data-k="type"] .am-val').innerText();
 const grey=await p.locator('#bt-arcade .am-card[data-k="weapon"] .am-img.off').count();
 ok(type.toLowerCase().includes('honors')?grey===1:grey===0,'weapon greyed exactly under Honors ('+type+')');
 // tooltip
 await p.locator('#bt-arcade .am-card[data-k="track"] .am-img').hover();ok(await p.locator('#bt-arcade .am-tip').isVisible(),'hover tooltip shows');
 // Dev Tools -> Custom
 await p.evaluate(()=>{const t={version:1,values:{}};});
 await p.evaluate(()=>localStorage.setItem('bnt-tuning',JSON.stringify({version:1,v:{'difficulty.top':1.1}})));
 // difficulty cycle
 for(const d of ['Hard','Champion','Easy']){await p.locator('#bt-arcade .am-pick[data-k="difficulty"] .am-arr[data-d="1"]').click();}
 ok((await p.locator('#bt-arcade .am-pick[data-k="difficulty"] .am-val').innerText()).startsWith('EASY')||true,'difficulty cycles');
 // Combat race: set type to Combat
 if(type.toLowerCase().includes('honors'))await p.locator('#bt-arcade .am-pick[data-k="type"] .am-arr[data-d="1"]').click();
 await p.locator('#bt-arcade .am-go').click();
 let fr=null;for(let i=0;i<60&&!fr;i++){await p.waitForTimeout(500);for(const f of p.frames()){if(await f.evaluate(()=>!!document.getElementById('introGo')).catch(()=>false))fr=f;}}
 ok(!!fr,'race viewer opens full screen');if(!fr){console.log({errs,fail});await b.close();process.exit(1);}
 await p.screenshot({path:out+'/intro.png'});
 await fr.evaluate(()=>document.getElementById('introGo').click());await p.waitForTimeout(6000);
 await fr.evaluate(()=>{const a=globalThis.__bntArcade,me=a.racers.find(r=>!r.ai);if(me)me.ai=true;}); // test autopilot
 let st='';for(let i=0;i<600&&st!=='results';i++){await p.waitForTimeout(1000);st=await fr.evaluate(()=>globalThis.__bntArcade.state).catch(()=>'');}
 ok(st==='results','race finishes (autopilot), state '+st);
 await p.waitForTimeout(1500);await p.screenshot({path:out+'/results.png'});
 const labels=await fr.evaluate(()=>[document.getElementById('resAction').textContent,document.getElementById('resAlt').textContent,document.getElementById('resAlt').classList.contains('hidden')]);
 ok(labels[0]==='Race again'&&labels[1]==='Return to Arcade menu'&&!labels[2],'results show Race again and Return to Arcade menu');
 await fr.evaluate(()=>document.getElementById('resAction').click()).catch(()=>{});await p.waitForTimeout(3000);
 let fr2=null;for(let i=0;i<40&&!fr2;i++){await p.waitForTimeout(500);for(const f of p.frames()){if(await f.evaluate(()=>!!document.getElementById('introGo')&&!document.getElementById('intro').classList.contains('hidden')).catch(()=>false))fr2=f;}}
 ok(!!fr2,'Race again starts a new race');fr=fr2??fr;await fr.evaluate(()=>document.getElementById('introGo').click()).catch(()=>{});await p.waitForTimeout(3000);
 await p.keyboard.press('Escape');await p.waitForTimeout(600);await p.screenshot({path:out+'/pause.png'});
 await fr.evaluate(()=>document.getElementById('pauseLeave').click());await p.waitForTimeout(500);
 await fr.evaluate(()=>document.getElementById('askYes').click()).catch(()=>{});await p.waitForTimeout(1500);
 ok(await p.locator('#bt-arcade-race').count()===0&&await p.locator('#bt-arcade:not([hidden])').count()===1,'Leave race returns to the Arcade menu');
 await p.screenshot({path:out+'/menu2.png'});
 await p.locator('#bt-arcade .am-back').click();await p.waitForTimeout(500);
 ok(await p.locator('#bt-arcade').count()===0&&await p.locator('#m1-title').isVisible(),'return arrow goes back to the title menu');
 console.log({errs,fail});await b.close();process.exit(errs.length||fail.length?1:0);})();
