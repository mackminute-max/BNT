// Arcade sound: recorded clips (sfx-data.js) played through tunable triggers (sfx-triggers.js),
// with the old synthesised sounds as the fallback until a clip is decoded. Lives in its own module
// so the audio tuning tool can reach it from the menus (Mack 2026-12-04).
import {SFX} from './sfx-data.js';
import {TRIGGERS, BY_ID, SFX_MASTER} from './sfx-triggers.js';

export const Sound = {
  ctx: null, muted: false, masterLevel: SFX_MASTER.level,
  buf: {}, cand: {}, pend: {}, lastN: {}, lastT: {}, beds: {}, live: 0,
  cfg: Object.fromEntries(TRIGGERS.map((t) => [t.id, { clips: t.clips.slice(), vol: t.vol, rate: t.rate, jit: t.jit, gap: t.gap, off: t.off, on: true }])),
  solo: new Set(), onFire: null, fired: {},
  // ---- tuning: saved by the tuning tool, applied here
  tuneDiff() {
    const out = {};
    for (const t of TRIGGERS) {
      const c = this.cfg[t.id], d = {};
      for (const k of ['vol', 'rate', 'jit', 'gap', 'off']) if (Math.abs(c[k] - t[k]) > 1e-6) d[k] = +c[k].toFixed(4);
      if (JSON.stringify(c.clips) !== JSON.stringify(t.clips)) d.clips = c.clips.slice();
      if (!c.on) d.on = false;
      if (c.note) d.note = c.note;
      if (Object.keys(d).length) out[t.id] = d;
    }
    return out;
  },
  applyTune(diff) {
    for (const [id, d] of Object.entries(diff || {})) {
      const c = this.cfg[id], t = BY_ID[id]; if (!c) continue;
      for (const k of ['vol', 'rate', 'jit', 'gap', 'off']) if (typeof d[k] === 'number') c[k] = d[k];
      if (Array.isArray(d.clips) && d.clips.length) c.clips = d.clips.slice();
      if (d.on === false) c.on = false;
      if (typeof d.note === 'string') c.note = d.note;
    }
  },
  resetTrigger(id) { const t = BY_ID[id]; this.cfg[id] = { clips: t.clips.slice(), vol: t.vol, rate: t.rate, jit: t.jit, gap: t.gap, off: t.off, on: true }; },
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : (this.masterLevel ?? 0.55); this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.master); src.start();
      return g;
    };
    this.crowd = loop('bandpass', 750, 0.5);
    this.rumble = loop('lowpass', 150, 0.7);
    this.rain = loop('highpass', 3500, 0.4);
    this.wind = loop('bandpass', 380, 1.2);
    this.load();
  },
  // decode the shipped clips once
  load() {
    for (const name in SFX) this.decode(name, SFX[name]);
    for (const id in this.cfg) for (const n of this.cfg[id].clips) this.ensure(n); // tuned clips from the tuning tool
  },
  decode(name, b64) {
    const ctx = this.ctx; if (!ctx || this.buf[name]) return Promise.resolve(this.buf[name]);
    if (this.pend[name]) return this.pend[name];
    return (this.pend[name] = new Promise((res) => {
      let u; try { const bin = atob(b64); u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); } catch { return res(null); }
      const ok = (b) => { this.buf[name] = b; res(b); };
      try { const pr = ctx.decodeAudioData(u.buffer, ok, () => res(null)); if (pr && pr.catch) pr.catch(() => res(null)); } catch { res(null); }
    }));
  },
  // tuning-tool candidates (Kenney, Sonniss, extras): clip name -> base64, decoded when first needed
  addCandidates(map) { Object.assign(this.cand, map); },
  ensure(name) { if (this.buf[name]) return Promise.resolve(this.buf[name]); const b64 = SFX[name] || this.cand[name]; return b64 ? this.decode(name, b64) : Promise.resolve(null); },
  // the generated loops (crowd hiss, rumble, rain, wind) go through the tuning too
  synthGain(g) { const k = g === this.crowd ? 'crowd' : g === this.rumble ? 'rumble' : g === this.rain ? 'rain' : g === this.wind ? 'wind' : null; if (!k) return 1; const id = 'synth_' + k, c = this.cfg[id]; return c.on && (!this.solo.size || this.solo.has(id)) ? c.vol : 0; },
  set(g, v) { if (this.ctx && g) g.gain.setTargetAtTime(v * this.synthGain(g), this.ctx.currentTime, 0.08); },
  // hear a generated loop for a few seconds at a typical level (tuning tool)
  previewSynth(k, sec = 3) { const g = this[k], typ = { crowd: 0.12, rumble: 0.2, rain: 0.5, wind: 0.4 }[k]; if (!g) return; this.set(g, typ); setTimeout(() => this.set(g, 0), sec * 1000); },
  toggle() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : (this.masterLevel ?? 0.55); return this.muted; },
  setMaster(v) { this.masterLevel = v; if (this.master && !this.muted) this.master.gain.value = v; },
  // play one clip directly (tuning tool); returns the source so it can be stopped
  playClip(name, vol = 1, rate = 1, off = 0, loop = false) {
    const ctx = this.ctx, b = this.buf[name]; if (!ctx || !b) return null;
    const src = ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = rate; src.loop = loop;
    const g = ctx.createGain(); g.gain.value = vol; src.connect(g); g.connect(this.master);
    src.start(ctx.currentTime, Math.min(off, Math.max(0, b.duration - 0.02))); src.gain = g; return src;
  },
  // fire a trigger by id: picks one of its clips, applies the tuning. false = no clip ready (use the synth)
  fire(id, v = 1, o = {}) {
    const c = this.cfg[id], ctx = this.ctx; if (!c || !ctx) return false;
    const note = () => { this.fired[id] = (this.fired[id] || 0) + 1; };
    if (!c.on || (this.solo.size && !this.solo.has(id))) { return true; }
    const avail = c.clips.filter((n) => this.buf[n]);
    if (!avail.length) { for (const n of c.clips) this.ensure(n); return false; }
    if (this.muted) return true;
    const t = ctx.currentTime; if (t - (this.lastT[id] || -9) < c.gap) return true;
    if (this.live > 28) return true;
    let n = avail[(Math.random() * avail.length) | 0]; if (avail.length > 1 && n === this.lastN[id]) n = avail[(avail.indexOf(n) + 1) % avail.length];
    this.lastN[id] = n; this.lastT[id] = t;
    const vol = c.vol * v; if (vol <= 0.005) return true;
    const src = ctx.createBufferSource(); src.buffer = this.buf[n];
    src.playbackRate.value = c.rate * (o.rate || 1) * (1 + (Math.random() - 0.5) * c.jit);
    const g = ctx.createGain(); g.gain.value = vol; src.connect(g); g.connect(this.master);
    this.live++; src.onended = () => { this.live--; }; src.start(t, Math.min(c.off, Math.max(0, this.buf[n].duration - 0.02)));
    note(); if (this.onFire) this.onFire(id, n, vol);
    return true;
  },
  // a looping bed (wheels, crowd, wind, fire): level and pitch follow the race
  bed(name, v, rate) {
    const id = 'bed_' + { wheel_roll: 'wheel_roll', wheel_gravel: 'wheel_gravel', wheel_wood: 'wheel_wood', crowd_loop: 'crowd', crowd_hall: 'hall', wind_loop: 'wind', fire_loop: 'fire' }[name];
    const c = this.cfg[id], ctx = this.ctx; if (!c || !ctx) return false;
    const clip = c.clips[0], buf = this.buf[clip]; if (!buf) { this.ensure(clip); return false; }
    let b = this.beds[name];
    if (!b || b.clip !== clip) {
      const g = b ? b.g : ctx.createGain(); if (!b) { g.gain.value = 0; g.connect(this.master); } else { try { b.src.stop(); } catch {} }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(g);
      src.start(0, Math.random() * buf.duration); b = this.beds[name] = { g, src, clip };
    }
    const on = c.on && (!this.solo.size || this.solo.has(id));
    b.g.gain.setTargetAtTime(this.muted || !on ? 0 : v * c.vol, ctx.currentTime, 0.12);
    if (rate) b.src.playbackRate.setTargetAtTime(rate * c.rate, ctx.currentTime, 0.2);
    this.bedLevel = this.bedLevel || {}; this.bedLevel[id] = this.muted || !on ? 0 : v * c.vol;
    return true;
  },
  hush() { for (const n in this.beds) this.bed(n, 0); },
  burst(freq, type, dur, vol, hp) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.02);
  },
  hoof(vol, surf = 'dirt') { if (!this.fire('hoof_' + surf, vol)) this.burst(420, 'lowpass', 0.07, 0.5 * vol); },
  // the crowd: a cheer swells and fades; an "ooh" is lower and longer
  cheer(vol, ooh) {
    if (this.fire(ooh ? 'cheer_ooh' : 'cheer', vol)) return;
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, dur = ooh ? 2.2 : 1.8;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(ooh ? 520 : 900, t); f.frequency.linearRampToValueAtTime(ooh ? 380 : 1150, t + dur); f.Q.value = ooh ? 2.5 : 0.9;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * vol, t + 0.35); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  },
  scrape(vol) { if (!this.fire('scrape', vol)) this.burst(2400, 'highpass', 0.12, 0.25 * vol); },
  thump(vol) {
    const rec = this.fire('ram', vol);
    if (rec && vol > 0.55) this.fire('ram_layer', vol);
    if (rec && this.buf.ram_wood_0) vol *= 0.3;
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    g.gain.setValueAtTime(0.9 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.3);
    this.burst(900, 'bandpass', 0.15, 0.4 * vol);
  },
  beep(freq, dur) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  // named effects: a recorded clip when it is ready, else the old synthesised burst
  whip(v = 1) { if (!this.fire('whip', v)) this.burst(3200, 'highpass', 0.06, 0.7 * v); },
  swing(v = 1) { if (!this.fire('swing', v)) this.burst(1800, 'bandpass', 0.16, 0.4 * v); },
  clang(v = 1) { if (!this.fire('clang', v)) this.burst(2400, 'highpass', 0.08, 0.6 * v); },
  hit(kind, v = 1) { if (!this.fire('hit_' + (['metal', 'gore', 'spear'].includes(kind) ? kind : 'metal'), v)) this.burst(2400, 'highpass', 0.08, 0.6 * v); },
  arrow(v = 1) { if (!this.fire('arrow', v)) this.burst(2600, 'highpass', 0.05, 0.5 * v); },
  // only the individual ability sounds play; the generic "Ability fires" Pow was removed (Mack 2026-12-05)
  pow(id) { if (id && this.cfg['pow_' + id]) this.fire('pow_' + id); if (Math.random() < 0.4) this.fire('pow_shout'); },
  pickup() { if (!this.fire('pickup')) this.burst(900, 'bandpass', 0.25, 0.5); },
  ui(kind = 'click') { if (!this.fire(kind === 'ok' ? 'ui_ok' : 'ui_click')) this.beep(660, 0.04); },
  skid(v = 1) { if (!this.fire('skid', v)) this.burst(1500, 'bandpass', 0.22, 0.2 * v); },
  brace() { if (!this.fire('brace')) this.burst(300, 'lowpass', 0.25, 0.5); },
  snort(v = 1) { this.fire(Math.random() < 0.25 ? 'huff' : 'snort', v); },
  howl() { this.fire('howl'); },
  winCry() { this.fire('shout_win'); },
  thunder() { if (!this.fire('thunder')) this.thump(1); },
  woodBreak(v = 1) { this.fire('wood_break', v); },
  horn(kind = 'win') { if (!this.fire(kind === 'start' ? 'horn_start' : kind === 'lap' ? 'horn_lap' : 'horn_win')) [196, 247, 294].forEach((f, i) => setTimeout(() => this.beep(f, 0.5), i * 30)); },
};
