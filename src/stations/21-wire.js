/* 21 — El cable.
   The answer leaves the process, gets serialised, encrypted, split into
   packets, and travels as light through glass at two thirds of c. The 82 ms
   floor between Santiago and Virginia is not an engineering problem — it is
   electrodynamics. Which is the entire argument for the edge: not to compute
   faster, but to be closer. */

import {
  THREE, V, P, clamp, frac, line, dashed, loop, caps, sprite, plate, num, tube, curveOf,
  mEmis, Readout, Flow,
} from '../lib/kit.js';

const R = 5.0;
const C_FIBER = 200_000;       // km/s — two thirds of c in glass
const SITES = {
  scl: { lat: -33.45, lon: -70.67, t: 'Santiago' },
  iad: { lat: 37.43, lon: -78.66, t: 'Virginia' },
  pop: { lat: -23.55, lon: -46.63, t: 'PoP · São Paulo' },
};
const KM = { iad: 8200, pop: 2600 };

const toXYZ = (lat, lon, r = R) => {
  const a = THREE.MathUtils.degToRad(lat), b = THREE.MathUtils.degToRad(lon);
  return V(r * Math.cos(a) * Math.cos(b), r * Math.sin(a), -r * Math.cos(a) * Math.sin(b));
};

function greatCircle(a, b, bulge = .12, seg = 96) {
  const u = a.clone().normalize(), v = b.clone().normalize();
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const k = i / seg;
    const p = u.clone().lerp(v, k).normalize();
    const lift = 1 + bulge * Math.sin(Math.PI * k);
    pts.push(p.multiplyScalar(R * lift));
  }
  return pts;
}

