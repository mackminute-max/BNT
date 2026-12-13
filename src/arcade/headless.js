// The arcade race with no screen, for Godot: a race session that takes protocol messages
// (protocol.js) and answers with the race's frames, events and result. The Node companion
// (scripts/godot/race-companion.mjs) carries the messages over a socket; tests call it directly.
// Nothing here touches the DOM, WebGL, sound or storage.
import {createRaceCore,STEP,CORE_VERSION} from './race-core.js';
import {careerRaceOptions} from './career-options.js';
import {arcadeModeOptions} from './arcade-mode.js';
import {buildPath,shapeFromSetup,testSetup} from './tracks.js';
import {buildArena} from './arenas.js';
import {makeRng,freshSeed,subSeed} from './rng.js';
import {trackSnapshot,venueSnapshot} from './track-snapshot.js';
import {PROTOCOL,PROTOCOL_VERSION,PROTOCOL_MINOR,negotiate,readControls,protocolError,validRaceId,MAX_STEPS_PER_INPUT} from './protocol.js';

// the Arcade Mode pick a fixture draws its field from, unless it names its own
export const FIXTURE_PICK = { ancestry: 'A01', sex: 'male', species: 'B01', chariot: 'basic', weapon: 'lance', item: 'potion', ability: 'thunder', track: 'oval', venue: 'N2', setting: 'wild', format: 'Combat', difficulty: 'hard' };

// A race config names where the race comes from:
//   {kind: 'career', packet}          the career host's race packet (with x.m6.staff, Mastery, Fittings)
//   {kind: 'arcadeMode', cfg}         an Arcade Mode pick from the main menu (field drawn from the seed)
//   {kind: 'fixture', opts}           explicit options: entrants plus track (a test id or an arena id)
export function raceOptions(config, seed) {
  if (!config || typeof config !== 'object') throw Error('Race config missing');
  // spectator (plan B1, a Gambling Den race): every turnout on the AI, the packet's player slot only followed; maxTime caps it
  if (config.kind === 'career') { const c = careerRaceOptions(config.packet); return { ...c, opts: { ...c.opts, ...(config.autopilot ? { autopilot: true } : {}), ...(config.spectator ? { spectator: true, maxTime: Number(config.maxTime) || 600 } : {}) } }; }
  if (config.kind === 'arcadeMode') return { opts: arcadeModeOptions(config.cfg, makeRng(subSeed(seed, 3))), practice: null, source: { arcadeMode: config.cfg } };
  if (config.kind === 'fixture') {
    // a test race: an Arcade Mode field drawn from the seed (or the entrants given) on any test
    // track or arena. 'joust' keeps two turnouts; 'practice' turns the rivals into sparring partners.
    const o = config.opts || {}, track = o.track ?? 'oval';
    const base = arcadeModeOptions({ ...FIXTURE_PICK, ...(o.pick || {}) }, makeRng(subSeed(seed, 3)));
    const path = String(track).startsWith('arena-') ? buildArena(track.slice(6), o.surface || 'dirt') : buildPath(shapeFromSetup({ ...testSetup(track, o.surface || null), ...(o.reverse ? { reverse: true } : {}) }));
    let entrants = o.entrants ?? base.entrants;
    // meters: worn turnouts for incident fixtures (Wear, strain and beast fatigue, 0 = fresh, for everyone)
    // grudge: a grudge level (0-3) against the player for the first rival, as a career race carries it
    if (o.grudge) { let done = false; entrants = entrants.map((e) => (!e.player && !done ? ((done = true), { ...e, grudge: o.grudge }) : e)); }
    if (o.meters) { const m = o.meters; entrants = entrants.map((e) => ({ ...e, wear: m.wear ?? 0, strain: m.strain ?? 0, start: { driver: 100, chariot: 100, beasts: [0, 1].map(() => ({ condition: 100, fatigue: m.fatigue ?? 0 })) } })); }
    // supply: every turnout carries this race supply (consumables.js), rivals included; a list goes round the field
    if (o.supply) entrants = entrants.map((e, i) => ({ ...e, item: Array.isArray(o.supply) ? o.supply[i % o.supply.length] : o.supply }));
    if (track === 'joust') entrants = entrants.filter((e) => e.player).concat(entrants.filter((e) => !e.player).slice(0, 1));
    const practice = path.kind === 'Practice' ? o.practice ?? 'honors' : null;
    if (practice && !o.entrants) entrants = entrants.filter((e) => e.player).concat(entrants.filter((e) => !e.player).slice(0, 2).map((e) => ({ ...e, sparring: true })));
    const { pick, entrants: _e, track: _t, surface: _s, reverse: _r, meters: _m, grudge: _g, supply: _u, ...rest } = o;
    return { opts: { ...base, title: 'Fixture', ...rest, incidents: o.incidents ?? false, setPieces: o.setPieces ?? false, entrants, path, laps: path.closed ? o.laps ?? 1 : 1, practice }, practice, source: { fixture: track } };
  }
  throw Error('Unknown race config kind: ' + config.kind);
}

