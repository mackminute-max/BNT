// Boons in the live race: the same triggered passives the sim uses (src/sim/endowments.js),
// read from the career's `endowments` for the player and for rivals. Each Boon is a
// trigger plus one bounded effect; buffs stack up to each stat's ceiling, cooldowns
// and capstones work as in the sim. Boon effects never trigger other Boons.
import {BOONS, CAPS, CAPSTONES, STYLES, boonAmount, boonSeconds, boonStrength, capstones} from '../sim/endowments.js';
export {BOONS, STYLES, CAPSTONES};

export const BOON_IDS = Object.keys(BOONS).filter((id) => BOONS[id].style !== 'Faction');
export const STYLE_COLOURS = { Bruiser: '#ff6a4a', Speedster: '#ffd040', Stayer: '#7fe0a0', Schemer: '#c890ff', Faction: '#9fc0e8' };
const pct = (n) => Math.round(n * 100) + '%';
const STAT_WORD = { speed: 'speed', accel: 'acceleration', handling: 'handling', combat: 'combat', shield: 'damage reduction' };

// fresh race state from a Boon list [{id, level, rarity}]
export function boonState(list) {
  const boons = (list ?? []).filter((b) => b && BOONS[b.id]).map((b) => ({ id: b.id, level: Math.max(1, Math.min(4, b.level | 0 || 1)), rarity: b.rarity || 'Common', def: BOONS[b.id] }));
  return { boons, caps: capstones(boons), cool: {}, buffs: [], damagedLap: false, fired: 0, queue: new Set() };
}

// the live bonus to a stat: active buffs, Front Runner while leading, and capstones
export function boonBonus(B, stat, now, leading) {
  if (!B || !B.boons.length) return 0;
  let n = 0;
  for (const x of B.buffs) if (x.stat === stat && x.until > now) n += x.amount;
  if (stat === 'accel' && leading) for (const b of B.boons) if (b.def.trigger === 'leading') n += boonAmount(b.def, b.level, b.rarity);
  for (const st of B.caps) if (CAPSTONES[st].stat === stat) n += CAPSTONES[st].amount;
  return Math.min(CAPS[stat] ?? n, n);
}

// Fires every Boon whose trigger is in `keys` and is off cooldown. `act` carries out the
// effects that touch the racer (fatigue, strain, a refunded charge) and returns false when
// one could not apply. Returns what fired, for the HUD.
export function boonFire(B, keys, now, act) {
  const out = [];
  if (!B || !B.boons.length) return out;
  for (const b of B.boons) {
    const def = b.def, fx = def.effect;
    if (!keys.has(def.trigger) || now < (B.cool[b.id] ?? -1)) continue;
    let text;
    if (fx.kind === 'buff') {
      if (!fx.seconds) continue;
      const amount = boonAmount(def, b.level, b.rarity), seconds = boonSeconds(def, b.level, b.rarity);
      B.buffs = B.buffs.filter((x) => x.id !== b.id);
      B.buffs.push({ id: b.id, stat: fx.stat, amount, until: now + seconds });
      text = (fx.stat === 'shield' ? '' : '+') + pct(amount) + ' ' + STAT_WORD[fx.stat] + (seconds >= 600 ? ' to the line' : ' for ' + seconds + ' s');
    } else {
      const n = (fx.amount ?? 0) * boonStrength(def, b.level, b.rarity);
      const res = act(fx.kind, n);
      if (res === false) continue;
      text = res;
    }
    if (def.cooldown) B.cool[b.id] = now + def.cooldown / (B.caps.includes('Schemer') ? 2 : 1);
    B.fired++;
    out.push({ id: b.id, name: def.name, style: def.style, text });
  }
  B.buffs = B.buffs.filter((x) => x.until > now);
  return out;
}

// a short line for the setup screen and the intro
export const boonLabel = (b) => BOONS[b.id] ? BOONS[b.id].name + (b.level > 1 ? ' ' + ['', 'I', 'II', 'III', 'IV'][b.level] : '') : '';
// random Boons for a test rival: stronger fields carry more and better ones
export function randomBoons(n, skill = 1) {
  const pool = BOON_IDS.slice(), out = [];
  for (let i = 0; i < n && pool.length; i++) {
    const id = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], r = Math.random();
    out.push({ id, level: 1 + (Math.random() < 0.15 * skill ? 1 : 0), rarity: r < 0.06 + skill * 0.03 ? 'Epic' : r < 0.3 + skill * 0.05 ? 'Rare' : 'Common' });
  }
  return out;
}
