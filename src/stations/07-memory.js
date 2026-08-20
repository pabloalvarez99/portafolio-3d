/* 07 — La jerarquía.
   Distance along the rail is log(latency), so the gap you see between L1 and
   DRAM is the real gap: two orders of magnitude. Two access patterns run in
   turn — walking a contiguous array, and hopping a graph — because that is
   exactly the difference between a brute-force scan and an HNSW descent, and
   it is why Qdrant declares full_scan_threshold: 10000. */

import {
  THREE, V, P, clamp, smoothstep, line, dashed, caps, sprite, plate, num, tag,
  mEmis, mStd, mFlat, Readout, boxEdges,
} from '../lib/kit.js';

const LEVELS = [
  { k: 'L1D', size: '48 KB', ns: 1.0, cy: '4 cy', w: 1.1, h: 1.1, col: 0x6fd6ff },
  { k: 'L2', size: '2 MB', ns: 3.5, cy: '14 cy', w: 1.5, h: 1.6, col: 0x63b6d8 },
  { k: 'L3', size: '36 MB', ns: 12, cy: '45 cy', w: 2.1, h: 2.3, col: 0x9a94c8 },
  { k: 'DRAM', size: '32 GB', ns: 85, cy: '≈340 cy', w: 2.9, h: 3.2, col: 0xc8873f },
  { k: 'NVMe', size: '2 TB', ns: 70000, cy: '—', w: 3.6, h: 4.0, col: 0x8a6a4a },
];
const X0 = -7.4, XS = 3.05;
const px = (i) => X0 + i * XS;

export default function create() {
  const g = new THREE.Group();

  /* --- the core ---------------------------------------------------------- */
  const core = plate(1.7, 1.7, { color: 0x1d1a12, border: P.brass, opacity: .95 });
  core.position.set(X0 - 2.9, 0, 0); g.add(core);
  core.add(caps('núcleo', [0, 0, .02], { size: .21, color: P.brassHi }));

  /* --- the levels -------------------------------------------------------- */
  const slabs = LEVELS.map((L, i) => {
    const s = plate(L.w * 1.5, L.h * 1.5, { color: 0x1e1a14, border: P.rule, opacity: .8 });
    s.position.set(px(i), 0, 0); g.add(s);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(L.w, L.h), mEmis(L.col, .5, { opacity: 0 }));
    fill.material.transparent = true; fill.position.z = .006; s.add(fill);
    s.add(caps(L.k, [0, L.h * .75 + .34, .02], { size: .24, color: L.col }));
    s.add(num(L.size, [0, -L.h * .75 - .3, .02], { size: .185, color: P.faint }));
    s.add(num(L.ns >= 1000 ? `${(L.ns / 1000).toFixed(0)} µs` : `${L.ns} ns`, [0, 0, .02], { size: .2, color: P.paper }));
    s.add(caps(L.cy, [0, -.38, .02], { size: .145, color: P.faint }));
    if (i > 0) g.add(dashed([V(px(i - 1) + LEVELS[i - 1].w * .78, 0, 0), V(px(i) - L.w * .78, 0, 0)],
      P.rule, { dash: .13, gap: .1, opacity: .5 }));
    return { fill, L };
  });
  g.add(line([V(X0 - 2.05, 0, 0), V(px(0) - LEVELS[0].w * .78, 0, 0)], P.ruleHi, .8));

  /* --- the request ------------------------------------------------------- */
  const req = new THREE.Mesh(new THREE.SphereGeometry(.155, 16, 14), mEmis(P.signalHi, 2.2));
  g.add(req);

  /* --- the 64-byte line -------------------------------------------------- */
  const lineG = new THREE.Group(); lineG.position.set(0, -4.5, 0); g.add(lineG);
  const boxes = [];
  for (let i = 0; i < 16; i++) {
    const b = plate(.62, .62, { color: 0x1a1710, border: P.rule, opacity: .9 });
    b.position.set(-4.7 + i * .63, 0, 0); lineG.add(b); boxes.push(b);
  }
  lineG.add(caps('una línea de caché — 64 B = 16 × float32', [0, .72, 0], { size: .19, color: P.faint }));
  lineG.add(caps('la caché no trae el byte que pediste: trae los 64 de al lado', [0, -.78, 0], { size: .175, color: P.brass }));

  /* --- readouts ---------------------------------------------------------- */
  const mode = new Readout('', { size: .28, color: P.paper, align: 'center', width: 512 });
  mode.at(0, 4.55, 0); g.add(mode.sprite);
  const cost = new Readout('', { size: .24, color: P.brassHi, align: 'center', width: 512 });
  cost.at(0, 4.05, 0); g.add(cost.sprite);

  /* --- annotation -------------------------------------------------------- */
  g.add(caps('un vector de 1536 dims en float32 = 6.1 KB = 96 líneas de caché', [0, -6.1, 0], { size: .2, color: P.brass }));
  g.add(caps('comparar contra un millón de vectores mueve 6 GB — el costo está en el tránsito, no en la aritmética',
    [0, -6.62, 0], { size: .185, color: P.faint }));

  /* --- motion ------------------------------------------------------------ */
  // Two patterns, alternating. depth 0 = hits L1; depth 3 = all the way to DRAM.
  const CYCLE = 11.0;
  return {
    group: g,
    view: { pos: [1.0, -.6, 20], target: [.6, -1.2, 0], min: 11, max: 34, fog: .005 },
    update(t) {
      const u = (t % CYCLE) / CYCLE;
      const seq = u < .5;
      const depth = seq ? 0 : 3;
      const sub = seq ? ((t % 1.1) / 1.1) : ((u - .5) / .5);

      mode.set(seq ? 'acceso secuencial — arreglo contiguo' : 'salto aleatorio — un grafo, un fallo por salto');
      mode.color(seq ? '#86b96b' : '#d4574a');

      // travel out, then back
      const outLen = px(depth) + 2.9 - X0 + 2.9;
      const k = sub < .55 ? smoothstep(sub / .55) : 1;
      const back = sub > .62 ? smoothstep((sub - .62) / .38) : 0;
      const startX = X0 - 2.9;
      const hitX = px(depth);
      const x = startX + (hitX - startX) * k - (hitX - startX) * back;
      req.position.set(x, 0, .2);
      req.material.emissiveIntensity = 1.6 + .8 * Math.sin(t * 6);

      const ns = seq ? 1.0 : 85;
      cost.set(sub < .55 ? '…' : `${ns.toFixed(1)} ns  ·  ${seq ? 'acierto en L1' : 'fallo hasta DRAM'}`);

      slabs.forEach((s, i) => {
        const reached = k > 0 && x >= px(i) - .3;
        const isHit = i === depth && sub > .5;
        s.fill.material.opacity = isHit ? .18 : (reached && i < depth ? .07 : .02);
      });

      // the line fills in as the miss resolves
      const fillK = seq ? 1 : clamp((sub - .62) / .3, 0, 1);
      boxes.forEach((b, i) => {
        const on = i / 16 < fillK;
        b.userData.face.material.color.setHex(on ? 0x2a3a44 : 0x1a1710);
        b.userData.edge.material.color.setHex(on ? P.signal : P.rule);
      });
    },
  };
}