// racer objects in events become their ids; other objects are copied plainly (no cycles)
export function plain(v, depth = 0) {
  if (v === null || typeof v !== 'object') return typeof v === 'number' && !Number.isFinite(v) ? null : v;
  if (v.hp && v.id !== undefined && 'house' in v) return v.id; // a racer
  if (depth > 4) return null;
  if (Array.isArray(v)) return v.map((x) => plain(x, depth + 1));
  const o = {};
  for (const [k, x] of Object.entries(v)) if (k !== 'mesh') o[k] = plain(x, depth + 1);
  return o;
}
const r3 = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : v);
// a racer as Godot draws it: where, which way, how fast, what it is doing, how hurt
export function racerFrame(r, core) {
  return {
    id: r.id, s: r3(r.s), d: r3(r.d), a: r3(r.a), v: r3(r.v), x: r3(r.wx), y: r3(r.wy), z: r3(r.wz), dx: r3(r.dx), dz: r3(r.dz),
    lap: r.lap, finished: r.finished, wrecked: r.wrecked, steer: r3(r.lastSteer ?? 0), slide: r3(r.slide), skid: r3(r.skid), lat: r3(r.lat ?? 0),
    whip: !!r.whip, stamina: r3(r.stamina), hp: { driver: r3(r.hp.driver), chariot: r3(r.hp.chariot), beasts: r.hp.beasts.map(r3) },
    endurance: r3(core.liveEnd(r)), nerve: r3(core.liveNerve(r)), wear: r3(core.liveWear(r)),
    ram: r.ramT > 0 ? r.ramDir : 0, swing: r.wpnT > 0 ? r.wpnDir : 0,
    // 1.1: pedals as the rules used them this step; the swing's progress (0 = drawn back, 0.5 = the
    // strike lands, 1 = done; null when not swinging); seconds the lance has been fully lowered
    brake: r3(r.lastBrake ?? 0), throttle: r3(r.lastThrottle ?? 0), braking: (r.lastBrake ?? 0) > 0.05,
    swingPhase: r.wpnT > 0 ? r3(1 - r.wpnT / core.WPN_SWING) : null, swingLeft: r3(Math.max(0, r.wpnT)), swingCooldown: r3(Math.max(0, r.wpnCd || 0)),
    lanceHeld: r3((core.JOUST ? r.lanceHeld : r.clHeld) || 0), couched: (core.JOUST ? r.lance : r.clance) >= 1 && ((core.JOUST ? r.lanceHeld : r.clHeld) || 0) < core.LANCE_COUCH, lance: r3(r.lance || r.clance || 0), lanceSide: r.clDir || 0, javs: r.javs, aim: r.javAim || 0,
    ability: r.abAct ? r.abAct.id : null, strategy: r.strat, item: r.item && !r.itemUsed ? r.item : null, draft: r3(r.draft), leading: !!r.leading,
    // 1.2: the turnout's incident now ({id, kind, phase: warn|active, left, side, eased}) or null, and a lost wheel's side
    incident: incidentFrame(core.incidents?.racerState(r)), limp: r.inc?.limp || 0,
    // 1.2 (R2): an opportunity's boost running now ({kind, left}) and a rival's grudge profile toward the player
    opportunity: r.opp?.t > 0 ? { kind: r.opp.used, left: r3(r.opp.t) } : null,
    // 1.3 (C1): a race supply's ward or brace running now ({kind, left}), and whether the item was used
    supply: supplyFrame(core.supplies?.racerState(r)), itemUsed: !!r.itemUsed, grudge: r.grudgeProfile ?? null, desperate: !!r.desperate,
    // 1.4 (item 22c): Surge, the whip presses: how many are in hand now and the species' most, seconds
    // left on the one running (0 when none; whip is true while it runs), progress to the next (0..1)
    surge: r.surge ?? 0, surgeMax: r.surgeMax ?? 0, boostLeft: r3(Math.max(0, r.surgeT || 0)), surgeRefill: r3(r.surgeFill || 0),
  };
}
const supplyFrame = (st) => (st ? { kind: st.kind, left: r3(st.left) } : null);
function incidentFrame(st) { return st?.cur ? { ...st.cur, left: r3(st.cur.left) } : null; }
const setpieceFrame = (p) => ({ ...p, s0: r3(p.s0), s1: r3(p.s1), band: p.band?.map(r3) ?? null, lane: p.lane?.map(r3) ?? null, x: r3(p.x), z: r3(p.z), warn: r3(p.warn), left: r3(p.left) });
const hazardFrame = (h) => ({ ...h, s: r3(h.s), d: r3(h.d), x: r3(h.x), y: r3(h.y), z: r3(h.z), vd: r3(h.vd), left: r3(h.left) });
// a short stable digest of a result, so the same result sent twice is known for the same
export function digest(value) {
  const t = JSON.stringify(value);
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b ^ c, 2246822519) >>> 0; }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

