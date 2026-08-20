/* 04 — La celda que recuerda.
   Six transistors, but the story is the loop: two inverters wired mouth to
   tail, each one proving the other right. Beside the circuit, the same fact as
   energy — a double well with a ridge between the two stable states. Writing
   is shoving the ball over the ridge; metastability is what happens if you let
   go exactly on top. */

import {
  THREE, V, P, clamp, smoothstep, line, dashed, tag, caps, sprite, plate,
  boxEdges, mEmis, mStd, mLine, curveOf, Flow, Readout,
} from '../lib/kit.js';

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

function inverter(flip) {
  const g = new THREE.Group();
  const b = box(1.5, 1.5, .6, mStd(0x24282e, { rough: .6, metal: .3 }));
  g.add(b, boxEdges(1.5, 1.5, .6, 0x4b5460, .85));
  // the triangle-and-bubble, drawn as an outline on the face
  const s = flip ? -1 : 1;
  g.add(line([V(-.45 * s, .5, .32), V(-.45 * s, -.5, .32), V(.42 * s, 0, .32), V(-.45 * s, .5, .32)], P.soft, .95));
  const bub = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 10), mStd(P.paper, { rough: .35 }));
  bub.position.set(.55 * s, 0, .3); g.add(bub);
  const glow = box(1.5, 1.5, .62, mEmis(P.signal, 0, { opacity: 0 }));
  glow.material.transparent = true; g.add(glow);
  g.userData.glow = glow;
  return g;
}

