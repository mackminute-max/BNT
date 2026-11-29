// Low-poly models for the look pass, in the For the King manner: chunky faceted
// forms, big hands and boots, simple heads. Built from tapered slabs whose corners
// are nudged a little so nothing looks machine-perfect. Facing is +z.
import * as T from 'three';

const hash = (x, y, z, k) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.3) * 43758.5453; return n - Math.floor(n) - 0.5; };
// nudge each corner by an amount keyed to its position, so shared corners stay shared
export function facet(geo, amt = 0.08) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const sz = new T.Vector3(); g.boundingBox.getSize(sz);
  const k = Math.max(0.004, Math.min(sz.x, sz.y, sz.z)) * amt;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const rx = Math.round(x * 1e3), ry = Math.round(y * 1e3), rz = Math.round(z * 1e3);
    p.setXYZ(i, x + hash(rx, ry, rz, 1) * k, y + hash(rx, ry, rz, 2) * k, z + hash(rx, ry, rz, 3) * k);
  }
  g.computeVertexNormals();
  return g;
}
// a box that tapers: bottom (wB x dB) at y=0, top (wT x dT) at y=h, top shifted by oz
export function slab(wB, dB, wT, dT, h, oz = 0) {
  const g = new T.BoxGeometry(1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    p.setXYZ(i, p.getX(i) * (top ? wT : wB), top ? h : 0, p.getZ(i) * (top ? dT : dB) + (top ? oz : 0));
  }
  g.computeVertexNormals();
  return g;
}
const down = (g) => g.rotateX(Math.PI); // hang a slab downward from its origin

