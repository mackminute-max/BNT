// Reusable check (pending item 33): the Game Preferences page offers Easy / Hard / Champion and saves the choice.
// Usage: npm run build:arcade && node scripts/browser/difficulty-prefs-check.cjs [dist/blood-and-thunder-arcade.html]
const {chromium}=require('playwright'),path=require('path');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1600,height:900}}),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]??'dist/blood-and-thunder-arcade.html'));
 await p.waitForTimeout(1500);if(await p.locator('#bt-start').isVisible())await p.click('#bt-start');await p.waitForTimeout(600);await p.click('#bt-menu-options');
 await p.click('[data-options=preferences]');await p.waitForSelector('#bt-difficulty-select');
 const before=await p.$eval('#bt-difficulty-select',s=>[...s.options].map(o=>o.textContent).join('/')+' = '+s.value);
 await p.selectOption('#bt-difficulty-select','champion');
 const after={saved:await p.evaluate(()=>localStorage.getItem('bnt-difficulty')),text:await p.$eval('#bt-difficulty',e=>e.innerText)};
 await p.screenshot({path:'/tmp/difficulty-prefs.png'});
 console.log({before,...after,errors:errs});await b.close();})();