export default function create() {
  const g = new THREE.Group();

  /* --- the globe ---------------------------------------------------------- */
  const globe = new THREE.Group(); globe.position.set(-3.4, 0, 0); g.add(globe);
  const body = new THREE.Mesh(new THREE.SphereGeometry(R * .995, 48, 36),
    new THREE.MeshStandardMaterial({ color: 0x1e1a14, roughness: .95, metalness: .05 }));
  globe.add(body);
  for (let la = -60; la <= 60; la += 30) {
    const pts = [];
    for (let i = 0; i <= 128; i++) pts.push(toXYZ(la, i / 128 * 360 - 180, R * 1.001));
    globe.add(loop(pts, P.rule, la === 0 ? .7 : .35));
  }
  for (let lo = -180; lo < 180; lo += 30) {
    const pts = [];
    for (let i = 0; i <= 64; i++) pts.push(toXYZ(-90 + i / 64 * 180, lo, R * 1.001));
    globe.add(line(pts, P.rule, .3));
  }

  const marks = {};
  for (const [k, s] of Object.entries(SITES)) {
    const p = toXYZ(s.lat, s.lon, R * 1.01);
    const m = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), mEmis(k === 'pop' ? P.violet : P.brassHi, 2.2));
    m.position.copy(p); globe.add(m);
    const lab = sprite(s.t, p.clone().multiplyScalar(1.16).toArray(),
      { size: .24, color: k === 'pop' ? P.violet : P.brassHi });
    globe.add(lab);
    marks[k] = m;
  }

  const scl = toXYZ(SITES.scl.lat, SITES.scl.lon);
  const arcLong = greatCircle(scl, toXYZ(SITES.iad.lat, SITES.iad.lon), .13);
  const arcShort = greatCircle(scl, toXYZ(SITES.pop.lat, SITES.pop.lon), .06);
  globe.add(line(arcLong, P.brass, .85));
  globe.add(dashed(arcShort, P.violet, { dash: .16, gap: .12, opacity: .8 }));

  const curveLong = curveOf(arcLong, .5);
  const curveShort = curveOf(arcShort, .5);
  const flowLong = new Flow(curveLong, { count: 16, color: P.brassHi, size: .062, speed: .34, jitter: 0, seed: 21 });
  const flowShort = new Flow(curveShort, { count: 8, color: P.violet, size: .055, speed: .95, jitter: 0, seed: 22 });
  globe.add(flowLong.mesh, flowShort.mesh);

  /* --- the arithmetic ----------------------------------------------------- */
  const A = new THREE.Group(); A.position.set(8.6, 2.2, 0); g.add(A);
  A.add(plate(9.4, 6.4, { color: 0x1e1a14, border: P.rule, opacity: .95 }));
  A.add(caps('la cuenta', [0, 2.72, .02], { size: .19, color: P.brass }));
  const LINES = [
    ['velocidad en fibra', '≈ 200 000 km/s   (⅔ c)'],
    ['Santiago → Virginia', '≈ 8 200 km'],
    ['ida', '≈ 41 ms'],
    ['piso teórico ida y vuelta', '≈ 82 ms'],
    ['RTT real medido', '≈ 120 – 180 ms'],
    ['MTU Ethernet', '1500 B'],
    ['handshake TLS 1.3', '1 RTT  ·  0-RTT en reanudación'],
    ['HTTP/3', 'QUIC sobre UDP'],
  ];
  LINES.forEach(([a, b], i) => {
    const y = 2.15 - i * .6;
    A.add(sprite(a, [-2.5, y, .02], { size: .2, color: P.soft }));
    A.add(num(b, [2.35, y, .02], { size: .2, color: P.brassHi }));
  });
  A.add(caps('ninguna optimización de servidor recorta los 82 ms que la luz tarda en ir y volver',
    [0, -2.62, .02], { size: .185, color: P.faint }));

  /* --- the packets -------------------------------------------------------- */
  const PK = new THREE.Group(); PK.position.set(8.6, -3.9, 0); g.add(PK);
  PK.add(caps('la respuesta, partida en paquetes de 1500 B', [0, 1.15, 0], { size: .175, color: P.brass }));
  const chips = [];
  for (let i = 0; i < 9; i++) {
    const c = plate(.86, .62, { color: 0x1e1a14, border: P.rule, opacity: .9 });
    c.position.set(-3.6 + i * .92, .45, 0); PK.add(c);
    c.add(num(String(i + 1), [0, 0, .02], { size: .185, color: P.faint }));
    chips.push(c);
  }
  const clock = new Readout('', { size: .3, color: P.brassHi, align: 'center' });
  clock.at(0, -.3, 0); PK.add(clock.sprite);
  const stateTxt = new Readout('', { size: .21, color: P.faint, align: 'center' });
  stateTxt.at(0, -.82, 0); PK.add(stateTxt.sprite);

  /* --- why the edge exists ------------------------------------------------ */
  g.add(caps('el borde no existe para calcular más rápido — existe para estar más cerca',
    [0, -7.0, 0], { size: .215, color: P.brassHi }));
  g.add(caps('cada byte empezó como el sesgo de una nube de electrones en un canal de veinte nanómetros, veinte escalas más atrás',
    [0, -7.55, 0], { size: .185, color: P.brass }));
  g.add(caps('voltaje · lógica · un lazo estable · un byte · un token · un vector · una cita verificable — y ahora, fotones en vidrio bajo el mar',
    [0, -8.05, 0], { size: .185, color: P.faint }));

  /* --- motion ------------------------------------------------------------- */
  const RTT = (KM.iad * 2) / C_FIBER * 1000;   // ms, the floor
  const CYCLE = 6.0;
  return {
    group: g,
    view: { pos: [-.5, -.8, 24], target: [-.5, -.8, 0], min: 12, max: 40, autoRotate: 0, fog: .004 },
    update(t, dt) {
      flowLong.update(dt); flowShort.update(dt);
      globe.rotation.y += dt * .045;

      const u = frac(t / CYCLE);
      const ms = u * RTT * 1.9;      // sweeps past the floor into the real range
      clock.set(`${ms.toFixed(0)} ms`);
      clock.color(ms < RTT ? '#6fd6ff' : ms < 180 ? '#ffb765' : '#d4574a');
      stateTxt.set(ms < RTT
        ? 'todavía viajando — la luz aún no vuelve'
        : ms < 180 ? 'piso alcanzado · lo que falta es cola, TLS y cómputo' : 'fuera del rango medido');

      chips.forEach((c, i) => {
        const on = u * chips.length > i;
        c.userData.edge.material.color.setHex(on ? P.brassHi : P.rule);
        c.userData.face.material.opacity = on ? .95 : .35;
      });

      for (const [k, m] of Object.entries(marks)) {
        m.material.emissiveIntensity = 1.8 + .8 * Math.sin(t * 3 + (k === 'iad' ? 1.7 : 0));
      }
    },
  };
}
