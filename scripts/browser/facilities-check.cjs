// Facilities ledger check (Stage 2b): new career, Headquarters > Facilities, build a level, buy an improvement.
const {chromium}=require('playwright'),path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>localStorage.setItem('bnt.wbnt.off','1'));await p.goto('file://'+path.resolve('dist/blood-and-thunder-arcade.html'));await p.waitForTimeout(1500);
if(await p.locator('#bt-start').isVisible())await p.locator('#bt-start').click();await p.locator('#m1-new').click();await p.waitForTimeout(500);
for(let i=0;i<4;i++){if(await p.locator('#m2-ownerName').isVisible())await p.fill('#m2-ownerName','T');if(await p.locator('#m2-careerName').isVisible())await p.fill('#m2-careerName','Iron');if (await p.locator('#m2-next').isVisible()) await p.locator('#m2-next').click();await p.waitForTimeout(400);}
await p.locator('#m2-confirm').click();await p.waitForSelector('#homeStable .bt-landing-stable',{timeout:60000});await p.waitForTimeout(1000);
for(let i=0;i<3;i++){await p.locator('.bt-travel-right').first().click();await p.waitForTimeout(300);}
await p.locator('.bt-bld-hq').first().click();await p.waitForTimeout(800);
await p.locator('[data-hq-tab="facilities"]').click();await p.waitForTimeout(400);
const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)process.exitCode=1;};
const items=await p.locator('[data-hq-sel^="facility:"]').count();ok('list has 8 entries (HQ, Rock, 6 buildings)',items===8);
await p.locator('[data-hq-sel="facility:barn"]').click();await p.waitForTimeout(300);
let txt=await p.locator('.hq-right').innerText();ok('barn detail shows Build/Improve + upkeep change',/Upkeep change/.test(txt)&&/Price/.test(txt));
const gold=async()=>Number((await p.locator('.hq-right').innerText()).match(/Gold after\s*(\d+)/)?.[1]);
const g1=await gold();
await p.locator('[data-hq-build="barn"]').click();await p.waitForTimeout(800);
await p.locator('[data-hq-tab="facilities"]').click().catch(()=>{});await p.waitForTimeout(300);
txt=await p.locator('.hq-left').innerText();ok('barn level 1 after build',/Level 1 of 5/.test(txt));
ok('gold fell',(await gold())<g1);
await p.locator('[data-hq-sel="facility:bunkhouse"]').click();await p.waitForTimeout(300);
txt=await p.locator('.hq-right').innerText();ok('bunk house shows beds and rooms',/Driver beds/.test(txt)&&/Specialist rooms/.test(txt));
await p.screenshot({path:'/tmp/fac.png'});ok('improvements listed',await p.locator('.fac-imp').count()>0);
await p.locator('[data-hq-sel="facility:infirmary"]').click();await p.waitForTimeout(300);
txt=await p.locator('.hq-right').innerText();ok('infirmary shows level info',/Level/.test(txt));
ok('no page errors',errs.length===0);if(errs.length)console.log(errs);
await b.close()})();
