/* 08 — El die.
   The floorplan on the left is a real count: 132 SMs, four tensor cores each.
   The array on the right is why they exist — a systolic array, where weights
   sit still, activations march across, partial sums fall downward, and every
   cell does one multiply-accumulate per beat without ever going back to memory.
   Everything above this station is this rectangle, multiplying matrices. */

import {
  THREE, V, P, clamp, frac, line, dashed, caps, sprite, plate, num, tag,
  mEmis, mStd, Readout, boxEdges, arrow,
} from '../lib/kit.js';

const COLS = 12, ROWS = 11;      // 132 SMs
const N = 6;                     // systolic array edge

export default function create() {
  const g = new THREE.Group();

  /* --- the floorplan ----------------------------------------------------- */
  const die = new THREE.Group(); die.position.set(-6.4, 0, 0); g.add(die);
  const dw = 6.6, dh = 6.0;
  die.add(plate(dw, dh, { color: 0x1e1a14, border: P.brass, opacity: .95 }));
  die.add(caps('die  ·  814 mm²  ·  80 × 10⁹ transistores', [0, dh / 2 + .42, .02], { size: .19, color: P.brass }));

  const sms = [];
  const cw = (dw - 1.0) / COLS, ch = (dh - 2.0) / ROWS;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const x = -dw / 2 + .5 + cw * (c + .5);
    const y = -dh / 2 + 1.0 + ch * (r + .5) + (r >= 5 ? .28 : -.28);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(cw * .82, ch * .78), mEmis(0x3d6b80, .35, { opacity: .55 }));
    m.material.transparent = true;
    m.position.set(x, y, .01);
    die.add(m); sms.push(m);
  }
  // L2 band down the middle, HBM stacks on the flanks
  const l2 = new THREE.Mesh(new THREE.PlaneGeometry(dw - 1.0, .34), mEmis(P.brass, .5, { opacity: .5 }));
  l2.material.transparent = true; l2.position.set(0, 0, .012); die.add(l2);
  die.add(caps('L2 · 50 MB', [0, 0, .03], { size: .13, color: P.paper }));
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const hb = plate(.42, 1.3, { color: 0x241d12, border: P.ruleHi, opacity: .9 });
    hb.position.set(sx * (dw / 2 - .27), -1.55 + i * 1.55, .01); die.add(hb);
  }
  die.add(caps('HBM3e · 4.8 TB/s', [0, -dh / 2 - .38, .02], { size: .185, color: P.faint }));
  die.add(caps('132 SM · 528 tensor cores', [0, -dh / 2 - .74, .02], { size: .185, color: P.faint }));

  /* --- callout: one SM --------------------------------------------------- */
  const sm = new THREE.Group(); sm.position.set(-.35, 3.35, 0); g.add(sm);
  sm.add(plate(2.5, 1.9, { color: 0x1e1a14, border: P.signal, opacity: .95 }));
  sm.add(caps('un SM', [0, .78, .02], { size: .17, color: P.signal }));
  const tcs = [];
  for (let i = 0; i < 4; i++) {
    const p = plate(1.0, .58, { color: 0x1b2a33, border: P.ruleHi, opacity: .95 });
    p.position.set(-.55 + (i % 2) * 1.1, .2 - Math.floor(i / 2) * .68, .02);
    sm.add(p);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .58), mEmis(P.signal, .5, { opacity: .1 }));
    gl.material.transparent = true; gl.position.copy(p.position); gl.position.z += .01;
    sm.add(gl); tcs.push(gl);
  }
  sm.add(caps('4 tensor cores', [0, -.78, .02], { size: .145, color: P.faint }));
  g.add(line([V(-4.2, 1.9, 0), V(-1.4, 3.0, 0)], P.ruleHi, .5));

  /* --- the systolic array ------------------------------------------------ */
  const arr = new THREE.Group(); arr.position.set(4.6, -.4, 0); g.add(arr);
  const step = 1.02;
  const cells = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const x = (c - (N - 1) / 2) * step, y = ((N - 1) / 2 - r) * step;
    const p = plate(.86, .86, { color: 0x1e1a14, border: P.rule, opacity: .95 });
    p.position.set(x, y, 0); arr.add(p);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(.86, .86), mEmis(P.brassHi, .5, { opacity: 0 }));
    gl.material.transparent = true; gl.position.set(x, y, .012); arr.add(gl);
    cells.push({ gl, r, c });
  }
  const half = (N - 1) / 2 * step;
  for (let r = 0; r < N; r++) {
    const y = (half - r * step);
    arr.add(arrow(V(-half - 1.5, y, 0), V(-half - .55, y, 0), { color: P.signal, head: .2, width: .012 }));
  }
  for (let c = 0; c < N; c++) {
    const x = (c * step - half);
    arr.add(arrow(V(x, -half - .55, 0), V(x, -half - 1.5, 0), { color: P.violet, head: .2, width: .012 }));
  }
  arr.add(caps('activaciones', [-half - 2.55, 0, 0], { size: .17, color: P.signal }));
  arr.add(caps('sumas parciales', [0, -half - 1.95, 0], { size: .17, color: P.violet }));
  arr.add(caps('los pesos no se mueven — cada celda: 1 MAC por ciclo', [0, half + 1.55, 0], { size: .185, color: P.brassHi }));
  arr.add(caps('arreglo sistólico', [0, half + 1.02, 0], { size: .2, color: P.faint }));

  /* --- readouts ---------------------------------------------------------- */
  const flops = new Readout('', { size: .26, color: P.brassHi, align: 'center', width: 512 });
  flops.at(4.6, -5.0, 0); g.add(flops.sprite);
  g.add(caps('un MAC = 2 FLOP · FP16 denso ≈ 990 TFLOPS', [4.6, -5.5, 0], { size: .185, color: P.faint }));
  g.add(caps('mover datos cuesta más que calcular — el arreglo amortiza cada byte leído sobre decenas de operaciones',
    [0, -6.6, 0], { size: .185, color: P.brass }));

  /* --- motion ------------------------------------------------------------ */
  const R = (s) => (Math.sin(s * 12.9898) * 43758.5453) % 1;
  let macs = 0;
  return {
    group: g,
    view: { pos: [0, .2, 20.5], target: [0, -.6, 0], min: 11, max: 34, fog: .005 },
    update(t, dt) {
      // wavefront: cell (r,c) fires when the diagonal r+c reaches it
      const front = frac(t * .55) * (2 * N + 2);
      for (const cell of cells) {
        const d = cell.r + cell.c;
        const k = clamp(1 - Math.abs(front - d) / 1.6, 0, 1);
        cell.gl.material.opacity = k * .8;
      }
      macs += dt * 36 * N * N;
      flops.set(`${(macs / 1000).toFixed(1)} k MAC en esta pantalla`);

      for (let i = 0; i < sms.length; i++) {
        const s = Math.abs(R(i * .137 + Math.floor(t * 3) * .0173));
        sms[i].material.opacity = .28 + s * .55;
      }
      tcs.forEach((c, i) => { c.material.opacity = .08 + .5 * (.5 + .5 * Math.sin(t * 4 + i * 1.4)); });
    },
  };
}
