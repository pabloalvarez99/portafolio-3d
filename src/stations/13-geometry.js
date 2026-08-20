/* 13 — La geometría del significado.
   The space encodes what is being talked about. It does not encode what is
   true. Everything on the right is a pair of neighbours a cosine cannot tell
   apart — contradiction, negation, a changed number — and the cone on the left
   is why a threshold copied from a tutorial is a time bomb: the model never
   used the whole sphere, so the distribution can slide under your feet. */

import {
  THREE, V, P, clamp, rng, lerp, line, dashed, loop, caps, sprite, plate, num,
  mEmis, mLine, Readout,
} from '../lib/kit.js';

const TRAPS = [
  ['contradicción', '«El plazo de reembolso es de 30 días»', '«El plazo de reembolso es de 45 días»',
    0.94, 'mismo tema · hechos opuestos · la vigencia vive en el payload'],
  ['negación', '«Los reembolsos están disponibles»', '«Los reembolsos NO están disponibles»',
    0.91, 'una edición léxica mínima · una consecuencia semántica enorme'],
  ['número / entidad', '«Se despacha en 5 días hábiles»', '«Se despacha en 15 días hábiles»',
    0.96, 'vectores casi idénticos · hechos materialmente distintos'],
];

export default function create() {
  const g = new THREE.Group();

  /* --- the sphere, and the cone the model actually uses ------------------ */
  const S = new THREE.Group(); S.position.set(-5.2, .6, 0); g.add(S);
  const R = 3.5;
  for (const rot of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, 0, Math.PI / 2]]) {
    const c = [];
    for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; c.push(V(Math.cos(a) * R, Math.sin(a) * R, 0)); }
    const l = loop(c, P.rule, .5); l.rotation.set(...rot); S.add(l);
  }

  const mean = V(.42, .48, .77).normalize();
  const spread = THREE.MathUtils.degToRad(21);
  const rnd = rng(0xC05C05);
  const dots = new THREE.Group(); S.add(dots);
  const pts = [];
  const basisA = new THREE.Vector3().crossVectors(mean, V(0, 1, 0)).normalize();
  const basisB = new THREE.Vector3().crossVectors(mean, basisA).normalize();
  for (let i = 0; i < 220; i++) {
    const th = Math.acos(1 - rnd() * (1 - Math.cos(spread)));
    const ph = rnd() * Math.PI * 2;
    const d = mean.clone().multiplyScalar(Math.cos(th))
      .addScaledVector(basisA, Math.sin(th) * Math.cos(ph))
      .addScaledVector(basisB, Math.sin(th) * Math.sin(ph));
    pts.push(d.multiplyScalar(R));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const cloud = new THREE.Points(geo, new THREE.PointsMaterial({
    color: P.signal, size: .075, transparent: true, opacity: .8, toneMapped: false,
  }));
  dots.add(cloud);

  // the cone's rim, drawn so the narrowness is unmistakable
  const rim = [];
  for (let i = 0; i <= 96; i++) {
    const ph = i / 96 * Math.PI * 2;
    rim.push(mean.clone().multiplyScalar(Math.cos(spread))
      .addScaledVector(basisA, Math.sin(spread) * Math.cos(ph))
      .addScaledVector(basisB, Math.sin(spread) * Math.sin(ph))
      .multiplyScalar(R));
  }
  S.add(loop(rim, P.brassHi, .85));
  for (let i = 0; i < 96; i += 12) S.add(line([V(0, 0, 0), rim[i]], P.ruleHi, .35));
  S.add(line([V(0, 0, 0), mean.clone().multiplyScalar(R * 1.18)], P.brassHi, .95));
  S.add(sprite('dirección media', mean.clone().multiplyScalar(R * 1.35).toArray(), { size: .21, color: P.brassHi }));
  S.add(caps('anisotropía — un cono, no la esfera', [0, -R - .62, 0], { size: .2, color: P.brass }));
  S.add(caps('por eso dos textos sin relación ya empiezan en 0.55', [0, -R - 1.05, 0], { size: .185, color: P.faint }));

  // the pair whose angle the readout tracks
  const va = new THREE.Group(), vb = new THREE.Group();
  S.add(va, vb);
  const armA = line([V(0, 0, 0), V(R, 0, 0)], P.violet, 1); va.add(armA);
  const armB = line([V(0, 0, 0), V(R, 0, 0)], P.green, 1); vb.add(armB);
  const tipA = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 10), mEmis(P.violet, 2.0)); tipA.position.x = R; va.add(tipA);
  const tipB = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 10), mEmis(P.green, 2.0)); tipB.position.x = R; vb.add(tipB);

  /* --- the traps ---------------------------------------------------------- */
  const T = new THREE.Group(); T.position.set(6.9, .4, 0); g.add(T);
  T.add(caps('tres trampas que el coseno no ve', [0, 4.62, 0], { size: .21, color: P.brass }));
  const cards = TRAPS.map(([name, s1, s2, cos, note], i) => {
    const c = plate(11.2, 2.5, { color: 0x1e1a14, border: P.rule, opacity: .93 });
    c.position.set(0, 3.05 - i * 2.85, 0); T.add(c);
    c.add(caps(`trampa ${i + 1} · ${name}`, [-4.1, .92, .02], { size: .17, color: P.red }));
    c.add(sprite(s1, [-.55, .34, .02], { size: .205, color: P.paper }));
    c.add(sprite(s2, [-.55, -.14, .02], { size: .205, color: P.paper }));
    c.add(caps(note, [-.2, -.72, .02], { size: .185, color: P.faint }));
    const val = new Readout(cos.toFixed(2), { size: .34, color: P.red, align: 'center' });
    val.at(4.55, .18, .02); c.add(val.sprite);
    c.add(caps('cos θ', [4.55, -.36, .02], { size: .145, color: P.faint }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 2.5), mEmis(P.red, .5, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .014; c.add(glow);
    return { c, glow, cos, val };
  });

  /* --- the score ruler ---------------------------------------------------- */
  const RU = new THREE.Group(); RU.position.set(0, -6.4, 0); g.add(RU);
  const L = 15.0, LO = .40, HI = 1.00;
  const sx = (s) => -L / 2 + (s - LO) / (HI - LO) * L;
  RU.add(line([V(-L / 2, 0, 0), V(L / 2, 0, 0)], P.ruleHi, .9));
  for (let s = LO; s <= HI + 1e-6; s += .05) {
    const x = sx(s), major = Math.abs(s * 10 - Math.round(s * 10)) < 1e-6;
    RU.add(line([V(x, 0, 0), V(x, major ? -.22 : -.12, 0)], P.ruleHi, major ? .9 : .5));
    if (major) RU.add(num(s.toFixed(1), [x, -.46, 0], { size: .185, color: P.faint }));
  }
  const band = (a, b, col, txt, y) => {
    const w = sx(b) - sx(a);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, .34), mEmis(col, .9, { opacity: .3 }));
    m.material.transparent = true;
    m.position.set((sx(a) + sx(b)) / 2, y, 0); RU.add(m);
    RU.add(caps(txt, [(sx(a) + sx(b)) / 2, y + .42, 0], { size: .16, color: col }));
    return m;
  };
  const bUn = band(.55, .71, P.faint, 'sin relación  0.55 – 0.71', .52);
  const bRel = band(.78, .83, P.green, 'relacionados  0.78 – 0.83', 1.02);
  const thr = new THREE.Group(); RU.add(thr);
  thr.add(line([V(0, -.35, .02), V(0, 1.65, .02)], P.red, 1));
  thr.add(num('score_threshold = 0.75', [0, 1.95, .02], { size: .185, color: P.red }));
  thr.position.x = sx(.75);
  const alarm = new Readout('', { size: .22, color: P.faint, align: 'center' });
  alarm.at(0, -1.05, 0); RU.add(alarm.sprite);

  const cosOut = new Readout('', { size: .3, color: P.paper, align: 'center' });
  cosOut.at(-6.6, -2.75, 0); g.add(cosOut.sprite);

  g.add(caps('el espacio codifica de qué se habla; no codifica qué es cierto', [0, 6.1, 0], { size: .225, color: P.brass }));
  g.add(caps('alerta sobre la distribución, no sobre el score — y mide recall@k contra fuerza bruta, no un umbral heredado',
    [0, -8.5, 0], { size: .19, color: P.brass }));
  g.add(caps('retrieval propone, generation dispone', [0, -9.0, 0], { size: .2, color: P.violet }));

  /* --- motion ------------------------------------------------------------- */
  const CYCLE = 18.0;
  return {
    group: g,
    view: { pos: [1.5, 2.6, 30], target: [0, -1.2, 0], min: 13, max: 46, autoRotate: 0, fog: .0035 },
    update(t) {
      // the two probe vectors sweep through the cone; the readout is the real
      // cosine between them, so the narrow useful band is visible, not asserted
      const ang = .30 + .22 * Math.sin(t * .45);
      const roll = t * .22;
      const dirA = mean.clone().multiplyScalar(Math.cos(ang))
        .addScaledVector(basisA, Math.sin(ang) * Math.cos(roll))
        .addScaledVector(basisB, Math.sin(ang) * Math.sin(roll));
      const dirB = mean.clone().multiplyScalar(Math.cos(ang * .45))
        .addScaledVector(basisA, Math.sin(ang * .45) * Math.cos(roll + 2.1))
        .addScaledVector(basisB, Math.sin(ang * .45) * Math.sin(roll + 2.1));
      va.quaternion.setFromUnitVectors(V(1, 0, 0), dirA);
      vb.quaternion.setFromUnitVectors(V(1, 0, 0), dirB);
      const cos = dirA.dot(dirB);
      cosOut.set(`cos θ = ${cos.toFixed(3)}`);
      cosOut.color(cos > .78 ? '#86b96b' : '#a89e8d');

      // trap spotlight
      const k = Math.floor(t / 2.6) % TRAPS.length;
      cards.forEach((c, i) => {
        const target = i === k ? .07 : 0;
        c.glow.material.opacity += (target - c.glow.material.opacity) * .12;
        c.c.userData.edge.material.color.setHex(i === k ? P.red : P.rule);
      });

      // the version bump: the whole distribution slides 0.05 down and a fixed
      // threshold starts returning empty without a single error being raised
      const u = (t % CYCLE) / CYCLE;
      const shift = u > .5 ? clamp((u - .5) / .12, 0, 1) * -.05 : 0;
      const nudge = sx(.55 + shift) - sx(.55);
      bUn.position.x = (sx(.55) + sx(.71)) / 2 + nudge;
      bRel.position.x = (sx(.78) + sx(.83)) / 2 + nudge;
      const empty = .78 + shift < .75;   // the good band's floor crosses the line
      alarm.set(shift < -.04
        ? (empty ? 'sube de versión el modelo · la distribución baja 0.05 · el umbral devuelve vacío en silencio'
          : 'sube de versión el modelo · la distribución baja 0.05')
        : 'un umbral fijo es superstición, no una métrica');
      alarm.color(shift < -.04 ? '#d4574a' : '#6b6257');
      cards.forEach(c => { c.val.set((c.cos + shift).toFixed(2)); });
    },
  };
}
