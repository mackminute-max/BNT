// Reusable browser check for the navigation shell and Headquarters (Step 2 phase 1).
// Usage: node scripts/browser/shell-hq-check.cjs [dist/blood-and-thunder.html] [out-dir]
// Creates a fresh career, visits Stable, Town, World and every HQ tab/bookmark, opens the Mastery tree and
// overlays, accepts a Short Term Goal and advances a Cycle. Prints page errors; writes screenshots to out-dir.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder.html'), out = process.argv[3] ?? '/tmp/shell-check';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => localStorage.setItem('bnt.wbnt.off', '1')); await p.goto('file://' + file); await p.waitForTimeout(1500);
  const click = async (sel, wait = 350) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const shot = async name => p.screenshot({path: `${out}/${name}.png`});
  if (await p.locator('#bt-start').isVisible()) await click('#bt-start');
  await click('#m1-new');
  for (let i = 0; i < 4; i++) {
    if (await p.locator('#m2-ownerName').isVisible()) await p.fill('#m2-ownerName', 'Test Owner');
    if (await p.locator('#m2-careerName').isVisible()) await p.fill('#m2-careerName', 'Ironwheel Stables');
    if (await p.locator('#m2-next').isVisible()) await click('#m2-next');
  }
  await click('#m2-confirm');
  await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(1200);
  await shot('01-stable');
  await click('.bt-travel-right'); await shot('02-town');
  await click('.bt-travel-right'); await shot('03-world');
  await click('.bt-travel-right'); await click('.bt-bld-hq', 600); await shot('04-hq-overview');
  const tabs = ['daytoday', 'goals', 'mastery', 'renown', 'treasury', 'facilities'];
  for (const t of tabs) {
    await click(`[data-hq-tab="${t}"]`);
    const marks = await p.locator('[data-hq-sub]').evaluateAll(els => els.map(e => e.dataset.hqSub));
    if (!marks.length) await shot(`05-hq-${t}`);
    for (const m of marks) { await click(`[data-hq-sub="${m}"]`); await shot(`05-hq-${t}-${m.replace(/\s+/g, '')}`); }
  }
  await click('[data-hq-tab="goals"]'); await click('[data-hq-sub="Short Term"]'); await click('[data-hq-sel="ambshort:ST-002"]');
  await click('[data-hq-amb-accept]', 1200); await shot('06-goal-accepted');
  await click('[data-hq-tab="mastery"]'); await click('[data-hq-tree]', 600); await shot('07-mastery-tree');
  await click('[data-mt-node="shrewd-negotiator"]'); await shot('07b-mastery-node');
  await click('[data-hq-overlay="presets"]'); await shot('08-presets'); await click('.hq-ov-close');
  await click('[data-mt-close]'); await click('[data-hq-overlay="exchange"]'); await shot('09-exchange'); await click('.hq-ov-close');
  await click('[data-hq-tab="daytoday"]'); await click('[data-hq-sub="Events"]');
  p.once('dialog', d => d.accept());
  await click('[data-hq-advance]', 400);
  const ok = p.locator('#bt-confirm-ok, dialog[open] button:has-text("Confirm"), dialog[open] button:has-text("OK"), dialog[open] button:has-text("Yes")');
  if (await ok.count()) await ok.first().click();
  await p.waitForTimeout(1500); await shot('10-after-advance');
  const cycle = await p.locator('.bt-info').innerText();
  await click('.bt-return'); await click('.bt-travel-right'); await click('.bt-bld-market', 800); await shot('11-market-page');
  console.log(JSON.stringify({info: cycle.replace(/\s+/g, ' '), errors}, null, 1));
  await b.close();
})();
