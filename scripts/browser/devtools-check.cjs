// Reusable check (pending item 46): Options > Dev Tools pages, sliders, Custom flag, export, import and reset,
// and the arcade test page reading a saved tune.
// Usage: mkdir -p dist && node scripts/build-arcade.mjs && node scripts/browser/devtools-check.cjs [dist/blood-and-thunder-arcade.html]
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
(async()=>{const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:1600,height:900},acceptDownloads:true}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 const file='file://'+path.resolve(process.argv[2]??'dist/blood-and-thunder-arcade.html'),out={};
 await p.goto(file);await p.waitForTimeout(1500);if(await p.locator('#bt-start').isVisible())await p.click('#bt-start');await p.waitForTimeout(600);
 await p.click('#bt-menu-options');await p.click('[data-options=devtools]');await p.waitForSelector('#bt-devtools');
 out.pages={};for(const id of ['audio','turnout','racing','combat','abilities','economy','den','other']){await p.click(`#bt-devtools [data-page=${id}]`);out.pages[id]=await p.$$eval('#bt-devtools .dt-row',r=>r.length);}
 await p.click('#bt-devtools [data-page=racing]');
 out.before=await p.$eval('#bt-devtools .dt-diff',e=>e.innerText);
 await p.fill('#bt-devtools .dt-find','braking force');const row='#bt-devtools .dt-row[data-id="racing.drive.brake"]';
 await p.fill(row+' input[type=number]','30');await p.press(row+' input[type=number]','Enter');await p.$eval(row+' input[type=number]',e=>e.dispatchEvent(new Event('change',{bubbles:true})));
 out.after=await p.$eval('#bt-devtools .dt-diff',e=>e.innerText);out.rowChanged=await p.$eval(row,e=>e.classList.contains('changed'));
 out.saved=JSON.parse(await p.evaluate(()=>localStorage.getItem('bnt-tuning')));
 // rival difficulty sliders start at the current level
 out.rivalTop=await p.$eval('#bt-devtools .dt-row[data-id="racing.rivals.top"] input[type=number]',e=>e.value);
 await p.screenshot({path:'/tmp/devtools-racing.png'});
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#bt-devtools [data-dt=export]')]);const exp=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));out.export={kind:exp.kind,custom:exp.custom,changes:exp.changes};
 // economy change asks for a reload
 await p.click('#bt-devtools [data-page=economy]');await p.fill('#bt-devtools .dt-find','healing potion');const er='#bt-devtools .dt-row[data-id="economy.gear.potion"]';await p.fill(er+' input[type=number]','40');await p.$eval(er+' input[type=number]',e=>e.dispatchEvent(new Event('change',{bubbles:true})));
 out.reloadBanner=await p.locator('#bt-devtools .dt-pending').isVisible();
 // reset everything uses the in-game confirm
 await p.click('#bt-devtools [data-dt=resetall]');await p.waitForTimeout(300);const confirm=await p.$('#m1-confirm[open] button:has-text("OK"), #m1-confirm[open] button:has-text("Yes"), #m1-confirm[open] button:has-text("Confirm")');out.confirmShown=!!confirm;if(confirm)await confirm.click();await p.waitForTimeout(300);
 out.afterReset={diff:await p.$eval('#bt-devtools .dt-diff',e=>e.innerText),saved:await p.evaluate(()=>localStorage.getItem('bnt-tuning'))};
 // import the exported tune back
 await p.setInputFiles('#bt-devtools [data-dt=import]',await dl.path());await p.waitForTimeout(300);out.imported={status:await p.$eval('#bt-devtools [role=status]',e=>e.textContent),diff:await p.$eval('#bt-devtools .dt-diff',e=>e.innerText)};
 await p.click('[data-options=preferences]');await p.waitForSelector('#bt-difficulty');out.prefs=(await p.$eval('#bt-difficulty',e=>e.innerText)).slice(0,160);
 // the arcade test page reads the same saved tune when it loads
 const t=await ctx.newPage();t.on('pageerror',e=>errs.push('test page: '+e.message));await t.goto('file://'+path.resolve(path.dirname(process.argv[2]??'dist/x'),'arcade-race-test.html'));await t.waitForTimeout(800);
 out.testPageTune=await t.evaluate(()=>globalThis.__BNT_TUNE__);
 // the career worker gets the page's tune: reload with the tune saved and read the start of the worker source
 const w=await ctx.newPage();await w.addInitScript(()=>{const o=URL.createObjectURL;globalThis.__blobHeads=[];URL.createObjectURL=function(x){try{if(x instanceof Blob)x.slice(0,160).text().then(t=>globalThis.__blobHeads.push(t));}catch{}return o.apply(this,arguments);};});
 await w.goto(file);await w.waitForTimeout(2500);out.workerHead=(await w.evaluate(()=>globalThis.__blobHeads)).find(t=>t.includes('__BNT_TUNE__'))?.slice(0,120)??null;
 console.log(JSON.stringify({...out,errors:errs},null,1));await b.close();})();
