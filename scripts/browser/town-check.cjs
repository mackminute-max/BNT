// Reusable browser check for the Town ledgers (Step 2 phase 3).
// Usage: node scripts/browser/town-check.cjs [dist/blood-and-thunder.html] [out-dir]
// Creates a fresh career, travels to Town, opens every building, visits every tab and bookmark, buys a weapon, a
// race supply and a beast through the parchment confirmation, sells the beast back, compares, reviews services,
// enters the first Series from the Racing Grounds, opens Race Day and returns. Prints page errors and a summary;
// writes screenshots to out-dir.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder.html'), out = process.argv[3] ?? '/tmp/town-check';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], summary = {};
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.addInitScript(() => localStorage.setItem('bnt.wbnt.off', '1')); await p.goto('file://' + file); await p.waitForTimeout(1500);
  const maybeClick = async (sel, wait = 350) => { if (await p.locator(sel).first().isVisible().catch(() => false)) await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const click = async (sel, wait = 350) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const shot = async name => p.screenshot({path: `${out}/${name}.png`});
  const gold = async () => Number((await p.locator('.bt-info-text b').first().textContent()).trim());
  const text = async sel => (await p.locator(sel).first().textContent()) ?? '';
  const idle = async () => { await p.waitForFunction(() => !document.querySelector('#hs-content button[disabled].hq-tab'), null, {timeout: 20000}).catch(() => {}); await p.waitForTimeout(500); };
  const tour = async (bld, name) => {
    await click(`.bt-bld-${bld}`, 600);
    const tabs = await p.locator('[data-tw-tab].hq-tab').count();
    for (let i = 0; i < tabs; i++) {
      await click(`[data-tw-tab].hq-tab >> nth=${i}`);
      const marks = await p.locator('.hq-mark-btn[data-tw-mark]').count();
      for (let k = 0; k < Math.max(1, marks); k++) { if (marks) await click(`.hq-mark-btn[data-tw-mark] >> nth=${k}`); await shot(`${name}-${i}-${k}`); const h = (await p.locator('#hs-content').innerHTML()).replace(/data:[^"')]+/g, ''); if (/undefined|NaN/.test(h)) errors.push(`${name} tab ${i}/${k} prints undefined/NaN`); }
    }
    summary[name] = tabs + ' tabs';
    await click('.bt-return', 600);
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
    await click('.bt-travel-right', 600); await shot('00-town');
    for (const [bld, name] of [['square', 'square'], ['market', 'market'], ['recruit', 'recruit'], ['service', 'service'], ['racing', 'grounds']]) await tour(bld, name);
    // Marketplace purchases.
    await click('.bt-bld-market', 600);
    const g0 = await gold();
    await click('[data-tw-tab="weapons"]'); await click('[data-tw-sel="weapons-buy:gear:crossbow"]'); await click('[data-tw-buy]'); await shot('10-confirm-weapon'); await maybeClick('[data-tw-confirm]', 1200); await idle(); await shot('11-receipt-weapon');
    summary.weapon = (await p.locator('.hq-ov-title').count()) ? await text('.hq-ov-title') : 'no receipt';
    await click('[data-tw-close]');
    await click('[data-tw-tab="gear"]'); await p.selectOption('[data-tw-filter="group"]', 'Race supplies', {force: true}); await p.waitForTimeout(300); await click('[data-tw-buy]'); await maybeClick('[data-tw-confirm]', 1200); await idle(); await click('[data-tw-close]');
    await click('[data-tw-tab="beasts"]'); await click('[data-tw-ov="compare"]'); await shot('12-compare'); await click('[data-tw-close]');
    const beastName = (await text('.hq-right .hq-title')).trim();
    await click('[data-tw-buy]'); await shot('13-confirm-beast'); await maybeClick('[data-tw-confirm]', 1500); await idle(); await click('[data-tw-close]');
    summary.goldSpent = g0 - await gold();
    await click('.hq-mark-btn[data-tw-mark="sell"]'); await p.locator('.tw-item', {hasText: beastName}).first().click(); await p.waitForTimeout(300); await shot('14-sell-beast');
    const canSell = await p.locator('[data-tw-sell]:enabled').count();
    if (canSell) { const before = await gold(); await click('[data-tw-sell]'); await maybeClick('[data-tw-confirm]', 1500); await idle(); await click('[data-tw-close]'); summary.saleGold = await gold() - before; }
    await click('[data-tw-tab="weapons"]'); await click('.hq-mark-btn[data-tw-mark="sell"]'); await shot('15-weapons-owned');
    summary.carried = await p.locator('.tw-item', {hasText: 'Carried into races'}).count();
    await click('.bt-return', 600);
    // Racing Grounds: enter the first Series, open Race Day and come back.
    await click('.bt-bld-racing', 600); await click('[data-tw-tab="competitions"]');
    await click('[data-tw-buy]'); await shot('20-confirm-entry'); await maybeClick('[data-tw-confirm]', 2000); await idle(); await shot('21-current-series');
    summary.current = (await text('.hq-left .hq-title')).trim();
    await click('[data-tw-ov="competitors"]'); await shot('22-competitors'); await click('[data-tw-close]');
    await click('[data-tw-raceday]', 1200); await shot('23-race-day');
    summary.raceDay = await p.locator('#hs-career-continue, [data-bt-tab="Active Series"]').count();
    await click('[data-tw-raceday-exit]', 800); summary.backToLedger = await p.locator('.tw-book').count();
    await click('.bt-return', 600); await click('.bt-bld-square', 600); await click('[data-tw-tab="news"]'); await shot('24-news');
  } catch (e) { errors.push('script: ' + e.message.split('\n')[0]); await shot('99-failure'); }
  console.log(JSON.stringify({summary, errors}, null, 1));
  await b.close();
})();
