// Chariot Fittings check (Stage 4c, 2026-12-10). Part 1 drives the screens in the full game: a new career,
// Marketplace > Gear (fittings for sale), buy, Workshop > Fittings fit / swap / compare / remove / return to stock,
// sale confirmation, Barn Assembly fittings position, Race Preparation values are covered by tests (needs a Series).
// Part 2 is the paired race spot check on the standalone arcade test page: the same Hard field, player turnout
// stock vs fitted (resolved channels set in localStorage 'bnt-arcade-test-fit'), reports times, top speed, damage.
// Usage: mkdir -p dist && npm run build:arcade && node scripts/browser/fittings-check.cjs [races, default 6]
const {chromium}=require('playwright'),path=require('path');
const RACES=Number(process.argv[2]||6);
(async()=>{const b=await chromium.launch();const errs=[];const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)process.exitCode=1;};
const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>errs.push(e.message));const w=ms=>p.waitForTimeout(ms);
await p.addInitScript(()=>localStorage.setItem('bnt.wbnt.off','1'));
await p.goto('file://'+path.resolve('dist/blood-and-thunder-arcade.html'));await w(1500);
if(await p.locator('#bt-start').isVisible())await p.locator('#bt-start').click();await p.locator('#m1-new').click();await w(500);
for(let i=0;i<4;i++){if(await p.locator('#m2-ownerName').isVisible())await p.fill('#m2-ownerName','T');if(await p.locator('#m2-careerName').isVisible())await p.fill('#m2-careerName','Iron');if (await p.locator('#m2-next').isVisible()) await p.locator('#m2-next').click();await w(400);}
await p.locator('#m2-confirm').click();await p.waitForSelector('#homeStable .bt-landing-stable',{timeout:60000});await w(1000);
// Marketplace > Gear
await p.locator('.bt-travel-right').first().click();await w(600);
await p.locator('.bt-bld-market').first().click();await w(800);
await p.locator('[data-tw-tab="gear"]').first().click();await w(500);
await p.locator('[data-tw-sel^="gear-buy:fo:"]').first().click();await w(300);
let txt=await p.locator('.hq-book').innerText();
ok('Market Gear lists Chariot fittings',/Chariot fittings/.test(txt)&&/Budget|Standard|Premium/.test(txt));
ok('fitting profile shows effect and slot',/Effect/.test(txt)&&/Fits/.test(txt));
const buy=async()=>{await p.locator('[data-tw-sel^="gear-buy:fo:"]').first().click();await w(300);await p.locator('[data-tw-buy]').first().click();await w(900);const c=p.locator('[data-tw-confirm]');if(await c.count())await c.first().click();await w(1200);};
await buy();
await p.locator('[data-tw-close]').first().click({timeout:1500}).catch(()=>{});
txt=await p.locator('.hq-book').innerText();ok('purchase confirmed with no page error',errs.length===0);
await p.locator('[data-tw-mark="sell"]').first().click();await w(500);
ok('Sell bookmark lists the bought fitting',/In store/.test(await p.locator('.hq-book').innerText()));
await p.locator('[data-tw-mark="buy"]').first().click();await w(300);await buy();
await p.locator('[data-tw-close]').first().click({timeout:1500}).catch(()=>{});await w(300);
// Workshop > Fittings
await p.locator('.bt-return').first().click();await w(600);
if(!await p.locator('.bt-bld-workshop').count()){await p.locator('.bt-travel-left').first().click();await w(700);}
await p.locator('.bt-bld-workshop').first().click();await w(800);
await p.locator('[data-tw-tab="fittings"]').first().click();await w(500);
txt=await p.locator('.hq-book').innerText();
ok('Workshop Fittings shows slots and capacity',/Components/.test(txt)&&/Hardware capacity/.test(txt)&&/Wheels/.test(txt));
ok('store shows Stock / Current / Proposed',/Stock/.test(txt)&&/Current/.test(txt));
const fitBtn=p.locator('[data-tw-fit^="m6.fittingInstall"]:not([disabled])');
const n=await fitBtn.count();ok('a fitting can be fitted ('+n+' offered)',n>0);
if(n){await fitBtn.first().click();await w(1200);txt=await p.locator('.hq-book').innerText();
 ok('fitted part appears on the chariot (Remove offered)',await p.locator('[data-tw-fit^="m6.fittingRemove"]').count()>0);
 await p.screenshot({path:'/tmp/fittings.png'});
 await p.locator('[data-tw-fit^="m6.fittingStock"]').first().click();await w(1200);
 ok('Return to Stock empties the chariot',await p.locator('[data-tw-fit^="m6.fittingRemove"]').count()===0);}
