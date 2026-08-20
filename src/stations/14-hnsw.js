/* 14 — HNSW.
   Layers from sparse to dense. The query enters at the top, walks greedily
   toward whichever neighbour is closer, and drops a layer when no neighbour
   improves. It visits a fraction of the points and accepts losing some — the
   guarantee is that there is no guarantee. Which is exactly why the corpus of
   this portfolio, at ~3 000 documents, runs an exact scan instead. */

import {
  THREE, V, P, clamp, rng, lerp, line, dashed, caps, sprite, plate, num,
  mEmis, Readout,
} from '../lib/kit.js';

const NPTS = 54;
const SPAN = 5.2;
const LAYERS = [{ y: 5.0, keep: 0.11, col: P.brassHi }, { y: 1.4, keep: 0.36, col: P.violet }, { y: -2.2, keep: 1, col: P.signal }];
const DEG = 3;               // edges drawn per node (the real m is 16)
const TARGETS = [[3.1, -2.4], [-3.6, 2.2], [1.2, 3.4]];

export default function create() {
  const g = new THREE.Group();

  /* --- the point set (one geometry, three memberships) ------------------- */
  const r = rng(0x4E5701);
  const pts = Array.from({ length: NPTS }, () => [(r() * 2 - 1) * SPAN, (r() * 2 - 1) * SPAN]);
  const member = LAYERS.map((L, li) => {
    if (li === LAYERS.length - 1) return pts.map((_, i) => i);
    const rr = rng(0x5EED00 + li * 977);
    const ids = pts.map((_, i) => i).filter(() => rr() < L.keep);
    return ids.length >= 4 ? ids : pts.map((_, i) => i).filter((_, i) => i % 6 === 0);
  });
  // a layer only ever contains points that also live below it
  for (let li = LAYERS.length - 2; li >= 0; li--) {
    member[li] = member[li].filter(i => member[li + 1].includes(i));
    // a layer with fewer than four points has no graph to walk; borrow a
    // regular sample from the layer below so the descent stays legible.
    if (member[li].length < 4) member[li] = member[li + 1].filter((_, k) => k % 4 === 0).slice(0, 7);
  }

  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

  const adj = member.map((ids) => {
    const m = new Map();
    for (const i of ids) {
      const near = ids.filter(j => j !== i).sort((a, b) => d2(pts[i], pts[a]) - d2(pts[i], pts[b])).slice(0, DEG);
      m.set(i, near);
    }
    return m;
  });

  /* --- draw --------------------------------------------------------------- */
  const nodeOf = LAYERS.map(() => new Map());
  LAYERS.forEach((L, li) => {
    const plane = new THREE.Group();
    plane.position.y = L.y;
    // +π/2 (not −π/2): this maps plane-local (x, y) to world (x, z) with the
    // sign intact, so every world-space helper below can use pts[i] directly.
    plane.rotation.x = Math.PI / 2;
    g.add(plane);
    plane.add(plate(SPAN * 2.5, SPAN * 2.5, { color: 0x1e1a14, border: P.rule, opacity: .5 }));

    for (const i of member[li]) {
      for (const j of adj[li].get(i)) {
        if (j < i) continue;
        plane.add(line([V(pts[i][0], pts[i][1], .02), V(pts[j][0], pts[j][1], .02)], L.col, .28));
      }
    }
    for (const i of member[li]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(.115, 12, 10), mEmis(L.col, .9));
      s.position.set(pts[i][0], pts[i][1], .06);
      plane.add(s); nodeOf[li].set(i, s);
    }
    g.add(caps(`capa ${LAYERS.length - 1 - li}  ·  ${member[li].length} puntos`,
      [-SPAN * 1.55, L.y + .1, 0], { size: .19, color: L.col }));
    // the drop line: the same point exists one layer down
    if (li < LAYERS.length - 1) {
      for (const i of member[li]) {
        g.add(dashed([V(pts[i][0], L.y, pts[i][1]), V(pts[i][0], LAYERS[li + 1].y, pts[i][1])],
          P.ruleHi, { dash: .12, gap: .16, opacity: .3 }));
      }
    }
  });

  const world = (li, i) => V(pts[i][0], LAYERS[li].y + .25, pts[i][1]);

  /* --- the walker --------------------------------------------------------- */
  const walker = new THREE.Mesh(new THREE.SphereGeometry(.14, 16, 14), mEmis(P.paper, 1.0));
  g.add(walker);
  const goal = new THREE.Mesh(new THREE.TorusGeometry(.34, .035, 8, 32), mEmis(P.green, 2.2));
  goal.rotation.x = -Math.PI / 2;
  g.add(goal);

  const trail = new THREE.Group(); g.add(trail);

  /* --- the plan: greedy per layer, then descend -------------------------- */
  function plan(q) {
    const steps = [];
    let cur = member[0][0];
    for (let li = 0; li < LAYERS.length; li++) {
      if (!member[li].includes(cur)) {
        cur = member[li].reduce((a, b) => (d2(pts[b], q) < d2(pts[a], q) ? b : a), member[li][0]);
      }
      steps.push({ li, node: cur, kind: 'enter' });
      for (let hop = 0; hop < 12; hop++) {
        const best = adj[li].get(cur).reduce((a, b) => (d2(pts[b], q) < d2(pts[a], q) ? b : a), cur);
        if (best === cur || d2(pts[best], q) >= d2(pts[cur], q)) break;
        cur = best;
        steps.push({ li, node: cur, kind: 'hop' });
      }
    }
    return steps;
  }
  const PLANS = TARGETS.map(plan);

  /* --- the parameters ----------------------------------------------------- */
  const par = new THREE.Group(); par.position.set(10.6, 2.4, 0); g.add(par);
  // the plate is a rigid plane fixed to world orientation — unlike the sprites
  // below it cannot billboard, so autoRotate swings it into foreshortening.
  // Legibility already comes from num()/caps() (real THREE.Sprite, always
  // camera-facing); the plate stays only as a faint frame so foreshortening
  // never reads as broken rendering.
  par.add(plate(7.0, 5.4, { color: 0x1e1a14, border: P.rule, opacity: .3, borderOpacity: .5 }));
  par.add(caps('los mandos', [0, 2.32, .02], { size: .19, color: P.brass }));
  [['m', '16', 'grado del grafo'],
  ['ef_construct', '128', 'calidad del índice'],
  ['hnsw_ef', '128', 'amplitud en consulta'],
  ['full_scan_threshold', '10 000', 'bajo esto, fuerza bruta'],
  ['complejidad', '≈ O(log N)', 'sobre N puntos'],
  ['garantía', 'ninguna', 'es aproximado']].forEach(([k, v, n], i) => {
    const y = 1.7 - i * .72;
    par.add(num(k, [-3.15, y, .02], { size: .185, color: P.soft }));
    par.add(num(v, [1.35, y, .02], { size: .2, color: P.brassHi }));
    par.add(caps(n, [1.35, y - .3, .02], { size: .135, color: P.faint }));
  });

  const step = new Readout('', { size: .26, color: P.paper, align: 'center' });
  step.at(0, 7.4, 0); g.add(step.sprite);
  const visited = new Readout('', { size: .22, color: P.brassHi, align: 'center' });
  visited.at(0, 6.9, 0); g.add(visited.sprite);

  g.add(caps('hnsw_ef es el mando de recall contra latencia — la forma honesta de calibrarlo es medir recall contra fuerza bruta',
    [0, -8.0, 0], { size: .19, color: P.brass }));
  g.add(caps('con ≈ 3 000 documentos el corpus del portafolio corre búsqueda exacta: los parámetros HNSW son ensayo para la escala',
    [0, -8.5, 0], { size: .185, color: P.faint }));

  /* --- motion ------------------------------------------------------------- */
  const HOP = .62;
  let lastKey = '';
  return {
    group: g,
    view: { pos: [7.5, 8.5, 21], target: [1.5, 1.0, 0], min: 12, max: 44, autoRotate: .045, fog: .006 },
    update(t) {
      const which = Math.floor(t / (HOP * 14)) % TARGETS.length;
      const q = TARGETS[which];
      const steps = PLANS[which];
      const local = (t % (HOP * 14)) / HOP;
      const idx = clamp(Math.floor(local), 0, steps.length - 1);
      const sub = clamp(local - idx, 0, 1);

      goal.position.set(q[0], LAYERS[LAYERS.length - 1].y + .2, q[1]);
      goal.material.emissiveIntensity = 1.6 + .9 * Math.sin(t * 5);

      const a = world(steps[Math.max(0, idx - 1)].li, steps[Math.max(0, idx - 1)].node);
      const b = world(steps[idx].li, steps[idx].node);
      walker.position.lerpVectors(a, b, idx === 0 ? 1 : Math.min(1, sub * 1.7));

      const key = `${which}:${idx}`;
      if (key !== lastKey) {
        lastKey = key;
        if (idx === 0) { trail.clear(); }
        else trail.add(line([a, b], P.paper, .55));
        for (const [li, map] of nodeOf.entries()) {
          for (const [i, s] of map) s.material.emissiveIntensity = .9;
        }
      }
      const cur = nodeOf[steps[idx].li].get(steps[idx].node);
      if (cur) cur.material.emissiveIntensity = 3.0;

      const layerName = LAYERS.length - 1 - steps[idx].li;
      step.set(steps[idx].kind === 'enter'
        ? `entra en la capa ${layerName}`
        : `salto glotón en la capa ${layerName} — el vecino más cercano gana`);
      visited.set(`${idx + 1} nodos visitados de ${NPTS}`);
    },
  };
}
