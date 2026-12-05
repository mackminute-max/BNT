// Reusable browser check for controller support (Step 2 phase 6).
// Usage: node scripts/browser/controller-check.cjs [dist/blood-and-thunder-arcade.html] [out-dir]
// Fakes a standard gamepad (navigator.getGamepads) and plays the management layer with it only:
// splash, title menu, New Career with the on-screen keyboard, Stable landing, Headquarters tabs (LB/RB) and
// bookmarks (LT/RT), an HQ overlay (opens with A, closes with B, focus returns), Options (Menu) and the
// delete-all-saves confirmation (B cancels), World travel, a dropdown picker, the return arrow (B), the Den
// spectator race, and an arcade Practice race (the layer stands aside; Y never acts in management).
// Prints a summary and page errors; writes screenshots to out-dir.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const file = path.resolve(process.argv[2] ?? 'dist/blood-and-thunder-arcade.html'), out = process.argv[3] ?? '/tmp/controller-check';
fs.mkdirSync(out, {recursive: true});
const B = {A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15};
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1600, height: 900}}), errors = [], summary = {}, fail = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); else if (process.env.PAD_DEBUG && m.text().startsWith('[pad]')) console.log(m.text()); });
  await p.addInitScript(() => {
    if (window !== window.top) { navigator.getGamepads = () => window.top.__fakePads ?? []; return; }
    const pad = {id: 'Fake standard pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, touched: false, value: 0}))};
    window.__fakePads = [pad];
    navigator.getGamepads = () => window.__fakePads;
    window.__padSet = (i, on) => { pad.buttons[i] = {pressed: on, touched: on, value: on ? 1 : 0}; pad.timestamp++; };
    addEventListener('DOMContentLoaded', () => { const e = new Event('gamepadconnected'); e.gamepad = pad; dispatchEvent(e); });
  });
  await p.addInitScript(() => localStorage.setItem('bnt.wbnt.off', '1')); await p.goto('file://' + file); await p.waitForTimeout(1500);
  const press = async (btn, wait = 260) => { await p.evaluate(i => window.__padSet(i, true), btn); await p.waitForTimeout(70); await p.evaluate(i => window.__padSet(i, false), btn); await p.waitForTimeout(wait); };
  const shot = name => p.screenshot({path: `${out}/${name}.png`});
  const focused = () => p.evaluate(() => { const f = globalThis.__BNT_PAD__?.focus; if (!f) return null; return {tag: f.tagName, id: f.id, text: (f.getAttribute('aria-label') || f.textContent || '').trim().slice(0, 50), cls: String(f.className?.baseVal ?? f.className ?? ''), data: [...f.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value).join(' '), inFrame: f.ownerDocument !== document}; });
  const ok = (name, cond, detail) => { summary[name] = !!cond; if (!cond) fail.push(name + (detail ? ': ' + JSON.stringify(detail) : '')); };
  // Presses directions until the focused element matches; tries each direction in turn.
  const seek = async (match, dirs = ['DOWN', 'RIGHT', 'UP', 'LEFT'], max = 14) => {
    for (let round = 0; round < 3; round++) for (const d of dirs) for (let i = 0; i < max; i++) {
      const f = await focused(); if (f && match(f)) return f;
      if (process.env.PAD_DEBUG) console.log(d, f && f.text, f && f.data); const before = JSON.stringify(f); await press(B[d], 140); if (JSON.stringify(await focused()) === before) break;
    }
    const f = await focused(); return f && match(f) ? f : null;
  };
  const has = s => f => (f.text + ' ' + f.id + ' ' + f.cls + ' ' + f.data).toLowerCase().includes(s.toLowerCase());
  try {
    // Splash: first press wakes the ring, A starts.
    await press(B.A); ok('wakeShowsRing', await p.locator('#bt-pad-ring.on').count() === 1);
    ok('hintBar', await p.locator('#bt-pad-hints.on').count() === 1);
    await shot('00-splash');
    if (await p.locator('#bt-start').isVisible()) { await press(B.A, 600); }
    ok('splashGone', !(await p.locator('#bt-start').count()));
    // Title menu: find New Career.
    ok('focusNew', await seek(has('New Career'), ['DOWN', 'UP']));
    await shot('01-title'); await press(B.A, 700);
    // Creation wizard: owner name with the on-screen keyboard.
    for (let step = 0; step < 6; step++) {
      if (await p.locator('#m2-confirm').isVisible()) break;
      for (const id of ['m2-ownerName', 'm2-careerName']) {
        if (!(await p.locator('#' + id).isVisible())) continue;
        if (!(await seek(f => f.id === id, ['UP', 'DOWN', 'LEFT', 'RIGHT'], 10))) { fail.push('reach ' + id); continue; }
        await press(B.A); const kb = await p.locator('#bt-pad-sheet.on .pad-key').count() > 0; ok('keyboardOpens', kb);
        await press(B.X); await press(B.X); await press(B.X);   // clear a few characters
        await p.evaluate(id => { document.getElementById(id).value = ''; document.getElementById(id).dispatchEvent(new Event('input', {bubbles: true})); }, id);
        await press(B.B); await press(B.A);   // reopen on an empty field: shift is on
        // type "Qw": the cursor starts on q (row 2)
        await press(B.A); await press(B.RIGHT); await press(B.A); await press(B.RIGHT); await press(B.A);
        if (step === 0) await shot('02-keyboard');
        await press(B.B);
        summary[id] = await p.inputValue('#' + id);
      }
      if (!(await seek(f => f.id === 'm2-next' || f.id === 'm2-confirm', ['DOWN', 'RIGHT', 'UP'], 16))) { fail.push('reach next at step ' + step); break; }
      await press(B.A, 500);
    }
    ok('ownerTyped', summary['m2-ownerName'] === 'Qwe', summary['m2-ownerName']);
    if (!(await seek(f => f.id === 'm2-confirm', ['RIGHT', 'DOWN', 'RIGHT', 'DOWN'], 40))) fail.push('reach confirm: ' + JSON.stringify(await focused()));
    await shot('03-confirm'); await press(B.A, 500);
    await p.waitForSelector('#homeStable .bt-landing-stable', {timeout: 60000}); await p.waitForTimeout(1200);
    await shot('04-stable');
    summary.stableFocus = await focused(); summary.padModeAfterCreate = await p.evaluate(() => [document.documentElement.className, globalThis.__BNT_PAD__.padMode, document.querySelector('#bt-pad-ring')?.className, String(document.querySelector('[aria-modal=true], dialog[open], [role=dialog]')?.outerHTML.slice(0,200))]);
    // Headquarters from the Stable landing.
    ok('reachHQ', await seek(f => /headquarters|overview/i.test(f.text + f.data), ['DOWN', 'RIGHT', 'UP', 'LEFT'], 12), await focused());
    await press(B.A, 700); await shot('05-hq');
    const tabText = () => p.locator('.hq-tabs .hq-tab-on').first().textContent();
    const t0 = await tabText(); await press(B.RB, 500); const t1 = await tabText(); await press(B.LB, 500); const t2 = await tabText();
    ok('rbNextTab', t0 !== t1, [t0, t1]); ok('lbBack', t2 === t0, [t0, t2]);
    // A tab with bookmarks: step RB until .hq-marks shows, then RT.
    for (let i = 0; i < 7 && !(await p.locator('.hq-marks').count()); i++) await press(B.RB, 400);
    if (await p.locator('.hq-marks').count()) { const m0 = await p.locator('.hq-mark-on').first().textContent(); await press(B.RT, 400); const m1 = await p.locator('.hq-mark-on').first().textContent(); ok('rtNextBookmark', m0 !== m1, [m0, m1]); await shot('06-bookmark'); }
    // An overlay: open with A, B closes and focus returns to its opener.
    for (let i = 0; i < 8 && !(await p.locator('[data-hq-overlay]:visible').count()); i++) await press(B.RB, 400);
    if (await p.locator('[data-hq-overlay]:visible').count()) {
      const opener = await seek(f => f.data.includes('data-hq-overlay'), ['DOWN', 'RIGHT', 'UP', 'LEFT'], 14);
      ok('reachOverlayOpener', opener, await focused());
      if (opener) {
        await press(B.A, 500); ok('overlayOpen', await p.locator('.hq-overlay').count() === 1);
        const inside = await p.evaluate(() => !!globalThis.__BNT_PAD__.focus?.closest('.hq-overlay'));
        ok('focusTrappedInOverlay', inside); await shot('07-overlay');
        await press(B.DOWN); await press(B.DOWN); await press(B.RIGHT);
        ok('focusStaysInOverlay', await p.evaluate(() => !!globalThis.__BNT_PAD__.focus?.closest('.hq-overlay')));
        await press(B.B, 500); ok('overlayClosedByB', await p.locator('.hq-overlay').count() === 0);
        const back = await focused(); ok('focusReturnsToOpener', back && back.data === opener.data, [opener, back]);
      }
    } else fail.push('no HQ overlay found');
    // Y does nothing in management.
    const beforeY = JSON.stringify(await focused()) + await p.locator('.hq-tabs .hq-tab-on').first().textContent();
    await press(B.Y, 400); ok('yIgnored', beforeY === JSON.stringify(await focused()) + await p.locator('.hq-tabs .hq-tab-on').first().textContent());
    // Mastery talent tree: reach the nodes with the D-pad, B leaves the tree.
    for (let i = 0; i < 8 && !(await p.locator('[data-hq-tree]:visible').count()); i++) await press(B.RB, 400);
    if (await seek(f => f.data.includes('data-hq-tree'), ['DOWN', 'RIGHT', 'UP', 'LEFT'], 14)) {
      await press(B.A, 700); await press(B.DOWN); await press(B.RIGHT);
      ok('treeNodeFocus', await seek(f => f.data.includes('data-mt-node'), ['DOWN', 'RIGHT', 'UP'], 8), await focused()); await shot('07b-mastery-tree');
      await press(B.B, 700); ok('treeClosedByB', await p.locator('[data-mt-node]').count() === 0);
    } else fail.push('no Mastery tree button');
    // Options (Menu) and the delete-all-saves confirmation.
    await press(B.MENU, 700); ok('menuOpensOptions', await p.evaluate(() => document.getElementById('m1-options')?.open));
    await shot('08-options');
    if (await seek(has('Save & Load'), ['DOWN', 'UP'], 12)) {
      await press(B.A, 700);
      if (await seek(has('Delete all saves'), ['DOWN', 'UP', 'RIGHT'], 20)) {
        await press(B.A, 500); ok('confirmOpen', await p.evaluate(() => document.getElementById('m1-confirm')?.open));
        ok('focusInConfirm', await p.evaluate(() => !!globalThis.__BNT_PAD__.focus?.closest('#m1-confirm'))); await shot('09-delete-confirm');
        await press(B.B, 500); ok('confirmCancelledByB', !(await p.evaluate(() => document.getElementById('m1-confirm')?.open)));
        ok('savesStillThere', await p.evaluate(() => document.getElementById('m1-options')?.open));
      } else fail.push('no Delete all saves button');
    } else fail.push('no Save & Load');
    await press(B.B, 600); ok('optionsClosedByB', !(await p.evaluate(() => document.getElementById('m1-options')?.open)));
    // B on the HQ page takes the return arrow.
    await press(B.B, 800); ok('bReturnsToStable', await p.locator('#homeStable .bt-landing-stable').count() === 1);
    // World: travel arrow, Continental Racing, Prestige Events filter dropdown via the picker.
    ok('reachWorldArrow', await seek(f => f.cls.includes('bt-travel-left'), ['LEFT', 'DOWN', 'UP'], 12), await focused());
    await press(B.A, 900); ok('world', await p.locator('.bt-landing-vaern').count() === 1);
    ok('reachContinental', await seek(f => f.data.includes('data-go=continental'), ['DOWN', 'RIGHT', 'UP', 'LEFT'], 14), await focused());
    await press(B.A, 800);
    for (let i = 0; i < 4 && !(await p.locator('[data-tw-filter="type"]:visible').count()); i++) await press(B.RB, 400);
    if (await p.locator('[data-tw-filter="type"]:visible').count()) {
      if (process.env.PAD_DEBUG) console.log(await p.evaluate(() => globalThis.__BNT_PAD__.candidates().filter(e => e.getBoundingClientRect().top < 260 && e.getBoundingClientRect().left < 800).map(e => [e.tagName, (e.textContent||'').slice(0,20), JSON.stringify(e.getBoundingClientRect())])));
      if (process.env.PAD_DEBUG) console.log(await p.evaluate(() => [...document.querySelectorAll('[data-tw-filter]')].map(e => [e.dataset.twFilter, JSON.stringify(e.getBoundingClientRect())])));
      ok('reachFilter', await seek(f => f.data.includes('data-tw-filter=type'), ['UP', 'RIGHT', 'LEFT', 'DOWN'], 14), await focused());
      const v0 = await p.inputValue('[data-tw-filter="type"]');
      await press(B.A, 400); ok('pickerOpen', await p.locator('#bt-pad-sheet.on .pad-opt').count() > 1); await shot('10-picker');
      await press(B.DOWN); await press(B.A, 500);
      const v1 = await p.inputValue('[data-tw-filter="type"]'); ok('pickerChanged', v0 !== v1, [v0, v1]);
    } else fail.push('no Prestige filter');
    await press(B.B, 800); ok('bBackToWorld', await p.locator('.bt-landing-vaern').count() === 1);
    // Arcade Practice race: the arcade viewer owns the pad, so the layer stands aside.
    const click = async (sel, wait = 500) => { await p.locator(sel).first().click(); await p.waitForTimeout(wait); };
    await click('.bt-travel-right', 800); await click('.bt-travel-down', 800); await click('.bt-bld-track', 700);
    await click('[data-tw-practice]', 5000);
    ok('arcadeFrameMarked', await p.locator('#careerRaceFrame[data-pad-owner=frame]').count() === 1);
    await press(B.B, 300); await press(B.A, 300); await press(B.DOWN, 300);
    ok('layerAsideInArcade', await p.evaluate(() => !document.querySelector('#bt-pad-ring.on') && !document.querySelector('#bt-pad-hints.on')));
    ok('arcadeStillOpen', await p.locator('#careerRaceFrame').count() === 1);
    await shot('11-arcade-practice');
    await click('#careerRaceReturn', 1000);
    await press(B.DOWN, 300); ok('layerBackAfterRace', await p.locator('#bt-pad-ring.on').count() === 1);
    // Gambling Den spectator race (classic viewer in a frame): its controls join the focus layer.
    await click('.bt-return', 600); await click('.bt-travel-down', 800); await click('.bt-travel-right', 800); await click('.bt-bld-den', 800);
    await click('[data-den-tab="book"]'); await click('[data-den-quote]', 500); await p.waitForSelector('[data-den-pick]', {timeout: 60000});
    await click('[data-den-pick]'); await click('[data-den-overlay="slip"]');
    // the stake box is a number box: A opens the number picker
    await press(B.DOWN, 200);
    if (await seek(f => f.id === 'den-stake', ['DOWN', 'UP', 'RIGHT', 'LEFT'], 10)) {
      await press(B.A); ok('numberPicker', await p.locator('#bt-pad-sheet.on .pad-value').count() === 1); await shot('12-number-picker');
      await press(B.RIGHT); await press(B.RIGHT); await press(B.UP); await press(B.A, 400);
      summary.stake = await p.inputValue('#den-stake');
    } else fail.push('reach stake: ' + JSON.stringify(await focused()));
    await click('[data-den-add]'); await click('[data-den-place]');
    await p.waitForSelector('#m1-confirm[open]', {timeout: 5000});
    await press(B.DOWN, 200); const conf = await focused(); ok('confirmFocus', conf && /m1-confirm/.test(conf.id), conf);
    await seek(f => f.id === 'm1-confirm-accept', ['LEFT', 'RIGHT', 'DOWN'], 4); await press(B.A, 800);
    await p.waitForSelector('#careerRace.den-race', {timeout: 20000}); await p.waitForTimeout(4000);
    ok('denFrameNotMarked', await p.locator('#careerRaceFrame[data-pad-owner=frame]').count() === 0);
    const inFrame = await seek(f => f.inFrame, ['UP', 'LEFT', 'DOWN', 'RIGHT'], 10);
    ok('focusReachesViewerFrame', inFrame, await focused());
    await shot('13-den-race');
    ok('hintsInDenRace', await p.locator('#bt-pad-hints.on').count() === 1);
    summary.end = await focused();
    await shot('14-end');
  } catch (e) { errors.push('script: ' + e.message); await shot('zz-error'); }
  console.log(JSON.stringify({summary, fail, errors}, null, 1));
  await b.close();
  process.exitCode = fail.length || errors.length ? 1 : 0;
})();
