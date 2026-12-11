import {RADIO} from './race-rules.js';
// Live radio for the arcade race: Rook Calloway calls the play, Mags Varga adds the
// colour, using the same line bank as the Classic race radio (src/reporting).
// Lines show as a caption at the bottom of the screen; V (or L3) turns it off.
import {LINES,SPONSORS,ANNOUNCERS} from '../reporting/radio-lines.js';
import {JOUST_LINES} from '../reporting/radio-joust-lines.js';
import {INCIDENT_LINES} from '../reporting/radio-incident-lines.js';

const ALL = {...LINES, ...JOUST_LINES, ...INCIDENT_LINES};
const COLOR = new Set(['carnage', 'lore', 'sponsor', 'quiet', 'rivalry', 'player_lead_color', 'player_back_color', 'style_brutal', 'style_precise', 'style_rich', 'style_dirty', 'weather_rain', 'weather_mud', 'weather_dust', 'weather_wind', 'weather_heat']);
const HOLD = RADIO.hold;
function fill(t, tokens) {
  let ok = true;
  const out = t.replace(/\{(\w+)\}/g, (_, k) => { const v = tokens[k]; if (v === undefined || v === null || v === '') ok = false; return v ?? ''; });
  return ok ? out : null;
}
export function makeRadio(show, rng = Math.random) {
  const recent = new Map();
  let until = 0, current = 0, lastLine = -99, on = true;
  return {
    get on() { return on; },
    toggle() { on = !on; if (!on) show(null); return on; },
    // priority: 1 colour and filler, 2 race events, 3 big moments that cut in
    say(key, tokens, now, priority = 2) {
      if (!on) return false;
      if (now < until && priority <= current) return false;
      const list = ALL[key];
      if (!list) return false;
      const sponsor = SPONSORS[Math.floor(rng() * SPONSORS.length)];
      const used = recent.get(key) ?? [];
      const options = list.map((t, i) => [i, fill(t, {sponsor, ...tokens})]).filter(([i, t]) => t && !used.includes(i));
      const pool = options.length ? options : list.map((t, i) => [i, fill(t, {sponsor, ...tokens})]).filter(([, t]) => t);
      if (!pool.length) return false;
      const [i, text] = pool[Math.floor(rng() * pool.length)];
      recent.set(key, [...used.slice(-Math.max(1, Math.floor(list.length / 2))), i]);
      const who = COLOR.has(key) ? ANNOUNCERS.color.short : ANNOUNCERS.pbp.short;
      show({who, text});
      until = now + HOLD; current = priority; lastLine = now;
      return true;
    },
    tick(now) { if (until && now > until) { until = 0; current = 0; show(null); } },
    quietFor(now) { return now - lastLine; },
  };
}
