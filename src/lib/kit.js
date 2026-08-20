/* ---------------------------------------------------------------------------
   kit.js — the shared instrument drawer.

   Every station imports exactly this file. It carries the palette, material
   factories, the small geometric vocabulary the whole piece is drawn in
   (hairlines, calipers, flows, tags) and a *seeded* RNG, so that a station
   built twice is built identically. Determinism is a feature here for the same
   reason RepoMind's walker sorts its entries: a scene you cannot reproduce is
   a scene you cannot debug.
   --------------------------------------------------------------------------- */

import * as THREE from 'three';

/* --- palette -------------------------------------------------------------- */

export const P = {
  ink:      0x0b0a08,
  ink2:     0x12100b,
  paper:    0xf3ede1,
  soft:     0xa89e8d,
  // 0x6b6257 daba 3.3:1 contra el fondo 0x0b0a08 — por debajo de AA para
  // texto pequeno, y las anotaciones de caps() se dibujan a .15-.19 con
  // letterspacing de 7px, que adelgaza aun mas el trazo. 0x8c8272 da 5.2:1
  // y sigue claramente por debajo de soft (7.5:1) en la jerarquia.
  faint:    0x8c8272,
  rule:     0x352d20,
  ruleHi:   0x453a29,
  brass:    0xc8873f,
  brassHi:  0xffb765,
  signal:   0x6fd6ff,
  signalHi: 0xd6f4ff,
  violet:   0xa98bd6,
  green:    0x86b96b,
  red:      0xd4574a,
  white:    0xffffff,
};

/* --- math ----------------------------------------------------------------- */

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp  = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const ease = {
  out:   (t) => 1 - Math.pow(1 - t, 3),
  in:    (t) => t * t * t,
  inOut: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  elastic: (t) => t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (2 * Math.PI / 3)) + 1,
};
/** Deterministic PRNG. Same seed, same scene, every reload. */
export function rng(seed = 0x9e3779b9) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Fractional part — handy for phase-looped animation. */
export const frac = (x) => x - Math.floor(x);

/* --- materials ------------------------------------------------------------ */

export const mFlat = (color, opacity = 1, side = THREE.FrontSide) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side, toneMapped: false });

export const mStd = (color, { rough = .45, metal = .25, opacity = 1, flat = false, side } = {}) =>
  new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: metal,
    transparent: opacity < 1, opacity, flatShading: flat, side: side ?? THREE.FrontSide,
  });

export const mEmis = (color, intensity = 1.4, { rough = .3, metal = .1, opacity = 1 } = {}) =>
  new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: intensity,
    roughness: rough, metalness: metal, transparent: opacity < 1, opacity,
  });

export const mGlass = (color, opacity = .13, { side = THREE.DoubleSide } = {}) =>
  new THREE.MeshStandardMaterial({
    color, transparent: true, opacity, roughness: .1, metalness: 0,
    side, depthWrite: false,
  });

export const mLine = (color, opacity = 1) =>
  new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false });

/* --- geometry vocabulary -------------------------------------------------- */

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export { V, THREE };

/** A hairline through an array of Vector3 (or [x,y,z] triples). */
export function line(pts, color = P.ruleHi, opacity = 1) {
  const v = pts.map(p => Array.isArray(p) ? V(...p) : p);
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), mLine(color, opacity));
}

export function dashed(pts, color = P.ruleHi, { dash = .12, gap = .09, opacity = 1 } = {}) {
  const v = pts.map(p => Array.isArray(p) ? V(...p) : p);
  const g = new THREE.BufferGeometry().setFromPoints(v);
  const l = new THREE.Line(g, new THREE.LineDashedMaterial({
    color, dashSize: dash, gapSize: gap, transparent: opacity < 1, opacity, toneMapped: false,
  }));
  l.computeLineDistances();
  return l;
}

/** Closed loop through points. */
export function loop(pts, color = P.ruleHi, opacity = 1) {
  const v = pts.map(p => Array.isArray(p) ? V(...p) : p);
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(v), mLine(color, opacity));
}