export default function create() {
  const g = new THREE.Group();

  /* --- the two inverters and the loop ------------------------------------ */
  const invL = inverter(false); invL.position.set(-1.8, 0, 0);
  const invR = inverter(true); invR.position.set(1.8, 0, 0);
  g.add(invL, invR);

  const qPos = V(.0, 1.55, 0), qbPos = V(.0, -1.55, 0);
  const loopTop = curveOf([V(-1.05, .45, 0), V(-1.0, 1.55, 0), qPos, V(1.0, 1.55, 0), V(1.05, .45, 0)], .2);
  const loopBot = curveOf([V(1.05, -.45, 0), V(1.0, -1.55, 0), qbPos, V(-1.0, -1.55, 0), V(-1.05, -.45, 0)], .2);
  const drawCurve = (c, col) => {
    const l = line(c.getPoints(80), col, .85); g.add(l); return l;
  };
  drawCurve(loopTop, 0x8b8578); drawCurve(loopBot, 0x8b8578);

  const fTop = new Flow(loopTop, { count: 10, color: P.signal, size: .06, speed: .5, seed: 11 });
  const fBot = new Flow(loopBot, { count: 10, color: P.brassHi, size: .06, speed: .5, seed: 13 });
  g.add(fTop.mesh, fBot.mesh);

  const nodeQ = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 14), mEmis(P.signalHi, 2.6));
  nodeQ.position.copy(qPos);
  const nodeQb = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 14), mEmis(P.faint, .8));
  nodeQb.position.copy(qbPos);
  g.add(nodeQ, nodeQb);

  const qOne = sprite('1', [0, 2.25, 0], { size: .5, color: P.signalHi, halo: P.signal });
  const qZero = sprite('0', [0, 2.25, 0], { size: .5, color: P.faint });
  const qbOne = sprite('1', [0, -2.3, 0], { size: .5, color: P.brassHi, halo: P.brass });
  const qbZero = sprite('0', [0, -2.3, 0], { size: .5, color: P.faint });
  g.add(qOne, qZero, qbOne, qbZero);
  g.add(caps('Q', [-.7, 2.25, 0], { size: .22, color: P.soft }));
  g.add(caps('Q̄', [-.7, -2.3, 0], { size: .22, color: P.soft }));

  /* --- access transistors, wordline, bitlines ---------------------------- */
  const access = (x) => {
    const b = box(.85, .62, .55, mStd(0x2b3a44, { rough: .55, metal: .4 }));
    b.position.set(x, 0, 0);
    const ch = box(.62, .13, .58, mEmis(P.signal, .15, { opacity: .8 }));
    ch.material.transparent = true; ch.position.set(x, 0, 0);
    g.add(b, boxEdges(.85, .62, .55, 0x3f5c6b, .8).translateX(x), ch);
    return ch;
  };
  const accL = access(-3.6), accR = access(3.6);

  const wl = box(9.6, .1, .45, mStd(P.brass, { rough: .3, metal: .85 }));
  wl.position.set(0, 1.15, -1.1); g.add(wl);
  g.add(line([V(-3.6, 1.1, -1.1), V(-3.6, .32, 0)], P.brass, .8));
  g.add(line([V(3.6, 1.1, -1.1), V(3.6, .32, 0)], P.brass, .8));
  g.add(caps('wordline', [5.5, 1.15, -1.1], { size: .2, color: P.brass }));

  const bl = (x, txt) => {
    const b = box(.09, 6.4, .35, mStd(0x7c8794, { rough: .35, metal: .8 }));
    b.position.set(x, 0, 0); g.add(b);
    g.add(caps(txt, [x, 3.55, 0], { size: .2, color: P.soft }));
    return b;
  };
  const blL = bl(-4.8, 'BL'), blR = bl(4.8, 'BL̄');
  g.add(line([V(-4.75, 0, 0), V(-4.05, 0, 0)], 0x8b8578, .9));
  g.add(line([V(4.75, 0, 0), V(4.05, 0, 0)], 0x8b8578, .9));
  g.add(line([V(-3.15, 0, 0), V(-2.6, 0, 0)], 0x8b8578, .9));
  g.add(line([V(3.15, 0, 0), V(2.6, 0, 0)], 0x8b8578, .9));

  /* --- the energy landscape ---------------------------------------------- */
  const CW = 5.2, CH = 3.2;
  const card = plate(CW, CH, { border: P.rule, opacity: .6 });
  card.position.set(0, -4.9, .0);
  g.add(card);
  const well = (x) => .55 * Math.pow(x, 4) - 1.15 * x * x;     // classic double well
  const sx = (x) => x * (CW / 2 - .55) / 1.45;
  const sy = (e) => -CH / 2 + 1.15 + (e + .6) * .95;
  const wp = [];
  for (let i = 0; i <= 120; i++) { const x = -1.45 + (i / 120) * 2.9; wp.push(V(sx(x), sy(well(x)), .01)); }
  card.add(line(wp, P.soft, .9));
  card.add(caps('0', [sx(-1.02), sy(well(-1.02)) - .34, .02], { size: .2, color: P.faint }));
  card.add(caps('1', [sx(1.02), sy(well(1.02)) - .34, .02], { size: .2, color: P.faint }));
  card.add(caps('metaestable', [0, sy(0) + .38, .02], { size: .16, color: P.red }));
  card.add(dashed([V(0, sy(0) + .22, .02), V(0, sy(0) - 1.0, .02)], P.red, { dash: .07, gap: .06, opacity: .55 }));
  card.add(caps('el paisaje de energía de un lazo de dos inversores', [0, CH / 2 - .28, .02], { size: .185, color: P.faint }));

  const ball = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 14), mEmis(P.brassHi, 3));
  ball.position.z = .06; card.add(ball);

  /* --- state readout ----------------------------------------------------- */
  const phase = new Readout('sostener', { size: .26, color: P.soft, align: 'center', width: 512 });
  phase.at(0, 4.3, 0); g.add(phase.sprite);

  /* --- annotation -------------------------------------------------------- */
  g.add(tag('la salida de A entra a B — y la de B confirma a A', invL.position, V(-3.4, 2.4, 1.4), { size: .2 }));
  g.add(tag('transistor de acceso', V(-3.6, 0, 0), V(-1.4, -2.6, 1.3), { size: .19, color: P.soft }));
  g.add(caps('el bit no se guarda: se sostiene, mientras haya V_DD', [0, -7.1, 0], { size: .2, color: P.brass }));

  /* --- motion: hold → write → settle ------------------------------------- */
  const CYCLE = 9.0;
  let q = 1;
  return {
    group: g,
    view: { pos: [0, -.6, 15.5], target: [0, -1.1, 0], min: 8, max: 26, fog: .008 },
    update(t, dt) {
      const u = (t % CYCLE) / CYCLE;
      const from = Math.floor(t / CYCLE) % 2 === 0 ? 1.02 : -1.02;
      const to = -from;
      let x, wlOn = 0, ph;

      if (u < .40) {                       // hold
        x = from; ph = 'sostener — el lazo se demuestra a sí mismo';
      } else if (u < .52) {                // wordline rises, bitlines pull
        const k = (u - .40) / .12;
        wlOn = smoothstep(k * 2);
        x = from * (1 - smoothstep(k));
        ph = 'escribir — las bitlines fuerzan el nodo contra la realimentación';
      } else if (u < .60) {                // on the ridge
        x = Math.sin(t * 22) * .05; wlOn = 1;
        ph = 'metaestable — ni 0 ni 1; cuánto tarda en caer es probabilidad';
      } else if (u < .74) {                // falls into the other well
        const k = smoothstep((u - .60) / .14);
        x = k * to;
        wlOn = 1 - k;
        ph = 'el lazo se rinde y cae al otro pozo';
      } else {
        x = to;
        ph = 'sostener — leer es medir el desbalance sin voltearla';
      }

      ball.position.set(sx(clamp(x, -1.45, 1.45)), sy(well(clamp(x, -1.45, 1.45))) + .12, .06);
      phase.set(ph);

      const hot = x > 0;
      nodeQ.material.emissiveIntensity = hot ? 2.8 : .35;
      nodeQb.material.emissiveIntensity = hot ? .35 : 2.8;
      nodeQ.material.emissive.setHex(hot ? P.signalHi : P.faint);
      nodeQb.material.emissive.setHex(hot ? P.faint : P.brassHi);
      qOne.visible = hot; qZero.visible = !hot;
      qbOne.visible = !hot; qbZero.visible = hot;
      invL.userData.glow.material.opacity = hot ? .10 : .02;
      invR.userData.glow.material.opacity = hot ? .02 : .10;

      accL.material.emissiveIntensity = .15 + wlOn * 2.4;
      accR.material.emissiveIntensity = .15 + wlOn * 2.4;
      wl.material.emissive = new THREE.Color(P.brass);
      wl.material.emissiveIntensity = wlOn * 1.6;
      blL.material.emissive = new THREE.Color(P.signal);
      blR.material.emissive = new THREE.Color(P.signal);
      blL.material.emissiveIntensity = wlOn * 1.2;
      blR.material.emissiveIntensity = wlOn * 1.2;

      fTop.mesh.visible = fBot.mesh.visible = wlOn < .2;
      if (fTop.mesh.visible) { fTop.update(dt); fBot.update(dt); }
    },
  };
}