// One live race. events since the last take() are kept in order.
export function createHeadlessRace({ raceId, config, seed }) {
  const SEED = (seed >>> 0) || freshSeed();
  const { opts, practice, source, view } = raceOptions(config, SEED);
  const events = [];
  const core = createRaceCore({ ...opts, seed: SEED }, { event: (type, data) => events.push({ type, at: core?.step ?? 0, data }) });
  core.intro(); events.length = 0;
  return {
    raceId, seed: SEED, opts, practice, source, view, core,
    track: trackSnapshot(core.PATH), venue: venueSnapshot(opts, core),
    take() { return events.splice(0).map((e) => ({ type: e.type, step: e.at, ...(e.type === 'results' ? { status: e.data.status } : plain(e.data)) })); },
  };
}

// Results, once per race: the first result for a race identity is passed on (to the career);
// the same result again is answered with the first answer; a different one is refused.
export function createResultLedger(submit = async () => ({ accepted: true })) {
  const byRace = new Map();
  return {
    async submit(env) {
      const known = byRace.get(env.raceId);
      if (known) {
        if (known.digest !== env.digest) return { raceId: env.raceId, conflict: true, error: 'A different result was already recorded for this race' };
        return { ...(await known.ack), duplicate: true };
      }
      const entry = { digest: env.digest, ack: Promise.resolve().then(() => submit(env)).then((a) => ({ raceId: env.raceId, digest: env.digest, ...a })) };
      byRace.set(env.raceId, entry);
      try { return await entry.ack; } catch (e) { byRace.delete(env.raceId); throw e; } // a failed hand-over may be tried again
    },
    has: (id) => byRace.has(id),
    get size() { return byRace.size; },
  };
}

