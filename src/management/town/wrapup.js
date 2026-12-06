// WBNT Race Wrap-up (Mack 2026-12-05, items 44/50): a Rooks and Mags recap that opens once after every race, in the
// Tutorial-page style, with stats and times. After the final race of a Series it runs longer and wraps up the Series
// too. The commentary comes from the WBNT Racing Commentary Catalog v0.3 (C10 results, C11 standings, C12 Series,
// C14.02 sign-off); the numbers and names come from the official result. An alternative whose tokens cannot be
// filled from real data is skipped, as the catalog directs. The picks are seeded by the race, so a redraw is stable.
import {COMMENTARY} from '../hq/wbnt-commentary.generated.js';
const ORD = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
export const ordWord = n => ORD[n] ?? `${n}th`;
export const fmtTime = t => Number.isFinite(t) ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : null;
const b = t => `**${t}**`;
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// Pick one alternative from a catalog group (untagged ones, plus any tag in `tags`) whose tokens all resolve.
function pick(group, tokens, seed, tags = []) {
  const ok = (COMMENTARY[group] ?? []).filter(a => (!a.tag || tags.includes(a.tag)) && a.lines.every(([, t]) => (t.match(/{\w+}/g) ?? []).every(k => tokens[k.slice(1, -1)] != null && tokens[k.slice(1, -1)] !== '')));
  if (!ok.length) return [];
  const a = ok[hash(seed + group) % ok.length];
  return a.lines.map(([who, t]) => [who, [t.replace(/{(\w+)}/g, (_, k) => b(tokens[k]))]]);
}

