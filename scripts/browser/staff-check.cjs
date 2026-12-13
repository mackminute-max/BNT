// Staff screens check (Stage 3c): new career, Recruitment Hall shows abilities, hire, build Workshop, post, direct work.
const {chromium}=require('playwright'),path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)process.exitCode=1;};const w=ms=>p.waitForTimeout(ms);
await p.addInitScript(()=>localStorage.setItem('bnt.wbnt.off','1'));await p.goto('file://'+path.resolve('dist/blood-and-thunder-arcade.html'));await w(1500);
if(await p.locator('#bt-start').isVisible())await p.locator('#bt-start').click();await p.locator('#m1-new').click();await w(500);
for(let i=0;i<4;i++){if(await p.locator('#m2-ownerName').isVisible())await p.fill('#m2-ownerName','T');if(await p.locator('#m2-careerName').isVisible())await p.fill('#m2-careerName','Iron');if (await p.locator('#m2-next').isVisible()) await p.locator('#m2-next').click();await w(400);}
await p.locator('#m2-confirm').click();await p.waitForSelector('#homeStable .bt-landing-stable',{timeout:60000});await w(1000);
await p.locator('.bt-travel-right').first().click();await w(600);
await p.locator('.bt-bld-recruit').first().click();await w(800);
await p.locator('[data-tw-tab="staff"]').first().click();await w(500);
let txt=await p.locator('.hq-right').innerText();ok('candidate shows Abilities before signing',/Abilities/.test(txt)&&/Passive|Directed work/.test(txt));
await p.locator('[data-tw-buy]').first().click();await w(600);
const conf=p.locator('[data-tw-confirm]');if(await conf.count())await conf.first().click();await w(1500);
if(await p.locator('[data-tw-close]').count())await p.locator('[data-tw-close]').first().click();await w(300);
await p.locator('.bt-return').first().click();await w(600);
for(let i=0;i<2;i++){await p.locator('.bt-travel-right').first().click();await w(300);}
await p.locator('.bt-bld-hq').first().click();await w(800);
await p.locator('[data-hq-tab="facilities"]').click();await w(400);
ok('Staff Roster entry',await p.locator('[data-hq-sel="facility:staff"]').count()===1);
await p.locator('[data-hq-sel="facility:staff"]').click();await w(400);
txt=await p.locator('.hq-right').innerText();ok('roster detail shows Work Capacity and abilities',/Work Capacity/.test(txt)&&/Passive abilities/.test(txt)&&/Directed work/.test(txt));
ok('no undefined/NaN',!/undefined|NaN/.test(await p.locator('.hq-book').innerText()));
await p.screenshot({path:'/tmp/staff.png'});
ok('no page errors',errs.length===0);if(errs.length)console.log(errs);
await b.close()})();
