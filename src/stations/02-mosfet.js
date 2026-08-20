/* 02 — El transistor.
   A MOSFET cross-section that actually switches: the gate voltage sweeps, the
   inversion layer appears when it crosses V_th, carriers start moving, and the
   working point walks along a real transfer curve drawn on a log axis — where
   the sub-threshold slope is the 60 mV/decade Boltzmann floor, not a drawing. */

import {
  THREE, V, P, clamp, smoothstep, line, dashed, caliper, tag, caps, num, sprite,
  mEmis, mStd, mFlat, mLine, plate, boxEdges, curveOf, Flow, tube,
} from '../lib/kit.js';

const LG = 2.8;            // channel length, drawn
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

export default function create() {
  const g = new THREE.Group();

  /* --- the device -------------------------------------------------------- */
  const sub = box(9, 1.8, 3, mStd(0x2a2f36, { rough: .85, metal: .1 }));
  sub.position.y = -1.05;
  g.add(sub, boxEdges(9, 1.8, 3, 0x4a525c, .5).translateY(-1.05));

  const nplus = mStd(0x2d6f8a, { rough: .4, metal: .35 });
  const source = box(2.4, .62, 2.6, nplus); source.position.set(-2.7, .14, 0);
  const drain = box(2.4, .62, 2.6, nplus); drain.position.set(2.7, .14, 0);
  g.add(source, drain);

  // The oxide. Three or four atomic layers, and the whole reason the gate can
  // command the channel without touching it.
  const oxide = box(LG + .4, .10, 2.6, mEmis(0xe8d9b8, .35, { rough: .2, opacity: .55 }));
  oxide.position.set(0, .50, 0);
  g.add(oxide);

  const gate = box(LG + .5, .55, 2.6, mStd(P.brass, { rough: .28, metal: .85 }));
  gate.position.set(0, .84, 0);
  g.add(gate, boxEdges(LG + .5, .55, 2.6, P.brassHi, .55).translateY(.84));

  // The inversion layer: it does not exist below threshold.
  const inv = box(LG + .3, .085, 2.5, mEmis(P.signal, 3.0, { opacity: .0 }));
  inv.material.transparent = true;
  inv.position.set(0, .38, 0);
  g.add(inv);

  // Depletion edge, dashed — the region the field emptied of mobile carriers.
  const dep = dashed([
    V(-LG / 2 - .9, .05, 1.35), V(-LG / 2 - .55, -.62, 1.35),
    V(LG / 2 + .55, -.62, 1.35), V(LG / 2 + .9, .05, 1.35),
  ], P.violet, { dash: .13, gap: .1, opacity: .75 });
  g.add(dep);

  /* --- terminals --------------------------------------------------------- */
  const post = (x, h, c) => {
    const m = box(.16, h, .16, mStd(c, { rough: .3, metal: .9 }));
    m.position.set(x, .45 + h / 2, 0); return m;
  };
  g.add(post(-2.7, 1.5, 0x9aa4ad), post(2.7, 1.5, 0x9aa4ad), post(0, .9, P.brass));

  /* --- carriers ---------------------------------------------------------- */
  const path = curveOf([
    V(-2.7, .30, 0), V(-1.7, .38, 0), V(0, .40, 0), V(1.7, .38, 0), V(2.7, .30, 0),
  ], .35);
  const flow = new Flow(path, { count: 30, color: P.signalHi, size: .062, speed: .55, seed: 21 });
  g.add(flow.mesh);

  /* --- transfer curve ---------------------------------------------------- */
  const W = 4.4, H = 3.0;
  const card = plate(W, H, { border: P.rule, opacity: .55 });
  card.position.set(7.2, 1.5, -.3);
  card.rotation.y = -.34;
  g.add(card);

  const VTH = .30, VDD = .75;
  // decades of drain current: -10 at V=0 (leakage floor), 60 mV/dec below Vth,
  // then square-law above it, clipped at the ON decade.
  const decades = (v) => {
    const sub = -10 + v / 0.060 * 1;                 // 1 decade per 60 mV
    if (v <= VTH) return sub;
    const at = -10 + VTH / 0.060;
    return at + 2 * Math.log10(1 + (v - VTH) / 0.12);
  };
  const dMin = decades(0), dMax = decades(VDD);
  const cx = (v) => -W / 2 + .5 + (v / VDD) * (W - 1.0);
  const cy = (v) => -H / 2 + .45 + ((decades(v) - dMin) / (dMax - dMin)) * (H - 1.0);

  const cp = [];
  for (let i = 0; i <= 90; i++) { const v = (i / 90) * VDD; cp.push(V(cx(v), cy(v), .01)); }
  card.add(line(cp, P.signal, .95));
  card.add(line([V(-W / 2 + .5, -H / 2 + .45, .005), V(W / 2 - .5, -H / 2 + .45, .005)], P.ruleHi, .8));
  card.add(line([V(-W / 2 + .5, -H / 2 + .45, .005), V(-W / 2 + .5, H / 2 - .35, .005)], P.ruleHi, .8));
  card.add(dashed([V(cx(VTH), -H / 2 + .45, .008), V(cx(VTH), H / 2 - .4, .008)], P.brass, { dash: .09, gap: .07, opacity: .8 }));
  card.add(num('V_th = 0.30 V', [cx(VTH) + .04, H / 2 - .55, .02], { size: .155, color: P.brass }));
  card.add(caps('V_GS', [0, -H / 2 + .18, .02], { size: .135 }));
  card.add(caps('log I_D', [-W / 2 + .22, .2, .02], { size: .135 }));
  card.add(num('60 mV/déc', [-W / 2 + 1.42, -H / 2 + 1.05, .02], { size: .145, color: P.violet }));
  card.add(caps('curva de transferencia', [0, H / 2 - .2, .02], { size: .14, color: P.faint }));

  const dot = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 10), mEmis(P.brassHi, 3.4));
  dot.position.z = .04; card.add(dot);

  /* --- readouts ---------------------------------------------------------- */
  const vReadout = new THREE.Group(); vReadout.position.set(0, 2.55, 0); g.add(vReadout);
  const vBars = [];
  for (let i = 0; i < 16; i++) {
    const b = box(.07, .07, .07, mEmis(P.brass, 1.2, { opacity: .35 }));
    b.material.transparent = true;
    b.position.set(-1.05 + i * .14, 0, 0);
    vBars.push(b); vReadout.add(b);
  }
  vReadout.add(caps('V_GS', [-1.6, 0, 0], { size: .17, color: P.brass }));

  const bit0 = sprite('0', [4.6, 2.5, 0], { size: .95, color: P.faint });
  const bit1 = sprite('1', [4.6, 2.5, 0], { size: .95, color: P.signalHi, halo: P.signal });
  g.add(bit0, bit1);
  g.add(caps('la salida', [4.6, 1.75, 0], { size: .185, color: P.faint }));

  /* --- annotation -------------------------------------------------------- */
  g.add(caliper(V(-LG / 2, -.35, 1.45), V(LG / 2, -.35, 1.45), 'L ≈ 20 nm', { up: V(0, 0, 1), size: .19 }));
  g.add(caliper(V(-LG / 2 - .35, .45, 1.5), V(-LG / 2 - .35, .55, 1.5), '', { up: V(1, 0, 0), tickLen: .5 }));
  g.add(num('t_ox ≈ 1 nm  (3–4 capas atómicas)', [-4.55, .95, 1.5], { size: .175, color: P.brassHi }));
  g.add(tag('fuente  n⁺', source.position, V(-1.9, 1.35, 1.1), { size: .21 }));
  g.add(tag('drenaje  n⁺', drain.position, V(1.9, 1.35, 1.1), { size: .21 }));
  g.add(tag('compuerta — nunca toca el canal', gate.position, V(-1.2, 1.85, -1.4), { size: .21, color: P.brassHi, lead: P.brass }));
  g.add(tag('canal invertido', V(0, .38, 0), V(-.3, -1.5, 1.6), { size: .21, color: P.signalHi, lead: P.signal }));
  g.add(tag('sustrato  p', V(-3.4, -1.05, 0), V(-1.6, -1.5, 1.2), { size: .21, color: P.soft }));
  g.add(tag('borde de la zona de vaciamiento', V(0, -.62, 1.35), V(.4, -2.0, 1.4), { size: .19, color: P.violet, lead: P.violet }));

  /* --- motion ------------------------------------------------------------ */
  let vgs = 0;
  return {
    group: g,
    view: { pos: [2.6, 4.6, 12.4], target: [1.6, .4, 0], min: 6, max: 22, fog: .009 },
    update(t, dt) {
      // A slow trapezoid: linger at 0, ramp, linger at V_DD, ramp back. The
      // interesting part of the sweep is the crossing, so it is not a sine.
      const period = 7.2, u = (t % period) / period;
      const k = u < .32 ? 0 : u < .5 ? smoothstep((u - .32) / .18)
        : u < .82 ? 1 : 1 - smoothstep((u - .82) / .18);
      vgs = k * VDD;

      const on = clamp((vgs - VTH) / .18, 0, 1);
      // The channel should read as carrying current, not as a lamp: at 3.8 the
      // inversion layer blew out into a white slab and took the labels with it.
      inv.material.opacity = .08 + .55 * on;
      inv.material.emissiveIntensity = .4 + 1.1 * on;
      inv.scale.set(1, .5 + .8 * on, 1);
      flow.mesh.visible = on > .04;
      flow.speed = .12 + on * 1.5;
      flow.mesh.material.opacity = 1;
      flow.update(dt);

      gate.material.emissive = new THREE.Color(P.brass);
      gate.material.emissiveIntensity = .05 + .55 * (vgs / VDD);
      dep.material.opacity = .3 + .5 * (vgs / VDD);

      dot.position.set(cx(vgs), cy(vgs), .04);
      const lit = Math.round((vgs / VDD) * vBars.length);
      vBars.forEach((b, i) => {
        b.material.opacity = i < lit ? 1 : .18;
        b.material.emissiveIntensity = i < lit ? 2.4 : .3;
      });

      bit1.visible = vgs > VTH; bit0.visible = !bit1.visible;
    },
  };
}
