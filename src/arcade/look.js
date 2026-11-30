// The race's look: three style frames for the art-direction pass. Each one is the same
// scene and the same models with a different treatment: how many shading bands the
// toon materials use, the lights, the sky and haze, and a full-screen pass that inks
// outlines from the depth buffer, grades the colour, darkens the corners and softens
// the top and bottom of the frame (a light tilt-shift, as in For the King).
import * as T from 'three';

export const LOOKS = {
  storybook: {
    name: 'A · Storybook',
    ramp: [0.42, 0.52, 0.62, 0.72, 0.8, 0.87, 0.93, 1], // soft, almost smooth
    hemi: ['#ffe2d2', '#6a4a62', 1.75], sun: ['#ffd6a8', 2.5], sunDir: [-0.5, 0.75, 0.42], rim: null,
    sky: { mix: 0.5, cols: ['#7c74c4', '#e4a2b6', '#ffd0a2'] }, fog: { col: '#e6b2ae', mix: 0.45, near: 0.75, far: 0.85 },
    post: { outline: 0, width: 1, sat: 1.04, contrast: 0.96, bright: 1.03, lift: '#3a1c40', liftAmt: 0.05, gain: '#fff0e2', vignette: 0.28, tilt: 1 },
    blob: 0.22,
  },
  saturday: {
    name: 'B · Saturday Morning',
    ramp: [0.5, 0.78, 1], // three flat bands, cel style
    hemi: ['#dcefff', '#6b5032', 1.45], sun: ['#fff4dc', 2.9], sunDir: [-0.45, 0.82, 0.35], rim: null,
    sky: { mix: 0.55, cols: ['#2a72dc', '#6cb8ff', '#d6f0ff'] }, fog: { col: '#cfe6ff', mix: 0.3, near: 1.2, far: 1.15 },
    post: { outline: 0.88, width: 1.6, inner: 0.7, sat: 1.28, contrast: 1.08, bright: 1.02, lift: '#101830', liftAmt: 0.0, gain: '#ffffff', vignette: 0.14, tilt: 0.35 },
    blob: 0.18,
  },
  deco: {
    name: 'C · Dark Deco',
    ramp: [0.3, 1], // hard light and shadow
    hemi: ['#4a5c94', '#24161c', 1.05], sun: ['#ffb27a', 2.9], sunDir: [-0.7, 0.55, 0.5], rim: ['#86b0ff', 1.7],
    sky: { mix: 0.78, cols: ['#140f2a', '#6e2238', '#e86a3a'] }, fog: { col: '#5e2a3c', mix: 0.55, near: 0.7, far: 0.8 },
    post: { outline: 1, width: 1.4, inner: 0.15, sat: 1.08, contrast: 1.22, bright: 0.96, lift: '#0a0c24', liftAmt: 0.06, gain: '#ffe6cc', vignette: 0.5, tilt: 0.5 },
    blob: 0.3,
  },
};
export const LOOK_IDS = Object.keys(LOOKS);

// Time of day, layered over whichever look is active. Each one sets the sun's angle,
// tints and scales the lights, recolours the sky and haze and nudges the grade. Night
// stays readable: a strong blue moon and a lifted ambient rather than true darkness.
export const TIMES = {
  day: { name: 'Midday' },
  dawn: {
    name: 'Dawn', sunDir: [0.75, 0.32, -0.35], sun: ['#ffc49a', 0.85], hemi: ['#ffd8e4', '#4a3a5a', 0.9],
    sky: { mix: 0.75, cols: ['#5a6fb4', '#f0a6b4', '#ffd2a0'] }, fog: { col: '#e8b8b8', mix: 0.55 }, grade: { gain: '#ffe8e0', sat: 0.95, bright: 1 },
  },
  dusk: {
    // Mack 2026-11-29: the same warm hue, toned down (softer sky and haze, a paler sun, a lighter grade)
    name: 'Dusk', sunDir: [-0.8, 0.3, 0.3], sun: ['#ffb684', 1.05], hemi: ['#ffcfb0', '#3e3044', 0.92],
    sky: { mix: 0.6, cols: ['#46508a', '#d08890', '#ffc082'] }, fog: { col: '#d29a88', mix: 0.42 }, grade: { gain: '#ffeadc', sat: 1.0, bright: 0.99 },
  },
  night: {
    name: 'Night', sunDir: [0.35, 0.7, -0.4], sun: ['#9ab8ff', 0.5], hemi: ['#5a74b8', '#1a1830', 0.75],
    sky: { mix: 0.92, cols: ['#060a1e', '#14204a', '#2c3a6a'] }, fog: { col: '#1c2648', mix: 0.75, far: 0.7 }, grade: { gain: '#c8d8ff', sat: 0.82, bright: 1.08 },
  },
};
export const TIME_IDS = Object.keys(TIMES);
// under the mountain (Mack 2026-11-29): always night lighting, with a rock-dark roof in place
// of the night sky; the lava and torches supply the warm light
TIMES.cavern = { ...TIMES.night, name: 'Night', sky: { mix: 1, cols: ['#050406', '#0e0c14', '#1c1820'] }, fog: { col: '#14121c', mix: 0.85, far: 0.6 } };
export const pickTime = (want, seed = Math.random()) => TIMES[want] ? want : TIME_IDS[Math.floor(seed * TIME_IDS.length) % TIME_IDS.length];