// A protocol session: one client (Godot), one race at a time. handle(msg) returns the replies.
export function createRaceSession({ submit, ledger = createResultLedger(submit), now = () => Date.now() } = {}) {
  let version = null, race = null, lastSeq = -1, counts = {}, resultEnv = null;
  const replyErr = (code, message, extra) => [protocolError(code, message, extra)];
  function resultEnvelope() {
    const res = race.core.result;
    if (!res) return null;
    const body = { status: res.status, outcome: res.outcome };
    // 1.1: the full official order, finishers first, then the wrecked (practice: the player alone)
    const order = (res.order ?? []).map((r, i) => ({ id: r.id, place: i + 1, finished: !!r.finished, wrecked: !!r.wrecked, time: r.finished ? r3(r.finishTime) : null }));
    // 1.2: every incident and hazard strike in the race, in order (not part of the digest or the career outcome)
    const incidents = (race.core.incidents?.log ?? []).map((l) => ({ ...l })), opportunities = (race.core.opportunities?.log ?? []).map((l) => ({ ...l })), supplies = (race.core.supplies?.log ?? []).map((l) => ({ ...l }));
    const setpieces = (race.core.setpieces?.live ?? []).filter((sp) => sp.phase !== 'pending').map((sp) => ({ id: sp.id, kind: sp.kind, forced: sp.forced, rubble: sp.rubble?.length ?? 0 }));
    return { t: 'result', protocol: PROTOCOL, version, raceId: race.raceId, seed: race.seed, steps: race.core.step, time: r3(res.time), practice: race.practice, ...body, order, incidents, opportunities, setpieces, supplies, digest: digest({ raceId: race.raceId, ...body }) };
  }
  function frame(seq) {
    const c = race.core;
    const out = { t: 'frame', raceId: race.raceId, seq, step: c.step, time: r3(c.raceTime), state: c.state, countdown: r3(c.countdown), gust: r3(c.gust), finishOrder: c.finishOrder.map((r) => r.id), racers: c.racers.map((r) => racerFrame(r, c)), debris: c.debris.map((p) => ({ id: p.id, s: r3(p.s), d: r3(p.d), size: p.size, spin: r3(p.spin), kind: p.kind || 'wreck', wheel: !!p.wheel, ...(p.variant ? { variant: p.variant } : {}), ...(p.heavy ? { heavy: true, r: r3(p.r ?? p.size) } : {}) })), hazards: (c.hazards ?? []).map((h) => hazardFrame(c.incidents.snap(h))), setpieces: (c.setpieces?.live ?? []).filter((sp) => sp.phase !== 'pending').map((sp) => setpieceFrame(c.setpieces.snap(sp))), javelins: c.JAVS.map((q) => ({ id: q.id, from: q.from.id, to: q.to.id ?? null, t: r3(q.t), dur: q.dur, hit: q.hit, bolt: q.bolt })), events: race.take() };
    const replies = [out];
    if (!resultEnv && (c.state === 'results' || c.state === 'withdrawn')) { resultEnv = resultEnvelope(); replies.push(resultEnv); }
    return replies;
  }
  async function handle(msg) {
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return replyErr('bad-message', 'Each line must be a JSON object with a type t');
    if (msg.t === 'hello') {
      const v = negotiate(msg);
      if (!v) return replyErr('version', 'No protocol version in common', { protocol: PROTOCOL, versions: [PROTOCOL_VERSION] });
      version = v;
      return [{ t: 'welcome', protocol: PROTOCOL, version, minor: PROTOCOL_MINOR, core: CORE_VERSION, stepHz: Math.round(1 / STEP), server: 'bnt-race-companion', time: now() }];
    }
    if (!version) return replyErr('no-hello', 'Send hello first');
    if (msg.t === 'race') {
      if (!validRaceId(msg.raceId)) return replyErr('race-id', 'raceId must be 1-96 letters, digits or . _ : -');
      try { race = createHeadlessRace({ raceId: msg.raceId, config: msg.config, seed: msg.seed }); } catch (e) { race = null; return replyErr('race-config', e.message); }
      lastSeq = -1; counts = {}; resultEnv = null;
      return [{ t: 'raceReady', raceId: race.raceId, seed: race.seed, rules: { incidents: !!race.core.incidents?.enabled, setPieces: !!race.core.setpieces?.enabled, grudges: race.core.opportunities.grudges.map((g) => ({ ...g })) }, timing: { swing: race.core.WPN_SWING, strikeAt: 0.5, lanceCouch: race.core.LANCE_COUCH }, laps: race.core.totalLaps, format: race.opts.format, practice: race.practice, source: race.source, track: race.track, venue: race.venue,
        field: race.core.racers.map((r) => ({ id: r.id, player: !!r.player, house: r.house, name: r.name, colors: r.colors, species: r.species, coat: r.coat ?? null, chariot: r.chariot ?? 'basic', weapon: r.weapon, item: r.item, ancestry: r.ancestry ?? null, sex: r.sex ?? null, emblem: r.emblem ?? null, hand: r.hand, abilities: r.abs.map((a) => ({ id: a.id, tier: a.tier, uses: a.uses })), boons: r.boon.boons.map((b) => b.def?.name ?? b.id) })) }];
    }
    if (msg.t === 'snapshot') return race ? [{ t: 'snapshot', raceId: race.raceId, track: race.track, venue: race.venue }] : replyErr('no-race', 'No race');
    if (!race || msg.raceId !== race.raceId) return replyErr('race-id', 'Unknown raceId', { raceId: msg.raceId });
    const c = race.core;
    switch (msg.t) {
      case 'start':
        if (c.state !== 'intro') return replyErr('state', 'The race has already started');
        c.start(); return frame(lastSeq);
      case 'input': {
        if (!Number.isInteger(msg.seq) || msg.seq < 0) return replyErr('seq', 'input needs a whole seq');
        if (msg.seq <= lastSeq) return [{ t: 'frame', raceId: race.raceId, seq: lastSeq, stale: msg.seq, step: c.step, time: r3(c.raceTime), state: c.state, racers: [], events: [] }];
        lastSeq = msg.seq;
        const { controls, presses, counts: next } = readControls(msg, counts); counts = next;
        const steps = Math.max(0, Math.min(MAX_STEPS_PER_INPUT, Math.floor(msg.steps ?? 1)));
        for (let i = 0; i < steps; i++) { if (!c.stepOnce(i === 0 ? { ...controls, ...presses } : controls)) break; }
        return frame(msg.seq);
      }
      case 'pause': { const ack = c.pause(!!msg.paused); return [{ t: 'pauseAck', raceId: race.raceId, ...ack, state: c.state }]; }
      case 'withdraw': c.withdraw(); return frame(lastSeq);
      case 'endPractice': if (!race.practice) return replyErr('state', 'Only a practice can be ended'); c.endPractice(); return frame(lastSeq);
      case 'submit': {
        const env = resultEnv ?? resultEnvelope();
        if (!env) return replyErr('state', 'The race has no result yet');
        if (env.status !== 'complete') return [{ t: 'resultAck', raceId: race.raceId, status: env.status, submitted: false }];
        const ack = await ledger.submit(env);
        return [{ t: 'resultAck', ...ack, status: env.status, submitted: !ack.conflict }];
      }
      case 'bye': race = null; return [];
      default: return replyErr('bad-type', 'Unknown message type ' + msg.t);
    }
  }
  return { handle, get race() { return race; }, get version() { return version; }, ledger };
}
