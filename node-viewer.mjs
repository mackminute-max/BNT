import { performance } from 'node:perf_hooks';
import { createContext, runInContext } from 'node:vm';

const noop = () => {};

function canvasContext(canvas) {
  const gradient = { addColorStop: noop };
  const values = { canvas, createLinearGradient: () => gradient, createRadialGradient: () => gradient,
    createPattern: () => ({}), measureText: text => ({ width: String(text).length * 8 }),
    getImageData: (_x, _y, width, height) => pixels(width, height), createImageData: pixels };
  const drawing = new Set(('arc arcTo beginPath bezierCurveTo clearRect clip closePath drawImage ellipse fill fillRect '
    + 'fillText lineTo moveTo putImageData quadraticCurveTo rect resetTransform restore rotate save scale '
    + 'setLineDash setTransform stroke strokeRect strokeText transform translate').split(' '));
  return new Proxy(values, {
    get(target, key) { return drawing.has(key) ? noop : target[key]; },
  });
}

function pixels(width, height) {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

class Element {
  constructor() {
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle(name, enabled = !classes.has(name)) {
        if (enabled) classes.add(name);
        else classes.delete(name);
        return enabled;
      },
    };
    this.style = { setProperty: noop };
    this.dataset = {};
    this.children = [];
    this.selectors = new Map();
    this.width = 300;
    this.height = 150;
    this.clientWidth = 480;
    this.clientHeight = 270;
  }
  getContext(kind) {
    if (kind !== '2d') throw new Error('Unexpected canvas context: ' + kind);
    return this.context ??= canvasContext(this);
  }
  querySelector(selector) {
    if (!this.selectors.has(selector)) this.selectors.set(selector, new Element());
    return this.selectors.get(selector);
  }
  querySelectorAll() { return []; }
  appendChild(child) { this.children.push(child); return child; }
  replaceChildren(...children) { this.children = children; }
  append(...children) { this.children.push(...children); }
  remove() {}
  addEventListener() {}
  removeEventListener() {}
  insertAdjacentHTML() {}
  setAttribute() {}
  focus() {}
  blur() {}
}

function renderer() {
  let ratio = 1, width = 480, height = 270;
  return {
    shadowMap: {}, info: { render: {} },
    setPixelRatio(next) { ratio = next; },
    setSize(w, h) { width = w; height = h; },
    getDrawingBufferSize(target) { return target.set(Math.floor(width * ratio), Math.floor(height * ratio)); },
    setRenderTarget: noop,
    render(scene, camera) {
      if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
      if (camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
    },
  };
}

export function nodeViewer(html, manual, bindings = {}) {
  const body = new Element();
  const errors = [];
  const sandbox = createContext({
    console, URL, Blob, TextEncoder, TextDecoder, performance: { now: () => performance.now() },
    navigator: { getGamepads: () => [] },
    document: {
      head: new Element(), body, createElement: () => new Element(), createElementNS: () => new Element(),
      getElementById: id => body.querySelector('#' + id),
      querySelector: selector => body.querySelector(selector),
      querySelectorAll: () => [], addEventListener: noop, removeEventListener: noop,
    },
    innerWidth: 480, innerHeight: 270, devicePixelRatio: 1,
    addEventListener: noop, removeEventListener: noop,
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    __proofRenderer: renderer,
    __proofErrors: errors,
    ...bindings,
  });
  sandbox.window = sandbox;
  sandbox.parent = { postMessage: noop };
  let stepTimer, timerId = 0, frameId = 0, lastFrame = performance.now();
  const timeouts = new Map();
  const frames = new Map();
  function evaluate(expression) {
    return runInContext(expression, sandbox);
  }
  sandbox.setTimeout = (fn, ms, ...args) => {
    const id = ++timerId;
    const timer = setTimeout(() => {
      timeouts.delete(id);
      try { fn(...args); } catch (error) { errors.push(error); }
    }, ms);
    timeouts.set(id, timer);
    return id;
  };
  sandbox.clearTimeout = id => {
    clearTimeout(timeouts.get(id));
    timeouts.delete(id);
  };
  sandbox.requestAnimationFrame = callback => { frames.set(++frameId, callback); return frameId; };
  sandbox.cancelAnimationFrame = id => frames.delete(id);
  function pump() {
    try {
      const callbacks = [...frames.values()];
      frames.clear();
      lastFrame = performance.now();
      for (const run of callbacks) run(lastFrame);
      if (!errors.length) stepTimer = setTimeout(pump, Math.max(0, 1000 / 60 - (performance.now() - lastFrame)));
    } catch (error) { errors.push(error); }
  }
  for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) evaluate(script[1]);
  if (!manual) stepTimer = setTimeout(pump, 1000 / 60);
  return {
    async evaluate(expression) {
      if (errors.length) throw errors[0];
      return evaluate(expression);
    },
    close() {
      clearTimeout(stepTimer);
      for (const timer of timeouts.values()) clearTimeout(timer);
      frames.clear();
    },
  };
}
