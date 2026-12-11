// Parity page (scripts/godot/parity.mjs builds it): the browser race view, driven step by step
// from a fixture script, reporting checkpoints for comparison with the headless engine.
import {startArcade} from './race.js';
import {raceOptions} from './headless.js';
import {runScript,viewEngine} from './race-script.js';
globalThis.__bntParity = async (fx) => {
  const { opts } = raceOptions(fx.config, fx.seed);
  const h = startArcade({ ...opts, seed: fx.seed, follow: fx.config.follow, clock: 'manual', continueLabel: 'Done', savedLabel: 'Parity check: nothing saved.', onFinish: async () => ({ ok: true }), onLeave: () => {} });
  globalThis.__bntArcade = h;
  await new Promise((ok) => requestAnimationFrame(() => ok()));
  h.startRace();
  // let the view draw now and then, so its per-frame code runs between the rules steps
  return runScript(viewEngine(h), fx, { yieldEvery: fx.yieldEvery ?? 90, onYield: () => new Promise((ok) => requestAnimationFrame(() => ok())) });
};