/** A glowing conductor: tube along a curve. Cheap, reads as light. */
export function tube(curve, { r = .022, color = P.signal, seg = 96, emis = 2.2, opacity = 1 } = {}) {
  const g = new THREE.TubeGeometry(curve, seg, r, 7, false);
  return new THREE.Mesh(g, mEmis(color, emis, { opacity }));
}

export function curveOf(pts, tension = .5) {
  return new THREE.CatmullRomCurve3(pts.map(p => Array.isArray(p) ? V(...p) : p), false, 'catmullrom', tension);
}

export function arrow(from, to, { color = P.brass, head = .16, width = .012 } = {}) {
  const a = Array.isArray(from) ? V(...from) : from;
  const b = Array.isArray(to) ? V(...to) : to;
  const dir = b.clone().sub(a); const len = dir.length(); dir.normalize();
  const g = new THREE.Group();
  const shaftLen = Math.max(0.001, len - head);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(width, width, shaftLen, 6), mEmis(color, 1.1));
  shaft.position.copy(a).addScaledVector(dir, shaftLen / 2);
  shaft.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(head * .38, head, 10), mEmis(color, 1.4));
  tip.position.copy(a).addScaledVector(dir, shaftLen + head / 2);
  tip.quaternion.copy(shaft.quaternion);
  g.add(shaft, tip);
  return g;
}

/** Dimension line with end serifs — the drafting caliper used to label sizes. */
export function caliper(from, to, text, { color = P.brass, up = V(0, 1, 0), tickLen = .09, size = .2 } = {}) {
  const a = Array.isArray(from) ? V(...from) : from;
  const b = Array.isArray(to) ? V(...to) : to;
  const g = new THREE.Group();
  g.add(line([a, b], color, .85));
  const dir = b.clone().sub(a).normalize();
  const perp = new THREE.Vector3().crossVectors(dir, up).normalize();
  if (perp.lengthSq() < .001) perp.set(0, 1, 0);
  for (const p of [a, b]) {
    g.add(line([p.clone().addScaledVector(perp, tickLen), p.clone().addScaledVector(perp, -tickLen)], color, .85));
  }
  if (text) {
    const mid = a.clone().add(b).multiplyScalar(.5).addScaledVector(perp, tickLen * 2.1);
    g.add(num(text, mid, { size, color: P.brassHi }));
  }
  return g;
}

export function gridPlane(size = 10, div = 20, { color = P.rule, opacity = .55, y = 0 } = {}) {
  const g = new THREE.GridHelper(size, div, color, color);
  g.material.transparent = true; g.material.opacity = opacity; g.material.toneMapped = false;
  g.position.y = y;
  return g;
}

export function ring(radius, { color = P.ruleHi, seg = 128, opacity = 1 } = {}) {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; pts.push(V(Math.cos(a) * radius, 0, Math.sin(a) * radius)); }
  return line(pts, color, opacity);
}

/** Flat card: the recurring "a thing with a name" primitive. */
export function plate(w, h, { color = P.ink2, border = P.ruleHi, opacity = .92, borderOpacity = 1 } = {}) {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mFlat(color, opacity, THREE.DoubleSide));
  const hw = w / 2, hh = h / 2;
  const edge = loop([[-hw, -hh, 0], [hw, -hh, 0], [hw, hh, 0], [-hw, hh, 0]], border, borderOpacity);
  // Stations animate a plate's border by writing material.opacity. A material
  // built at opacity 1 is opaque, and an opaque material ignores that write —
  // the row a scene meant to hide stays fully drawn. Flag it once, here.
  edge.material.transparent = true;
  edge.position.z = .006;
  g.add(face, edge);
  g.userData.face = face; g.userData.edge = edge;
  return g;
}

/** Box drawn as wireframe edges only — used for lattices, dies, cells. */
export function boxEdges(w, h, d, color = P.ruleHi, opacity = 1) {
  const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
  return new THREE.LineSegments(e, mLine(color, opacity));
}

/* --- typography in space -------------------------------------------------- */

const SERIF = `Georgia, 'Times New Roman', serif`;
const MONO  = `Consolas, 'SF Mono', 'JetBrains Mono', monospace`;
const _texCache = new Map();

