import re,sys
s=open('/tmp/core-draft.js').read()
def rep(a,b,count=1):
    global s
    n=s.count(a)
    if n!=count: sys.exit('MISMATCH %d for: %r'%(n,a[:120]))
    s=s.replace(a,b)
def cut(section):  # return section text
    m=re.search(r'//@@ '+section+r'\n(.*?)(?=\n//@@ |\Z)',s,re.S); return m.group(1)
def setsec(section,text):
    global s
    m=re.search(r'(//@@ '+section+r'\n)(.*?)(?=\n//@@ |\Z)',s,re.S)
    s=s[:m.start(2)]+text+s[m.end(2):]
# ---------- helpers
setsec('helpers',"""const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + R() * (b - a);
const pick = (arr) => arr[Math.floor(R() * arr.length)];""")
# ---------- weather: drop paved colour line
w=cut('weather')
w=re.sub(r"if \(SET\.paved\).*\n","",w)
w=w.replace("const mixColor = (a, b) => new T.Color(a).lerp(new T.Color(b), t).getStyle();\n","")
setsec('weather',w)
# ---------- racers
rep("let shake = 0, lastPos = 4, msgTimer = 0;\n","")
rep("  r.hand = o.hand === 'left' ? 'left' : 'right'; r.anim = makeAnim(r.hand); r.inp = {};\n  r.model = makeTurnout(o.colors, o.species, o);\n  scene.add(r.model.root);\n",
    "  r.hand = o.hand === 'left' ? 'left' : 'right'; r.inp = {};\n")
rep("  for (const r of racers) scene.remove(r.model.root);\n  for (const d of debris) scene.remove(d.mesh);\n","  for (const r of racers) emit('racerRemoved', { r });\n  for (const p of debris) emit('debrisRemoved', { piece: p });\n")
rep("  $('lapBox').querySelector('.lbl').textContent = JOUST || RESPAWN ? 'TIME LEFT' : ARENA ? 'STANDING' : 'LAP';\n","")
rep("  raceTime = 0; finishOrder = []; endTimer = 0; lastPos = racers.length; lastOrder = []; leadChanges = 0; finalLapCalled = false; crowdExcite = 0;\n  $('posOf').textContent = 'of ' + racers.length;\n  buildTags();\n  placeRacers(0);\n",
    "  raceTime = 0; finishOrder = []; endTimer = 0; lastOrder = []; leadChanges = 0; finalLapCalled = false; crowdExcite = 0; orderT = 0;\n  JAVS.length = 0; practiceLaps.length = 0; stepNo = 0;\n  for (const r of racers) { pose(r); emit('racer', { r }); }\n")
# ---------- hurt
rep("  fxHurt(r, part, amount, side);\n  if (amount > 0.8) {\n    // the beasts: the one struck bucks, stumbles or staggers; the other flinches. A blow to\n    // the chariot or driver makes both flinch.\n    const struckI = part === 'beasts' ? (side === undefined ? Math.floor(Math.random() * 2) : side > 0 ? 0 : 1) : -1;\n    r.model.beasts.forEach((b, i) => beastEvent(b.anim, 'hit', { struck: i === struckI, k: amount / 10, side: side ?? 0 }));\n  }\n  if (amount > 0.8) animEvent(r.anim, 'hit', { side: src === 'wall' ? 0 : side ?? 0, k: amount / 10, wall: src === 'wall' || src === 'debris' });\n",
    "  // shown on the turnout (blood, sparks; the beasts buck and the driver reels) by the view\n  emit('hurt', { r, part, amount, side, src });\n")
