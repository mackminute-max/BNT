// Live racing opportunities and grudge rivals (pre-balance plan R2, audit fix plan: 5 opportunities,
// 4 rival encounters, adapted from the GPT events guide v1.0).
// Opportunities are small, visible boosts with a call: each turnout gets at most one a race.
//   Crowd Roar        a pass for the lead: the crowd lifts the turnout (+top speed for a moment, some wind back)
//   Last-Lap Rally    the final lap (or the last quarter of an open course) with Endurance >= 25, not leading
//   Rival Mistake     a rival just ahead loses control or is caught by an incident: a moment to pass
//   Perfect Recovery  control won back after a real collision or incident: Nerve +4
//   Divine Favor      at the canon holy venues, after halfway, a shaken driver steadies: Nerve +4
// Grudge rivals (never in Honors races; they only weight choices the AI already makes, no cheating):
//   Grudge Match (grudge 3) and Aggressor (grudge 2) go for the player more often; Reconciled (grudge 1)
//   is a call only; Desperate rivals (back half of the field, last fifth of the race) push harder to pass.
import {tuneGroup} from '../config/tuning.js';

export const OPPORTUNITY = tuneGroup('racing', 'opportunities', 'Race opportunities and grudge rivals', {
  roarTop: 0.04, roarTime: 3, rallyTop: 0.03, rallyTime: 4, rallyChance: 0.35, mistakeTop: 0.04, mistakeTime: 2.5, nerve: 4, divineChance: 0.3,
  grudgeMatch: 1.25, aggressor: 1.15, desperatePace: 0.02, desperateWhip: 10,
}, [
  ['roarTop', 'Crowd Roar: top speed (+)', 0, 0.2, 0.005], ['roarTime', 'Crowd Roar: seconds', 0, 10, 0.5],
  ['rallyTop', 'Last-Lap Rally: top speed (+)', 0, 0.2, 0.005], ['rallyChance', 'Last-Lap Rally: chance per turnout', 0, 1, 0.05], ['rallyTime', 'Last-Lap Rally: seconds', 0, 10, 0.5],
  ['mistakeTop', 'Rival Mistake: top speed (+)', 0, 0.2, 0.005], ['mistakeTime', 'Rival Mistake: seconds', 0, 10, 0.5],
  ['nerve', 'Perfect Recovery and Divine Favor: Nerve back', 0, 20, 1], ['divineChance', 'Divine Favor: chance at a holy venue', 0, 1, 0.05],
  ['grudgeMatch', 'Grudge Match (grudge 3): attack urge on the player (x)', 1, 2, 0.05], ['aggressor', 'Aggressor (grudge 2): attack urge on the player (x)', 1, 2, 0.05],
  ['desperatePace', 'Desperate rival: pace (+)', 0, 0.1, 0.005], ['desperateWhip', 'Desperate rival: whips this much earlier (stamina)', 0, 40, 1],
]);
export const OPPORTUNITIES = Object.freeze({
  crowdRoar: { name: 'Crowd Roar', alert: 'CROWD ROAR!', sub: 'the stands lift you' },
  lastLapRally: { name: 'Last-Lap Rally', alert: 'LAST-LAP RALLY!', sub: 'make your charge' },
  rivalMistake: { name: 'Rival Mistake', alert: 'RIVAL MISTAKE!', sub: 'pass if it is safe' },
  perfectRecovery: { name: 'Perfect Recovery', alert: 'PERFECT RECOVERY', sub: 'nerve steadied' },
  divineFavor: { name: 'Divine Favor', alert: 'DIVINE FAVOR', sub: 'the gods are watching' },
});
// the canon holy grounds: the Zarashi Dominion's ancient courses, and the Sundaran prestige palace
export const DIVINE_VENUES = Object.freeze({ nations: ['N8'], settings: ['pwild', 'prural', 'purban'] });
export const GRUDGE_PROFILES = Object.freeze({ grudgeMatch: 3, aggressor: 2, reconciled: 1 });