function canvasTexture(text, o) {
  const key = `${text}|${o.family}|${o.color}|${o.weight}|${o.ls}|${o.caps}`;
  if (_texCache.has(key)) return _texCache.get(key);

  const px = 72, pad = 14;
  const body = o.caps ? String(text).toUpperCase() : String(text);
  const c = document.createElement('canvas');
  let g = c.getContext('2d');
  const font = `${o.weight} ${px}px ${o.family}`;
  g.font = font; if (o.ls) g.letterSpacing = o.ls;
  const w = Math.ceil(g.measureText(body).width) + pad * 2;
  const h = Math.ceil(px * 1.42) + pad * 2;
  c.width = w; c.height = h;
  g = c.getContext('2d');
  g.font = font; if (o.ls) g.letterSpacing = o.ls;
  g.textBaseline = 'middle'; g.textAlign = 'center';
  if (o.halo) { g.shadowColor = o.halo; g.shadowBlur = 18; }
  g.fillStyle = o.color;
  g.fillText(body, w / 2, h / 2);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.userData.aspect = w / h;
  _texCache.set(key, t);
  return t;
}

const hex = (n) => '#' + n.toString(16).padStart(6, '0');

/**
 * A text sprite that always faces the camera.
 * `size` is the world-space cap height, so 0.2 reads the same in every station
 * because every station is normalised to roughly a 10-unit cube.
 */
export function sprite(text, pos = [0, 0, 0], {
  size = .26, color = P.paper, family = SERIF, weight = 400, ls = '0px',
  caps = false, opacity = 1, halo = null, depthTest = true,
} = {}) {
  const tex = canvasTexture(text, { family, color: hex(color), weight, ls, caps, halo: halo ? hex(halo) : null });
  const m = new THREE.SpriteMaterial({
    map: tex, transparent: true, opacity, depthTest, depthWrite: false, toneMapped: false,
  });
  const s = new THREE.Sprite(m);
  const h = size * 1.42;
  s.scale.set(h * tex.userData.aspect, h, 1);
  s.position.set(...(Array.isArray(pos) ? pos : [pos.x, pos.y, pos.z]));
  s.renderOrder = 10;
  return s;
}

/** Serif name label. */
export const label = (text, pos, o = {}) => sprite(text, pos, { size: .26, color: P.paper, ...o });
/** Monospace measurement. */
export const num = (text, pos, o = {}) => sprite(text, pos, { size: .19, color: P.brassHi, family: MONO, ls: '1px', ...o });
/** Letterspaced small-caps section marker. */
export const caps = (text, pos, o = {}) => sprite(text, pos, { size: .16, color: P.faint, ls: '7px', caps: true, ...o });

/** Label plus a leader hairline back to the thing being named. */
export function tag(text, at, offset, { color = P.paper, lead = P.ruleHi, size = .24, mono = false, ls } = {}) {
  const a = Array.isArray(at) ? V(...at) : at.clone();
  const o = Array.isArray(offset) ? V(...offset) : offset.clone();
  const b = a.clone().add(o);
  const g = new THREE.Group();
  g.add(line([a, b], lead, .6));
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 8), mEmis(lead, 1.2));
  dot.position.copy(a);
  const s = mono ? num(text, b, { size, color, ls }) : sprite(text, b, { size, color, ls });
  // nudge the text clear of the leader's end
  s.position.addScaledVector(o.clone().normalize(), size * .9 + s.scale.x * .5 - .05);
  g.add(dot, s);
  return g;
}

/**
 * A sprite whose text changes at runtime — counters, clocks, budgets, seq
 * numbers. Owns its own canvas (never the shared cache) and repaints in place.
 */
