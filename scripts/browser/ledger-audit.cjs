// Reusable audit of every ledger page: screenshots, light text, and stamps/buttons running past the page bottom.
// Usage: node scripts/browser/ledger-audit.cjs [dist/blood-and-thunder-arcade.html] [out-dir]
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/ledger-audit';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: +(process.env.VW||1600), height: +(process.env.VH||900)}}), errors = [], issues = new Set();
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => localStorage.setItem('bnt.wbnt.off', '1')); await p.goto('file://' + file); await p.waitForTimeout(1500);
  const click = async (sel, wait = 300) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  let n = 0;
  const audit = async label => {
    const res = await p.evaluate(() => {
      const book = document.querySelector('#homeStable .hq-book'); if (!book) return {};
      const lum = c => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]); };
      const light = [], clipped = [];
      const bb = book.getBoundingClientRect();
      for (const el of book.querySelectorAll('*')) {
        const t = [...el.childNodes].filter(x => x.nodeType === 3 && x.textContent.trim()).map(x => x.textContent.trim()).join(' ');
        if (!t) continue; const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        if (!r.width || cs.visibility === 'hidden' || cs.opacity === '0') continue;
        if (lum(cs.color) > 200 && !el.closest('.hq-ov,.ir-btn,[role=dialog],.hq-tabs,.hq-marks,.hq-tab,.hq-mark-btn,.hq-slot-h')) light.push(el.className + ': ' + t.slice(0, 30));
      }
      for (const el of book.querySelectorAll('.bt-stamp,button')) {
        const r = el.getBoundingClientRect(); if (!r.width) continue;
        const sc = el.closest('.hq-scroll'); if (sc && el !== sc && (r.top > sc.getBoundingClientRect().bottom || r.bottom < sc.getBoundingClientRect().top)) continue;
        if (r.bottom > bb.top + bb.height * 0.83 && !el.closest('.hq-tabs,.hq-marks')) clipped.push((el.textContent || '').trim().slice(0, 25) + ' bottom=' + ((r.bottom - bb.top) / bb.height * 100).toFixed(1) + '%');
      }
      return {light, clipped};
    });
    for (const x of res.light ?? []) issues.add(`LIGHT ${label}: ${x}`);
    for (const x of res.clipped ?? []) issues.add(`LOW ${label}: ${x}`);
    await p.screenshot({path: `${out}/${String(++n).padStart(3, '0')}-${label}.png`});
  };
  const tour = async (bld, name) => {
    await click(`.bt-bld-${bld}`, 700); await audit(name);
    const tabs = await p.locator('[data-tw-tab].hq-tab, .hq-tab').count();
    for (let i = 0; i < tabs; i++) {
      await p.locator('.hq-tab').nth(i).click().catch(() => {}); await p.waitForTimeout(300);
      const marks = await p.locator('.hq-mark-btn').count();
      for (let k = 0; k < Math.max(1, marks); k++) { if (marks) await p.locator('.hq-mark-btn').nth(k).click().catch(() => {}); await p.waitForTimeout(250); await audit(`${name}-${i}-${k}`); }
    }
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
    await p.screenshot({path: `${out}/000-stable.png`});
    for (const bld of ['hq', 'barn', 'workshop', 'bunk', 'rock']) { if (await p.locator(`.bt-bld-${bld}`).count()) await tour(bld, bld); }
    await click('.bt-travel-right', 600); await p.screenshot({path: `${out}/001-town.png`});
    for (const [bld, name] of [['square', 'square'], ['market', 'market'], ['recruit', 'recruit'], ['service', 'service'], ['racing', 'grounds'], ['den', 'den']]) { if (await p.locator(`.bt-bld-${bld}`).count()) await tour(bld, name); }
  } catch (e) { errors.push('FAILED: ' + e.message); }
  console.log([...issues].join('\n')); console.log('errors:', errors.length ? errors.join('\n') : 'none'); console.log('shots in', out);
  await b.close();
})();
