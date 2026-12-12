// Reusable browser check for Renown Levels (2026-12-11).
// Usage: node scripts/browser/renown-levels-check.cjs [dist/blood-and-thunder-arcade.html] [out-dir]
// Run 1 (defaults): a new career is Renown Level 0; the info bar shows it; HQ Goals and Mastery show their lock and play no
// first-visit broadcast (replaced by the level broadcasts); HQ Renown shows the level and progress.
// Run 2 (a Dev Tools tune with Level 1 at 0 Renown): the Level 1 broadcast plays once on the first Stable screen, then
// the Goals page plays nothing more (its first-visit broadcast was replaced) and accepting a Goal is open.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/renown-levels-check';
fs.mkdirSync(out, {recursive: true});
async function career(b, tune, tag, sum, errors) {
  const p = await b.newPage({viewport: {width: 1600, height: 900}});
  p.on('pageerror', e => errors.push(tag + ': ' + e.message));
  if (tune) await p.addInitScript(t => { try { localStorage.setItem('bnt-tuning', t); } catch {} }, JSON.stringify(tune));
  await p.goto('file://' + file); await p.waitForTimeout(1500);
  const click = async (sel, wait = 500) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const open = async () => (await p.locator('#wbnt').count()) ? (await p.locator('#wbnt .wbnt-title').textContent()).trim() : null;
  const closeAll = async () => { for (let i = 0; i < 4 && await open(); i++) await click('#wbnt .wbnt-close', 700); };
  if (await p.locator('#bt-start').isVisible()) await click('#bt-start');
  await click('#m1-new', 1200); await closeAll();
  for (let i = 0; i < 4; i++) { if (await p.locator('#m2-ownerName').isVisible()) await p.fill('#m2-ownerName', 'Test Owner'); if (await p.locator('#m2-careerName').isVisible()) await p.fill('#m2-careerName', 'Ironwheel'); if (await p.locator('#m2-next').isVisible()) await click('#m2-next'); }
  await click('#m2-confirm');
  await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(1500);
  const r = sum[tag] = {};
  r.first = await open(); await p.screenshot({path: `${out}/${tag}-01-first.png`});
  if (r.first) await click('#wbnt .wbnt-close', 900);
  r.second = await open(); await closeAll();
  r.infoBar = (await p.locator('.bt-info').first().textContent()).replace(/\s+/g, ' ').trim();
  await click('.bt-bld-hq', 1200); await closeAll();
  const tab = async (k, key) => { await click(`[data-hq-tab="${k}"]`, 1000); r[key + 'Broadcast'] = await open(); await closeAll(); await p.screenshot({path: `${out}/${tag}-${k}.png`}); return (await p.locator('#hs-content').textContent()).replace(/\s+/g, ' '); };
  const goals = await tab('goals', 'goals');
  if (await p.locator('[data-hq-open="goals:Short Term"]').count()) { await click('[data-hq-open="goals:Short Term"]', 800); }
  const goalsBody = (await p.locator('#hs-content').textContent()).replace(/\s+/g, ' ');
  r.goalsLocked = /opens at Renown Level 1/.test(goalsBody + goals);
  r.goalsAccept = await p.locator('[data-hq-amb-accept]').count();
  const mastery = await tab('mastery', 'mastery'); r.masteryLocked = /Mastery opens at Renown Level 10/.test(mastery);
  const renown = await tab('renown', 'renown'); r.renownLevel = (renown.match(/Renown Level\s*\d+/) ?? [null])[0]; r.renownProgress = (renown.match(/\d+ more Renown to Level \d+[^.]*/) ?? [null])[0];
  await p.close();
}
(async () => {
  const b = await chromium.launch(), sum = {}, errors = [];
  await career(b, null, 'defaults', sum, errors);
  await career(b, {kind: 'BNT-tune', schema: 1, values: {'progression.levels.0': 0}}, 'level1', sum, errors);
  console.log(JSON.stringify(sum, null, 1)); console.log('errors', JSON.stringify(errors));
  await b.close();
})();