# ---------- wreck
w=cut('damage')
i=w.index('function wreck(r) {'); j=w.index('// ---- race calls')
w=w[:i]+"""function wreck(r) {
  if (r.wrecked || r.finished) return;
  r.wrecked = true; r.wreckTime = raceTime; r.wreckProgress = ARENA ? clamp(raceTime / 1000, 0, 0.999) : clamp(r.s / (totalLaps * LAP), 0, 0.999);
  // whoever hit them last, in the last few seconds, is credited with the wreck
  const by = r.lastHitBy && raceTime - r.lastHitAt < (ARENA ? 8 : 4) && !r.lastHitBy.wrecked ? r.lastHitBy : null;
  if (by) { by.st.wrecks = (by.st.wrecks || 0) + 1; boonQ(by, 'wreck'); }
  r.killedBy = by;
  for (const o of racers) if (o !== r) boonQ(o, 'anyWreck');
  r.v = 0; r.whip = false; r.ramT = 0; r.wpnT = 0;
  wrecks.push(r);
  // splintered planks stay on the track as debris
  // they are solid: running over them damages the chariot and beasts and kicks them about
  const made = [];
  for (let i = 0; i < 9; i++) {
    const big = i < 3;
    const piece = { id: ++debrisSeq, s: r.s + (ARENA ? rand(-5, 5) : rand(-3, 9)), d: ARENA ? r.d + rand(-5, 5) : clamp(r.d + rand(-4.5, 4.5), -HALF + 0.6, HALF - 0.6), size: big ? 1.6 : 1, vs: 0, vd: 0, hit: -9, spin: R() * 6, wheel: big && i === 0, colors: r.colors };
    debris.push(piece); made.push(piece);
  }
  // the view shows it all: the crash, the thrown driver, those close by flinching, the planks
  emit('wreck', { r, by, debris: made });
  if (!JOUST) radio.say('wreck', tok(r), raceTime, 3);
  cheer(0.8, r, true);
  if (by && COMBAT()) gesture(by, 'roar', r, 0.3);
  if (ARENA && by === player) banner('KILL!', 1100);
  if (r === player) { banner(ARENA && !RESPAWN ? 'ELIMINATED!' : 'WRECKED!', 2400); endTimer = 0; }
  else if (nearFocus(r, 160)) banner(r.house.toUpperCase() + ' WRECKED', 1500);
}
"""+w[j:]
setsec('damage',w)
rep("  if (!r || nearCam(r, 120) || nearStandOf(r)) Sound.cheer(clamp(strength, 0.2, 1), ooh);\n","  emit('cheer', { strength, r, ooh: !!ooh });\n")
rep("const nearStandOf = (r) => { const ps = (((r.s + START_S) % LEN) + LEN) % LEN; return standRanges.some(([a, b]) => ps > a - 30 && ps < b + 30); };\n","")
rep("  if (!JOUST && Math.random() < (COMBAT() ? 0.45 : 0.3)) def.anim.pend = { kind: 'fist', who: att, at: raceTime + 0.55 };\n","  if (!JOUST && R() < (COMBAT() ? 0.45 : 0.3)) gesture(def, 'fist', att, 0.55);\n")
rep("      if (Math.abs(gap(b.s, a.s)) < 18 && !a.anim.pend) {\n        a.anim.pend = { kind: COMBAT() ? pick(['beckon', 'fist']) : 'salute', who: b, at: raceTime + 0.4 };\n        if (COMBAT() && !b.anim.pend && Math.random() < 0.4) b.anim.pend = { kind: 'fist', who: a, at: raceTime + 0.9 };\n      }\n",
    "      if (Math.abs(gap(b.s, a.s)) < 18) {\n        gesture(a, COMBAT() ? pick(['beckon', 'fist']) : 'salute', b, 0.4);\n        if (COMBAT() && R() < 0.4) gesture(b, 'fist', a, 0.9);\n      }\n")
rep("  animEvent(r.anim, 'ability', { force: true });\n  boonQ(r, 'ability');\n  fxBurst(r, A.color);\n","  boonQ(r, 'ability');\n  emit('ability', { r, id: a.id, tier: a.tier, name: A.name, color: A.color });\n")
rep("  if (r === player) { Sound.pow(a.id); rumble(0.4, 0.6, 220); powAlert(A.name, A.color); }\n","")
rep("  if (r === player) { for (const f of fired) { boonFeed(f); powAlert(f.name, STYLE_COLOURS[f.style] || '#f0b030'); } boonFlash(STYLE_COLOURS[fired[0].style] || '#f0b030'); fxBurst(r, STYLE_COLOURS[fired[0].style] || '#f0b030', 0.6); }\n  else if (nearCam(r, 60)) fxBurst(r, STYLE_COLOURS[fired[0].style] || '#f0b030', 0.5);\n",
    "  emit('boon', { r, fired: fired.map((f) => ({ name: f.name, style: f.style, text: f.text, color: STYLE_COLOURS[f.style] || '#f0b030' })) });\n")
