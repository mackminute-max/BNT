import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { createServer as httpServer } from 'node:http';
import { createServer as tcpServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { nodeViewer } from './node-viewer.mjs';

const project = fileURLToPath(new URL('./', import.meta.url));
const reference = new URL('./reference-viewer.txt', import.meta.url);
const expectedHash = '5b9f5774c2c75cf46f801fd208cf1b65ab4e05177692e5bab441dd2cf02eafc9';
const frostgatePreview = process.argv.includes('--frostgate');
const assetInspect = process.argv.includes('--asset-inspect');
const config = {
  ancestry: 'A01', sex: 'male', species: 'B01', chariot: 'basic', weapon: 'mace',
  track: frostgatePreview ? 'st-sunken-bowl' : 'short-oval',
  venue: frostgatePreview ? 'N1' : 'classic', setting: 'wild', format: 'Pure', difficulty: 'easy',
};
const neutral = { steer: 0, throttle: 0, brake: 0, sequence: 0 };
const fullField = process.argv.includes('--field') || process.argv.includes('--field-smoke');
const nodeOnly = process.argv.includes('--node-only');
const parity = process.argv.includes('--parity');
const packaged = process.argv.includes('--packaged');

const parityBoot = `
let proofMs=0, proofSeed=0x7ca39c18, proofCalls=0, proofNext=0, proofUuid=0xc0de;
const proofFrames=new Map();
Math.random=()=>{proofCalls++; proofSeed=(Math.imul(proofSeed,1664525)+1013904223)>>>0;return proofSeed/4294967296};
Object.defineProperty(performance,'now',{value:()=>proofMs});
window.AudioContext=undefined; window.webkitAudioContext=undefined;
globalThis.requestAnimationFrame=fn=>{proofFrames.set(++proofNext,fn);return proofNext};
globalThis.cancelAnimationFrame=id=>proofFrames.delete(id);
globalThis.__proofAdvance=(frames,control)=>{
  globalThis.__proofControl=control;
  for(let i=0;i<frames;i++){
    const ready=[...proofFrames.values()]; proofFrames.clear(); proofMs+=1000/60;
    for(const fn of ready) fn(proofMs);
  }
};
globalThis.__proofRandomCalls=()=>proofCalls;
globalThis.__proofRandomState=()=>({seed:proofSeed,calls:proofCalls});
globalThis.__proofRestoreRandom=({seed,calls})=>{proofSeed=seed;proofCalls=calls};
globalThis.__proofUuidRandom=()=>{proofUuid=(Math.imul(proofUuid,1664525)+1013904223)>>>0;return proofUuid/4294967296};
`;

async function makeViewer(field, { headless = false, audit = false, fixture = null, career = null } = {}) {
  const referenceBytes = await readFile(reference);
  if (createHash('sha256').update(referenceBytes).digest('hex') !== expectedHash) {
    throw new Error('The embedded Stage 2 viewer does not match the pinned reference.');
  }
  const literal = referenceBytes.toString('utf8');
  // The exporter uses JS identity escapes such as \! to protect embedded markup.
  let viewer = JSON.parse(literal.replace(/\\(x[\da-f]{2}|[^])/gi, (match, escape) => {
    if (escape.length === 3) return '\\u00' + escape.slice(1);
    return '"\\/bfnrtu'.includes(escape) ? match : escape;
  }));
  function replace(before, after) {
    if (viewer.split(before).length !== 2) throw new Error('Unexpected viewer hook: ' + before);
    viewer = viewer.replace(before, () => after);
  }
  const launch = career
    ? 'globalThis.__BNT_CAREER_TOKEN__=' + JSON.stringify(career)
    : 'globalThis.__BNT_ARCADE_MODE__=' + JSON.stringify(config);
  replace('<!-- CAREER TOKEN -->', '<script>' + launch
    + ';globalThis.__proofControl=' + JSON.stringify(neutral) + ';'
    + (audit ? parityBoot + 'globalThis.__proofFixture=' + JSON.stringify(fixture) + ';' : '') + '</script>');
  replace('function RB(e){let t=Px(e),', 'function RB(e){let t=Px(e);'
    + (field ? 't.entrants.sort((a,b)=>Number(a.player)-Number(b.player));'
      + 'for(const r of t.entrants){r.species="B01";r.chariot="basic";}'
      : 't.entrants=t.entrants.filter(r=>r.player);')
    + (frostgatePreview ? 't.laps=3;' : 't.laps=1;') + 't.weather="Clear";t.tod="day";'
    + (audit ? 'if(__proofFixture){t.entrants=__proofFixture.entrants;__proofRestoreRandom(__proofFixture.random)}'
      + 'globalThis.__proofField={entrants:JSON.parse(JSON.stringify(t.entrants)),random:__proofRandomState()};' : '')
    + 'globalThis.__proofPath=t.path;let ');
  replace('if(Lq=r,Ad++,m2(h),vw()', 'if(globalThis.__proofPaused){Lq=r;requestAnimationFrame(Wq);return}if(Lq=r,Ad++,m2(h),vw()');
  replace('m2(h),vw()', 'm2(h),Object.assign(pn,globalThis.__proofControl),'
    + '(pn.ability=ln==="race"&&__proofControl.abilityPress>(globalThis.__proofAbilitySeen||0)),vw()');
  replace('M.lastSteer=y.steer,Aq(M,y,Tn)', 'M.lastSteer=y.steer,Aq(M,y,Tn),'
    + '(M.player&&(globalThis.__proofWall=Math.max(globalThis.__proofWall||0,M.wallHit),'
    + 'globalThis.__proofAck=__proofControl.sequence,'
    + 'pn.ability&&(globalThis.__proofAbilitySeen=__proofControl.abilityPress,pn.ability=false)))');
  if (field) {
    const contact = 'if(Math.abs(D)>=v||Math.abs(J)>=T)continue;';
    replace(contact, contact + 'globalThis.__proofContacts=(globalThis.__proofContacts||0)+1;');
  }
  // The pose belongs to the last 120 Hz step, which can precede its browser frame.
  replace('get racers(){return we}', 'get racers(){return we},get raceTime(){return ue},get totalLaps(){return Vi},'
    + 'get poseTime(){return Lq-(ln==="race"?rd*1000:0)}');
  replace('UB().catch(e=>{', 'UB().catch(e=>{globalThis.__proofInitError=String(e.stack||e);');
  if (career) {
    // Replace only transport. The pinned career viewer still constructs the track,
    // entrants and outgoing result using the same branch it uses in the browser.
    replace('let e=new Rf,t=await e.call("read")', 'let e={call:__proofCareerCall},t=await e.call("read")');
    replace('function If(e){let t=', 'function If(e){globalThis.__proofPath=e.path;let t=');
  }
  if (audit) {
    const uuid = 'let e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0,i=Math.random()*4294967295|0;';
    replace(uuid, uuid.replaceAll('Math.random', '__proofUuidRandom'));
  }
  if (headless) {
    replace('new aV({canvas:We,antialias:!1,powerPreference:"high-performance"})', 'globalThis.__proofRenderer()');
  }
  return viewer;
}

const courseExpression = `(() => {
  const p = __proofPath;
  const sample = s => {
    const q = p.tp(s);
    return [q.x, p.yAt(s, 0), q.z, q.nx, q.nz, q.b || 0];
  };
  const count = Math.ceil(p.LEN / 2);
  return {type:'course', name:p.name, laps:__bntArcade.totalLaps, length:p.LAP, width:p.width,
    closed:p.closed, start:sample(p.START_S),
    points:Array.from({length:count+(p.closed?0:1)},(_,i)=>sample(i*p.LEN/count))};
})()`;

const stateExpression = `(() => {
  const a=__bntArcade, r=a.racers.find(r=>r.player), p=__proofPath;
  const pose = u => {
    const s=u.s+p.START_S, q=p.tp(s), ca=Math.cos(u.a), sa=Math.sin(u.a);
    const grade=p.hilly ? (p.yAt(s+.25,u.d)-p.yAt(s-.25,u.d))/.5 : 0;
    const bank=q.b || 0;
    return {id:u.id, speed:u.v, angle:u.a, finished:u.finished, wrecked:u.wrecked,
      x:q.x+q.nx*u.d, y:p.yAt(s,u.d), z:q.z+q.nz*u.d,
      upX:-q.tx*grade-q.nx*bank, upZ:-q.tz*grade-q.nz*bank,
      dx:q.tx*ca+q.nx*sa, dz:q.tz*ca+q.nz*sa};
  };
  const q=p.tp(r.s+p.START_S), ahead=p.tp(r.s+p.START_S+Math.max(3,r.v*.5));
  const wall=globalThis.__proofWall||0; globalThis.__proofWall=0;
  return {type:'state', sampleTime:a.poseTime / 1000, phase:a.state, time:a.raceTime, lap:r.lap, distance:r.s,
    ...pose(r), offset:r.d, curve:q.k, nextCurve:ahead.k, wall, condition:r.hp.chariot,
    ack:globalThis.__proofAck||0, contacts:globalThis.__proofContacts||0,
    powerReady:!!r.abs?.some(a=>a.used<a.uses),
    powersUsed:r.abs?.reduce((total, a)=>total+a.used,0)||0,
    resultStatus:a.state==='results'?document.getElementById('resStatus').textContent:'',
    racers:a.racers.filter(u=>!u.player).map(pose)};
})()`;

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

async function connectDevTools(port) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const tabs = await fetch('http://127.0.0.1:' + port + '/json/list').then(r => r.json());
      const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
      await once(ws, 'open');
      return ws;
    } catch {
      await delay(150);
    }
  }
  throw new Error('Chrome DevTools connection timed out.');
}