export class Readout {
  constructor(text = '', {
    size = .24, color = P.brassHi, family = MONO, weight = 400, ls = '1px',
    align = 'left',
  } = {}) {
    this.opt = { size, color: hex(color), family, weight, ls, align };
    this.px = 78;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256; this.canvas.height = 128;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.minFilter = THREE.LinearFilter;
    this.mat = new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false });
    this.sprite = new THREE.Sprite(this.mat);
    this.sprite.renderOrder = 11;
    this.text = null;
    this.set(text);
  }
  /** Repaint. The canvas is resized to the measured text, so nothing clips. */
  set(text) {
    if (text === this.text) return;
    this.text = text;
    const body = String(text ?? '');
    const c = this.canvas;
    const font = `${this.opt.weight} ${this.px}px ${this.opt.family}`;
    let g = c.getContext('2d');
    g.font = font; g.letterSpacing = this.opt.ls;
    const w = Math.max(64, Math.ceil(g.measureText(body).width) + 16);
    if (c.width !== w) c.width = w;          // resizing clears and resets state
    g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.font = font; g.letterSpacing = this.opt.ls;
    g.textBaseline = 'middle';
    g.textAlign = this.opt.align;
    g.fillStyle = this.opt.color;
    const x = this.opt.align === 'center' ? c.width / 2 : this.opt.align === 'right' ? c.width - 8 : 8;
    g.fillText(body, x, c.height / 2);
    // Anchor stays put: left-aligned text grows right, right-aligned grows left.
    const h = this.opt.size * 1.42;
    const sw = h * (c.width / c.height);
    this.sprite.scale.set(sw, h, 1);
    this.sprite.center.set(this.opt.align === 'center' ? .5 : this.opt.align === 'right' ? 1 : 0, .5);
    this.tex.needsUpdate = true;
  }
  color(cssHex) { this.opt.color = cssHex; const t = this.text; this.text = null; this.set(t); }
  at(x, y, z) { this.sprite.position.set(x, y, z); return this; }
}

/* --- motion primitives ---------------------------------------------------- */

/**
 * Points travelling along a curve. Used for electrons, current, packets,
 * tokens, messages — every station that has something *moving through* it.
 */
export class Flow {
  constructor(curve, {
    count = 24, color = P.signal, size = .075, speed = .22, spread = 1, jitter = 0, seed = 7,
  } = {}) {
    this.curve = curve; this.speed = speed; this.jitter = jitter; this.spread = spread;
    const r = rng(seed);
    this.phase = new Float32Array(count);
    for (let i = 0; i < count; i++) this.phase[i] = (i / count) * spread + r() * (jitter);
    const geo = new THREE.SphereGeometry(size, 8, 8);
    this.mesh = new THREE.InstancedMesh(geo, mEmis(color, 1.9), count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this._m = new THREE.Matrix4(); this._v = new THREE.Vector3();
    this.t = 0; this.visible = true;
    this.update(0);
  }
  setCurve(c) { this.curve = c; }
  update(dt) {
    this.t += dt * this.speed;
    const n = this.phase.length;
    for (let i = 0; i < n; i++) {
      const u = frac(this.phase[i] + this.t);
      this.curve.getPointAt(clamp(u, 0, 1), this._v);
      this._m.makeTranslation(this._v.x, this._v.y, this._v.z);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Breathing emissive — the "this is live" tell. */
export function pulse(mat, base, amp, t, freq = 1, phase = 0) {
  mat.emissiveIntensity = base + amp * (.5 + .5 * Math.sin(t * freq * Math.PI * 2 + phase));
}

/* --- housekeeping --------------------------------------------------------- */

const _seen = new Set();
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of mats) {
      // Sprite textures are cached and shared across stations; leave them.
      if (m.map && !_texCache.has(m.map.uuid) && !(m instanceof THREE.SpriteMaterial)) m.map.dispose();
      m.dispose();
    }
  });
  root.clear();
  _seen.clear();
}

/** Standard three-point rig, warm key + cool fill, matching the palette. */
export function lights() {
  const g = new THREE.Group();
  const key = new THREE.DirectionalLight(0xffd9a8, 1.55); key.position.set(5, 8, 6);
  const fill = new THREE.DirectionalLight(0x8fd0ff, .55); fill.position.set(-6, 2, -4);
  const rim = new THREE.DirectionalLight(0xffb765, .8); rim.position.set(0, -5, -7);
  g.add(key, fill, rim, new THREE.AmbientLight(0x4a4438, 1.05));
  return g;
}
