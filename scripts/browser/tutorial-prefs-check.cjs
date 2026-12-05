// Checks Game Preferences tutorial controls: toggle writes bnt.wbnt.off, Reset asks in-game and clears heard flags.
const {chromium} = require('playwright'); const path = require('path');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1400, height: 800}}), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('browser dialog'); d.dismiss(); });
  await p.goto('file://' + file); await p.waitForTimeout(1500);
  if (await p.locator('#bt-start').isVisible()) await p.locator('#bt-start').click();
  await p.evaluate(() => localStorage.setItem('bnt.wbnt.x.A', '1'));
  await p.evaluate(() => globalThis.BNT_M1.openOptions('preferences')); await p.waitForSelector('#bt-tutorials-on', {timeout: 8000});
  const sum = {};
  await p.locator('#bt-tutorials-on').uncheck(); sum.off = await p.evaluate(() => localStorage.getItem('bnt.wbnt.off'));
  await p.locator('#bt-tutorials-on').check(); sum.offAfter = await p.evaluate(() => localStorage.getItem('bnt.wbnt.off'));
  await p.locator('#bt-tutorials-reset').click(); await p.waitForSelector('#m1-confirm[open]'); await p.locator('#m1-confirm-accept').click(); await p.waitForTimeout(300);
  sum.cleared = await p.evaluate(() => localStorage.getItem('bnt.wbnt.x.A') === null);
  console.log(JSON.stringify(sum), 'errors', JSON.stringify(errors)); await b.close();
})();
