// Runs the race viewer embedded in the Stage 4 build inside Node, as the race authority.
// The hook strings are minified names from that exact build. A new build changes them,
// and replace() fails loudly when it does.
import { setTimeout as delay } from 'node:timers/promises';
import { nodeViewer } from '../node-viewer.mjs';
import { parityBoot } from '../bridge.mjs';

const neutral = { steer: 0, throttle: 0, brake: 0, sequence: 0 };

export async function openStage4Viewer(source, { token, presentation, call, manual = false }) {
  let viewer = source;
  function replace(before, after) {
    if (viewer.split(before).length !== 2) throw new Error('Unexpected viewer hook: ' + before);
    viewer = viewer.replace(before, () => after);
  }
  replace('<!-- CAREER TOKEN -->', '<script>globalThis.__BNT_CAREER_TOKEN__=' + JSON.stringify(token)
    + ';globalThis.__BNT_CAREER_PRESENTATION__=' + JSON.stringify(presentation ?? null).replace(/</g, '\\u003c')
    + ';globalThis.__proofControl=' + JSON.stringify(neutral) + ';' + (manual ? parityBoot : '') + '</script>');
  replace('if(zq=r,Vd++,M2(h),Nw()',
    'if(globalThis.__proofPaused){zq=r;requestAnimationFrame(Kq);return}if(zq=r,Vd++,M2(h),Object.assign(pn,globalThis.__proofControl),'
    + '(pn.ability=ln==="race"&&__proofControl.abilityPress>(globalThis.__proofAbilitySeen||0)),Nw()');
  replace('M.lastSteer=y.steer,dq(M,y,Tn)', 'M.lastSteer=y.steer,dq(M,y,Tn),'
    + '(M.player&&(globalThis.__proofWall=Math.max(globalThis.__proofWall||0,M.wallHit),'
    + 'globalThis.__proofAck=__proofControl.sequence,'
    + 'pn.ability&&(globalThis.__proofAbilitySeen=__proofControl.abilityPress,pn.ability=false)))');
  replace('K=C.closed?k:k+B,', 'K=C.closed?k:k+B,__proofHook=(globalThis.__proofPath=C),');
  replace('get racers(){return we}', 'get racers(){return we},get raceTime(){return he},get totalLaps(){return Vi},'
    + 'get poseTime(){return zq-(ln==="race"?cd*1000:0)}');
  replace('NB().catch(e=>{', 'NB().catch(e=>{globalThis.__proofInitError=String(e.stack||e);');
  replace('let e=new vf,t=await e.call("read")', 'let e={call:__proofCareerCall},t=await e.call("read")');
  replace('new rV({canvas:We,antialias:!1,powerPreference:"high-performance"})', 'globalThis.__proofRenderer()');

  const race = nodeViewer(viewer, manual, { __proofCareerCall: call, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }) });
  const readyBy = Date.now() + 30000;
  try {
    while (true) {
      const boot = await race.evaluate('({ready:!!globalThis.__bntArcade&&!!globalThis.__proofPath,error:globalThis.__proofInitError})');
      if (boot.error) throw new Error(boot.error);
      if (boot.ready) return race;
      if (Date.now() >= readyBy) throw new Error('Arcade viewer did not initialize.');
      await delay(100);
    }
  } catch (error) {
    race.close();
    throw error;
  }
}
