/* 03 — NAND.
   Two PMOS in parallel above, two NMOS in series below, and the duality that
   makes CMOS draw no static current: for every input pattern exactly one of the
   two networks conducts. The truth table is not drawn next to the circuit — it
   is *produced by* it, one row every beat. */

import {
  THREE, V, P, line, dashed, tag, caps, sprite, plate, boxEdges,
  mEmis, mStd, mLine, curveOf, Flow,
} from '../lib/kit.js';

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

/** One transistor glyph: body, gate stub, and a channel bar that lights when on. */
function fet(kind) {
  const g = new THREE.Group();
  const body = box(1.15, .82, .55, mStd(kind === 'p' ? 0x4a3a2c : 0x2b3a44, { rough: .55, metal: .4 }));
  g.add(body, boxEdges(1.15, .82, .55, kind === 'p' ? 0x7a5a3a : 0x3f5c6b, .8));
  const ch = box(.9, .16, .58, mEmis(kind === 'p' ? P.brassHi : P.signal, .2, { opacity: .9 }));
  ch.material.transparent = true;
  g.add(ch);
  const gateBar = box(.10, .62, .58, mStd(P.brass, { rough: .3, metal: .9 }));
  gateBar.position.x = -.78;
  g.add(gateBar, line([V(-.73, 0, 0), V(-.83, 0, 0)], P.brass, 1));
  // the bubble that says "inverting input" on a PMOS
  if (kind === 'p') {
    const bub = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), mStd(P.paper, { rough: .4 }));
    bub.position.set(-.9, 0, 0); g.add(bub);
  }
  g.userData.ch = ch;
  return g;
}