function devTools(ws) {
  let sequence = 0;
  const pending = new Map();
  ws.addEventListener('close', () => {
    for (const request of pending.values()) request.reject(new Error('Chrome closed.'));
    pending.clear();
  });
  ws.addEventListener('message', ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    }
    const request = pending.get(msg.id);
    if (!request) return;
    pending.delete(msg.id);
    if (msg.error) request.reject(new Error(msg.error.message));
    else request.resolve(msg.result);
  });
  function call(method, params = {}) {
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  return {
    call,
    async evaluate(expression) {
      const result = await call('Runtime.evaluate', { expression, returnByValue: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
      return result.result.value;
    },
  };
}

function bounded(value, min, max) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : 0;
}

export async function openCareerFixture(channel, call, manual = false) {
  const viewer = nodeViewer(await makeViewer(true, { headless: true, audit: manual, career: channel }),
    manual, { __proofCareerCall: call });
  try {
    await waitForRace(viewer);
    return viewer;
  } catch (error) {
    viewer.close();
    throw error;
  }
}

export async function playCareerFixture(channel, call, { exercisePower = false } = {}) {
  const viewer = await openCareerFixture(channel, call, true);
  let powerRequested = false;
  try {
    await viewer.evaluate('__bntArcade.startRace()');
    for (let i = 0; i < 2400; i++) {
      const state = await viewer.evaluate(stateExpression);
      if (state.phase === 'results') {
        const deadline = Date.now() + 15000;
        while (Date.now() < deadline) {
          const panel = await viewer.evaluate('document.getElementById("resStatus").textContent');
          if (panel?.startsWith('Result not saved:')) throw new Error(panel);
          if (panel === 'Official result saved.') {
            if (powerRequested && state.powersUsed < 1) throw new Error('The chosen Active Power was not consumed.');
            return { state, panel };
          }
          await delay(10);
        }
        throw new Error('Career fixture result was not acknowledged.');
      }
      const curvature = Math.max(Math.abs(state.curve), Math.abs(state.nextCurve));
      const speed = curvature > .003 ? 18 : 29;
      if (exercisePower && state.powerReady && state.phase === 'race' && state.time > 1) powerRequested = true;
      const control = {
        steer: bounded(state.curve * state.speed * .65 - state.angle * 2.5 - state.offset * .075, -1, 1),
        throttle: bounded((speed - state.speed) * .3, 0, 1),
        brake: bounded((state.speed - speed) * .14, 0, .45), sequence: i + 1, abilityPress: Number(powerRequested),
      };
      await viewer.evaluate('__proofAdvance(15,' + JSON.stringify(control) + ')');
    }
    throw new Error('Career fixture race did not reach results.');
  } finally {
    viewer.close();
  }
}

async function verify(cdp) {
  await cdp.evaluate('__bntArcade.startRace()');
  let sawWall = false;
  const deadline = Date.now() + 180000;
  while (Date.now() < deadline) {
    const state = await cdp.evaluate(stateExpression);
    sawWall ||= state.wall > 0;
    if (state.finished || state.wrecked) {
      console.log(JSON.stringify({ sawWall, ...state }));
      if (!state.finished || state.lap < 1 || !sawWall) throw new Error('Wall and lap criteria failed.');
      return;
    }
    const curvature = Math.abs(state.nextCurve) > Math.abs(state.curve) ? state.nextCurve : state.curve;
    const targetSpeed = Math.abs(curvature) > .003 ? 14 : 25;
    const correction = state.curve * state.speed * .65 - state.angle * 2.5 - state.offset * .095;
    const command = {
      steer: sawWall ? bounded(correction, -1, 1) : 1,
      throttle: sawWall ? bounded((targetSpeed - state.speed) * .26, 0, 1) : 1,
      brake: sawWall ? bounded((state.speed - targetSpeed) * .14, 0, .45) : 0,
    };
    await cdp.evaluate('globalThis.__proofControl=' + JSON.stringify(command));
    await delay(35);
  }
  throw new Error('Verification lap timed out.');
}

async function drive(cdp, game, smokeMode, careerScreen, nextRace, seriesAction) {
  const readCourse = async viewer => ({
    ...await viewer.evaluate(courseExpression), venueStyle: careerScreen?.().venueStyle ?? (frostgatePreview ? 'frostgate' : ''),
    importedGate: frostgatePreview && process.argv.includes('--imported-gate'),
    paintedGate: frostgatePreview && process.argv.includes('--gate-repaint'),
    paintedModelGate: frostgatePreview && process.argv.includes('--painted-model-gate'),
    authoredScenery: frostgatePreview && !careerScreen,
  });
  let course = cdp ? await readCourse(cdp) : null;
  let nextRequested;
  let pauseRequested;
  let seriesRequested;
  let lastResultError;
  let client, lastInput = 0, startRequested = false, started = false, command = neutral;
  const bus = tcpServer(socket => {
    if (client) { socket.destroy(); return; }
    client = socket;
    socket.setNoDelay(true);
    socket.setEncoding('utf8');
    if (careerScreen) socket.write(JSON.stringify(careerScreen()) + '\n');
    if (course) socket.write(JSON.stringify(course) + '\n');
    let buffer = '';
    socket.on('data', chunk => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop();
      if (buffer.length > 8192) { socket.destroy(); return; }
      for (const line of lines) {
        if (line.length > 8192) { socket.destroy(); return; }
        let packet;
        try { packet = JSON.parse(line); } catch { continue; }
        if (packet?.type === 'pause' && typeof packet.paused === 'boolean') pauseRequested = packet.paused;
        if (packet?.type === 'start') startRequested = true;
        if (packet?.type === 'next') nextRequested = packet.rewardId ?? '';
        if (packet?.type === 'series-action') seriesRequested = packet;
        if (packet?.type !== 'input') continue;
        command = {
          steer: bounded(packet.steer, -1, 1), throttle: bounded(packet.throttle, 0, 1),
          brake: bounded(packet.brake, 0, 1), sequence: bounded(packet.sequence, 0, Number.MAX_SAFE_INTEGER),
          abilityPress: bounded(packet.abilityPress, 0, Number.MAX_SAFE_INTEGER),
        };
        lastInput = Date.now();
      }
    });
    socket.on('error', error => {
      if (error.code !== 'ECONNRESET') console.error(error.message);
    });
    socket.on('close', () => { if (client === socket) client = undefined; });
  });
  const port = await listen(bus);
  const headless = ['--pause-smoke', '--smoke', '--lap-smoke', '--career-full-smoke', '--career-continue-smoke',
    '--career-settlement-smoke', '--career-legacy-smoke', '--career-rivals-smoke', '--career-repair-smoke'].includes(smokeMode);
  const options = headless ? ['--headless'] : smokeMode ? ['--resolution', '1920x1080'] : [];
  const projectArgs = packaged ? [] : ['--path', project];
  const godot = spawn(game, [...options, ...projectArgs, '--', '--bridge-port=' + port,
    ...(assetInspect ? ['--asset-inspect'] : []),
    ...(process.argv.includes('--scenery-editor') ? ['--scenery-editor'] : []),
    ...(process.argv.includes('--no-outlines') ? ['--no-outlines'] : []),
    ...(process.argv.includes('--rigged-turnout-field') ? ['--rigged-turnout-field'] : []),
    ...(process.argv.includes('--team-driver-field') ? ['--team-driver-field'] : []),
    ...(process.argv.includes('--t-pose-driver') ? ['--t-pose-driver'] : []),
    ...(process.argv.includes('--gate-detail') ? ['--gate-detail'] : []),
    ...(smokeMode ? [smokeMode] : []), ...(fullField ? ['--field'] : []),
    ...(nodeOnly ? ['--node-only'] : []), ...(careerScreen ? ['--career', '--field'] : [])],
  { stdio: 'inherit', windowsHide: headless });
  let done = false;
  const result = once(godot, 'exit').then(([code, signal]) => {
    done = true;
    return { code, signal };
  }, error => {
    done = true;
    return { error };
  });
  let lastCareer = careerScreen?.();
  try {
    while (!done) {
      if (seriesRequested) {
        const request = seriesRequested;
        seriesRequested = undefined;
        if (seriesAction) {
          try {
            await seriesAction(request.action, request.rewardId);
          } catch (error) {
            console.error('Series action:', error.message);
            if (smokeMode) throw error;
            client?.write(JSON.stringify({ type: 'career-error', message: error.message }) + '\n');
          }
        }
      }
      if (nextRequested !== undefined) {
        const reward = nextRequested;
        nextRequested = undefined;
        if (nextRace && (careerScreen().canContinue || careerScreen().entries?.length)) {
          try {
            cdp = await nextRace(reward);
            course = cdp ? await readCourse(cdp) : null;
            lastResultError = undefined;
            startRequested = false;
            started = false;
            command = neutral;
            lastInput = 0;
            lastCareer = careerScreen();
            client?.write(JSON.stringify(lastCareer) + '\n' + (course ? JSON.stringify(course) + '\n' : ''));
            if (smokeMode === '--career-continue-smoke' && course) console.log('Sent next course:', course.name);
          } catch (error) {
            console.error('Career preparation:', error.message);
            if (smokeMode) throw error;
            client?.write(JSON.stringify({ type: 'career-error', message: error.message }) + '\n');
          }
        }
      }
      const nextCareer = careerScreen?.();
      if (nextCareer !== lastCareer && client && !client.writableNeedDrain) {
        client.write(JSON.stringify(nextCareer) + '\n');
        lastCareer = nextCareer;
      }
      if (!assetInspect && cdp && startRequested && !started) {
        await cdp.evaluate('__bntArcade.startRace()');
        started = true;
        if (smokeMode === '--career-continue-smoke') console.log('Started next race.');
      }
      if (!assetInspect && cdp) {
        if (pauseRequested !== undefined) {
          const paused = pauseRequested;
          pauseRequested = undefined;
          command = neutral;
          lastInput = 0;
          const time = await cdp.evaluate('globalThis.__proofPaused=' + paused + ';globalThis.__proofControl=' + JSON.stringify(neutral) + ';__bntArcade.raceTime');
          client?.write(JSON.stringify({ type: 'pause-state', paused, time }) + '\n');
        }
        const controls = Date.now() - lastInput < 500 ? command : neutral;
        const state = await cdp.evaluate('globalThis.__proofControl=' + JSON.stringify(controls) + ';' + stateExpression);
        if (state.resultStatus?.startsWith('Result not saved:') && state.resultStatus !== lastResultError) {
          console.error(state.resultStatus);
          lastResultError = state.resultStatus;
        }
        if (client && !client.writableNeedDrain) client.write(JSON.stringify(state) + '\n');
      }
      await delay(15);
    }
    const exit = await result;
    if (exit.error) throw exit.error;
    if (exit.code !== 0) throw new Error('Godot exited with ' + (exit.signal ?? 'code ' + exit.code) + '.');
  } finally {
    if (!done) godot.kill();
    client?.destroy();
    bus.close();
  }
}