export function makeModels(M) {
  const mesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; return m; };
  const SKINS = ['#e9c29c', '#c8936a', '#a86e48', '#7a4a2e', '#563222'];
  const HAIR = ['#24160f', '#3a2416', '#5a3a1e', '#1a1210', '#7a5a34', '#b0a090'];

  // A driver in the house colours: cream tunic and kilt, the house colour on the sash
  // and hem, strapped leather and brass, as in the Sundaran driver sheet.
  function driver(P, S) {
    const g = new T.Group();
    const skin = M(SKINS[Math.floor(Math.random() * SKINS.length)]), hair = M(HAIR[Math.floor(Math.random() * HAIR.length)]);
    const cream = M('#e6d8b2'), leather = M('#5a341c'), leather2 = M('#7a4a26'), brass = M('#d0a040'), team = M(P), dark = M('#1a1210');
    for (const sx of [-1, 1]) {
      g.add(mesh(facet(slab(0.21, 0.32, 0.18, 0.24, 0.5)), leather, sx * 0.13, 0, 0.03));
      g.add(mesh(slab(0.22, 0.26, 0.22, 0.26, 0.08), leather2, sx * 0.13, 0.43, 0.01));
      g.add(mesh(slab(0.215, 0.31, 0.205, 0.29, 0.05), leather2, sx * 0.13, 0.16, 0.03));
      g.add(mesh(facet(slab(0.13, 0.15, 0.15, 0.16, 0.24)), skin, sx * 0.13, 0.5, 0.01));
    }
    g.add(mesh(facet(new T.CylinderGeometry(0.27, 0.36, 0.42, 8), 0.05), cream, 0, 0.91, 0));
    g.add(mesh(new T.CylinderGeometry(0.364, 0.372, 0.06, 8), team, 0, 0.72, 0));
    g.add(mesh(slab(0.15, 0.04, 0.13, 0.04, 0.5), team, 0.05, 0.64, 0.33, -0.08));
    g.add(mesh(slab(0.15, 0.045, 0.15, 0.045, 0.05), brass, 0.05, 0.61, 0.335, -0.08));
    g.add(mesh(new T.CylinderGeometry(0.29, 0.3, 0.11, 8), leather, 0, 1.12, 0));
    g.add(mesh(new T.TorusGeometry(0.075, 0.022, 4, 8), brass, 0.02, 1.12, 0.3));
    // torso, broad at the shoulders
    g.add(mesh(facet(slab(0.5, 0.3, 0.66, 0.34, 0.52), 0.05), cream, 0, 1.14, 0));
    g.add(mesh(facet(slab(0.42, 0.06, 0.54, 0.06, 0.36), 0.04), leather, 0, 1.16, 0.15));
    g.add(mesh(slab(0.44, 0.065, 0.5, 0.065, 0.04), leather2, 0, 1.3, 0.155));
    g.add(mesh(slab(0.4, 0.065, 0.48, 0.065, 0.04), leather2, 0, 1.4, 0.155));
    g.add(mesh(new T.BoxGeometry(0.17, 0.8, 0.38), team, 0.02, 1.42, 0, 0, 0, 0.62));
    for (const sx of [-1, 1]) g.add(mesh(new T.CylinderGeometry(0.075, 0.075, 0.035, 6), brass, sx * 0.25, 1.6, 0.15, Math.PI / 2));
    // head
    g.add(mesh(new T.CylinderGeometry(0.085, 0.1, 0.14, 6), skin, 0, 1.71, 0));
    const head = new T.Group(); head.position.set(0, 1.74, 0.01); g.add(head);
    head.add(mesh(facet(slab(0.2, 0.22, 0.27, 0.27, 0.34), 0.07), skin));
    head.add(mesh(slab(0.06, 0.06, 0.035, 0.02, 0.09), skin, 0, 0.1, 0.13, -0.2));
    for (const sx of [-1, 1]) head.add(mesh(new T.BoxGeometry(0.055, 0.035, 0.02), dark, sx * 0.065, 0.19, 0.136));
    head.add(mesh(new T.BoxGeometry(0.22, 0.035, 0.03), hair, 0, 0.225, 0.13, 0.15));
    head.add(mesh(new T.BoxGeometry(0.02, 0.05, 0.02), brass, 0.145, 0.1, 0));
    // dark curls and a tied tail
    head.add(mesh(facet(slab(0.29, 0.29, 0.25, 0.25, 0.1), 0.1), hair, 0, 0.3, -0.01));
    head.add(mesh(facet(slab(0.29, 0.09, 0.27, 0.11, 0.24), 0.1), hair, 0, 0.12, -0.12));
    for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI - Math.PI / 2; head.add(mesh(new T.IcosahedronGeometry(0.075, 0), hair, Math.sin(a) * 0.14, 0.31 + Math.random() * 0.03, -0.02 + Math.cos(a) * 0.1, Math.random(), Math.random())); }
    for (const sx of [-1, 1]) head.add(mesh(new T.IcosahedronGeometry(0.06, 0), hair, sx * 0.145, 0.2, -0.04));
    head.add(mesh(down(slab(0.09, 0.08, 0.05, 0.05, 0.32)), hair, 0, 0.24, -0.17, 0.35));
    // arms reaching forward to the reins: big hands, leather bracers
    for (const sx of [-1, 1]) {
      const sh = new T.Group(); sh.position.set(sx * 0.33, 1.6, 0.02); sh.rotation.set(-0.95, 0, sx * 0.12); g.add(sh);
      sh.add(mesh(facet(down(slab(0.15, 0.15, 0.12, 0.12, 0.3)), 0.06), skin));
      const el = new T.Group(); el.position.y = -0.3; el.rotation.x = -0.55; sh.add(el);
      el.add(mesh(down(slab(0.13, 0.13, 0.12, 0.12, 0.26)), skin));
      el.add(mesh(facet(down(slab(0.15, 0.15, 0.14, 0.14, 0.17)), 0.06), leather, 0, -0.06));
      el.add(mesh(facet(new T.BoxGeometry(0.14, 0.14, 0.15), 0.1), skin, 0, -0.33));
    }
    // the sash's tail streams behind (rotated by the race loop)
    const tail = new T.Group(); tail.position.set(-0.12, 1.1, -0.3); g.add(tail);
    tail.add(mesh(down(slab(0.15, 0.03, 0.13, 0.03, 0.55)), team));
    tail.add(mesh(new T.BoxGeometry(0.14, 0.05, 0.035), brass, 0, -0.56));
    return { group: g, cape: tail };
  }

  // A two-wheeled war car: painted breastwork with a brass rail, chunky spoked wheels.
  function chariot(P, S, lean) {
    const wood = M('#6b4526'), woodD = M('#40281a'), metal = M('#8e939b'), brass = M('#d0a040'), team = M(P), trim = M(S), cream = M('#e6d8b2');
    lean.add(mesh(facet(new T.BoxGeometry(1.95, 0.18, 1.5), 0.04), wood, 0, 0.78, 0));
    const shell = new T.Mesh(new T.CylinderGeometry(1, 1, 1.0, 7, 1, true, -Math.PI / 2, Math.PI), M(P).clone());
    shell.material.side = T.DoubleSide; shell.scale.set(1, 1, 0.78); shell.position.set(0, 1.37, 0.05); shell.castShadow = true; lean.add(shell);
    const band = mesh(new T.CylinderGeometry(1.03, 1.05, 0.2, 7, 1, true, -Math.PI / 2, Math.PI), woodD, 0, 0.95, 0.05); band.scale.set(1, 1, 0.8); band.material = band.material.clone(); band.material.side = T.DoubleSide; lean.add(band);
    const stripe = mesh(new T.CylinderGeometry(1.015, 1.015, 0.12, 7, 1, true, -Math.PI / 2, Math.PI), cream, 0, 1.6, 0.05); stripe.scale.set(1, 1, 0.79); stripe.material = stripe.material.clone(); stripe.material.side = T.DoubleSide; lean.add(stripe);
    const rail = mesh(new T.TorusGeometry(1.0, 0.08, 4, 7, Math.PI), brass, 0, 1.9, 0.05, -Math.PI / 2, 0, -Math.PI); rail.scale.set(1, 0.78, 1); lean.add(rail);
    lean.add(mesh(new T.CylinderGeometry(0.3, 0.3, 0.06, 6), trim, 0, 1.33, 0.83, Math.PI / 2));
    lean.add(mesh(new T.CylinderGeometry(0.17, 0.17, 0.08, 6), brass, 0, 1.33, 0.85, Math.PI / 2));
    const wheels = [];
    for (const sx of [-1, 1]) {
      const w = new T.Group(); w.position.set(sx * 1.14, 0.8, -0.05);
      w.add(mesh(new T.TorusGeometry(0.72, 0.1, 4, 10), woodD, 0, 0, 0, 0, Math.PI / 2));
      w.add(mesh(new T.TorusGeometry(0.8, 0.05, 3, 10), metal, 0, 0, 0, 0, Math.PI / 2));
      for (let k = 0; k < 4; k++) w.add(mesh(new T.BoxGeometry(0.07, 1.44, 0.09), wood, sx * 0.02, 0, 0, k * Math.PI / 4));
      w.add(mesh(new T.CylinderGeometry(0.17, 0.2, 0.38, 8), trim, sx * 0.14, 0, 0, 0, 0, Math.PI / 2));
      w.add(mesh(new T.CylinderGeometry(0.08, 0.08, 0.1, 6), brass, sx * 0.35, 0, 0, 0, 0, Math.PI / 2));
      w.add(mesh(new T.ConeGeometry(0.11, 0.7, 4), metal, sx * 0.62, 0, 0, 0, 0, -sx * Math.PI / 2));
      lean.add(w); wheels.push(w);
    }
    lean.add(mesh(new T.BoxGeometry(2.4, 0.12, 0.12), woodD, 0, 0.8, -0.05));
    lean.add(mesh(facet(new T.BoxGeometry(0.16, 0.16, 3.7), 0.05), wood, 0, 1.05, 2.4, -0.1));
    lean.add(mesh(facet(new T.BoxGeometry(2.0, 0.16, 0.16), 0.05), wood, 0, 1.4, 4.15));
    for (const sx of [-1, 1]) lean.add(mesh(new T.ConeGeometry(0.1, 0.2, 5), brass, sx * 1.03, 1.4, 4.15, 0, 0, -sx * Math.PI / 2));
    return wheels;
  }

  // A heavy-shouldered horse with an arched neck, mane and tail, and a blanket in the
  // house colours. Same parts as the other beasts so the race loop animates it alike.
  function horse(coat, P, S, big = 1) {
    const g = new T.Group();
    const c = M(coat), dark = M(new T.Color(coat).multiplyScalar(0.45).getStyle()), mane = M('#1c140e'), hoof = M('#2a2018'), team = M(P), trim = M(S), eye = M('#0c0806');
    const body = new T.Group(); g.add(body); body.scale.setScalar(big);
    body.add(mesh(facet(new T.CylinderGeometry(0.4, 0.42, 1.35, 7).rotateX(Math.PI / 2).scale(0.92, 1.1, 1), 0.06), c));
    body.add(mesh(facet(new T.DodecahedronGeometry(0.46).scale(0.92, 1.05, 0.9), 0.06), c, 0, 0.04, 0.68));
    body.add(mesh(facet(new T.DodecahedronGeometry(0.48).scale(0.95, 1, 0.95), 0.06), c, 0, 0.1, -0.7));
    // neck, mane, head
    const neck = new T.Group(); neck.position.set(0, 0.18, 0.86); neck.rotation.x = 0.6; body.add(neck);
    neck.add(mesh(facet(slab(0.4, 0.56, 0.27, 0.36, 0.86), 0.06), c));
    neck.add(mesh(facet(slab(0.12, 0.16, 0.1, 0.14, 0.95), 0.12), mane, 0, 0.02, -0.25, -0.04));
    const head = new T.Group(); head.position.set(0, 0.9, 1.34); head.scale.setScalar(1.25); body.add(head);
    head.add(mesh(facet(slab(0.3, 0.34, 0.19, 0.22, 0.66).rotateX(1.9), 0.06), c, 0, 0.06, -0.05));
    head.add(mesh(new T.BoxGeometry(0.2, 0.12, 0.12), dark, 0, -0.16, 0.56));
    for (const sx of [-1, 1]) {
      head.add(mesh(new T.ConeGeometry(0.06, 0.2, 4), c, sx * 0.09, 0.24, -0.02, -0.2, 0, sx * -0.2));
      head.add(mesh(new T.BoxGeometry(0.03, 0.06, 0.08), eye, sx * 0.155, 0.08, 0.14));
      head.add(mesh(new T.BoxGeometry(0.025, 0.04, 0.5), mane, sx * 0.155, -0.02, 0.28, -0.35));
    }
    head.add(mesh(new T.BoxGeometry(0.14, 0.12, 0.14), mane, 0, 0.18, 0.06, 0.3));
    head.add(mesh(facet(slab(0.07, 0.2, 0.05, 0.26, 0.24), 0.1), trim, 0, 0.26, -0.04, -0.25));
    // tail
    const tail = new T.Group(); tail.position.set(0, 0.32, -1.12); tail.rotation.x = -0.55; body.add(tail);
    tail.add(mesh(facet(down(slab(0.16, 0.14, 0.07, 0.06, 0.85)), 0.12), mane));
    // tack: blanket in the house colours, collar in the trim
    body.add(mesh(facet(slab(0.98, 0.96, 0.9, 0.86, 0.12), 0.04), team, 0, 0.34, -0.05));
    body.add(mesh(slab(1.0, 0.98, 0.99, 0.97, 0.07), trim, 0, 0.3, -0.05));
    body.add(mesh(new T.BoxGeometry(0.9, 0.1, 0.1), trim, 0, 0.02, 1.08, 0, 0, 0));
    for (const sx of [-1, 1]) body.add(mesh(new T.BoxGeometry(0.05, 0.1, 1.1), trim, sx * 0.44, 0.02, 0.55));
    const legs = [];
    for (const [lx, lz, hind] of [[-0.21, 0.7, 0], [0.21, 0.7, 0], [-0.21, -0.72, 1], [0.21, -0.72, 1]]) {
      const pivot = new T.Group(); pivot.position.set(lx, -0.18, lz);
      pivot.add(mesh(facet(down(slab(hind ? 0.26 : 0.22, hind ? 0.4 : 0.3, 0.13, 0.16, 0.58)), 0.06), c, 0, 0, hind ? -0.04 : 0));
      pivot.add(mesh(down(slab(0.12, 0.13, 0.11, 0.12, 0.46)), c, 0, -0.56, hind ? -0.06 : 0));
      pivot.add(mesh(down(slab(0.15, 0.17, 0.12, 0.14, 0.08)), dark, 0, -1.0, hind ? -0.06 : 0));
      pivot.add(mesh(facet(down(slab(0.15, 0.19, 0.17, 0.22, 0.13)), 0.05), hoof, 0, -1.07, (hind ? -0.06 : 0) + 0.02));
      body.add(pivot); legs.push(pivot);
    }
    body.position.y = 1.38 * big;
    return { group: g, body, legs, head, baseY: body.position.y };
  }
  return { driver, chariot, horse };
}