export default function create() {
  const g = new THREE.Group();

  const VDD_Y = 3.1, GND_Y = -3.4, Y_Y = .95, MID_Y = -1.15;

  /* --- rails ------------------------------------------------------------- */
  const rail = (y, c, txt) => {
    const r = box(7.4, .12, .5, mStd(c, { rough: .3, metal: .85 }));
    r.position.set(.3, y, 0); g.add(r);
    g.add(caps(txt, [4.6, y, 0], { size: .22, color: c }));
  };
  rail(VDD_Y, P.brass, 'V_DD  0.75 V');
  rail(GND_Y, 0x6b7280, 'GND  0 V');

  /* --- pull-up: two PMOS in parallel ------------------------------------- */
  const p1 = fet('p'); p1.position.set(-1.55, 2.15, 0);
  const p2 = fet('p'); p2.position.set(1.55, 2.15, 0);
  g.add(p1, p2);

  /* --- pull-down: two NMOS in series ------------------------------------- */
  const n1 = fet('n'); n1.position.set(0, -.15, 0);
  const n2 = fet('n'); n2.position.set(0, -2.35, 0);
  g.add(n1, n2);

  /* --- wiring ------------------------------------------------------------ */
  const w = (pts, c = 0x8b8578, o = .9) => { const l = line(pts, c, o); g.add(l); return l; };
  w([V(-1.55, VDD_Y, 0), V(-1.55, 2.56, 0)]);
  w([V(1.55, VDD_Y, 0), V(1.55, 2.56, 0)]);
  w([V(-1.55, 1.74, 0), V(-1.55, Y_Y, 0), V(1.55, Y_Y, 0), V(1.55, 1.74, 0)]);
  w([V(0, Y_Y, 0), V(0, .26, 0)]);
  w([V(0, -.56, 0), V(0, MID_Y, 0), V(0, -1.94, 0)]);
  w([V(0, -2.76, 0), V(0, GND_Y, 0)]);
  w([V(0, Y_Y, 0), V(4.0, Y_Y, 0)], P.paper, .8);

  const yNode = new THREE.Mesh(new THREE.SphereGeometry(.11, 14, 12), mEmis(P.paper, 1.6));
  yNode.position.set(0, Y_Y, 0); g.add(yNode);

  /* --- inputs ------------------------------------------------------------ */
  const inA = { x: -4.3 }, inB = { x: -5.3 };
  w([V(inA.x, 3.6, 0), V(inA.x, -3.9, 0)], 0x6f6a5e, .5);
  w([V(inB.x, 3.6, 0), V(inB.x, -3.9, 0)], 0x6f6a5e, .5);
  w([V(inA.x, 2.15, 0), V(-2.48, 2.15, 0)]);       // A → PMOS 1
  w([V(inA.x, -.15, 0), V(-.83, -.15, 0)]);        // A → NMOS 1
  w([V(inB.x, 2.15, 0), V(inB.x, 2.15, .9), V(.72, 2.15, .9), V(.72, 2.15, 0)], 0x6f6a5e, .55);
  w([V(inB.x, -2.35, 0), V(-.83, -2.35, 0)]);      // B → NMOS 2

  const bitPair = (x, y, colOn = P.signalHi) => {
    const zero = sprite('0', [x, y, 0], { size: .58, color: P.faint });
    const one = sprite('1', [x, y, 0], { size: .58, color: colOn, halo: colOn });
    g.add(zero, one); return { zero, one, set: (v) => { one.visible = !!v; zero.visible = !v; } };
  };
  g.add(caps('A', [inA.x, 4.0, 0], { size: .26, color: P.soft }));
  g.add(caps('B', [inB.x, 4.0, 0], { size: .26, color: P.soft }));
  g.add(caps('Y', [4.3, Y_Y + .55, 0], { size: .26, color: P.soft }));
  const A = bitPair(inA.x, 4.55), B = bitPair(inB.x, 4.55), Y = bitPair(4.35, Y_Y, P.brassHi);

  /* --- conduction paths -------------------------------------------------- */
  const upA = new Flow(curveOf([V(-1.55, VDD_Y, 0), V(-1.55, 1.9, 0), V(-1.55, Y_Y, 0), V(0, Y_Y, 0)], .1),
    { count: 12, color: P.brassHi, size: .07, speed: .8, seed: 3 });
  const upB = new Flow(curveOf([V(1.55, VDD_Y, 0), V(1.55, 1.9, 0), V(1.55, Y_Y, 0), V(0, Y_Y, 0)], .1),
    { count: 12, color: P.brassHi, size: .07, speed: .8, seed: 5 });
  const down = new Flow(curveOf([V(0, Y_Y, 0), V(0, -.15, 0), V(0, MID_Y, 0), V(0, -2.35, 0), V(0, GND_Y, 0)], .1),
    { count: 16, color: P.signalHi, size: .07, speed: .85, seed: 9 });
  g.add(upA.mesh, upB.mesh, down.mesh);

  /* --- the table it produces --------------------------------------------- */
  const TW = 3.5, TH = 4.0;
  const card = plate(TW, TH, { border: P.rule, opacity: .6 });
  card.position.set(8.0, .6, -.4); card.rotation.y = -.36;
  g.add(card);
  card.add(caps('A   B   Y', [0, TH / 2 - .42, .02], { size: .2, color: P.faint }));
  card.add(line([V(-TW / 2 + .3, TH / 2 - .62, .01), V(TW / 2 - .3, TH / 2 - .62, .01)], P.ruleHi, .9));
  const ROWS = [[0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 0]];
  const rowY = (i) => TH / 2 - 1.15 - i * .72;
  const marks = ROWS.map((r, i) => {
    const y = rowY(i);
    card.add(sprite(`${r[0]}`, [-.95, y, .02], { size: .3, color: P.soft }));
    card.add(sprite(`${r[1]}`, [-.15, y, .02], { size: .3, color: P.soft }));
    card.add(sprite(`${r[2]}`, [.85, y, .02], { size: .3, color: r[2] ? P.brassHi : P.signalHi }));
    const hl = plate(TW - .5, .58, { color: P.brass, border: P.brass, opacity: .13, borderOpacity: .5 });
    hl.position.set(0, y, .012); hl.visible = false;
    card.add(hl); return hl;
  });
  card.add(caps('NAND', [0, -TH / 2 + .3, .02], { size: .19, color: P.brass }));

  /* --- annotation -------------------------------------------------------- */
  g.add(tag('PMOS en paralelo  =  o', p1.position, V(-2.9, 1.5, 1.2), { size: .21, color: P.brassHi, lead: P.brass }));
  g.add(tag('NMOS en serie  =  y', n2.position, V(2.6, -1.1, 1.2), { size: .21, color: P.signalHi, lead: P.signal }));
  g.add(caps('las dos redes son duales — nunca conducen juntas', [0, -4.35, 0], { size: .19, color: P.faint }));
  g.add(caps('con esta pieza sola se construye cualquier función booleana', [0, 5.5, 0], { size: .2, color: P.brass }));
  g.add(dashed([V(-3.2, 3.75, 0), V(3.8, 3.75, 0)], P.rule, { dash: .16, gap: .12, opacity: .5 }));

  /* --- motion ------------------------------------------------------------ */
  let idx = -1;
  return {
    group: g,
    view: { pos: [3.2, 1.2, 15.5], target: [1.6, .2, 0], min: 8, max: 26, fog: .008 },
    update(t, dt) {
      const beat = Math.floor(t / 1.7) % 4;
      if (beat !== idx) {
        idx = beat;
        const [a, b, y] = ROWS[beat];
        A.set(a); B.set(b); Y.set(y);
        marks.forEach((m, i) => { m.visible = i === beat; });

        // A PMOS conducts when its gate is LOW; an NMOS when its gate is HIGH.
        const pOn1 = !a, pOn2 = !b, nOn1 = !!a, nOn2 = !!b;
        p1.userData.ch.material.emissiveIntensity = pOn1 ? 2.6 : .12;
        p2.userData.ch.material.emissiveIntensity = pOn2 ? 2.6 : .12;
        n1.userData.ch.material.emissiveIntensity = nOn1 ? 2.6 : .12;
        n2.userData.ch.material.emissiveIntensity = nOn2 ? 2.6 : .12;
        p1.userData.ch.material.opacity = pOn1 ? 1 : .25;
        p2.userData.ch.material.opacity = pOn2 ? 1 : .25;
        n1.userData.ch.material.opacity = nOn1 ? 1 : .25;
        n2.userData.ch.material.opacity = nOn2 ? 1 : .25;

        upA.mesh.visible = pOn1; upB.mesh.visible = pOn2;
        down.mesh.visible = nOn1 && nOn2;
        yNode.material.color.setHex(y ? P.brassHi : P.signalHi);
        yNode.material.emissive.setHex(y ? P.brassHi : P.signalHi);
      }
      if (upA.mesh.visible) upA.update(dt);
      if (upB.mesh.visible) upB.update(dt);
      if (down.mesh.visible) down.update(dt);
      yNode.material.emissiveIntensity = 1.4 + .6 * Math.sin(t * 4);
    },
  };
}