rep("  att.model.beasts.forEach((b, i) => { if (kind === 'kick' || i === near) beastEvent(b.anim, kind, { side: dir, k: i === near ? 1 : 0.7 }); });\n","  emit('beastStrike', { att, def, kind, dir, near });\n")
rep("  if (att === player || def === player) {\n    Sound.hit('gore', 0.7); rumble(0.4, 0.3, 120);\n    alertMsg(att === player ? (kind === 'bite' ? 'YOUR BEASTS BITE!' : 'YOUR BEASTS KICK!') : (kind === 'bite' ? 'BITTEN!' : 'KICKED!'), att === player ? '#ffd040' : '#ff6a4a');\n  }\n",
    "  if (att === player || def === player) alert(att === player ? (kind === 'bite' ? 'YOUR BEASTS BITE!' : 'YOUR BEASTS KICK!') : (kind === 'bite' ? 'BITTEN!' : 'KICKED!'), att === player ? '#ffd040' : '#ff6a4a');\n")
rep("  for (const o of racers) { if (o === r || o.wrecked) continue; const q = rel(r, o); if (q.l * dir > 0.5 && Math.abs(q.l) < 7 && Math.abs(q.f) < 7) animEvent(o.anim, 'brace'); }\n  if (r === player) { Sound.brace(); }\n",
    "  const braced = [];\n  for (const o of racers) { if (o === r || o.wrecked) continue; const q = rel(r, o); if (q.l * dir > 0.5 && Math.abs(q.l) < 7 && Math.abs(q.f) < 7) braced.push(o); }\n  emit('ram', { r, dir, braced });\n")
rep("r.hp.beasts[k] = Math.min(100, r.hp.beasts[k] + ITEMS.salve.heal * (1 + fv(r, 'itemStr'))); r.anim.itemBeast = k; }","r.hp.beasts[k] = Math.min(100, r.hp.beasts[k] + ITEMS.salve.heal * (1 + fv(r, 'itemStr'))); r.itemBeast = k; }")
rep("  animEvent(r.anim, use); r.model.flaskM.color.set(col); r.anim.itemCol = col;\n  if (use === 'drink') itemGlow(r, 'driver', col, 0.6);\n  if (r === player) { toast(ITEMS[r.item].name.toUpperCase() + ': ' + ITEMS[r.item].text); Sound.pickup(); }\n",
    "  emit('item', { r, item: r.item, use, color: col, beast: r.itemBeast ?? 0 });\n")
rep("  if (wall) { r.clance = 0.35; r.stamina = Math.max(0, r.stamina - 2); if (nearCam(r)) for (let n = 0; n < 4; n++) poolEmit(GLOW, t.x, 1.4, t.z, rand(-3, 3), rand(1, 4), rand(-3, 3), pick(SPARK), 0.3, 0.8); if (r === player) Sound.clang(0.5); return; }",
    "  if (wall) { r.clance = 0.35; r.stamina = Math.max(0, r.stamina - 2); emit('lanceWall', { r, x: t.x, z: t.z }); return; }")
rep("  if (nearCam(att) || nearCam(def)) for (let n = 0; n < 10; n++) emit(t.x, 1.6, t.z, rand(-4, 4), rand(2, 5), rand(-4, 4), pick(['#9e1b1b', '#c0241e', '#ffe070', '#9da1a8']), 0.5, 0.5);\n  if (att === player || def === player) { Sound.thump(0.75); Sound.clang(0.9); rumble(0.7, 0.5, 160); if (def === player) shake = Math.max(shake, 0.6); }\n",
    "  emit('blow', { att, def, weapon: 'lance', dmg, x: t.x, z: t.z });\n")
