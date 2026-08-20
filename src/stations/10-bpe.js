/* 10 — BPE.
   Nobody decided that «token» is a word. An algorithm counted adjacent pairs in
   a corpus, fused the most frequent, and repeated V times. The ladder below is
   that loop running: bytes at the top, learned pieces at the bottom. The merge
   trace is illustrative — the real table is frozen statistics over billions of
   characters — but the mechanism is exactly this and nothing more. */

import {
  THREE, V, P, clamp, smoothstep, line, caps, sprite, plate, num,
  mEmis, Readout,
} from '../lib/kit.js';

const WORD = ['g', 'e', 'n', 'e', 'r', 'a', 'c', 'i', 'ó', 'n'];
// index of the left member of the pair fused at each step
const MERGES = [6, 7, 6, 0, 1, 2, 0, 0];

const RATIOS = [
  ['inglés', 4.0, P.signal],
  ['español', 3.5, P.brassHi],
  ['código', 3.0, P.violet],
];

export default function create() {
  const g = new THREE.Group();

  /* --- build every row of the ladder up front ---------------------------- */
  const rows = [{ pieces: WORD.slice(), made: -1, pair: null }];
  for (const at of MERGES) {
    const prev = rows[rows.length - 1].pieces;
    const pieces = prev.slice();
    const fused = pieces[at] + pieces[at + 1];
    pieces.splice(at, 2, fused);
    rows.push({ pieces, made: at, pair: [at, at + 1] });
  }

  const CW = .46, GAP = .1, RY = .78, TOP = 3.3;
  const chips = [];      // chips[r][i]
  rows.forEach((row, r) => {
    const widths = row.pieces.map(p => Math.max(CW, p.length * CW * .82));
    const total = widths.reduce((a, b) => a + b, 0) + GAP * (widths.length - 1);
    let x = -total / 2;
    const line_ = [];
    row.pieces.forEach((p, i) => {
      const w = widths[i];
      const cx = x + w / 2; x += w + GAP;
      const isNew = i === row.made;
      const card = plate(w, .58, { color: 0x1e1a14, border: isNew ? P.brassHi : P.rule, opacity: .95 });
      card.position.set(cx, TOP - r * RY, 0);
      g.add(card);
      card.add(sprite(p, [0, 0, .02], { size: .26, color: isNew ? P.brassHi : P.paper }));
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, .58), mEmis(P.brassHi, .5, { opacity: 0 }));
      glow.material.transparent = true; glow.position.z = .014; card.add(glow);
      line_.push({ card, glow, cx, w, isNew });
    });
    chips.push(line_);
    g.add(num(String(r), [-total / 2 - .75, TOP - r * RY, 0], { size: .17, color: P.faint }));
  });

  // vertical guides from a fused pair down to the piece it became
  rows.forEach((row, r) => {
    if (!row.pair) return;
    const above = chips[r - 1], here = chips[r][row.made];
    for (const i of row.pair) {
      g.add(line([
        V(above[i].cx, TOP - (r - 1) * RY - .3, 0),
        V(here.cx, TOP - r * RY + .3, 0),
      ], P.ruleHi, .55));
    }
  });

  g.add(caps('cada paso funde el par adyacente más frecuente del corpus', [0, TOP + .82, 0], { size: .19, color: P.brass }));
  g.add(caps(`«generación» — ${WORD.length} bytes  →  ${rows[rows.length - 1].pieces.length} tokens`,
    [0, TOP - rows.length * RY - .18, 0], { size: .2, color: P.paper }));
  g.add(caps('traza ilustrativa: la tabla real es estadística de un corpus, congelada',
    [0, TOP - rows.length * RY - .64, 0], { size: .165, color: P.faint }));

  /* --- the vocabulary ----------------------------------------------------- */
  const voc = new THREE.Group(); voc.position.set(-7.4, 1.5, 0); g.add(voc);
  voc.add(plate(4.4, 2.5, { color: 0x1e1a14, border: P.rule, opacity: .92 }));
  voc.add(caps('vocabulario', [0, .95, .02], { size: .17, color: P.brass }));
  voc.add(num('cl100k_base', [-1.05, .38, .02], { size: .19, color: P.soft }));
  voc.add(num('100 277', [1.25, .38, .02], { size: .21, color: P.brassHi }));
  voc.add(num('o200k_base', [-1.05, -.12, .02], { size: .19, color: P.soft }));
  voc.add(num('≈ 200 000', [1.25, -.12, .02], { size: .21, color: P.brassHi }));
  voc.add(caps('reversible, sin pérdida', [0, -.68, .02], { size: .155, color: P.faint }));
  voc.add(caps('el espacio pertenece al token siguiente', [0, -1.02, .02], { size: .15, color: P.violet }));

  /* --- characters per token ---------------------------------------------- */
  const bars = new THREE.Group(); bars.position.set(7.2, 1.1, 0); g.add(bars);
  bars.add(caps('caracteres por token', [0, 2.05, 0], { size: .18, color: P.brass }));
  const fills = RATIOS.map(([name, r, col], i) => {
    const y = 1.35 - i * .95;
    bars.add(sprite(name, [-2.05, y, 0], { size: .21, color: P.soft }));
    const track = plate(3.4, .38, { color: 0x1e1a14, border: P.rule, opacity: .8 });
    track.position.set(.55, y, 0);
    bars.add(track);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1, .3), mEmis(col, 1.1, { opacity: .8 }));
    f.material.transparent = true;
    f.position.set(-1.7 + .02, 0, .02); f.scale.x = .001;
    track.add(f);
    bars.add(num(r.toFixed(1), [2.65, y, 0], { size: .2, color: col }));
    return { f, r };
  });
  bars.add(caps('el mismo texto en español cuesta ≈ 15 % más tokens que en inglés',
    [0, -1.62, 0], { size: .16, color: P.faint }));

  /* --- readout ------------------------------------------------------------ */
  const step = new Readout('', { size: .24, color: P.brassHi, align: 'center' });
  step.at(0, TOP + 1.35, 0); g.add(step.sprite);

  g.add(caps('el presupuesto de contexto se mide en tokens, no en caracteres — y la razón cambia por idioma',
    [0, TOP - rows.length * RY - 1.32, 0], { size: .19, color: P.brass }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 1.05;
  const CYCLE = BEAT * (rows.length + 2);
  return {
    group: g,
    view: { pos: [0, -.6, 24], target: [0, -.6, 0], min: 11, max: 36, fog: .004 },
    update(t) {
      const u = t % CYCLE;
      const r = clamp(Math.floor(u / BEAT), 0, rows.length - 1);
      const sub = clamp((u % BEAT) / BEAT, 0, 1);

      chips.forEach((row, i) => {
        const shown = i <= r;
        row.forEach((c) => {
          const target = shown ? (i === r ? 1 : .34) : .06;
          c.card.userData.face.material.opacity += (target * .95 - c.card.userData.face.material.opacity) * .2;
          c.card.userData.edge.material.opacity += (target - c.card.userData.edge.material.opacity) * .2;
          c.card.children.forEach(ch => { if (ch.isSprite) ch.material.opacity = target; });
          c.glow.material.opacity *= .86;
        });
      });

      // the pair about to fuse burns in the row above
      const row = rows[r];
      if (row.pair && chips[r - 1]) {
        for (const i of row.pair) chips[r - 1][i].glow.material.opacity = .34 * (1 - sub);
        chips[r][row.made].glow.material.opacity = .42 * smoothstep(sub);
      }

      step.set(r === 0
        ? 'paso 0 — bytes sueltos, sin fusiones'
        : `fusión ${r} de ${MERGES.length}  ·  «${rows[r].pieces[rows[r].made]}»`);

      fills.forEach(({ f, r: ratio }) => {
        const k = clamp((t - .3) * .6, 0, 1);
        f.scale.x = Math.max(.001, (ratio / 4.4) * 3.32 * smoothstep(k));
        f.position.x = -1.7 + f.scale.x / 2;
      });
    },
  };
}
