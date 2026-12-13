// Reusable browser career run on the arcade build (Step 2 phase 6).
// Usage: [BNT_DIFFICULTY=hard|champion] [BNT_TUNE=tune.json (a Dev Tools export)] node scripts/browser/career-run-check.cjs [dist/blood-and-thunder-arcade.html] [out-dir]
// New career → Racing Grounds → enter the first Series → Race Day → every race of the Series in the arcade
// viewer (the player's turnout is handed to the arcade AI driver as a test autopilot; the gate and result
// screens are cleared with a faked controller's A button, so the arcade frame's own pad handling is used)
// → Series result → back to the Stable. Checks Gold/Renown change, the Cycle clock, and page errors.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/career-run';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], summary = {races: []};
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  if (process.env.BNT_TUNE) {
    await p.addInitScript(t => { try { localStorage.setItem('bnt-tuning', t); } catch {} }, require('fs').readFileSync(process.env.BNT_TUNE, 'utf8'));
    // record whether the career worker was started with the tune (item 46)
    await p.addInitScript(() => { if (window !== window.top) return; const o = URL.createObjectURL; window.__workerTune = null; URL.createObjectURL = function (x) { try { if (x instanceof Blob) x.slice(0, 400).text().then(t => { if (t.startsWith('globalThis.__BNT_TUNE__=')) window.__workerTune = t.slice(24, t.indexOf(';\n')); }); } catch {} return o.apply(this, arguments); }; });
  }
  if (process.env.BNT_DIFFICULTY) await p.addInitScript(d => { try { localStorage.setItem('bnt-difficulty', d); } catch {} }, process.env.BNT_DIFFICULTY);
  await p.addInitScript(() => {
    if (window !== window.top) { navigator.getGamepads = () => window.top.__fakePads ?? []; return; }
    const pad = {id: 'Fake standard pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, touched: false, value: 0}))};
    window.__fakePads = [pad];
    navigator.getGamepads = () => window.__fakePads;
    window.__padSet = (i, on) => { pad.buttons[i] = {pressed: on, touched: on, value: on ? 1 : 0}; pad.timestamp++; };
  });
  await p.addInitScript(() => localStorage.setItem('bnt.wbnt.off', '1')); await p.goto('file://' + file); await p.waitForTimeout(1500);
  // WBNT broadcast sheets (tutorials and the Race wrap-up after each race) cover the page: close them first
  const dismiss = async () => { for (let k = 0; k < 3; k++) { const x = p.locator('#wbnt:not([hidden]) .wbnt-close'); if (!(await x.isVisible().catch(() => false))) return; summary.wbntClosed = (summary.wbntClosed ?? 0) + 1; await x.click(); await p.waitForTimeout(500); } };
  const maybeClick = async (sel, wait = 350) => { await dismiss(); if (await p.locator(sel).first().isVisible().catch(() => false)) await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const click = async (sel, wait = 600) => { await dismiss(); await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const pressA = async () => { await p.evaluate(() => window.__padSet(0, true)); await p.waitForTimeout(120); await p.evaluate(() => window.__padSet(0, false)); await p.waitForTimeout(300); };
  const shot = name => p.screenshot({path: `${out}/${name}.png`});
  const info = async () => (await p.locator('.bt-info').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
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
    summary.before = await info();
    await click('.bt-travel-right', 800); await click('.bt-bld-racing'); await click('[data-tw-tab="competitions"]');
    await click('[data-tw-buy]'); await maybeClick('[data-tw-confirm]', 3000);
    summary.series = (await p.locator('.hq-left .hq-title').first().textContent()).trim();
    await click('[data-tw-raceday]', 1500);
    for (let race = 1; race <= 9; race++) {
      await p.waitForTimeout(2000); await dismiss();
      for (let k = 0; k < 3; k++) { await dismiss(); const pick = p.locator('button[data-m4-reward]:enabled:visible').first(); if (await pick.count()) { summary.endowments = (summary.endowments ?? 0) + 1; await pick.click(); await p.waitForTimeout(1200); if (await p.locator('#m1-confirm-accept').waitFor({state: 'visible', timeout: 5000}).then(() => true, () => false)) await click('#m1-confirm-accept', 2500); } else break; }
      // Race Results page (phase 3): look at it, then continue. Endowment picks can follow it.
      if (await p.locator('[data-tw-results-seen]:visible').count()) { if (race > 1) await shot(`4${race - 1}-race-results`); await click('[data-tw-results-seen]', 1500); summary.resultsPages = (summary.resultsPages ?? 0) + 1; for (let k = 0; k < 3; k++) { const pick = p.locator('button[data-m4-reward]:enabled:visible').first(); if (await pick.count()) { summary.endowments = (summary.endowments ?? 0) + 1; await pick.click(); await p.waitForTimeout(1200); if (await p.locator('#m1-confirm-accept').waitFor({state: 'visible', timeout: 2500}).then(() => true, () => false)) await click('#m1-confirm-accept', 2500); } } }
      if (!(await p.locator('#hs-career-continue:visible').count())) { summary.stopAt = race; break; }
      const label = (await p.locator('#hs-career-continue').textContent()).trim();
      if (!/race|starting line/i.test(label)) { summary.lastButton = label; break; }
      // A turnout that cannot start is withdrawn: Race Day must offer finishing the rivals' races, never a live race for the player.
      if (/finish rivals/i.test(label)) { summary.withdrawnAtRace = race; await click('#hs-career-continue', 2000); await p.waitForTimeout(15000); if (await p.locator('#careerRaceFrame').count()) errors.push(`race ${race}: live race opened for a withdrawn player`); break; }
      await click('#hs-career-continue', 2000);
      await p.setViewportSize({width: 480, height: 270}); await p.waitForTimeout(3000);   // software WebGL: a small window keeps the race near real time
      if (!(await p.locator('#careerRaceFrame[data-pad-owner=frame]').count())) { errors.push(`race ${race}: arcade frame missing`); break; }
      const frame = () => p.frames().find(f => f !== p.mainFrame() && f.url().startsWith('about:srcdoc'));
      const states = [];
      const t0 = Date.now();
      while (Date.now() - t0 < 420000) {
        if (!(await p.locator('#careerRaceFrame').count())) break;
        const st = await frame()?.evaluate(() => { const a = globalThis.__bntArcade; if (!a) return null; const me = a.racers?.find(r => !r.ai); if (me) me.ai = true; return a.state; }).catch(() => null);
        if (st && states[states.length - 1] !== st) states.push(st);
        if (st === 'intro' || /result|done|finish|podium/i.test(st ?? '')) await pressA();
        if (await p.locator('#careerRaceContinue:visible').count()) { await p.locator('#careerRaceContinue').click({timeout: 3000}).catch(() => {}); await p.waitForTimeout(2500); }
        if (st === 'race' && race === 1 && !summary.raceShot) { await p.waitForTimeout(3000); await shot('10-race-1'); summary.raceShot = true; }
        if (st === 'race') summary.raceClock = await frame()?.evaluate(() => document.body.innerText.match(/\d+:\d\d\.\d\d/)?.[0]).catch(() => null);
        await p.waitForTimeout(1500);
      }
      await p.setViewportSize({width: 1600, height: 900}); await p.waitForTimeout(1500);
      summary.races.push({race, states, seconds: Math.round((Date.now() - t0) / 1000), closed: !(await p.locator('#careerRaceFrame').count())});
      await shot(`2${race}-after-race`);
    }
    if (await p.locator('[data-tw-results-seen]:visible').count()) { await shot('29-last-race-results'); await click('[data-tw-results-seen]', 1500); summary.resultsPages = (summary.resultsPages ?? 0) + 1; }
    await shot('30-series-end');
    // Series close: collect the reward (one settlement) and read the card.
    const collect = p.locator('button:visible', {hasText: /Collect Reward/i}).first();
    if (await collect.count()) {
      summary.beforeCollect = await info();
      await collect.click(); await p.waitForTimeout(1500);
      if (await p.locator('#m1-confirm-accept').waitFor({state: 'visible', timeout: 4000}).then(() => true, () => false)) await click('#m1-confirm-accept', 3000);
      await p.waitForTimeout(2000); await shot('31-series-reward');
      // the button itself only says CHOOSE: find the card whose text names the bonus Gold
      const gold = p.locator('*:has(> button[data-m4-reward])', {hasText: /bonus Gold/i}).locator('button[data-m4-reward]:enabled:visible').first();
      if (await gold.count()) { await gold.click(); await p.waitForTimeout(1200); if (await p.locator('#m1-confirm-accept').waitFor({state: 'visible', timeout: 4000}).then(() => true, () => false)) await click('#m1-confirm-accept', 4000); await p.waitForTimeout(2000); await shot('32-series-settled'); }
      else if (!summary.withdrawnAtRace) errors.push('no bonus Gold choice on the completion card');
      summary.afterCollect = await info();
      summary.rewardText = (await p.locator('#hs-content').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 500);
    } else errors.push('no Collect Reward button at Series end');
    summary.raceDayText = (await p.locator('#hs-content').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400);
    if (await p.locator('[data-tw-raceday-exit]:visible').count()) await click('[data-tw-raceday-exit]', 800);
    summary.after = await info();
    // Next-series screen: the Racing Grounds must offer a new Series again (also after a withdrawn Series)
    try { await click('.bt-travel-right', 800).catch(() => {}); } catch {}
    if (await p.locator('.bt-bld-racing:visible').count()) { await click('.bt-bld-racing'); await click('[data-tw-tab="competitions"]'); summary.nextSeriesOffers = await p.locator('[data-tw-buy]').count(); if (!summary.nextSeriesOffers) errors.push('no new Series on offer after the Series ended'); }
  } catch (e) { errors.push('script: ' + e.message.split('\n')[0]); await shot('99-failure'); }
  if (process.env.BNT_TUNE) summary.workerTune = await p.evaluate(() => window.__workerTune).catch(() => null);
  console.log(JSON.stringify({summary, errors}, null, 1));
  await b.close();
  process.exitCode = errors.length ? 1 : 0;
})();