rep("  if (att === player || def === player) { Sound.thump(0.9); Sound.hit('metal', 1); rumble(0.8, 0.6, 200); shake = Math.max(shake, def === player ? 0.9 : 0.4); }\n","  emit('blow', { att, def, weapon: 'joust', dmg, zone });\n")
rep("  if (r === player) Sound.swing();\n","  emit('swing', { r, dir });\n")
rep("  if (r === player) { if (bow) { Sound.thump(0.25); Sound.arrow(); } else Sound.swing(); }\n  JAVS.push({ from: r, to: j.o, t: 0, hit, off: rand(-2, 2), bolt: bow, dur: W.flight });\n  r.anim.throwT = 0; r.anim.throwSide = dir; r.anim.reload = bow && r.javs > 0 ? 0 : null;\n  if (!hit && !j.wild) { animEvent(j.o.anim, 'duck'); const sd = Math.sign(rel(j.o, r).l) || 1; j.o.model.beasts.forEach((b) => beastEvent(b.anim, 'shy', { side: sd, k: 0.5 })); }\n",
    "  const jav = { id: ++javSeq, from: r, to: j.o, t: 0, hit, off: rand(-2, 2), bolt: bow, dur: W.flight };\n  JAVS.push(jav);\n  emit('throw', { r, dir, bow, reload: bow && r.javs > 0, jav, miss: !hit && !j.wild ? j.o : null, missSide: !hit && !j.wild ? Math.sign(rel(j.o, r).l) || 1 : 0 });\n")
# stepJavs
w=cut('throw')
i=w.index('function stepJavs(dt) {'); j=w.index('function landStrike(att) {')
w=w[:i]+"""function stepJavs(dt) {
  // the hit is rolled on the throw; this only times the flight the view draws
  for (let i = JAVS.length - 1; i >= 0; i--) { const q = JAVS[i]; q.t += dt; if (q.t >= (q.dur || 0.28)) JAVS.splice(i, 1); }
}
"""+w[j:]
setsec('throw',w)
rep("    for (const o of racers) { if (o === att || o.wrecked) continue; const q = rel(att, o); if (q.l * att.wpnDir > 0.5 && q.l * att.wpnDir < wOf(att).side * 1.6 && Math.abs(q.f) < 8) animEvent(o.anim, 'duck'); }\n",
    "    const ducked = [];\n    for (const o of racers) { if (o === att || o.wrecked) continue; const q = rel(att, o); if (q.l * att.wpnDir > 0.5 && q.l * att.wpnDir < wOf(att).side * 1.6 && Math.abs(q.f) < 8) ducked.push(o); }\n    if (ducked.length) emit('duck', { att, racers: ducked });\n")
rep("  const p = tp(def.s + START_S);\n  for (let n = 0; n < 10; n++) emit(p.x + p.nx * def.d, 1.8, p.z + p.nz * def.d, rand(-4, 4), rand(2, 5), rand(-4, 4), pick(['#9e1b1b', '#c0241e', '#ffe070', '#9da1a8']), 0.5, 0.5);\n  if (att === player || def === player) {\n    Sound.thump(0.6); Sound.hit(Math.random() < 0.5 ? 'gore' : 'spear', 0.9); rumble(0.6, 0.4, 140);\n    if (def === player) shake = Math.max(shake, 0.5);\n  }\n",
    "  emit('blow', { att, def, weapon: att.weapon, dmg, x: def.wx, z: def.wz });\n")
rep("      if (nearCam(r) && Math.random() < 30 * dt) for (let i = 0; i < 2; i++) emit(r.wx + rand(-1.2, 1.2), 0.3, r.wz + rand(-1.2, 1.2), rand(-3, 3), rand(2, 5), rand(-3, 3), pl.mud ? '#4a3420' : '#9aa8b4', rand(0.3, 0.6), rand(0.5, 0.9));\n",
    "      r.inPool = pl;\n")
