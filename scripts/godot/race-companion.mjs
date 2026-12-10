#!/usr/bin/env node
// The race companion: runs the arcade race rules (src/arcade/race-core.js) for Godot.
// Newline-delimited JSON (protocol bnt-race, docs/godot-race-protocol.md) over stdio or a local TCP port.
//   node scripts/godot/race-companion.mjs                      stdio (Godot starts it as a child process)
//   node scripts/godot/race-companion.mjs --port 47800         TCP on 127.0.0.1, one client at a time
//   --results <dir>   keep each accepted result as <dir>/<raceId>.json, so a result sent again after a
//                     restart is still known (duplicate-safe across restarts)
import { createInterface } from 'node:readline';
import { createServer } from 'node:net';
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { createRaceSession, createResultLedger } from '../../src/arcade/headless.js';
import { MAX_LINE, protocolError, validRaceId } from '../../src/arcade/protocol.js';

const arg = (name, d = null) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : d; };
const port = arg('port') ? Number(arg('port')) : null;
const resultsDir = arg('results');

// the companion's ledger: in memory, plus the results folder when one is given
function fileLedger(dir) {
  if (!dir) return createResultLedger();
  mkdirSync(dir, { recursive: true });
  const known = new Map();
  for (const f of readdirSync(dir)) if (f.endsWith('.json')) { try { const e = JSON.parse(readFileSync(join(dir, f), 'utf8')); if (validRaceId(e.raceId)) known.set(e.raceId, e); } catch {} }
  const mem = createResultLedger(async (env) => {
    const file = join(dir, env.raceId + '.json'), tmp = file + '.tmp';
    writeFileSync(tmp, JSON.stringify({ ...env, savedAt: new Date().toISOString() }));
    renameSync(tmp, file); // whole file or none
    known.set(env.raceId, env);
    return { accepted: true, saved: env.raceId + '.json' };
  });
  return {
    async submit(env) {
      const old = known.get(env.raceId);
      if (old && !mem.has(env.raceId)) {
        if (old.digest !== env.digest) return { raceId: env.raceId, conflict: true, error: 'A different result was already recorded for this race' };
        return { raceId: env.raceId, digest: env.digest, accepted: true, saved: env.raceId + '.json', duplicate: true };
      }
      return mem.submit(env);
    },
    has: (id) => known.has(id) || mem.has(id),
  };
}

const ledger = fileLedger(resultsDir);
const log = (...a) => process.stderr.write('[race-companion] ' + a.join(' ') + '\n');

// one connection: read lines, answer in order
function serve(input, write, done) {
  const session = createRaceSession({ ledger });
  let chain = Promise.resolve();
  const rl = createInterface({ input, crlfDelay: Infinity });
  rl.on('line', (line) => {
    chain = chain.then(async () => {
      if (!line.trim()) return;
      let replies;
      if (line.length > MAX_LINE) replies = [protocolError('too-long', 'Line longer than ' + MAX_LINE)];
      else {
        let msg = null;
        try { msg = JSON.parse(line); } catch { replies = [protocolError('bad-json', 'Not JSON')]; }
        if (msg) { try { replies = await session.handle(msg); } catch (e) { replies = [protocolError('internal', String(e?.message || e))]; log(e?.stack || e); } }
      }
      for (const r of replies) write(JSON.stringify(r) + '\n');
    });
  });
  rl.on('close', () => chain.then(done));
}

if (port != null) {
  let busy = false;
  const server = createServer((sock) => {
    if (busy) { sock.end(JSON.stringify(protocolError('busy', 'Another client is connected')) + '\n'); return; }
    busy = true; sock.setNoDelay(true);
    serve(sock, (s) => sock.write(s), () => { busy = false; });
    sock.on('error', () => {});
  });
  server.listen(port, '127.0.0.1', () => log('listening on 127.0.0.1:' + server.address().port));
} else {
  serve(process.stdin, (s) => process.stdout.write(s), () => process.exit(0));
}
