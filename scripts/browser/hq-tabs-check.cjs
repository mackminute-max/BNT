const {chromium}=require('playwright'),path=require('path');
(async()=>{const b=await chromium.launch();for(const [w,h] of [[1920,1080],[1280,720]]){const p=await b.newPage({viewport:{width:w,height:h}});await p.addInitScript(()=>localStorage.setItem('bnt.wbnt.off','1'));await p.goto('file://'+path.resolve('dist/blood-and-thunder-arcade.html'));await p.waitForTimeout(1500);
if(await p.locator('#bt-start').isVisible())await p.locator('#bt-start').click();await p.locator('#m1-new').click();await p.waitForTimeout(500);
for(let i=0;i<4;i++){if(await p.locator('#m2-ownerName').isVisible())await p.fill('#m2-ownerName','T');if(await p.locator('#m2-careerName').isVisible())await p.fill('#m2-careerName','Iron');if (await p.locator('#m2-next').isVisible()) await p.locator('#m2-next').click();await p.waitForTimeout(400);}
await p.locator('#m2-confirm').click();await p.waitForSelector('#homeStable .bt-landing-stable',{timeout:60000});await p.waitForTimeout(1000);
await p.locator('.bt-travel-right').first().click();await p.waitForTimeout(300);await p.locator('.bt-travel-right').first().click();await p.waitForTimeout(300);await p.locator('.bt-travel-right').first().click();await p.waitForTimeout(300);await p.locator('.bt-bld-hq').first().click();await p.waitForTimeout(800);
console.log(w,await p.evaluate(()=>{const r=e=>{const x=document.querySelector(e).getBoundingClientRect();return [Math.round(x.left),Math.round(x.right)]};return {book:r('.hq-book'),tabs:r('.hq-tabs'),vw:innerWidth}}));
await p.screenshot({path:`/tmp/tabs-${w}.png`});}await b.close()})();
