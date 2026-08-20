/* 05 — Ocho celdas hacen un byte.
   The same eight bits read three ways at once. Nothing about the bits chooses
   between the readings; the reader's contract does. That is the first appearance
   of the idea that P1 turns into a payload schema. */

import {
  THREE, V, P, line, dashed, caps, sprite, plate, num, tag,
  mEmis, mStd, Readout, boxEdges,
} from '../lib/kit.js';

const WORD = [0x48, 0x6F, 0x6C, 0x61];        // "Hola"
const CHARS = ['H', 'o', 'l', 'a'];
const WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1];

export default function create() {
  const g = new THREE.Group();
  const cells = [];

  /* --- the eight cells --------------------------------------------------- */
  for (let i = 0; i < 8; i++) {
    const x = -5.25 + i * 1.5;
    const c = new THREE.Group();
    c.position.set(x, 0, 0);
    const body = plate(1.24, 1.68, { color: 0x1e1a14, border: P.rule, opacity: .9 });
    c.add(body);
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.68), mEmis(P.signal, .5, { opacity: 0 }));
    lit.material.transparent = true; lit.position.z = .004; c.add(lit);
    const one = sprite('1', [0, 0, .02], { size: .62, color: P.signalHi, halo: P.signal });
    const zero = sprite('0', [0, 0, .02], { size: .62, color: P.faint });
    c.add(one, zero);
    c.add(num(String(WEIGHTS[i]), [0, 1.28, .02], { size: .2, color: P.faint }));
    c.add(caps(`b${7 - i}`, [0, -1.22, .02], { size: .15, color: P.rule }));
    g.add(c);
    cells.push({ one, zero, lit, body });
  }
  g.add(dashed([V(-6.2, 1.62, 0), V(6.2, 1.62, 0)], P.rule, { dash: .16, gap: .12, opacity: .5 }));
  g.add(caps('peso posicional', [0, 1.95, 0], { size: .185, color: P.faint }));
  g.add(boxEdges(12.4, 2.0, .2, P.ruleHi, .5));

  /* --- three readings of the same eight bits ----------------------------- */
  const READ = [
    { x: -4.2, t: 'ASCII', hint: 'una letra' },
    { x: 0, t: 'decimal', hint: 'un número' },
    { x: 4.2, t: 'hexadecimal', hint: 'una dirección, un opcode, un gris' },
  ];
  const outs = READ.map(({ x, t, hint }) => {
    const card = plate(3.5, 2.1, { border: P.rule, opacity: .6 });
    card.position.set(x, -3.6, 0);
    card.add(caps(t, [0, .74, .02], { size: .18, color: P.brass }));
    card.add(caps(hint, [0, -.78, .02], { size: .145, color: P.faint }));
    g.add(card);
    g.add(line([V(x * .55, -1.05, 0), V(x, -2.5, 0)], P.ruleHi, .45));
    const r = new Readout('', { size: .5, color: P.paper, align: 'center', width: 512 });
    r.at(0, .02, .03); card.add(r.sprite);
    return r;
  });

  /* --- the point --------------------------------------------------------- */
  g.add(caps('el tipo no está en los bits — está en el contrato de quien los lee',
    [0, -5.35, 0], { size: .21, color: P.brass }));
  g.add(caps('P1 exige source_path · title · heading · chunk_index desde la ingesta,',
    [0, -5.95, 0], { size: .185, color: P.faint }));
  g.add(caps('antes de que exista un consumidor que los pida',
    [0, -6.35, 0], { size: .185, color: P.faint }));

  const streamed = new Readout('', { size: .72, color: P.brassHi, align: 'center', width: 512 });
  streamed.at(0, 3.35, 0); g.add(streamed.sprite);
  g.add(caps('el flujo', [0, 4.15, 0], { size: .185, color: P.faint }));

  /* --- motion ------------------------------------------------------------ */
  let idx = -1;
  const flash = new Array(8).fill(0);
  return {
    group: g,
    view: { pos: [0, -1.0, 15.5], target: [0, -1.4, 0], min: 8, max: 26, fog: .006 },
    update(t, dt) {
      const k = Math.floor(t / 1.9) % WORD.length;
      if (k !== idx) {
        const prev = idx < 0 ? 0 : WORD[idx];
        idx = k;
        const b = WORD[k];
        for (let i = 0; i < 8; i++) {
          const bit = (b >> (7 - i)) & 1;
          const was = (prev >> (7 - i)) & 1;
          cells[i].one.visible = !!bit;
          cells[i].zero.visible = !bit;
          if (bit !== was) flash[i] = 1;
        }
        outs[0].set(`«${CHARS[k]}»`);
        outs[1].set(String(b));
        outs[2].set(`0x${b.toString(16).toUpperCase()}`);
        streamed.set(CHARS.slice(0, k + 1).join(''));
      }
      for (let i = 0; i < 8; i++) {
        flash[i] = Math.max(0, flash[i] - dt * 2.2);
        cells[i].lit.material.opacity = flash[i] * .32;
      }
    },
  };
}
