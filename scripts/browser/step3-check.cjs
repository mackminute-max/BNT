// Reusable browser check for pending-plan Step 3 (management UI): bold arrows, Mastery node colours, track diagrams,
// icon rows instead of drop-downs, no confirmation on Gold / Reputation spends and Endowment choices, Den tutorial.
// Usage: node scripts/browser/step3-check.cjs [dist/blood-and-thunder-arcade.html] [out-dir]
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/step3-check';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], sum = {};
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => { errors.push('browser dialog: ' + d.message()); d.dismiss(); });
  await p.addInitScript(() => localStorage.setItem('bnt.wbnt.off', '1')); await p.goto('file://' + file); await p.waitForTimeout(1500);
  const click = async (sel, wait = 400) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const shot = n => p.screenshot({path: `${out}/${n}.png`});
  try {
    if (await p.locator('#bt-start').isVisible()) await click('#bt-start');
    await click('#m1-new', 1000);
    for (let i = 0; i < 4; i++) { if (await p.locator('#m2-ownerName').isVisible()) await p.fill('#m2-ownerName', 'Test Owner'); if (await p.locator('#m2-careerName').isVisible()) await p.fill('#m2-careerName', 'Ironwheel'); if (await p.locator('#m2-next').isVisible()) await click('#m2-next'); }
    await click('#m2-confirm');
    await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(1000);
    sum.arrowSvg = await p.locator('.bt-travel-ico svg').count(); await shot('01-stable');
    await click('.bt-bld-hq', 800);
    sum.returnSvg = await p.locator('.bt-return svg').count();
    // Mastery tree colours
    await click('[data-hq-tab="mastery"]'); await click('[data-hq-tree]', 600); await shot('02-mastery');
    sum.nodeOpacity = await p.evaluate(() => { const n = document.querySelector('button.mt-node'); const cs = getComputedStyle(n); return {opacity: cs.opacity, bg: cs.backgroundColor, border: cs.borderTopColor}; });
    await click('[data-mt-close]', 400).catch(() => {});
    // Renown upgrades: faction select becomes an icon row
    await click('[data-hq-tab="renown"]'); await p.waitForTimeout(300);
    const subs = await p.locator('[data-hq-sub]').allTextContents(); sum.renownSubs = subs;
    for (const s of subs) if (/Upgrade/i.test(s)) await click(`[data-hq-sub="${s}"]`, 500);
    sum.iconRows = await p.locator('.ir-row').count(); sum.hiddenSelects = await p.locator('select[data-ir-done]').count();
    if (sum.iconRows) { await shot('03-iconrow'); const before = await p.locator('.ir-btn[aria-pressed=true]').first().getAttribute('data-value'); await p.locator('.ir-btn[aria-pressed=false]').first().click(); await p.waitForTimeout(500); sum.iconSwitch = before + ' -> ' + await p.locator('.ir-btn[aria-pressed=true]').first().getAttribute('data-value'); }
    await click('.bt-return', 600);
    // Racing Grounds tracks page
    await click('.bt-travel-right', 600); await click('.bt-bld-racing', 700); await click('[data-tw-tab="tracks"]', 600); await shot('04-tracks');
    sum.trackMaps = await p.locator('svg.tw-map').count();
    // Gold purchase without confirmation: Market weapon
    await click('.bt-return', 500); await click('.bt-bld-market', 700); await click('[data-tw-tab="weapons"]'); await click('[data-tw-sel="weapons-buy:gear:crossbow"]');
    sum.buyButton = await p.locator('[data-tw-buy]').count();
  } catch (e) { errors.push('script: ' + e.message.split('\n')[0]); await shot('99-failure'); }
  console.log(JSON.stringify(sum, null, 1)); console.log('errors', JSON.stringify(errors));
  await b.close();
})();
