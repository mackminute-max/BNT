// Reusable check: walks the New Career steps and screenshots each. Usage: node scripts/browser/newcareer-check.cjs [html] [out-dir]
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const file=path.resolve(process.argv[2]??'dist/blood-and-thunder-arcade.html'),out=process.argv[3]??'/tmp/newcareer';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:+(process.env.VW||1600),height:+(process.env.VH||900)}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(()=>localStorage.setItem('bnt.wbnt.off','1'));await p.goto('file://'+file);await p.waitForTimeout(1500);
if(await p.locator('#bt-start').isVisible())await p.locator('#bt-start').click();await p.locator('#m1-new').click();await p.waitForTimeout(600);
for(let i=0;i<4;i++){await p.screenshot({path:`${out}/step-${i}.png`});if(await p.locator('#m2-ownerName').isVisible())await p.fill('#m2-ownerName','Test Owner');if(await p.locator('#m2-careerName').isVisible())await p.fill('#m2-careerName','Ironwheel Stables');if(!(await p.locator('#m2-next').isVisible()))break;await p.locator('#m2-next').click();await p.waitForTimeout(500);}
console.log('errors',errors);await b.close();})();
