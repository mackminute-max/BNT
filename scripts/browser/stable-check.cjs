// Reusable browser check for the Stable facility ledgers (Step 2 phase 4).
// Usage: node scripts/browser/stable-check.cjs [dist/blood-and-thunder.html] [out-dir]
// Creates a fresh career, opens every Stable building (Barn, Workshop, Bunk House, Rock of Legend) and every tab,
// bookmark and comparison; buys a crossbow in Town, equips it from the Workshop through Barn Assembly and saves the
// Turnout; removes and restores a Beast in Assembly; upgrades the chariot; trains a driver; opens the Training
// Grounds landing, the Training Yard and the Practice Track, reads the Racing Controls, begins practice and returns.
// Prints page errors and a summary; writes screenshots to out-dir.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder.html'), out = process.argv[3] ?? '/tmp/stable-check';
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
  const confirm = async name => { await shot(name); await maybeClick('[data-tw-confirm]', 1500); await idle(); const t = (await p.locator('.hq-ov-title').count()) ? (await text('.hq-ov-title')).trim() : 'no receipt'; if (await p.locator('[data-tw-close]').count()) await click('[data-tw-close]'); return t; };
  const scan = async where => { const h = (await p.locator('#hs-content').innerHTML()).replace(/data:[^"')]+/g, ''); if (/undefined|NaN|\[object/.test(h)) errors.push(`${where} prints undefined/NaN`); };
  const tour = async (bld, name) => {
    await click(`.bt-bld-${bld}`, 600);
    const tabs = await p.locator('[data-tw-tab].hq-tab').count();
    for (let i = 0; i < tabs; i++) {
      await click(`[data-tw-tab].hq-tab >> nth=${i}`);
      const marks = await p.locator('.hq-mark-btn[data-tw-mark]').count();
      for (let k = 0; k < Math.max(1, marks); k++) {
        if (marks) await click(`.hq-mark-btn[data-tw-mark] >> nth=${k}`);
        await shot(`${name}-${i}-${k}`); await scan(`${name} tab ${i}/${k}`);
        if (await p.locator('[data-tw-ov="compare"]:enabled').count()) { await click('[data-tw-ov="compare"]'); await scan(`${name} compare ${i}`); await shot(`${name}-${i}-compare`); await click('[data-tw-close]'); }
      }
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
    await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(1000); await shot('00-stable');
    for (const [bld, name] of [['barn', 'barn'], ['workshop', 'workshop'], ['bunk', 'bunk'], ['rock', 'rock']]) await tour(bld, name);
    // Buy a crossbow in the Town Marketplace; its View in Workshop stamp replaces the interim carry stamp.
    await click('.bt-travel-right', 600); await click('.bt-bld-market', 600);
    await click('[data-tw-tab="weapons"]'); await click('[data-tw-sel="weapons-buy:gear:crossbow"]'); await click('[data-tw-buy]'); summary.buy = await confirm('10-buy-crossbow');
    await click('.hq-mark-btn[data-tw-mark="sell"]'); summary.carryStampGone = await p.locator('text=Carry This Weapon').count() === 0;
    await p.locator('.tw-item', {hasText: 'Crossbow'}).first().click(); await p.waitForTimeout(300);
    await click('[data-tw-goto^="workshop|weapons"]', 700); summary.workshopFromMarket = (await text('.hq-right .hq-title')).trim();
    // Buying a first weapon carries it; Equip in Turnout on the flail-mace opens Barn Assembly with it in the draft,
    // and Save Turnout applies it.
    summary.crossbowCarried = await p.locator('.hq-right', {hasText: 'Carried into races'}).count() > 0;
    await p.locator('.tw-item', {hasText: 'Flail-mace'}).first().click(); await p.waitForTimeout(300);
    await click('[data-tw-do^="equip:weapon"]', 700); await shot('11-assembly-crossbow'); summary.assemblyDirty = await p.locator('text=Unsaved changes').count() > 0;
    await click('[data-tw-ov="perf"]'); await shot('12-review-performance'); await click('[data-tw-close]');
    await click('[data-tw-act="assemble:x"]'); summary.saveTurnout = await confirm('13-save-turnout');
    await click('.hq-mark-btn[data-tw-mark="roster"]'); summary.carriedWeapon = (await p.locator('.hq-right .hq-kv', {hasText: 'Weapon'}).first().textContent()).replace(/\s+/g, ' ').trim();
    // Remove a Beast, see the Turnout incomplete, put it back.
    await click('.hq-mark-btn[data-tw-mark="assembly"]'); await click('[data-tw-do="slot:beast1"]');
    const beast = await p.locator('[data-tw-do^="remove:"]').first().getAttribute('data-tw-do');
    await click('[data-tw-do^="remove:"]'); summary.incomplete = await p.locator('text=Still needs two Beasts').count() > 0; await shot('14-assembly-missing-beast');
    await click(`[data-tw-do="assign:${beast.slice(7)}"]`); summary.restoredClean = await p.locator('text=Unsaved changes').count() === 0;
    await click('.bt-return', 600);
    // Workshop chariot upgrade (engineering) through the parchment confirmation.
    await click('.bt-bld-workshop', 600); await click('[data-tw-tab="chariots"]'); await click('[data-tw-ov="upgrade"]'); await shot('15-upgrades');
    let g0 = await gold(); await click('[data-tw-act^="engineer:"]'); summary.upgrade = await confirm('16-confirm-upgrade'); summary.upgradeGold = g0 - await gold();
    await click('.bt-return', 600);
    // Bunk House employment overlay.
    await click('.bt-bld-bunk', 600); await click('[data-tw-tab="drivers"]'); await click('[data-tw-ov="employment"]'); await shot('17-employment'); await scan('employment'); await click('[data-tw-close]'); await click('.bt-return', 600);
    // Training Grounds landing, Training Yard and Practice Track.
    await click('.bt-travel-down', 800); await shot('20-training-grounds'); summary.trainingLanding = await p.locator('.bt-landing-training').count();
    await click('.bt-bld-yard', 600);
    for (const t of ['overview', 'drivers', 'beasts']) { await click(`[data-tw-tab="${t}"]`); await shot(`21-yard-${t}`); await scan('yard ' + t); }
    await click('[data-tw-tab="drivers"]'); g0 = await gold(); await click('[data-tw-act^="train:"]'); summary.train = await confirm('22-confirm-training'); summary.trainGold = g0 - await gold();
    await click('.bt-return', 600); summary.backToGrounds = await p.locator('.bt-landing-training').count();
    await click('.bt-bld-track', 600); await shot('23-practice'); await scan('practice');
    await click('[data-tw-ov="controls"]'); await shot('24-controls'); await click('[data-tw-close]');
    await p.selectOption('[data-tw-filter="mode"]', 'combat', {force: true}); await p.waitForTimeout(300);
    await click('[data-tw-practice]', 4000); summary.practiceOpen = await p.evaluate(() => document.body.classList.contains('career-race-open') || !document.getElementById('hs-practice').hidden); await shot('25-practice-race');
    if (await p.locator('#careerRaceReturn').count()) { await p.evaluate(() => document.getElementById('careerRaceReturn').click()); await p.waitForTimeout(1000); } else if (await p.locator('#hs-close-practice').isVisible()) await click('#hs-close-practice', 800);
    summary.returnedToLedger = await p.locator('section.hq[aria-label="Practice Track"]').count(); summary.modeKept = await p.locator('[data-tw-filter="mode"]').inputValue();
    await click('.bt-return', 600); await click('.bt-travel-down', 800); summary.home = await p.locator('.bt-landing-stable').count();
  } catch (e) { errors.push('script: ' + e.message.split('\n')[0]); await shot('99-failure'); }
  console.log(JSON.stringify({summary, errors}, null, 1));
  await b.close();
})();