rep("    if (r === player && lapNow >= 1 && !JOUST) onPlayerLap(lt);\n","    if (r === player && lapNow >= 1 && !JOUST) { if (PRACTICE) { player.lastLap = lt; practiceLaps.push(+lt.toFixed(3)); } emit('lap', { r, lap: lapNow, time: lt }); }\n")
rep("      if (r === player) onPlayerFinish();\n","      emit('finish', { r, place: n });\n      if (r === player) endTimer = 0;\n")
rep("function placeDebris(p) {\n  const q = tp(p.s + START_S);\n  p.mesh.position.set(q.x + q.nx * p.d, (p.size > 1 ? 0.3 : 0.08) + PY(p.s + START_S, p.d), q.z + q.nz * p.d);\n  p.mesh.rotation.y = p.spin;\n}\n","")
rep("if (Math.abs(p.vs) + Math.abs(p.vd) < 0.3) { p.vs = p.vd = 0; } placeDebris(p); }","if (Math.abs(p.vs) + Math.abs(p.vd) < 0.3) { p.vs = p.vd = 0; } }")
rep("      const q = tp(p.s + START_S);\n      for (let n = 0; n < 6; n++) emit(q.x + q.nx * p.d, 0.6, q.z + q.nz * p.d, rand(-3, 3), rand(2, 4), rand(-3, 3), pick(['#6b4526', '#3b2416', '#c9a36b']), 0.5, 0.6);\n      if (r === player) { Sound.thump(0.5 * p.size); Sound.scrape(0.5); shake = Math.max(shake, 0.35 * p.size); rumble(0.5, 0.6, 150); }\n",
    "      emit('debrisHit', { r, piece: p });\n")
rep("          const p = tp(def.s + START_S);\n          for (let n = 0; n < 12; n++) emit(p.x + p.nx * def.d, 1, p.z + p.nz * def.d, rand(-5, 5), rand(2, 6), rand(-5, 5), pick(['#ffb030', '#ffe070', '#6b4526', '#9e1b1b']), 0.6, 0.7);\n",
    "          emit('ramHit', { att, def, x: def.wx, z: def.wz });\n")
rep("    if (A === player || B === player) {\n      if (strength > 0.18 && Sound.lastThump < raceTime - 0.2) { Sound.thump(strength); Sound.lastThump = raceTime; rumble(strength, strength * 0.5, 160); }\n      shake = Math.max(shake, strength * 0.7);\n    }\n",
    "    contacts++;\n    emit('contact', { a: A, b: B, strength });\n",2)
rep("Sound.lastThump = -9;\n","")
rep("          for (let n = 0; n < 12; n++) emit(q.qu, 1, -q.qv, rand(-5, 5), rand(2, 6), rand(-5, 5), pick(['#ffb030', '#ffe070', '#6b4526', '#9e1b1b']), 0.6, 0.7);\n","          emit('ramHit', { att, def, x: q.qu, z: -q.qv });\n")
rep("      big(w === player ? 'LAST ONE STANDING!' : w.house.toUpperCase() + ' WINS', 2400); cheer(1, w); if (w === player) { Sound.horn(); Sound.winCry(); rumble(0.6, 0.6, 400); }\n","      banner(w === player ? 'LAST ONE STANDING!' : w.house.toUpperCase() + ' WINS', 2400); cheer(1, w); emit('finish', { r: w, place: 1, arena: true });\n")
rep("  big(ord[0] === player ? 'VICTORY!' : 'TIME!', 2200); Sound.horn(); endTimer = 0;\n","  banner(ord[0] === player ? 'VICTORY!' : 'TIME!', 2200); emit('finish', { r: ord[0], place: 1, arena: true, time: true }); endTimer = 0;\n")
rep("  const m = r.model; m.lean.rotation.z = 0; m.lean.position.y = 0; m.beasts.forEach((b) => { b.group.rotation.z = 0; b.group.position.y = 0; b.anim.ev = []; }); m.reins.visible = true; m.weapon.visible = COMBAT();\n  m.driver.position.copy(m.driverBase); m.driver.rotation.set(0, 0, 0); r.thrownT = null;\n  if (r === player) big('BACK IN!', 1200);\n",
    "  emit('respawn', { r });\n  if (r === player) banner('BACK IN!', 1200);\n")
rep("finishOrder.push(w); big(w === player ? 'VICTORY!' : 'UNHORSED!', 2000);","finishOrder.push(w); banner(w === player ? 'VICTORY!' : 'UNHORSED!', 2000);")
rep("    big(w === player ? 'WON ON POINTS' : 'LOST ON POINTS', 2000);","    banner(w === player ? 'WON ON POINTS' : 'LOST ON POINTS', 2000);")
s=s.replace('nearCam(','nearFocus(')
open('/tmp/w/core-body.js','w').write(s)