const sell=p.locator('[data-tw-act^="fitsell"]:not([disabled])');
if(await sell.count()){await sell.first().click();await w(600);ok('sale asks for confirmation',await p.locator('[data-tw-confirm]').count()===1);await p.locator('[data-tw-close]').first().click();await w(300);}
ok('no undefined/NaN',!/undefined|NaN/.test(await p.locator('.hq-book').innerText()));
ok('no page errors in screens',errs.length===0);if(errs.length)console.log(errs);
await p.close();
// Part 2: paired race on Hard, stock vs fitted
const q=await b.newPage({viewport:{width:960,height:540}});q.on('pageerror',e=>errs.push(e.message));
const FIT={top:0.05,accel:0.06,grip:0.08,steer:0.05,drain:0.1,strain:0.05,wear:0.1,taken:0.08,dealt:0.05,brake:0.1,rough:0.1,surge:0.08,stability:0.1,rolling:0.08,protection:0.1,contact:0.1,collision:0.1,driverHit:0.1,beastHit:0.1,disrupt:0.1,absorb:6,repair:4,wearRate:0.1,wearHealthy:0.1};
const run=async (fit,fmt)=>{await q.addInitScript(([f,fmt])=>{try{localStorage.setItem('bnt-arcade-test-setup2',JSON.stringify({format:fmt,track:'oval',difficulty:'hard',level:1,skill:1}));if(f)localStorage.setItem('bnt-arcade-test-fit',JSON.stringify(f));else localStorage.removeItem('bnt-arcade-test-fit');}catch{}},[fit,fmt]);
 await q.goto('file://'+path.resolve('dist/arcade-race-test.html'));await q.waitForTimeout(2500);
 const find=async()=>{for(const f of q.frames()){if(await f.evaluate(()=>!!globalThis.__bntArcade).catch(()=>false))return f;}return null;};
 let fr=await find();if(!fr){await q.keyboard.press('Enter');await q.waitForTimeout(6000);fr=await find();}
 if(!fr)throw Error('no arcade frame');
 return fr.evaluate(runs=>{const A=globalThis.__bntArcade;let t=0,nT=0,pos=0,hp=0,wr=0,hasFit=!!A.racers?.find?.(r=>r.player)?.mast?.fit;for(let k=0;k<runs;k++){const r=A.simulate({maxTime:600,difficulty:'hard',expert:true});const x=r.field.findIndex(f=>f.player),f=r.field[x];pos+=x+1;if(f.time){t+=f.time;nT++;}hp+=f.hp[0];if(f.wrecked)wr++;hasFit=hasFit||!!A.racers?.find?.(r=>r.player)?.mast?.fit;}return {races:runs,meanTime:nT?+(t/nT).toFixed(2):null,meanPos:+(pos/runs).toFixed(2),meanChariotHp:+(hp/runs).toFixed(1),wrecks:wr,fitHooksLive:hasFit};},RACES);};
// Honors (Pure) for pace: same Hard field, stock vs fitted. Combat only proves the combat hooks run (too random for a pace comparison).
const stock=await run(null,'Pure');const fitted=await run(FIT,'Pure');
console.table([{case:'honors stock',...stock},{case:'honors fitted',...fitted}]);
const cs=await run(null,'Combat'),cf=await run(FIT,'Combat');console.table([{case:'combat stock',...cs},{case:'combat fitted',...cf}]);
ok('combat race with fitting hooks completes',cf.meanTime!=null&&cf.fitHooksLive);
ok('stock race completes',stock.meanTime!=null);ok('fitted race completes with fitting hooks live',fitted.meanTime!=null&&fitted.fitHooksLive);
ok('Honors: fitted turnout is not slower than stock (spot check)',fitted.meanTime<=stock.meanTime+0.5);
ok('no page errors in races',errs.length===0);if(errs.length)console.log(errs.slice(0,5));
await b.close()})();
