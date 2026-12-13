// Reusable browser check for the World ledgers (Step 2 phase 5).
// Usage: node scripts/browser/world-check.cjs [dist/blood-and-thunder.html] [out-dir]
// Creates a fresh career, opens the World map (hover and click a territory, Home/current marker), every Nations tab
// and overlay, every Continental Racing tab (Championship review, Prestige filters, League Conditions), and every
// Rival Stables tab; checks the restricted travel review and the Visit Town action; follows cross-links to HQ Renown,
// Racing Grounds and back. Prints page errors and a summary; writes screenshots to out-dir.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder.html'), out = process.argv[3] ?? '/tmp/world-check';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], summary = {};
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.addInitScript(() => localStorage.setItem('bnt.wbnt.off', '1')); await p.goto('file://' + file); await p.waitForTimeout(1500);
  const click = async (sel, wait = 350) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const shot = async name => p.screenshot({path: `${out}/${name}.png`});
  const text = async sel => ((await p.locator(sel).first().textContent()) ?? '').trim();
  const scan = async where => { const h = (await p.locator('#hs-content').innerHTML()).replace(/data:[^"')]+/g, ''); if (/undefined|NaN|\[object/.test(h)) errors.push(`${where} prints undefined/NaN`); };
  const tabs = async (name, overlays = []) => {
    const n = await p.locator('[data-tw-tab].hq-tab').count();
    for (let i = 0; i < n; i++) {
      await click(`[data-tw-tab].hq-tab >> nth=${i}`); await shot(`${name}-${i}`); await scan(`${name} tab ${i}`);
      for (const ov of overlays) if (await p.locator(`[data-tw-ov="${ov}"]`).count()) { await click(`[data-tw-ov="${ov}"]`); await scan(`${name} ${ov} ${i}`); if (i < 3) await shot(`${name}-${i}-${ov}`); await click('[data-tw-close]'); }
    }
    return n;
  };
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
    // World map: Stable left arrow goes to World.
    await click('.bt-travel-left', 800); summary.world = await p.locator('.bt-landing-vaern').count() === 1;
    summary.markers = await p.locator('.bt-marker').count();
    summary.territories = await p.locator('[data-world-nation]').count();
    await p.locator('[data-world-nation="N6"] polygon').hover(); await p.waitForTimeout(250); await shot('00-world-hover');
    await click('[data-world-nation="N6"]', 700); summary.mapOpensProfile = await text('.hq-left .hq-title');
    await click('.bt-return', 600);
    // Nations.
    await click('.bt-dest[data-go="world"]', 700);
    summary.nationsTabs = await tabs('nations', ['profile', 'breed', 'atlas']);
    await click('[data-tw-tab="N3"]'); summary.restrictedTravel = await p.locator('.hq-right .bt-stamp-off', {hasText: 'Review Travel'}).count() === 1;
    await click('[data-tw-tab="N1"]'); await click('[data-tw-go="town"]', 700); summary.visitTown = await p.locator('.bt-landing-town').count() === 1;
    await click('.bt-travel-right', 700);   // Town right arrow goes to World
    // Continental Racing.
    await click('.bt-dest[data-go="continental"]', 700);
    summary.continentalTabs = await tabs('continental', ['champ', 'conditions']);
    await click('[data-tw-tab="prestige"]'); await p.selectOption('[data-tw-filter="type"]', 'Invitational', {force: true}); await p.waitForTimeout(300);
    summary.invitationals = await p.locator('[data-tw-sel^="event:"]').count(); await shot('continental-prestige-filtered');
    await p.selectOption('[data-tw-filter="region"]', 'N5', {force: true}); await p.waitForTimeout(300); summary.emptyFilter = await p.locator('[data-tw-reset]').count() > 0;
    await click('[data-tw-reset]');
    await click('[data-tw-tab="championships"]'); await click('[data-tw-goto^="world|"]', 600); summary.viewNation = await text('.hq-left .hq-title');
    await click('.bt-return', 600);
    // Rival Stables.
    await click('.bt-dest[data-go="rivals"]', 700);
    summary.rivalsTabs = await tabs('rivals', ['turnout']);
    await click('[data-tw-tab="overview"]'); await click('[data-tw-go="championships"]', 700); summary.racingGrounds = await text('.hq-tab-on');
    await click('.bt-return', 600); await click('.bt-travel-right', 600);
    // HQ Renown from Nations.
    await click('.bt-dest[data-go="world"]', 700); await click('[data-tw-hq="renown"]', 800); summary.hqRenown = await text('.hq-tab-on');
  } catch (e) { errors.push('script: ' + e.message); await shot('zz-failure'); }
  console.log(JSON.stringify({summary, errors}, null, 1));
  await b.close();
  process.exit(errors.length ? 1 : 0);
})();