export async function driveCareerFixture(race, careerScreen, mode, nextRace, seriesAction) {
  const exe = 'Godot_v4.7.2-stable_win64' + (mode ? '_console' : '') + '.exe';
  return drive(race, join(project, 'runtime', exe), mode, careerScreen, nextRace, seriesAction);
}

async function main() {
  if (nodeOnly) {
    const race = nodeViewer(await makeViewer(fullField, { headless: true }), false);
    try {
      await waitForRace(race);
      await runRace(race);
    } finally {
      race.close();
    }
    return;
  }
  const profile = await mkdtemp(join(tmpdir(), 'bnt-proof-chrome-'));
  let chrome, local, ws;
  try {
    const viewer = await makeViewer(fullField || parity, { audit: parity });
    local = httpServer((req, res) => {
      if (req.url !== '/') { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(viewer);
    });
    const port = await listen(local);
    chrome = spawn(process.env.BNT_CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
      '--headless=new', '--no-first-run', '--disable-background-networking', '--mute-audio',
      '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--window-size=480,270',
      '--user-data-dir=' + profile, 'about:blank',
    ], { stdio: 'ignore', windowsHide: true });
    await once(chrome, 'spawn');
    const deadline = Date.now() + 15000;
    let debugPort;
    while (!debugPort && Date.now() < deadline) {
      if (chrome.exitCode !== null) throw new Error('Chrome exited during startup.');
      const portFile = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      debugPort = Number(portFile.split('\n')[0]);
      if (!debugPort) await delay(100);
    }
    if (!debugPort) throw new Error('Chrome did not publish its debugging port.');
    ws = await connectDevTools(debugPort);
    const cdp = devTools(ws);
    await cdp.call('Runtime.enable');
    await cdp.call('Page.navigate', { url: 'http://127.0.0.1:' + port + '/' });
    await waitForRace(cdp);
    if (parity) await compareRaces(cdp);
    else await runRace(cdp);
  } finally {
    ws?.close();
    local?.close();
    if (chrome && chrome.exitCode === null) {
      const exited = once(chrome, 'exit');
      chrome.kill();
      await Promise.race([exited, delay(2500)]);
    }
    const target = resolve(profile);
    if (dirname(target) === resolve(tmpdir()) && basename(target).startsWith('bnt-proof-chrome-')) {
      await rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 })
        .catch(error => console.error('Could not remove disposable Chrome profile: ' + error.message));
    }
  }
}

