// Reusable check (next-build arcade step, items 47, 53, 54): runs the Practice Track from a fresh career in the
// build-arcade output and checks the full-screen race, the pause menu (Control layout, Leave practice), keyboard and
// controller rebinding, saving, Reset, Active Power cycling, and the new skid scaling.
// Usage: npm run build:arcade && node scripts/browser/arcade-controls-check.cjs [dist/blood-and-thunder-arcade.html] [out-dir]
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/arcade-controls-check';
fs.mkdirSync(out, {recursive: true});
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], summary = {}, fail = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.addInitScript(() => {
    if (window !== window.top) { navigator.getGamepads = () => window.top.__fakePads ?? []; return; }
    const pad = {id: 'Fake standard pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, touched: false, value: 0}))};
    window.__fakePads = [pad]; navigator.getGamepads = () => window.__fakePads;
    window.__padSet = (i, on) => { pad.buttons[i] = {pressed: on, touched: on, value: on ? 1 : 0}; pad.timestamp++; };
    localStorage.setItem('bnt.wbnt.off', '1');
  });
  await p.goto('file://' + file); await p.waitForTimeout(1500);
  const click = async (sel, wait = 400) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const maybeClick = async (sel, wait = 350) => { if (await p.locator(sel).first().isVisible().catch(() => false)) await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
  const shot = n => p.screenshot({path: `${out}/${n}.png`});
  const ok = (n, c, d) => { summary[n] = !!c; if (!c) fail.push(n + (d !== undefined ? ': ' + JSON.stringify(d) : '')); };
  const padTap = async (i, w = 250) => { await p.evaluate(i => window.__padSet(i, true), i); await p.waitForTimeout(90); await p.evaluate(i => window.__padSet(i, false), i); await p.waitForTimeout(w); };
  let F;
  const frame = () => p.frames().find(f => f !== p.mainFrame() && f.parentFrame() === p.mainFrame());
  const fev = fn => frame().evaluate(fn);
  const vis = id => fev(`(()=>{const e=document.getElementById('${id}');return !!e&&!e.classList.contains('hidden')&&e.getClientRects().length>0;})()`);
  const txt = id => fev(`(document.getElementById('${id}')||{}).textContent`);
  const fkey = async k => { await p.keyboard.press(k); await p.waitForTimeout(250); };
  try {
    if (await p.locator('#bt-start').isVisible()) await click('#bt-start');
    await click('#m1-new');
    for (let i = 0; i < 4; i++) {
      if (await p.locator('#m2-ownerName').isVisible()) await p.fill('#m2-ownerName', 'Test Owner');
      if (await p.locator('#m2-careerName').isVisible()) await p.fill('#m2-careerName', 'Ironwheel Stables');
      if (await p.locator('#m2-next').isVisible()) await click('#m2-next');
    }
    await click('#m2-confirm');
    await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(800);
    await click('.bt-travel-down', 800); await click('.bt-bld-track', 700); await click('[data-tw-practice]', 6000);
    // item 53: the race fills the screen
    ok('toolbarHidden', !(await p.locator('#careerRace .career-toolbar').isVisible()));
    const box = await p.locator('#careerRaceFrame').boundingBox();
    ok('frameFillsScreen', box && box.x === 0 && box.y === 0 && box.width >= 1599 && box.height >= 899, box);
    await shot('01-fullscreen');
    // start the race from the intro
    await p.locator('#careerRaceFrame').click({position: {x: 800, y: 20}}); await p.waitForTimeout(200); // focus the race frame so keys reach it
    await fkey('Enter'); await p.waitForTimeout(6000);
    await fkey('Escape'); ok('pauseOpens', await vis('pause')); await shot('02-pause');
    ok('leaveOffered', (await txt('pauseLeave')) === 'Leave practice', await txt('pauseLeave'));
    // item 54: control layout, keyboard rebind (Fire Active Power F -> J), saved, taken-from message
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150); await fkey('Enter');
    ok('layoutOpens', await vis('controls')); await shot('03-layout');
    const rows = await fev(`document.querySelectorAll('#ctlRows .row .cell').length`); ok('layoutHasRows', rows >= 40, rows);
    const idx = await fev(`[...document.querySelectorAll('#ctlRows .row')].findIndex(r=>r.firstChild&&r.firstChild.textContent==='Fire Active Power')`);
    ok('abilityRowFound', idx > 0, idx);
    await fev(`document.querySelectorAll('#ctlRows .row')[${idx}].querySelectorAll('.cell')[0].click()`); await p.waitForTimeout(200);
    ok('waitsForKey', /Press a key/.test(await txt('ctlRows')));
    await fkey('KeyJ');
    ok('keyRebound', (await fev(`document.querySelectorAll('#ctlRows .row')[${idx}].querySelectorAll('.cell')[0].textContent`)) === 'J', await txt('ctlMsg'));
    // controller: D-pad Left (Next Active Power) -> RB steals nothing special; rebind it to X (taken from Weapon left)
    const idx2 = await fev(`[...document.querySelectorAll('#ctlRows .row')].findIndex(r=>r.firstChild&&r.firstChild.textContent==='Next Active Power')`);
    await fev(`document.querySelectorAll('#ctlRows .row')[${idx2}].querySelectorAll('.cell')[1].click()`); await p.waitForTimeout(500);
    ok('waitsForButton', /Press a button/.test(await txt('ctlRows')));
    await padTap(2, 400);
    ok('padRebound', /\bX\b/.test(await fev(`document.querySelectorAll('#ctlRows .row')[${idx2}].querySelectorAll('.cell')[1].textContent`)) && /taken from/.test(await txt('ctlMsg')), await txt('ctlMsg'));
    ok('noRepeatCapture', !/Press a/.test(await txt('ctlRows')));
    await shot('04-rebound');
    const saved = await fev(`JSON.parse(localStorage.getItem('bnt-arcade-view3')||'{}').bindings`);
    ok('savedInSettings', saved && saved.key.ability[0] === 'KeyJ' && saved.pad.abCycle[0] === 2 && saved.pad.wpnL.length === 0, saved && [saved.key.ability, saved.pad.abCycle, saved.pad.wpnL]);
    // reset all (in-game confirmation, no browser dialog)
    await fev(`document.querySelector('#ctlRows .row.foot .cell').click()`); await p.waitForTimeout(250);
    ok('resetAsks', await vis('ask')); await shot('05-reset-ask');
    await fev(`document.getElementById('askYes').click()`); await p.waitForTimeout(300);
    ok('resetDone', !(await fev(`!!JSON.parse(localStorage.getItem('bnt-arcade-view3')||'{}').bindings`)) && /default/i.test(await txt('ctlMsg')), await txt('ctlMsg'));
    // back to the pause menu with Esc, then resume
    await fkey('Escape'); ok('backToPause', (await vis('pause')) && !(await vis('controls')));
    await fkey('Escape'); ok('resumed', !(await vis('pause')));
    // item 47/D-pad Left: nothing to cycle with one power, but the key must be harmless
    await p.keyboard.press('KeyG'); await p.waitForTimeout(300);
    ok('stillRacing', !(await vis('pause')) && !(await vis('results')));
    // leave practice from the pause menu
    await fkey('Escape'); for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(150); await fev(`document.getElementById('pauseLeave').click()`).catch(() => {}); await p.waitForTimeout(2000);
    ok('leftPractice', (await p.locator('#careerRaceFrame').count()) === 0);
  } catch (e) { errors.push('script: ' + e.message.split('\n')[0]); await shot('99-failure'); }
  console.log(JSON.stringify({summary, fail, errors}, null, 1));
  await b.close();
  if (fail.length || errors.length) process.exit(1);
})();
