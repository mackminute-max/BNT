// Reusable browser check: a withdrawn player is never given a live race (PR #81).
// A test-only tune key (testBlockPlayerAtRace, read in championships/progression.js) makes the player's
// turnout unfit for race 2 (a Series withdraws a player only after a result exists), so Go Race withdraws them after race 1. Checks: no live race frame opens, Race Day shows the
// withdrawn state, "Finish rivals' remaining races" completes the Series, the Series settles, and the
// Racing Grounds offers a new Series afterwards.
// Usage: node scripts/browser/career-withdrawn-check.cjs [dist/blood-and-thunder-arcade.html] [out-dir]   (about 6 minutes: race 1 is played live by the arcade AI)
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/career-withdrawn';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], summary = {steps: []};
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('bnt-tuning', JSON.stringify({testBlockPlayerAtRace: 1})); localStorage.setItem('bnt.wbnt.off', '1'); } catch {} });
  await p.addInitScript(() => {
    if (window !== window.top) { navigator.getGamepads = () => window.top.__fakePads ?? []; return; }
    const pad = {id: 'Fake standard pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, touched: false, value: 0}))};
    window.__fakePads = [pad]; navigator.getGamepads = () => window.__fakePads;
    window.__padSet = (i, on) => { pad.buttons[i] = {pressed: on, touched: on, value: on ? 1 : 0}; pad.timestamp++; };
  });
  await p.goto('file://' + file); await p.waitForTimeout(1500);
  const dismiss = async () => { for (let k = 0; k < 3; k++) { const x = p.locator('#wbnt:not([hidden]) .wbnt-close'); if (!(await x.isVisible().catch(() => false))) return; await x.click(); await p.waitForTimeout(500); } };
  const click = async (sel, wait = 600) => { await dismiss(); await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const text = async () => (await p.locator('#hs-content').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const accept = async () => { if (await p.locator('#m1-confirm-accept').waitFor({state: 'visible', timeout: 3000}).then(() => true, () => false)) await click('#m1-confirm-accept', 2500); };
  const pressA = async () => { await p.evaluate(() => window.__padSet(0, true)); await p.waitForTimeout(120); await p.evaluate(() => window.__padSet(0, false)); await p.waitForTimeout(300); };
  const shot = n => p.screenshot({path: `${out}/${n}.png`});
  try {
    if (await p.locator('#bt-start').isVisible()) await click('#bt-start');
    await click('#m1-new');
    for (let i = 0; i < 4; i++) {
      if (await p.locator('#m2-ownerName').isVisible()) await p.fill('#m2-ownerName', 'Test Owner');
      if (await p.locator('#m2-careerName').isVisible()) await p.fill('#m2-careerName', 'Ironwheel Stables');
      if (await p.locator('#m2-next').isVisible()) await click('#m2-next', 300);
    }
    await click('#m2-confirm');
    await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(800);
    await click('.bt-travel-right', 800); await click('.bt-bld-racing'); await click('[data-tw-tab="competitions"]');
    await click('[data-tw-buy]'); await p.locator('[data-tw-confirm]').first().click({timeout: 5000}).catch(() => {}); await p.waitForTimeout(1500);
    await click('[data-tw-raceday]', 1500);
    await dismiss();
    // Race 1: played live (the arcade AI drives the player's turnout)
    await dismiss(); await click('#hs-career-continue', 2000);
    await p.setViewportSize({width: 480, height: 270}); await p.waitForTimeout(3000);
    if (!(await p.locator('#careerRaceFrame').count())) errors.push('race 1 did not open');
    const frame = () => p.frames().find(f => f !== p.mainFrame() && f.url().startsWith('about:srcdoc'));
    const t0 = Date.now();
    while (Date.now() - t0 < 420000 && await p.locator('#careerRaceFrame').count()) {
      const st = await frame()?.evaluate(() => { const a = globalThis.__bntArcade; if (!a) return null; const me = a.racers?.find(r => !r.ai); if (me) me.ai = true; return a.state; }).catch(() => null);
      if (st === 'intro' || /result|done|finish|podium/i.test(st ?? '')) await pressA();
      if (await p.locator('#careerRaceContinue:visible').count()) { await p.locator('#careerRaceContinue').click({timeout: 3000}).catch(() => {}); await p.waitForTimeout(2500); }
      await p.waitForTimeout(1500);
    }
    await p.setViewportSize({width: 1600, height: 900}); await p.waitForTimeout(1500);
    // Between races: results page and Endowment pick, then the prep page for race 2
    for (let k = 0; k < 6; k++) {
      await dismiss();
      const pick = p.locator('button[data-m4-reward]:enabled:visible').first();
      if (await pick.count()) { await pick.click(); await p.waitForTimeout(1200); await accept(); continue; }
      const seen = p.locator('[data-tw-results-seen]:enabled:visible');
      if (await seen.count()) { await seen.first().click(); await p.waitForTimeout(1500); continue; }
      break;
    }
    await dismiss();
    // Go Race: the turnout is unfit, so the career withdraws the player. No live race may open.
    await click('#hs-career-continue', 4000);
    summary.afterGoRace = (await text()).slice(0, 300);
    if (await p.locator('#careerRaceFrame').count()) errors.push('a live race opened for the withdrawn player');
    if (!/out of this Series|withdrawn|Finish rivals/i.test(await text())) errors.push('Race Day does not show the withdrawn state');
    await shot('01-withdrawn');
    // Let the rivals finish, then settle. Press whatever forward button the page offers, up to 25 times.
    for (let i = 0; i < 25; i++) {
      await dismiss();
      if (await p.locator('#careerRaceFrame').count()) { errors.push('a live race frame appeared while finishing the Series'); break; }
      const fwd = ['#hs-career-continue:visible', '[data-tw-results-seen]:visible', '#hs-e5-settle:visible', 'button:visible:has-text("Collect Reward")'];
      let did = false;
      for (const sel of fwd) { const l = p.locator(sel).first(); if (await l.count() && await l.isEnabled().catch(() => false)) { summary.steps.push((await l.innerText().catch(() => sel)).trim().slice(0, 40)); await l.click(); await p.waitForTimeout(sel.includes('continue') ? 6000 : 2500); await accept(); did = true; break; } }
      if (!did) {
        const exit = p.locator('[data-tw-raceday-exit]:visible');
      if (await exit.count()) { summary.steps.push('exit'); await exit.first().click(); await p.waitForTimeout(1000); break; }
        const pick = p.locator('button[data-m4-reward]:enabled:visible').first();
        if (await pick.count()) { summary.steps.push('reward choice'); await pick.click(); await p.waitForTimeout(1200); await accept(); continue; }
        break;
      }
    }
    await shot('02-settled');
    summary.finalText = (await text()).slice(0, 400);
    // The Series must be over and the Racing Grounds must offer a new one (the page after settlement is the Racing Grounds already).
    if (!(await p.locator('[data-tw-tab="competitions"]:visible').count())) {
      if (await p.locator('[data-tw-raceday-exit]:visible').count()) await p.locator('[data-tw-raceday-exit]:visible').first().click().catch(() => {});
      await p.waitForTimeout(800);
      if (await p.locator('.bt-travel-right:visible').count()) await click('.bt-travel-right', 800).catch(() => {});
      if (await p.locator('.bt-bld-racing:visible').count()) await click('.bt-bld-racing');
    }
    if (await p.locator('[data-tw-tab="competitions"]:visible').count()) { await click('[data-tw-tab="competitions"]'); summary.nextSeriesOffers = await p.locator('[data-tw-buy]').count(); await shot('03-next-series'); }
    if (!summary.nextSeriesOffers) errors.push('no new Series on offer after the withdrawn Series ended');
  } catch (e) { errors.push('script: ' + e.message.split('\n')[0]); await shot('99-failure'); }
  console.log(JSON.stringify({summary, errors}, null, 1));
  await b.close();
  process.exitCode = errors.length ? 1 : 0;
})();
