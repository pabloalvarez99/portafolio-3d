/* 12 — Atención.
   Every token asks, every token answers, and the weighted average of the
   answers is the new token. The matrix is QKᵀ/√d_k after a causal mask and a
   row-wise softmax: the upper triangle is −∞ because the future has not
   happened yet, and no weight is ever exactly zero, which is precisely why the
   model can blend two nearby facts into a third one that is false. */

import {
  THREE, V, P, clamp, rng, smoothstep, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const TOK = ['El', 'plazo', 'de', 'reembolso', 'es', '30', 'días'];
const N = TOK.length;
const D_K = 128;

export default function create() {
  const g = new THREE.Group();

  /* --- deterministic scores, causal mask, softmax ------------------------ */
  const r = rng(0x0A77E471);
  const raw = Array.from({ length: N }, () => Array.from({ length: N }, () => r() * 2.4 - .6));
  // a small bias so the drawing shows what attention actually does: tokens
  // lean on the nearby and on the content words behind them.
  for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) {
    raw[i][j] += 1.5 / (1 + (i - j) * .8) + (TOK[j].length > 4 ? .55 : 0);
  }
  const W = raw.map((row, i) => {
    const m = row.map((s, j) => (j > i ? -Infinity : s / Math.sqrt(D_K) * 11));
    const mx = Math.max(...m.filter(Number.isFinite));
    const e = m.map(s => (Number.isFinite(s) ? Math.exp(s - mx) : 0));
    const z = e.reduce((a, b) => a + b, 0);
    return e.map(v => v / z);
  });

  /* --- the tokens --------------------------------------------------------- */
  const CS = .92;
  const cx = (j) => (j - (N - 1) / 2) * CS;
  const top = new THREE.Group(); top.position.set(0, 4.35, 0); g.add(top);
  const tokCards = TOK.map((tk, j) => {
    const c = plate(CS * .88, .6, { color: 0x1e1a14, border: P.rule, opacity: .95 });
    c.position.set(cx(j), 0, 0); top.add(c);
    c.add(sprite(tk, [0, 0, .02], { size: .2, color: P.paper }));
    return c;
  });
  top.add(caps('X — la secuencia', [0, .62, 0], { size: .185, color: P.faint }));

  /* --- the three projections --------------------------------------------- */
  const proj = new THREE.Group(); proj.position.set(0, 3.15, 0); g.add(proj);
  [['Q = X·W_Q', -3.1, P.signal], ['K = X·W_K', 0, P.brassHi], ['V = X·W_V', 3.1, P.violet]]
    .forEach(([txt, x, col]) => {
      const p = plate(2.5, .52, { color: 0x1e1a14, border: col, opacity: .92 });
      p.position.set(x, 0, 0); proj.add(p);
      p.add(num(txt, [0, 0, .02], { size: .19, color: col }));
    });

  /* --- the score matrix --------------------------------------------------- */
  const M = new THREE.Group(); M.position.set(-2.3, -1.1, 0); g.add(M);
  const MS = .92;
  const mx = (j) => (j - (N - 1) / 2) * MS;
  const my = (i) => ((N - 1) / 2 - i) * MS;
  M.add(plate(N * MS + .4, N * MS + .4, { color: 0x1e1a14, border: P.rule, opacity: .95 }));
  const cellsM = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const masked = j > i;
    const c = new THREE.Mesh(new THREE.PlaneGeometry(MS * .86, MS * .86),
      mEmis(masked ? 0x241d12 : P.signal, masked ? .25 : 1.3, { opacity: masked ? .3 : .06 }));
    c.material.transparent = true;
    c.position.set(mx(j), my(i), .01);
    M.add(c);
    if (masked) M.add(num('−∞', [mx(j), my(i), .02], { size: .155, color: 0x5b4a32 }));
    cellsM.push({ c, i, j, masked });
  }
  for (let j = 0; j < N; j++) {
    M.add(sprite(TOK[j], [mx(j), N * MS / 2 + .38, .02], { size: .16, color: P.brassHi }));
    M.add(sprite(TOK[j], [-N * MS / 2 - .72, my(j), .02], { size: .16, color: P.signal }));
  }
  M.add(caps('clave  →', [0, N * MS / 2 + .82, .02], { size: .16, color: P.brassHi }));
  M.add(caps('consulta  ↓', [-N * MS / 2 - .72, N * MS / 2 + .38, .02], { size: .16, color: P.signal }));
  M.add(num('softmax( QKᵀ / √d_k )', [0, -N * MS / 2 - .48, .02], { size: .21, color: P.paper }));
  M.add(caps('máscara causal — el futuro todavía no ocurre', [0, -N * MS / 2 - .92, .02], { size: .185, color: P.faint }));

  // the row cursor
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(N * MS + .3, MS * .98), mEmis(P.paper, 1.1, { opacity: .07 }));
  cursor.material.transparent = true; cursor.position.z = .004; M.add(cursor);

  /* --- the weighted sum --------------------------------------------------- */
  const out = new THREE.Group(); out.position.set(5.6, -1.1, 0); g.add(out);
  out.add(caps('pesos de esta fila', [0, N * MS / 2 + .5, 0], { size: .175, color: P.brass }));
  const wBars = [];
  for (let j = 0; j < N; j++) {
    const y = my(j);
    out.add(sprite(TOK[j], [-1.35, y, 0], { size: .17, color: P.soft }));
    const track = plate(3.3, .4, { color: 0x1e1a14, border: P.rule, opacity: .75 });
    track.position.set(1.05, y, 0); out.add(track);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1, .3), mEmis(P.violet, 1.2, { opacity: .85 }));
    f.material.transparent = true; f.position.set(-1.63, 0, .02); f.scale.x = .001;
    track.add(f);
    const val = new Readout('', { size: .17, color: P.violet, align: 'left' });
    val.at(2.95, y, 0); out.add(val.sprite);
    wBars.push({ f, val });
  }
  out.add(num('Σ wⱼ · Vⱼ', [1.05, -N * MS / 2 - .5, 0], { size: .22, color: P.violet }));
  out.add(caps('ningún peso es cero exacto — la atención es blanda por construcción',
    [.9, -N * MS / 2 - .95, 0], { size: .185, color: P.faint }));

  /* --- the reading -------------------------------------------------------- */
  const head = new Readout('', { size: .28, color: P.paper, align: 'center' });
  head.at(0, 5.45, 0); g.add(head.sprite);

  /* --- the cost ----------------------------------------------------------- */
  const costs = new THREE.Group(); costs.position.set(0, -6.4, 0); g.add(costs);
  costs.add(plate(15.4, 1.5, { color: 0x1e1a14, border: P.rule, opacity: .92 }));
  [['32 cabezas', -5.9], ['d por cabeza = 128', -2.4], ['costo O(n²·d)', 1.3], ['forward 7B @ 2k ≈ 2.9 × 10¹³ FLOP', 5.3]]
    .forEach(([txt, x]) => costs.add(num(txt, [x, .32, .02], { size: .195, color: P.brassHi })));
  costs.add(caps('duplicar el contexto cuadruplica el trabajo — el presupuesto de contexto es física, no política de producto',
    [0, -.35, .02], { size: .185, color: P.brass }));

  g.add(caps('sin la división por √d_k los productos punto crecen con la dimensión, el softmax se satura, y el gradiente se apaga',
    [0, -7.62, 0], { size: .18, color: P.faint }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 1.5;
  return {
    group: g,
    view: { pos: [0, -.4, 30], target: [0, -1.2, 0], min: 13, max: 44, fog: .0035 },
    update(t) {
      const i = Math.floor(t / BEAT) % N;
      const sub = clamp((t % BEAT) / BEAT / .55, 0, 1);
      const k = smoothstep(sub);

      cursor.position.y = my(i);
      cursor.material.opacity = .05 + .04 * Math.sin(t * 3);

      cellsM.forEach(({ c, i: ci, j, masked }) => {
        if (masked) return;
        const w = W[ci][j];
        const base = .04 + w * .35;
        const target = ci === i ? .1 + w * .85 * k : base;
        c.material.opacity += (target - c.material.opacity) * .2;
      });

      tokCards.forEach((c, j) => {
        const on = j === i;
        c.userData.edge.material.color.setHex(on ? P.signal : (j < i ? P.ruleHi : P.rule));
      });

      wBars.forEach(({ f, val }, j) => {
        const w = j <= i ? W[i][j] : 0;
        f.scale.x = Math.max(.001, w * 3.2 * k);
        f.position.x = -1.63 + f.scale.x / 2;
        val.set(j <= i ? w.toFixed(3) : '—');
        val.color(j <= i ? '#a98bd6' : '#6b6257');
      });

      head.set(`consulta ${i + 1} de ${N} — «${TOK[i]}» mira ${i + 1} token${i ? 's' : ''}`);
    },
  };
}