// A small band texture for the toon materials. Every material shares it, so a
// change of look only rewrites its pixels.
export function makeRamp() {
  const data = new Uint8Array(16 * 4);
  const tex = new T.DataTexture(data, 16, 1, T.RGBAFormat);
  tex.minFilter = tex.magFilter = T.NearestFilter; tex.generateMipmaps = false;
  tex.set = (bands) => {
    for (let i = 0; i < 16; i++) {
      const v = Math.round(bands[Math.min(bands.length - 1, Math.floor((i / 16) * bands.length))] * 255);
      data.set([v, v, v, 255], i * 4);
    }
    tex.needsUpdate = true;
  };
  return tex;
}

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = `
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform vec2 px; uniform float near; uniform float far;
uniform float outline; uniform float width; uniform float inner; uniform vec3 inkCol; uniform float inkFar;
uniform float sat; uniform float contrast; uniform float bright; uniform vec3 lift; uniform float liftAmt; uniform vec3 gain;
uniform float vignette; uniform float tilt; uniform float haze; uniform float time;
varying vec2 vUv;
float iz(vec2 uv){ float d = texture2D(tDepth, uv).x; return (1.0/near) - d*(1.0/near - 1.0/far); }
void main(){
  // heat shimmer low in the frame on a scorching day
  vec2 uv = vUv; uv.x += sin(uv.y * 140.0 + time * 7.0) * 0.0016 * haze * smoothstep(0.62, 0.15, uv.y);
  vec3 c = texture2D(tColor, uv).rgb;
  // tilt-shift: soften the top and bottom of the frame
  float band = smoothstep(0.22, 0.5, abs(vUv.y - 0.47)) * tilt;
  if (band > 0.01) {
    vec3 acc = c; float r = band * 2.6;
    acc += texture2D(tColor, vUv + px*vec2( r, 0.0)).rgb; acc += texture2D(tColor, vUv + px*vec2(-r, 0.0)).rgb;
    acc += texture2D(tColor, vUv + px*vec2(0.0,  r)).rgb; acc += texture2D(tColor, vUv + px*vec2(0.0, -r)).rgb;
    acc += texture2D(tColor, vUv + px*vec2( r,  r)*0.7).rgb; acc += texture2D(tColor, vUv + px*vec2(-r, -r)*0.7).rgb;
    acc += texture2D(tColor, vUv + px*vec2( r, -r)*0.7).rgb; acc += texture2D(tColor, vUv + px*vec2(-r,  r)*0.7).rgb;
    c = acc / 9.0;
  }
  // ink: silhouettes and creases from the inverse depth (flat on any plane)
  if (outline > 0.0) {
    vec2 o = px * width;
    float zc = iz(vUv), zl = iz(vUv - vec2(o.x, 0.0)), zr = iz(vUv + vec2(o.x, 0.0)), zd = iz(vUv - vec2(0.0, o.y)), zu = iz(vUv + vec2(0.0, o.y));
    float lap = abs(zl + zr - 2.0*zc) + abs(zd + zu - 2.0*zc);
    float jump = max(max(zl, zr), max(zd, zu)) - zc; // a nearer neighbour: we are just outside a silhouette
    float e = smoothstep(0.04, 0.1, lap / zc) * step(0.0, jump) + inner * smoothstep(0.012, 0.03, lap / zc);
    float dist = 1.0 / zc;
    e *= 1.0 - smoothstep(inkFar * 0.35, inkFar, dist);
    c = mix(c, inkCol, clamp(e, 0.0, 1.0) * outline * 0.9);
  }
  // grade
  c = c * bright;
  c = c + lift * liftAmt * (1.0 - c);
  c = c * gain;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, sat);
  c = (c - 0.18) * contrast + 0.18;
  vec2 q = vUv - 0.5; c *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(q, q) * 2.2);
  gl_FragColor = vec4(max(c, 0.0), 1.0);
  #include <colorspace_fragment>
}`;

// Render the scene to a target, then draw it through the look pass.
export function makePost(renderer) {
  const depth = new T.DepthTexture(); depth.type = T.UnsignedIntType;
  const target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, depthTexture: depth });
  const mat = new T.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
    uniforms: {
      tColor: { value: target.texture }, tDepth: { value: depth }, px: { value: new T.Vector2() }, near: { value: 0.5 }, far: { value: 4000 },
      outline: { value: 0 }, width: { value: 1 }, inner: { value: 0 }, inkCol: { value: new T.Color('#140c10') }, inkFar: { value: 260 },
      sat: { value: 1 }, contrast: { value: 1 }, bright: { value: 1 }, lift: { value: new T.Color() }, liftAmt: { value: 0 }, gain: { value: new T.Color('#fff') },
      vignette: { value: 0 }, tilt: { value: 0 }, haze: { value: 0 }, time: { value: 0 },
    },
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const pscene = new T.Scene(); pscene.add(quad);
  const ocam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new T.Vector2();
  return {
    uniforms: mat.uniforms,
    set(p) {
      const u = mat.uniforms;
      u.outline.value = p.outline; u.width.value = p.width; u.inner.value = p.inner || 0;
      u.sat.value = p.sat; u.contrast.value = p.contrast; u.bright.value = p.bright;
      u.lift.value.set(p.lift); u.liftAmt.value = p.liftAmt; u.gain.value.set(p.gain);
      u.vignette.value = p.vignette; u.tilt.value = p.tilt;
    },
    render(scene, camera) {
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      mat.uniforms.px.value.set(1 / size.x, 1 / size.y); mat.uniforms.time.value = performance.now() / 1000;
      mat.uniforms.near.value = camera.near; mat.uniforms.far.value = camera.far;
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(pscene, ocam);
    },
  };
}
