/* 16 — RRF.
   A cosine and a BM25 weight do not share units, so the fusion throws the
   scores away and keeps only the ranks. k = 60 damps the head of each list:
   one branch's enthusiastic first place cannot dominate. Consensus beats
   individual confidence, there is nothing to learn, and the whole thing fits
   on a whiteboard — which is the argument. */

import {
  THREE, V, P, clamp, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const K = 60;
const DOCS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const DENSE = ['C', 'A', 'F', 'B', 'H', 'D', 'G', 'E'];
const SPARSE = ['A', 'D', 'C', 'G', 'B', 'F', 'E', 'H'];

const rankIn = (list, d) => list.indexOf(d) + 1;
const rrf = (d) => 1 / (K + rankIn(DENSE, d)) + 1 / (K + rankIn(SPARSE, d));
const FUSED = DOCS.slice().sort((a, b) => rrf(b) - rrf(a));

const RH = .74;
const ROWY = (i) => 2.9 - i * RH;

export default function create() {
  const g = new THREE.Group();

  function column(x, title, sub, list, col, showScore) {
    const G = new THREE.Group(); G.position.set(x, 0, 0); g.add(G);
    G.add(plate(5.4, 8.0, { color: 0x1e1a14, border: P.rule, opacity: .93 }));
    G.add(caps(title, [0, 3.55, .02], { size: .2, color: col }));
    G.add(caps(sub, [0, 3.16, .02], { size: .185, color: P.faint }));
    const rows = list.map((d, i) => {
      const y = ROWY(i);
      const r = plate(4.7, RH * .82, { color: 0x1e1a14, border: P.rule, opacity: .9 });
      r.position.set(0, y, .02); G.add(r);
      r.add(num(String(i + 1), [-2.0, 0, .02], { size: .18, color: P.faint }));
      r.add(sprite(`doc ${d}`, [-1.0, 0, .02], { size: .2, color: P.paper }));
      if (showScore) r.add(num((1 / (K + i + 1)).toFixed(4), [1.55, 0, .02], { size: .17, color: col }));
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.7, RH * .82), mEmis(col, .5, { opacity: 0 }));
      glow.material.transparent = true; glow.position.z = .014; r.add(glow);
      return { d, r, glow, y, x };
    });
    return rows;
  }

  const dense = column(-7.4, 'denso · coseno', 'dense_top_k = 40', DENSE, P.signal, true);
  const sparse = column(-1.2, 'disperso · BM25', 'sparse_top_k = 40', SPARSE, P.violet, true);
  const fused = column(7.6, 'fusionado · RRF', 'top_k = 12  ·  score_threshold = 0.0', FUSED, P.brassHi, false);
  fused.forEach((f) => {
    f.r.add(num(rrf(f.d).toFixed(4), [1.55, 0, .02], { size: .17, color: P.brassHi }));
  });

  /* --- the links, one set per document ----------------------------------- */
  const links = new Map();
  for (const d of DOCS) {
    const L = new THREE.Group(); L.visible = false; g.add(L);
    const a = dense.find(r => r.d === d), b = sparse.find(r => r.d === d), c = fused.find(r => r.d === d);
    for (const [from, col] of [[a, P.signal], [b, P.violet]]) {
      L.add(line([
        V(from.x + 2.4, from.y, .1),
        V((from.x + c.x) / 2, (from.y + c.y) / 2, .1),
        V(c.x - 2.4, c.y, .1),
      ], col, .85));
    }
    links.set(d, L);
  }

  /* --- the formula -------------------------------------------------------- */
  const F = new THREE.Group(); F.position.set(0, -5.6, 0); g.add(F);
  F.add(plate(20.6, 2.5, { color: 0x1e1a14, border: P.brass, opacity: .94 }));
  F.add(num('score(d)  =  Σ_b   w_b / ( k + rank_b(d) )        k = 60', [0, .78, .02], { size: .25, color: P.paper }));
  [['rango 1 aporta', '1/61 = 0.0164'], ['rango 10 aporta', '1/70 = 0.0143'], ['rango 40 aporta', '1/100 = 0.0100']]
    .forEach(([a, b], i) => {
      const x = -6.6 + i * 6.6;
      F.add(caps(a, [x, .16, .02], { size: .185, color: P.faint }));
      F.add(num(b, [x, -.22, .02], { size: .2, color: P.brassHi }));
    });
  F.add(caps('k amortigua la cabeza de la lista: un primer lugar entusiasta de una sola rama no puede dominar',
    [0, -.82, .02], { size: .18, color: P.brass }));

  /* --- the working ------------------------------------------------------- */
  const work = new Readout('', { size: .28, color: P.paper, align: 'center' });
  work.at(0, 4.9, 0); g.add(work.sprite);
  const arith = new Readout('', { size: .24, color: P.brassHi, align: 'center' });
  arith.at(0, 4.35, 0); g.add(arith.sprite);

  g.add(caps('el IDF va plegado dentro del vector disperso y el modificador de Qdrant queda en none — las estadísticas del corpus viven en el encoder versionado',
    [0, -7.4, 0], { size: .18, color: P.faint }));
  g.add(caps('no aprende, no se adapta, es determinista — y casi nunca se equivoca de forma vergonzosa',
    [0, -7.9, 0], { size: .19, color: P.brass }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 1.7;
  return {
    group: g,
    view: { pos: [0, -.4, 32], target: [0, -1.4, 0], min: 14, max: 46, fog: .0035 },
    update(t) {
      const k = Math.floor(t / BEAT) % DOCS.length;
      const d = FUSED[k];
      const rd = rankIn(DENSE, d), rs = rankIn(SPARSE, d);

      links.forEach((L, id) => { L.visible = id === d; });
      for (const set of [dense, sparse, fused]) {
        set.forEach((row) => {
          const on = row.d === d;
          row.glow.material.opacity += ((on ? .3 : 0) - row.glow.material.opacity) * .2;
          row.r.userData.edge.material.color.setHex(on ? P.brassHi : P.rule);
        });
      }

      work.set(`doc ${d} — rango ${rd} en denso, rango ${rs} en disperso`);
      arith.set(`1/(60+${rd}) + 1/(60+${rs}) = ${(1 / (K + rd)).toFixed(4)} + ${(1 / (K + rs)).toFixed(4)} = ${rrf(d).toFixed(4)}`);
    },
  };
}
