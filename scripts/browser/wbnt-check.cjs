// Reusable browser check for the WBNT first-visit broadcasts (Mack 2026-12-04, pending item 16).
// Usage: node scripts/browser/wbnt-check.cjs [dist/blood-and-thunder-arcade.html] [out-dir]
// New career: the Career Creation broadcast opens once; the Stable landing, Barn, HQ and Town broadcasts open on first
// landing, stay closed on the second visit, and the page guide offers a replay. Prints errors and a summary.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/wbnt-check';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], sum = {};
  p.on('pageerror', e => errors.push(e.message));
  await p.goto('file://' + file); await p.waitForTimeout(1500);
  const click = async (sel, wait = 500) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const open = async () => (await p.locator('#wbnt').count()) ? (await p.locator('#wbnt .wbnt-title').textContent()).trim() : null;
  const shot = n => p.screenshot({path: `${out}/${n}.png`});
  if (await p.locator('#bt-start').isVisible()) await click('#bt-start');
  await click('#m1-new', 1200);
  sum.creation = await open(); await shot('01-creation');
  await click('#wbnt .wbnt-close'); sum.creationClosed = (await open()) === null;
  for (let i = 0; i < 4; i++) { if (await p.locator('#m2-ownerName').isVisible()) await p.fill('#m2-ownerName', 'Test Owner'); if (await p.locator('#m2-careerName').isVisible()) await p.fill('#m2-careerName', 'Ironwheel'); if (await p.locator('#m2-next').isVisible()) await click('#m2-next'); }
  await click('#m2-confirm');
  await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(1500);
  sum.stable = await open(); await shot('02-stable');
  await click('#wbnt .wbnt-close');
  const visit = async (sel, key) => { await click(sel, 1200); sum[key] = await open(); if (sum[key]) { await shot('03-' + key); await click('#wbnt .wbnt-close'); } await click('.bt-return', 700); };
  await visit('.bt-bld-barn', 'barn'); await visit('.bt-bld-hq', 'hq'); await visit('.bt-bld-workshop', 'workshop');
  await click('.bt-bld-barn', 1200); sum.barnAgain = await open(); await click('.bt-return', 700);
  await click('.bt-bld-barn', 800); await click('#bt-guide-btn', 500); sum.replayButton = await p.locator('.bt-wbnt-replay').count();
  if (sum.replayButton) { await click('.bt-wbnt-replay', 500); sum.replayed = await open(); await click('#wbnt .wbnt-close'); }
  await click('.bt-return', 700);
  await click('.bt-travel-right', 1200); sum.town = await open(); if (sum.town) await click('#wbnt .wbnt-close');
  console.log(JSON.stringify(sum, null, 1)); console.log('errors', JSON.stringify(errors));
  await b.close();
})();