// i: {race, of, venue, rows [{id, name, place, status, time}], me, meName, driver, standings [{name, points, me}],
//     final, seriesName, wager, lost, champion, won, earned (count), seed}
export function wrapupScript(i) {
  const fin = i.rows.filter(r => r.place), win = fin[0], second = fin[1], dnf = i.rows.filter(r => !r.place), me = i.me;
  const seed = i.seed ?? `${i.seriesName}:${i.race}`, L = [], add = lines => { for (const l of lines) L.push(l); };
  const gapN = second && Number.isFinite(win?.time) && Number.isFinite(second.time) ? second.time - win.time : null;
  const gap = gapN == null ? null : `${gapN.toFixed(2)} seconds`;
  // 1. The recap, with times.
  const facts = [`${fin.length} of ${i.rows.length} Turnouts saw the flag${dnf.length ? `; ${dnf.length} did not` : ''}.`];
  if (gap) facts.push(`The winning margin was ${b(gap)}.`);
  const slow = fin.at(-1); if (slow && slow !== win && fmtTime(slow.time)) facts.push(`Last across the line was ${slow.name} in ${fmtTime(slow.time)}.`);
  L.push(['ROOKS', [win
    ? `That's the checkered flag at ${b(i.venue)}! ${b(win.name)} take race ${i.race} of ${i.of}${fmtTime(win.time) ? ` in ${b(fmtTime(win.time))}` : ''}${second ? `, with ${b(second.name)} ${gap ? `${gap} back` : 'right behind'}` : ''}. ${facts.join(' ')}`
    : `No one took the flag at ${b(i.venue)}. The officials have nothing to award.`]]);
  // 2. Your result (C10.01-.04, then the matching place pool).
  const t = {entrant: i.meName, driver: i.driver, venue: i.venue, series: i.seriesName, rank: me?.place ? ordWord(me.place) : null};
  if (me?.place) {
    add(pick(me.place === 1 ? 'C10.01' : me.place <= 3 ? 'C10.02' : 'C10.03', t, seed));
    add(pick(me.place === 1 ? 'C10.08' : me.place === 2 ? 'C10.09' : me.place === 3 ? 'C10.10' : 'C10.11', t, seed + 'b'));
  } else if (me) {
    const kind = /disq/i.test(me.status) ? 'disqualified' : /elim|destroy|kill/i.test(me.status) ? 'eliminated' : 'incomplete';
    add(pick('C10.04', t, seed, [kind]).slice(0, 2));
  }
  // 3. The margin (C10.14 close, C10.15 decisive).
  if (gapN != null && win) {
    const mt = {entrant: win.name, other: second.name, leader: win.name, gap};
    add(gapN <= 0.5 ? pick('C10.14', mt, seed) : gapN >= 4 ? pick('C10.15', mt, seed) : pick('C10.05', mt, seed, ['official', 'actual margin']).slice(0, 1));
  }
  // 4. Losses and condition.
  const killed = i.lost?.find(q => q.player && q.kind !== 'destroyed'), wrecked = i.lost?.find(q => q.player && q.kind === 'destroyed');
  if (killed) add(pick('C10.19', t, seed));
  else if (wrecked) add(pick('C10.20', t, seed));
  if (i.lost?.length) L.push(['MAGS', [i.lost.map(q => `${b(q.name)} ${q.kind === 'destroyed' ? 'was destroyed' : 'was killed'} on the track${q.player ? ' for your stable' : ''}.`).join(' ')]]);
  // 5. Your wager and awards.
  if (i.wager) L.push(['MAGS', [i.wager.outcome === 'Won' ? `The bookmakers pay up: your ${i.wager.stake} Gold ${i.wager.lay ? 'against your own Turnout ' : ''}returns ${b(i.wager.payout + ' Gold')}.`
    : i.wager.outcome === 'Lost' ? `Your ${i.wager.stake} Gold wager did not come in.` : `Your wager is void and your ${i.wager.stake} Gold comes back.`]]);
  if (i.earned) add(pick('C10.23', t, seed));
  const lead = i.standings[0], place = i.standings.findIndex(q => q.me) + 1, mine = i.standings[place - 1];
  if (!i.final) {
    // 6. The Series so far (C11).
    const st = {entrant: i.meName, leader: lead?.name, completed: i.race, scheduled: i.of, rank: place ? ordWord(place) : null, points: mine?.points};
    add(pick('C11.01', st, seed));
    const left = i.of - i.race;
    add(left === 1 ? pick('C11.17', st, seed) : left > 1 ? pick('C11.16', st, seed) : []);
    if (lead && mine && lead.points > mine.points) add(pick('C11.12', {...st, gap: `${lead.points - mine.points} points`}, seed));
    else if (lead && mine && i.standings[1]) add(pick('C11.13', {...st, gap: `${lead.points - i.standings[1].points} points`}, seed));
  } else {
    // 6. The Series wrap-up (C12).
    const ft = {entrant: i.meName, series: i.seriesName, leader: i.champion, rank: place ? ordWord(place) : null};
    L.push(['ROOKS', [`That was the last race of the ${b(i.seriesName)}, and the final table is in. ${i.champion ? `${b(i.champion)} take the title with ${lead?.points ?? 0} points.` : 'There is no eligible champion.'}${place ? ` Your stable finish ${b(ordWord(place))} on ${mine.points} points.` : ''}`]]);
    add(pick(place === 1 ? 'C12.07' : place === 2 ? 'C12.08' : place === 3 ? 'C12.09' : 'C12.10', ft, seed + 's'));
    if (win && i.champion && win.name !== i.champion) add(pick('C12.13', {...ft, entrant: win.name}, seed));
    add(pick('C12.18', ft, seed));
  }
  // Every wrap-up ends with the Rooks and Mags sign-off (item 58).
  add(pick('C14.02', {}, seed + 'o').slice(0, 2));
  return {title: i.final ? 'Series Wrap-Up' : 'Race Wrap-Up', program: 'Race Day. Every Day.', segment: i.final ? 'Series Coverage' : 'Race Coverage', art: 'Presenting', time: i.final ? '3:00' : '1:30', lines: L};
}
