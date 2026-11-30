// The three chariots from Mack's Northreach turnarounds (2026-11-29):
//   basic  - a stave-built tub with iron bands and a bent-wood rail hoop
//   speed  - a light bent-wood frame with a striped hide sling, tall thin wheels
//   combat - the tub armoured in riveted iron plates, heavy studded wheels, hub blades
// The stable's colour goes on the staves (basic, combat) or the sling (speed), the trim
// colour on bands and hems. The car faces +z; the floor is at y = 0.86 where the driver
// stands, the axle at y = 0.8, and the pole runs forward to the yoke at z = 4.15.
import * as T from 'three';
import {makeKit,lathe,blob,horn,shade,mix} from './paint.js';

export const CHARIOT_IDS = ['basic', 'speed', 'combat'];
export const CHARIOT_LABELS = { basic: 'Basic', speed: 'Speed', combat: 'Combat' };

const WOOD = '#9a5a2a', WOOD_D = '#5a321a', IRON = '#6e6a68', IRON_D = '#3e3a3a', BRASS = '#c89a48';
let sling = null;

export function makeChariot(kind, P, S, lean, VC) {
  kind = CHARIOT_IDS.includes(kind) ? kind : 'basic';
  const K = makeKit(), R = 0.95, ZS = 0.8, floorY = 0.8;
  const front = kind === 'speed' ? 1.75 : 1.85, back = kind === 'speed' ? 1.35 : 1.45;
  // floor of planks
  for (let i = -3; i <= 3; i++) K.add(new T.BoxGeometry(0.27, 0.1, 1.5 - Math.abs(i) * 0.06), i % 2 ? WOOD : shade(WOOD, 0.9), { at: [i * 0.28, floorY, 0.02 + (i % 2) * 0.01], jit: 0.06 });
  // wall height along the tub: high at the front, falling to the back
  const top = (z) => back + (front - back) * Math.min(1, Math.max(0, (z + 0.6) / (R * ZS + 0.6)));
  const tub = kind !== 'speed';
  if (tub) {
    // staves round the front arc, then straight side panels running back
    const staveCol = (i) => mix(i % 2 ? P : shade(P, 0.85), WOOD, kind === 'combat' ? 0.2 : 0.3);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i + 0.5) * Math.PI / n, x = Math.sin(a) * R, z = Math.cos(a) * R * ZS, h = top(z) - floorY;
      K.add(new T.BoxGeometry(R * Math.PI / n * 1.08, h, 0.07), staveCol(i), { at: [x, floorY + h / 2, z], rot: [0, a + (Math.abs(a) > 1.2 ? 0 : 0), 0], facet: 0.02, jit: 0.07 });
    }
    for (const sx of [-1, 1]) for (let j = 0; j < 3; j++) {
      const z = -0.1 - j * 0.2, h = top(z) - floorY;
      K.add(new T.BoxGeometry(0.07, h, 0.2), staveCol(j + (sx > 0 ? 1 : 0)), { at: [sx * R, floorY + h / 2, z], jit: 0.07 });
    }
    // iron bands (trim-coloured on the basic car)
    const bands = kind === 'combat' ? [0.3, 0.62] : [0.18, 0.55, 0.85];
    for (const b of bands) {
      const y = floorY + (back - floorY) * b;
      K.add(new T.TorusGeometry(R + 0.045, 0.035, 3, 16, Math.PI)
        .rotateX(Math.PI / 2), kind === 'basic' && b > 0.5 ? S : IRON, { at: [0, y, 0], scale: [1, 1, ZS + 0.02] });
      for (const sx of [-1, 1]) K.add(new T.BoxGeometry(0.03, 0.07, 0.62), kind === 'basic' && b > 0.5 ? S : IRON, { at: [sx * (R + 0.045), y, -0.31] });
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i + 0.5) * Math.PI / 9; K.add(blob(0.025, 0.025, 0.025, 0), IRON_D, { at: [Math.sin(a) * (R + 0.08), y, Math.cos(a) * (R + 0.08) * ZS] }); }
    }
  }
  if (kind === 'combat') {
    // riveted plates over the front and sides
    const plates = 5;
    for (let i = 0; i < plates; i++) {
      const a = -Math.PI / 2 + (i + 0.5) * Math.PI / plates, x = Math.sin(a) * (R + 0.07), z = Math.cos(a) * (R + 0.07) * ZS, h = (top(z) - floorY) * 0.78;
      K.add(new T.BoxGeometry(R * Math.PI / plates * 0.86, h, 0.05), i % 2 ? IRON : shade(IRON, 1.12), { at: [x, floorY + 0.06 + h / 2, z], rot: [0.06, a, 0], facet: 0.05, jit: 0.08 });
      for (const ry of [0.12, 0.88]) for (const rx of [-0.32, 0.32]) K.add(blob(0.03, 0.03, 0.03, 0), IRON_D, { at: [x + Math.cos(a) * rx * 0.5, floorY + 0.06 + h * ry, z - Math.sin(a) * rx * 0.5 + Math.cos(a) * 0.02] });
    }
    for (const sx of [-1, 1]) {
      K.add(new T.BoxGeometry(0.05, 0.6, 0.55), IRON, { at: [sx * (R + 0.07), floorY + 0.36, -0.3], facet: 0.04 });
      // a hooked blade on each side of the breastwork
      K.add(horn([[0, 0, 0], [sx * 0.2, 0.05, 0.12], [sx * 0.34, 0.12, 0.05]], 0.05, 0.01, 3), '#b8bcc2', { at: [sx * (R + 0.1), floorY + 0.5, 0.35] });
    }
    // trim-coloured boss on the breastwork
    K.add(lathe([[0.2, 0], [0.18, 0.06], [0.08, 0.1], [0.001, 0.11]], 8).rotateX(Math.PI / 2), S, { at: [0, floorY + 0.55, R * ZS + 0.1] });
  }
  // the rail hoop: a bent-wood tube round the top, down the back corners
  const rail = [];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 10; const z = Math.cos(a) * R * ZS; rail.push([Math.sin(a) * R, top(z) + 0.06, z]); }
  const railPts = [[-R, floorY + 0.1, -0.62], [-R, back + 0.06, -0.62], [-R, back + 0.06, -0.3], ...rail, [R, back + 0.06, -0.3], [R, back + 0.06, -0.62], [R, floorY + 0.1, -0.62]];
  K.add(horn(railPts, 0.055, 0.055, 6), kind === 'combat' ? shade(S, 0.9) : WOOD, { grad: 0.1 });
  if (kind === 'speed') {
    // light frame: a second, lower hoop and diagonal braces to the floor
    const low = rail.map(([x, y, z]) => [x * 1.0, floorY + (y - floorY) * 0.45, z]);
    K.add(horn(low, 0.04, 0.04, 5), WOOD, {});
    for (const sx of [-1, 1]) for (const z of [0.55, -0.3]) K.add(horn([[sx * R, floorY + 0.05, z], [sx * R * 0.98, top(z) * 0.6 + 0.3, z + 0.15], [sx * R * 0.96, top(z), z + 0.3]], 0.035, 0.03, 4), WOOD_D, {});
    for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6; K.add(horn([[Math.sin(a) * R * 0.95, floorY + 0.05, Math.cos(a) * R * ZS * 0.95], [Math.sin(a) * R, front, Math.cos(a) * R * ZS]], 0.03, 0.03, 4), WOOD_D, {}); }
  }
  // the pole and yoke (unchanged layout so the beasts still line up)
  K.add(horn([[0, floorY - 0.02, 0.6], [0, 0.95, 1.6], [0, 1.25, 3.0], [0, 1.4, 4.15]], 0.085, 0.07, 6), WOOD, {});
  if (kind !== 'speed') for (const z of [1.3, 2.6]) K.add(new T.TorusGeometry(0.1, 0.025, 3, 8).rotateY(Math.PI / 2).rotateZ(Math.PI / 2), kind === 'basic' ? IRON : S, { at: [0, z < 2 ? 0.92 : 1.18, z], rot: [-0.2, 0, 0] });
  K.add(new T.BoxGeometry(2.0, 0.14, 0.16), WOOD_D, { at: [0, 1.4, 4.15], facet: 0.05 });
  for (const sx of [-1, 1]) { K.add(new T.ConeGeometry(0.09, 0.2, 5), BRASS, { at: [sx * 1.04, 1.4, 4.15], rot: [0, 0, -sx * Math.PI / 2] }); K.add(new T.TorusGeometry(0.08, 0.02, 3, 8), IRON, { at: [sx * 0.5, 1.5, 4.15] }); }
  // axle beam
  K.add(new T.BoxGeometry(2.3, 0.12, 0.12), WOOD_D, { at: [0, 0.8, -0.05] });
  lean.add(K.build(VC));
  if (kind === 'speed') {
    // the hide sling: striped in the stable's colours, slung between the rails
    if (!sling) { sling = VC.clone(); sling.side = T.DoubleSide; }
    const SK = makeKit(), g = new T.CylinderGeometry(R * 0.9, R * 0.62, front - floorY - 0.25, 14, 3, true, -Math.PI / 2, Math.PI);
    SK.add(g, P, { at: [0, floorY + 0.1 + (front - floorY - 0.25) / 2, 0.05], scale: [1, 1, ZS], grad: 0.25, paint: (c, x, y, z) => { if (Math.sin(Math.atan2(x, z) * 5 + y * 6) > 0.25) c.set(S); } });
    const m = SK.build(sling); lean.add(m);
  }
  // wheels
  const wheels = [], spokes = kind === 'speed' ? 12 : kind === 'combat' ? 8 : 10, wr = kind === 'speed' ? 0.84 : 0.8, ft = kind === 'combat' ? 0.12 : kind === 'speed' ? 0.06 : 0.09;
  for (const sx of [-1, 1]) {
    const wg = new T.Group(); wg.position.set(sx * 1.14, 0.8, -0.05);
    const WK = makeKit();
    WK.add(new T.TorusGeometry(wr - 0.08, ft, 4, 18).rotateY(Math.PI / 2), WOOD, { jit: 0.08 });
    WK.add(new T.TorusGeometry(wr, kind === 'combat' ? 0.07 : 0.045, 4, 18).rotateY(Math.PI / 2), IRON, {});
    for (let k = 0; k < spokes; k++) WK.add(new T.BoxGeometry(kind === 'combat' ? 0.09 : 0.05, wr - 0.1, kind === 'combat' ? 0.1 : 0.06).translate(0, (wr - 0.1) / 2, 0).rotateX(k * Math.PI * 2 / spokes), k % 2 ? WOOD : shade(WOOD, 0.88), {});
    WK.add(new T.CylinderGeometry(0.17, 0.2, 0.36, 10).rotateZ(Math.PI / 2), kind === 'basic' ? S : IRON, { at: [sx * 0.05, 0, 0] });
    WK.add(new T.CylinderGeometry(0.09, 0.09, 0.1, 8).rotateZ(Math.PI / 2), BRASS, { at: [sx * 0.26, 0, 0] });
    if (kind === 'combat') {
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; WK.add(blob(0.035, 0.035, 0.035, 0), IRON_D, { at: [sx * 0.07, Math.sin(a) * wr, Math.cos(a) * wr] }); }
      WK.add(new T.ConeGeometry(0.12, 0.75, 5).rotateZ(-sx * Math.PI / 2), '#b8bcc2', { at: [sx * 0.66, 0, 0] });
    } else WK.add(new T.ConeGeometry(0.09, kind === 'speed' ? 0.3 : 0.5, 4).rotateZ(-sx * Math.PI / 2), IRON, { at: [sx * (kind === 'speed' ? 0.42 : 0.55), 0, 0] });
    wg.add(WK.build(VC)); lean.add(wg); wheels.push(wg);
  }
  lean.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return wheels;
}
