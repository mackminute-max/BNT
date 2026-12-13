// Reusable browser check for the Race Day screens (Racing Grounds Race Day, Endowment choice, Series reward) in the
// new sporting-programme style (pending item 17). Usage: node scripts/browser/raceday-check.cjs [html] [out-dir]
// Creates a career, enters the first Series, opens Race Day and screenshots it. The full Series run is career-run-check.cjs.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/raceday-check';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('bnt.wbnt.off', '1'); });
  await p.goto('file://' + file); await p.waitForTimeout(1500);
  const maybeClick = async (sel, wait = 350) => { if (await p.locator(sel).first().isVisible().catch(() => false)) await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const click = async (sel, w = 600) => { await p.locator(sel).first().click(); await p.waitForTimeout(w); };
  if (await p.locator('#bt-start').isVisible()) await click('#bt-start');
  await click('#m1-new', 1000); if (await p.locator('#wbnt .wbnt-close').count()) await click('#wbnt .wbnt-close');
  for (let i = 0; i < 4; i++) { if (await p.locator('#m2-ownerName').isVisible()) await p.fill('#m2-ownerName', 'Test Owner'); if (await p.locator('#m2-careerName').isVisible()) await p.fill('#m2-careerName', 'Ironwheel Stables'); if (await p.locator('#m2-next').isVisible()) await click('#m2-next', 300); }
  await click('#m2-confirm');
  await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(800);
  for (let i = 0; i < 3 && await p.locator('#wbnt .wbnt-close').count(); i++) await click('#wbnt .wbnt-close', 300);
  await click('.bt-travel-right', 800); if (await p.locator('#wbnt .wbnt-close').count()) await click('#wbnt .wbnt-close');
  await click('.bt-bld-racing', 900); if (await p.locator('#wbnt .wbnt-close').count()) await click('#wbnt .wbnt-close');
  await click('[data-tw-tab="competitions"]'); await click('[data-tw-buy]'); await maybeClick('[data-tw-confirm]', 3000);
  await click('[data-tw-raceday]', 1500);
  await p.screenshot({path: out + '/01-raceday.png'});
  await p.evaluate(() => document.getElementById('hs-content').scrollTo(0, 900)); await p.waitForTimeout(300);
  await p.screenshot({path: out + '/02-raceday-lower.png'});
  // own-race betting on Race Preparation (Step 1 item 21): get the odds, back the Turnout, then read the receipt
  if (await p.locator('#m6-request-odds').count()) {
    await click('#m6-request-odds', 6000); await p.screenshot({path: out + '/03-odds.png'});
    if (await p.locator('#m6-place-wager').count()) { await p.fill('#m6-wager-stake', '20'); await click('#m6-place-wager', 3000); }
    await p.screenshot({path: out + '/04-bet-placed.png'});
    console.log('bet block', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.hq-kv')].map(e => e.textContent).filter(t => /Turnout/.test(t)))));
  }
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();
