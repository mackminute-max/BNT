// Reusable browser check for the Gambling Den (Step 2 phase 2; arcade engine since plan B1).
// Usage: node scripts/browser/den-check.cjs [dist/blood-and-thunder-arcade.html] [out-dir]
// Creates a fresh career, opens the Den from Town, visits every ledger tab, publishes the odds, builds a two-bet slip,
// places it, watches the spectator race in the arcade race viewer, places the in-race bet, runs the race to the
// end at top speed, checks settlement (and that it matches the race the viewer showed), then reviews My Wagers and plays both parlor games. Prints page errors and a
// summary; writes screenshots to out-dir.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/den-check';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], summary = {};
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.addInitScript(() => localStorage.setItem('bnt.wbnt.off', '1')); await p.goto('file://' + file); await p.waitForTimeout(1500);
  const click = async (sel, wait = 400) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const shot = async name => p.screenshot({path: `${out}/${name}.png`});
  const confirm = async () => { const ok = p.locator('#m1-confirm-accept'); await ok.waitFor({state: 'visible', timeout: 5000}); await ok.click(); await p.waitForTimeout(600); };
  try {
  if (await p.locator('#bt-start').isVisible()) await click('#bt-start');
  await click('#m1-new');
  for (let i = 0; i < 4; i++) {
    if (await p.locator('#m2-ownerName').isVisible()) await p.fill('#m2-ownerName', 'Test Owner');
    if (await p.locator('#m2-careerName').isVisible()) await p.fill('#m2-careerName', 'Ironwheel Stables');
    if (await p.locator('#m2-next').isVisible()) await click('#m2-next');
  }
  await click('#m2-confirm');
  await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(1000);
  await click('.bt-travel-right'); await click('.bt-bld-den', 800); await shot('01-overview');
  await click('[data-den-overlay="odds"]'); await shot('02-understanding-odds'); await click('[data-den-close]');
  await click('[data-den-tab="book"]'); await shot('03-race-book');
  await click('[data-den-quote]', 500); await p.waitForSelector('[data-den-pick]', {timeout: 60000}); await p.waitForTimeout(300); await shot('04-odds-board');
  // Win bet on the first turnout, then an Exacta on the next two.
  await click('[data-den-pick]'); await click('[data-den-overlay="slip"]'); await p.fill('#den-stake', '12'); await p.locator('#den-stake').dispatchEvent('change'); await p.waitForTimeout(300); await shot('05-slip');
  await click('[data-den-add]'); await click('[data-den-close]');
  await p.selectOption('#den-type', 'exacta', {force: true}); await p.waitForTimeout(300);
  await click('[data-den-pick] >> nth=1'); await click('[data-den-pick] >> nth=2'); await click('[data-den-overlay="slip"]'); await click('[data-den-quick="5"]'); await click('[data-den-add]'); await shot('06-slip-two');
  await click('[data-den-place]'); await p.waitForTimeout(600);
  await p.waitForSelector('#careerRace.den-race', {timeout: 20000}); await p.waitForTimeout(4000); await shot('07-race-open');
  const frame = p.frameLocator('#careerRaceFrame');
  // The race starts by itself after the field is shown.
  await p.waitForTimeout(6000); await shot('08-race-running');
  await p.waitForSelector('#denLiveBet:enabled', {timeout: 30000});
  await click('#denLiveBet', 300); await p.waitForFunction(() => /In-race bet placed/.test(document.querySelector('#denRail')?.innerText ?? ''), null, {timeout: 20000}).catch(() => {}); await shot('09-live-bet');
  summary.liveBet = await p.locator('#denRail').innerText().then(t => /In-race bet placed/.test(t));
  // Top speed from the toolbar (the spectator's one control), then check the viewer took it.
  await click('#denSpeed [data-den-speed] >> nth=-1', 300);
  summary.speed = await p.evaluate(() => document.querySelector('#careerRaceFrame').contentWindow.__bntArcade.speed);
  await p.waitForSelector('#denRaceDone', {timeout: 400000}); await p.waitForTimeout(500); await shot('10-settled');
  summary.settled = await p.locator('#denRail').innerText().then(t => t.replace(/\s+/g, ' ').slice(0, 300));
  // the settled order is the order the viewer raced (the worker ran the same race headless)
  summary.viewerOrder = await p.evaluate(() => document.querySelector('#careerRaceFrame').contentWindow.__bntArcade.core.result.order.filter(r => r.finished && !r.wrecked).map(r => r.house));
  summary.settledOrder = await p.locator('.den-result li').allInnerTexts();
  summary.sameOrder = JSON.stringify(summary.viewerOrder) === JSON.stringify(summary.settledOrder);
  await click('#denRaceDone', 800); await shot('11-my-wagers-settled');
  await click('[data-den-sub="Outstanding"]'); await shot('12-my-wagers-outstanding');
  await click('[data-den-tab="overview"]'); await shot('13-overview-after');
  await click('[data-den-tab="parlor"]', 600); await shot('14a-parlor'); await click('[data-bones-roll]', 1500); await click('[data-bones-hold="0"]'); await click('[data-bones-throw]', 1500);
  await click('[data-pit-deal]', 1500); await click('[data-pit-stand]', 1500); await shot('14-parlor');
  summary.info = (await p.locator('.bt-info').innerText()).replace(/\s+/g, ' ');
  } catch (e) { errors.push('STEP FAILED: ' + e.message.split('\n')[0]); }
  console.log(JSON.stringify({summary, errors}, null, 1));
  await b.close();
})();
