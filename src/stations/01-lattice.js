/* 01 — La red cristalina.
   Diamond-cubic silicon, built from the real basis: FCC sites plus the same
   four shifted by (1/4,1/4,1/4). Bonds are drawn wherever two atoms sit at
   a*sqrt(3)/4, which is the actual tetrahedral bond length, not a guess.
   Two substituted atoms carry the doping story; a cloud of carriers carries
   the one fact that matters: thermal motion is huge and drift is tiny. */

import {
  THREE, V, P, rng, clamp, line, caliper, tag, caps, boxEdges,
  mEmis, mStd, mLine, arrow,
} from '../lib/kit.js';

const CELL = 2.4;          // world units per unit cell
const N = 3;               // cells per axis
const SPAN = CELL * N;

const FCC = [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]];
const BASIS = [...FCC, ...FCC.map(([x, y, z]) => [x + .25, y + .25, z + .25])];

export default function create() {
  const g = new THREE.Group();
  const R = rng(0x51110014);

  /* --- atoms ------------------------------------------------------------- */
  const sites = [];
  const key = new Set();
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
    for (const [fx, fy, fz] of BASIS) {
      const x = (i + fx) * CELL, y = (j + fy) * CELL, z = (k + fz) * CELL;
      const id = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
      if (key.has(id)) continue;
      key.add(id);
      sites.push(new THREE.Vector3(x, y, z));
    }
  }
  const centre = new THREE.Vector3(SPAN / 2, SPAN / 2, SPAN / 2);
  sites.forEach(s => s.sub(centre));

  // Two sites are replaced by dopants; the rest are silicon.
  const donorIdx = 96, acceptorIdx = 41;
  const siMat = mStd(0x8f9aa6, { rough: .32, metal: .55 });
  const atomGeo = new THREE.SphereGeometry(.19, 18, 14);
  const si = new THREE.InstancedMesh(atomGeo, siMat, sites.length);
  const m4 = new THREE.Matrix4();
  sites.forEach((p, i) => {
    const s = (i === donorIdx || i === acceptorIdx) ? 0.001 : 1;
    m4.makeScale(s, s, s).setPosition(p);
    si.setMatrixAt(i, m4);
  });
  si.instanceMatrix.needsUpdate = true;
  g.add(si);

  const donor = new THREE.Mesh(new THREE.SphereGeometry(.25, 20, 16), mEmis(P.signal, 1.5, { rough: .25 }));
  donor.position.copy(sites[donorIdx]);
  const acceptor = new THREE.Mesh(new THREE.SphereGeometry(.25, 20, 16), mEmis(P.red, 1.4, { rough: .25 }));
  acceptor.position.copy(sites[acceptorIdx]);
  g.add(donor, acceptor);

  /* --- bonds: exactly a*sqrt(3)/4 ---------------------------------------- */
  const bondLen = CELL * Math.sqrt(3) / 4;
  const pts = [];
  const cellSize = bondLen * 1.15;
  const bins = new Map();
  const bkey = (p) => `${Math.floor(p.x / cellSize)},${Math.floor(p.y / cellSize)},${Math.floor(p.z / cellSize)}`;
  sites.forEach((p, i) => { const k = bkey(p); (bins.get(k) || bins.set(k, []).get(k)).push(i); });
  const tol = bondLen * .08;
  for (let i = 0; i < sites.length; i++) {
    const p = sites[i];
    const cx = Math.floor(p.x / cellSize), cy = Math.floor(p.y / cellSize), cz = Math.floor(p.z / cellSize);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const b = bins.get(`${cx + dx},${cy + dy},${cz + dz}`);
      if (!b) continue;
      for (const j of b) {
        if (j <= i) continue;
        const d = p.distanceTo(sites[j]);
        if (Math.abs(d - bondLen) < tol) pts.push(p, sites[j]);
      }
    }
  }
  const bondGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const bonds = new THREE.LineSegments(bondGeo, mLine(0x5a6470, .55));
  g.add(bonds);

  /* --- the cell being measured ------------------------------------------- */
  const cellBox = boxEdges(CELL, CELL, CELL, P.brass, .8);
  cellBox.position.set(-SPAN / 2 + CELL / 2, -SPAN / 2 + CELL / 2, -SPAN / 2 + CELL / 2);
  g.add(cellBox);
  const c0 = cellBox.position.clone().add(V(-CELL / 2, -CELL / 2, CELL / 2));
  g.add(caliper(c0, c0.clone().add(V(CELL, 0, 0)), 'a = 5.431 Å', { up: V(0, 0, 1), size: .21 }));

  /* --- carriers: thermal jitter with a small biased drift ----------------- */
  const NE = 34;
  const eGeo = new THREE.SphereGeometry(.062, 10, 8);
  const carriers = new THREE.InstancedMesh(eGeo, mEmis(P.signalHi, 1.7), NE);
  carriers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  carriers.frustumCulled = false;
  const pos = [], vel = [];
  for (let i = 0; i < NE; i++) {
    pos.push(new THREE.Vector3((R() - .5) * SPAN, (R() - .5) * SPAN, (R() - .5) * SPAN));
    vel.push(new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize());
  }
  g.add(carriers);

  // trails: one short polyline per carrier, showing the jitter it just made
  const TRAIL = 6;
  const trailGeo = new THREE.BufferGeometry();
  const trailPos = new Float32Array(NE * TRAIL * 2 * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const history = pos.map(p => Array.from({ length: TRAIL }, () => p.clone()));
  const trails = new THREE.LineSegments(trailGeo, mLine(P.signal, .17));
  trails.frustumCulled = false;
  g.add(trails);

  /* --- the field --------------------------------------------------------- */
  const fy = -SPAN / 2 - .9;
  g.add(arrow(V(-SPAN / 2, fy, 0), V(SPAN / 2, fy, 0), { color: P.brass, head: .34, width: .016 }));
  g.add(caps('campo eléctrico  E', [0, fy - .48, 0], { size: .17, color: P.brass }));

  /* --- annotation -------------------------------------------------------- */
  g.add(tag('Si — 4 enlaces satisfechos', sites[60], V(2.0, 1.5, .6), { size: .21 }));
  g.add(tag('P donante — el 5.º electrón queda casi libre', donor.position, V(2.4, .9, 1.2), { size: .21, color: P.signalHi, lead: P.signal }));
  g.add(tag('B aceptor — deja un hueco móvil', acceptor.position, V(-2.6, -1.4, .8), { size: .21, color: P.red, lead: P.red }));
  g.add(caps('velocidad térmica ≈ 10⁷ cm/s · deriva ≈ 10⁵ cm/s', [0, SPAN / 2 + 1.0, 0], { size: .175, color: P.faint }));

  /* --- motion ------------------------------------------------------------ */
  const half = SPAN / 2 + .3;
  const tmp = new THREE.Matrix4();
  let acc = 0;

  return {
    group: g,
    view: { pos: [9.8, 6.2, 11.8], target: [0, 0, 0], min: 5, max: 26, autoRotate: 0.05, fog: 0.008 },
    update(t, dt) {
      acc += dt;
      const step = dt * 3.1;
      for (let i = 0; i < NE; i++) {
        // Scattering: the direction is re-rolled constantly (that is the heat),
        // and only a small constant bias survives averaging (that is the current).
        if (R() < .22) vel[i].set(R() - .5, R() - .5, R() - .5).normalize();
        const p = pos[i];
        p.addScaledVector(vel[i], step);
        p.x += dt * 0.62;                         // drift, ~10x slower than the jitter
        if (p.x > half) p.x = -half;
        p.y = clamp(p.y, -half, half); p.z = clamp(p.z, -half, half);
        if (Math.abs(p.y) >= half) vel[i].y *= -1;
        if (Math.abs(p.z) >= half) vel[i].z *= -1;

        tmp.makeTranslation(p.x, p.y, p.z);
        carriers.setMatrixAt(i, tmp);
      }
      carriers.instanceMatrix.needsUpdate = true;

      if (acc > 1 / 30) {
        acc = 0;
        for (let i = 0; i < NE; i++) {
          const h = history[i];
          h.pop(); h.unshift(pos[i].clone());
          for (let k = 0; k < TRAIL - 1; k++) {
            const o = (i * TRAIL + k) * 6;
            trailPos[o] = h[k].x; trailPos[o + 1] = h[k].y; trailPos[o + 2] = h[k].z;
            trailPos[o + 3] = h[k + 1].x; trailPos[o + 4] = h[k + 1].y; trailPos[o + 5] = h[k + 1].z;
          }
        }
        trailGeo.attributes.position.needsUpdate = true;
      }

      donor.material.emissiveIntensity = 1.2 + .5 * Math.sin(t * 1.7);
      acceptor.material.emissiveIntensity = 1.1 + .45 * Math.sin(t * 1.7 + Math.PI);
    },
  };
}