export function createOpportunities(ctx) {
  const { rng, emit, alert, gap } = ctx;
  const T = OPPORTUNITY;
  const holy = DIVINE_VENUES.nations.includes(ctx.venue.nation) || DIVINE_VENUES.settings.includes(ctx.venue.setting);
  const isPlayer = (r) => r === ctx.player();
  const log = [];
  const st = (r) => r.opp || (r.opp = { used: null, t: 0, top: 0, disruptAt: -99, divine: null });
  function grant(r, kind, { top = 0, time = 0, nerve = 0 } = {}) {
    const o = st(r);
    if (o.used || r.wrecked || r.finished || !ctx.on()) return false;
    o.used = kind; o.t = time; o.top = top;
    if (nerve) { r.nerveUsed = Math.max(0, r.nerveUsed - nerve); r.stress = Math.max(0, r.stress - nerve * 4); }
    if (kind === 'crowdRoar') r.stamina = Math.min(100, r.stamina + 8);
    log.push({ t: +ctx.raceTime().toFixed(3), id: r.id, kind });
    emit('opportunity', { r, kind, name: OPPORTUNITIES[kind].name, top, time, nerve });
    if (isPlayer(r)) alert(OPPORTUNITIES[kind].alert, '#7fe0a0', OPPORTUNITIES[kind].sub);
    return true;
  }
  // ---- hooks from the core
  const onLeadPass = (r) => grant(r, 'crowdRoar', { top: T.roarTop * (ctx.roarMul ?? 1), time: T.roarTime * (ctx.roarMul ?? 1) });
  // a hit, a bump or an incident knocked them about: a recovery soon after counts
  const onDisrupt = (r) => { st(r).disruptAt = ctx.raceTime(); };
  const onControlRegained = (r) => { if (ctx.raceTime() - st(r).disruptAt < 4) grant(r, 'perfectRecovery', { nerve: T.nerve }); };
  function step(dt) {
    if (!ctx.on()) return;
    const total = ctx.raceLength(), laps = ctx.laps(), rs = ctx.racers();
    for (const r of rs) {
      const o = st(r);
      if (o.t > 0) { o.t -= dt; if (o.t <= 0) o.top = 0; }
      if (o.used || r.wrecked || r.finished) continue;
      // Last-Lap Rally
      const late = laps > 1 ? r.lap === laps - 1 : r.s > total * 0.75;
      // rolled once as the turnout starts its final lap, and only with a rival close enough ahead to chase
      if (late && o.rally === undefined) o.rally = rng() < T.rallyChance;
      if (late && o.rally && !r.leading && ctx.liveEnd(r) >= 25 && rs.some((x) => x !== r && !x.wrecked && gap(r.s, x.s) > 2 && gap(r.s, x.s) < 40)) { grant(r, 'lastLapRally', { top: T.rallyTop, time: T.rallyTime }); continue; }
      // Divine Favor: rolled once, at halfway
      if (holy && o.divine === null && r.s > total * 0.5) { o.divine = rng() < T.divineChance; if (o.divine && ctx.liveNerve(r) < 60) { grant(r, 'divineFavor', { nerve: T.nerve }); continue; } }
      // Rival Mistake: someone close ahead lost control or is in the middle of a bad incident
      for (const x of rs) {
        if (x === r || x.wrecked || x.finished) continue;
        const g = gap(r.s, x.s);
        if (g < 6 || g > 30) continue;
        const c = x.inc?.cur;
        if (x.looseT > 0.3 || (c && c.phase === 'active' && c.kind !== 'tangle')) { grant(r, 'rivalMistake', { top: T.mistakeTop, time: T.mistakeTime }); break; }
      }
    }
  }
  const top = (r) => 1 + (r.opp?.t > 0 ? r.opp.top : 0);
  // ---- grudge rivals
  const grudges = [];
  function setupGrudges() {
    grudges.length = 0;
    if (!ctx.grudgesOn()) return;
    for (const r of ctx.racers()) {
      if (r.player || !(r.grudge > 0)) continue;
      r.grudgeProfile = r.grudge >= 3 ? 'grudgeMatch' : r.grudge >= 2 ? 'aggressor' : 'reconciled';
      grudges.push({ id: r.id, grudge: r.grudge, profile: r.grudgeProfile });
    }
  }
  // the attack urge a grudge rival puts on the player (a weight on the AI's existing choice)
  const urge = (r, o) => (o === ctx.player() && r.grudgeProfile === 'grudgeMatch' ? T.grudgeMatch : o === ctx.player() && r.grudgeProfile === 'aggressor' ? T.aggressor : 1) * (o === ctx.player() && r.grudgeProfile ? ctx.urgeMul ?? 1 : 1);
  // desperate: a rival in the back half of the field over the last fifth of the race
  function desperate(r, place, field) {
    if (!ctx.grudgesOn() || r.player || r.finished || r.wrecked) return false;
    const was = !!r.desperate, now = r.s > ctx.raceLength() * 0.8 && place >= Math.ceil(field / 2);
    r.desperate = now;
    if (now && !was) emit('rival.profile', { r, profile: 'desperate', grudge: r.grudge || 0 });
    return now;
  }
  return { log, grant, onLeadPass, onDisrupt, onControlRegained, step, top, grudges, setupGrudges, urge, desperate, holy,
    reset() { log.length = 0; } };
}