async function waitForRace(race) {
  const readyBy = Date.now() + 30000;
  while (true) {
    const boot = await race.evaluate('({ready:!!globalThis.__bntArcade&&!!globalThis.__proofPath,error:globalThis.__proofInitError})')
      .catch(() => null);
    if (boot?.error) throw new Error(boot.error);
    if (boot?.ready) return;
    if (Date.now() >= readyBy) throw new Error('Arcade viewer did not initialize.');
    await delay(100);
  }
}

async function runRace(race) {
  if (process.argv.includes('--verify')) await verify(race);
  else {
    const smokeMode = ['--pause-smoke', '--smoke', '--lap-smoke', '--visual-smoke', '--field-smoke', '--career-venue-capture']
      .find(flag => process.argv.includes(flag));
    const runtime = packaged
      ? fileURLToPath(new URL('../Game/BNT-Arcade.exe', import.meta.url))
      : join(project, 'runtime', 'Godot_v4.7.2-stable_win64' + (smokeMode ? '_console' : '') + '.exe');
    await drive(race, runtime, smokeMode);
  }
}

async function compareRaces(browser) {
  // Arcade generates a random field using a random comparator. Capture the actual Chrome
  // entrants after generation, then compare both engines from that same setup and RNG state.
  const fixture = await browser.evaluate('__proofField');
  const native = nodeViewer(await makeViewer(true, { headless: true, audit: true, fixture }), true);
  try {
    await waitForRace(native);
    const auditExpression = `({
      random:__proofRandomCalls(), time:__bntArcade.raceTime, state:__bntArcade.state,
      contacts:globalThis.__proofContacts||0,
      field:__bntArcade.racers.map(r=>[r.id,r.s,r.d,r.a,r.v,r.lap,r.finishTime,r.wrecked,
        r.hp.chariot,r.hp.driver,r.hp.beasts,r.st]),
      result:globalThis.__bntArcadeOutcome??null
    })`;
    const continuous = /^field\.\d+\.(?:[1-4]|[89]|10\.\d+|11\.(?:top|dealt|taken|by\.[^.]+))$/;
    let maxDrift = 0;
    const difference = (expected, actual, path = '') => {
      if (expected === actual) return '';
      if (typeof expected === 'number' && typeof actual === 'number' && continuous.test(path)) {
        const drift = Math.abs(expected - actual);
        maxDrift = Math.max(maxDrift, drift);
        if (drift <= 1e-9) return '';
      }
      if (expected && actual && typeof expected === 'object' && typeof actual === 'object') {
        const keys = Object.keys(expected);
        if (keys.length === Object.keys(actual).length && keys.every(key => Object.hasOwn(actual, key))) {
          for (const key of keys) {
            const mismatch = difference(expected[key], actual[key], path ? path + '.' + key : key);
            if (mismatch) return mismatch;
          }
          return '';
        }
      }
      return path + ': ' + JSON.stringify(expected) + ' vs ' + JSON.stringify(actual);
    };
    const compare = async checkpoint => {
      const [expected, actual] = await Promise.all([browser.evaluate(auditExpression), native.evaluate(auditExpression)]);
      const mismatch = difference(expected, actual);
      if (mismatch) throw new Error('Parity diverged at ' + checkpoint + ': ' + mismatch);
      return expected;
    };
    await compare('initial grid');
    await Promise.all([browser.evaluate('__bntArcade.startRace()'), native.evaluate('__bntArcade.startRace()')]);
    for (let i = 0; i < 480; i++) {
      const s = await browser.evaluate(stateExpression);
      const curvature = Math.max(Math.abs(s.curve), Math.abs(s.nextCurve));
      const speed = curvature > .003 ? 19 : 30;
      const control = {
        steer: bounded(s.curve * s.speed * .65 - s.angle * 2.5 - s.offset * .075, -1, 1),
        throttle: bounded((speed - s.speed) * .3, 0, 1),
        brake: bounded((s.speed - speed) * .14, 0, .45), sequence: i + 1,
      };
      const tick = '__proofAdvance(15,' + JSON.stringify(control) + ')';
      await Promise.all([browser.evaluate(tick), native.evaluate(tick)]);
      if (i % 4 === 3 || s.phase === 'results') {
        const result = await compare('frame ' + (i + 1) * 15);
        if (result.state === 'results' && result.result) {
          if (!result.contacts || !result.result.placings.some(p => p.id === 'P' && p.status !== 'Retired')) {
            throw new Error('Parity run requires a player finish and field contact.');
          }
          console.log('Browser / Node parity passed.', JSON.stringify({
            time: result.time, contacts: result.contacts, maxDrift, outcome: result.result,
          }));
          return;
        }
      }
    }
    throw new Error('Parity run did not reach results.');
  } finally {
    native.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
