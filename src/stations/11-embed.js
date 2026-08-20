/* 11 — La tabla de embeddings.
   An integer goes in; 1536 floats come out. The lookup itself is a pointer
   jump — E[token_id] — and that is the whole operation. All the semantics live
   in how those rows were trained, none of it in the arithmetic. What the
   drawing insists on is the other half: the row is 6.1 KB, and a million rows
   are 6.1 GB, which is why quantisation is architecture and not an afterthought. */

import {
  THREE, V, P, clamp, rng, smoothstep, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const TOKENS = [
  ['«genera»', 41_063],
  ['«ción»', 4_711],
  ['« reembolso»', 68_902],
  ['«30»', 966],
  ['« días»', 12_337],
];

const ROWS = 22, COLS = 26;   // the matrix as drawn
const DIMS = 64;              // dims sampled from the 1536

export default function create() {
  const g = new THREE.Group();

  /* --- the incoming id ---------------------------------------------------- */
  const inp = new THREE.Group(); inp.position.set(-8.9, 0, 0); g.add(inp);
  inp.add(plate(3.1, 1.5, { color: 0x1e1a14, border: P.violet, opacity: .95 }));
  const tokText = new Readout('', { size: .28, color: P.paper, align: 'center' });
  tokText.at(0, .32, .02); inp.add(tokText.sprite);
  const idText = new Readout('', { size: .26, color: P.violet, align: 'center' });
  idText.at(0, -.28, .02); inp.add(idText.sprite);
  inp.add(caps('un entero', [0, .95, .02], { size: .185, color: P.faint }));

  /* --- the matrix --------------------------------------------------------- */
  const mat = new THREE.Group(); mat.position.set(-1.6, 0, 0); g.add(mat);
  const CW = .26, CH = .26;
  const MW = COLS * CW, MH = ROWS * CH;
  mat.add(plate(MW + .5, MH + .5, { color: 0x1e1a14, border: P.brass, opacity: .95 }));
  const rowGlows = [];
  for (let r = 0; r < ROWS; r++) {
    const y = MH / 2 - CH * (r + .5);
    for (let c = 0; c < COLS; c++) {
      const x = -MW / 2 + CW * (c + .5);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(CW * .8, CH * .8), mEmis(0x3d6b80, .3, { opacity: .22 }));
      m.material.transparent = true; m.position.set(x, y, .01);
      mat.add(m);
    }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(MW, CH * .92), mEmis(P.brassHi, .5, { opacity: 0 }));
    gl.material.transparent = true; gl.position.set(0, y, .02);
    mat.add(gl); rowGlows.push(gl);
  }
  mat.add(caps('E  —  la matriz de embeddings', [0, MH / 2 + .55, .02], { size: .2, color: P.brass }));
  mat.add(num('V = 100 277 filas', [-MW / 2 - 1.5, 0, .02], { size: .19, color: P.soft }));
  mat.add(num('d = 1536 columnas', [0, -MH / 2 - .52, .02], { size: .19, color: P.soft }));
  mat.add(num('154 M parámetros', [0, -MH / 2 - .95, .02], { size: .2, color: P.brassHi }));
  g.add(arrow(V(-7.2, 0, 0), V(-1.6 - MW / 2 - .4, 0, 0), { color: P.violet, head: .26, width: .017 }));
  g.add(caps('E[token_id] — un salto de puntero', [-5.0, .48, 0], { size: .185, color: P.faint }));

  /* --- the vector out ----------------------------------------------------- */
  const vec = new THREE.Group(); vec.position.set(6.9, 1.5, 0); g.add(vec);
  vec.add(caps('el vector — 1536 dimensiones (se dibujan 64)', [0, 2.35, 0], { size: .175, color: P.brass }));
  const BW = .085, VW = DIMS * BW;
  vec.add(line([V(-VW / 2, 0, 0), V(VW / 2, 0, 0)], P.ruleHi, .7));
  const bars = [];
  for (let i = 0; i < DIMS; i++) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(BW * .72, 1), mEmis(P.signal, 1.1, { opacity: .85 }));
    b.material.transparent = true;
    b.position.set(-VW / 2 + BW * (i + .5), 0, .01);
    b.scale.y = .01;
    vec.add(b); bars.push(b);
  }
  vec.add(dashed([V(-VW / 2, 1.5, 0), V(VW / 2, 1.5, 0)], P.rule, { dash: .1, gap: .09, opacity: .45 }));
  vec.add(dashed([V(-VW / 2, -1.5, 0), V(VW / 2, -1.5, 0)], P.rule, { dash: .1, gap: .09, opacity: .45 }));
  vec.add(num('+1', [VW / 2 + .42, 1.5, 0], { size: .185, color: P.faint }));
  vec.add(num('−1', [VW / 2 + .42, -1.5, 0], { size: .185, color: P.faint }));
  g.add(arrow(V(-1.6 + MW / 2 + .4, .6, 0), V(6.9 - VW / 2 - .35, 1.5, 0), { color: P.signal, head: .26, width: .017 }));

  /* --- what a row costs --------------------------------------------------- */
  const cost = new THREE.Group(); cost.position.set(2.4, -5.1, 0); g.add(cost);
  cost.add(caps('lo que pesa una fila', [0, 1.7, 0], { size: .19, color: P.brass }));
  const COSTS = [
    ['float32', 6.1, '6.1 KB', '6.1 GB por millón', P.signal],
    ['int8', 1.5, '1.5 KB', '1.5 GB — recall medible menos', P.brassHi],
    ['binario', .19, '192 B', '192 MB — 32× menos', P.violet],
  ];
  const blocks = COSTS.map(([name, kb, size, note, col], i) => {
    const y = 1.05 - i * .86;
    const w = (kb / 6.1) * 6.4;
    cost.add(sprite(name, [-4.6, y, 0], { size: .21, color: P.soft }));
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1, .44), mEmis(col, .9, { opacity: .55 }));
    b.material.transparent = true;
    b.scale.x = w; b.position.set(-3.2 + w / 2, y, 0);
    cost.add(b);
    cost.add(num(size, [-3.2 + w + .75, y, 0], { size: .2, color: col }));
    cost.add(caps(note, [4.5, y, 0], { size: .185, color: P.faint }));
    return b;
  });
  cost.add(caps('la dimensión es capacidad, y la capacidad cuesta RAM', [0, -1.62, 0], { size: .185, color: P.brass }));

  /* --- the honest footnote ----------------------------------------------- */
  g.add(caps('el embedder falso de P1 tiene dim 32 y es determinista — sirve para probar la tubería, no la geometría',
    [0, -7.5, 0], { size: .185, color: P.violet }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 2.4;
  // one deterministic row of values per token, so the same id always looks the same
  const VALUES = TOKENS.map((_, k) => {
    const r = rng(0x9e3779b9 ^ (k * 2654435761));
    return Array.from({ length: DIMS }, () => (r() * 2 - 1) * (.35 + r() * .65));
  });
  const ROWOF = TOKENS.map((_, k) => 3 + ((k * 7) % (ROWS - 6)));

  return {
    group: g,
    view: { pos: [0, 1.2, 26], target: [0, -1.4, 0], min: 12, max: 40, fog: .004 },
    update(t) {
      const k = Math.floor(t / BEAT) % TOKENS.length;
      const sub = (t % BEAT) / BEAT;
      const [txt, id] = TOKENS[k];
      tokText.set(txt);
      idText.set(id.toLocaleString('es-CL').replace(/,/g, ' '));

      const hot = ROWOF[k];
      rowGlows.forEach((gl, i) => {
        const target = i === hot ? .3 * (sub < .12 ? sub / .12 : 1) : 0;
        gl.material.opacity += (target - gl.material.opacity) * .18;
      });

      const fill = smoothstep(clamp((sub - .18) / .3, 0, 1));
      const vals = VALUES[k];
      bars.forEach((b, i) => {
        const on = i / DIMS < fill;
        const v = on ? vals[i] : 0;
        const h = Math.abs(v) * 1.5;
        b.scale.y = Math.max(.01, h);
        b.position.y = (v >= 0 ? h / 2 : -h / 2);
        b.material.color.setHex(v >= 0 ? P.signal : P.violet);
        b.material.emissive.setHex(v >= 0 ? P.signal : P.violet);
      });

      blocks.forEach((b, i) => { b.material.emissiveIntensity = .8 + .3 * (.5 + .5 * Math.sin(t * 1.6 + i)); });
    },
  };
}
