/* 09 — UTF-8.
   The first contract anyone imposed on top of the bits. The tape below is the
   real encoding of «Há→🜍»: ten bytes, four characters. A high byte never
   starts a character — 10xxxxxx means "I am a continuation" — and that single
   decision is why you can drop into the middle of a stream and re-align by
   walking backwards. It is also why cutting text by byte count is a bug. */

import {
  THREE, V, P, clamp, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const CHARS = [
  { ch: 'H', cp: 'U+0048', bytes: [0x48] },
  { ch: 'á', cp: 'U+00E1', bytes: [0xC3, 0xA1] },
  { ch: '→', cp: 'U+2192', bytes: [0xE2, 0x86, 0x92] },
  { ch: '🜍', cp: 'U+1F70D', bytes: [0xF0, 0x9F, 0x9C, 0x8D] },
];

const PREFIX = [
  ['0xxxxxxx', '1 byte  ·  ASCII, idéntico'],
  ['110xxxxx', '2 bytes  ·  + 1 continuación'],
  ['1110xxxx', '3 bytes  ·  + 2 continuaciones'],
  ['11110xxx', '4 bytes  ·  + 3 continuaciones'],
  ['10xxxxxx', 'continuación — nunca empieza nada'],
];

const bin = (b) => b.toString(2).padStart(8, '0');
const hx = (b) => b.toString(16).toUpperCase().padStart(2, '0');

export default function create() {
  const g = new THREE.Group();

  /* --- flatten the string into a byte tape ------------------------------- */
  const tape = [];
  CHARS.forEach((c, ci) => c.bytes.forEach((b, bi) => {
    tape.push({ b, ci, lead: bi === 0, first: bi === 0, ch: c.ch });
  }));

  const SP = 1.34, X0 = -(tape.length - 1) * SP / 2;
  const px = (i) => X0 + i * SP;

  const cells = tape.map((t, i) => {
    const col = t.lead ? P.brass : P.violet;
    const p = plate(1.14, 1.42, { color: 0x1e1a14, border: col, opacity: .95 });
    p.position.set(px(i), 0, 0);
    g.add(p);
    p.add(num(hx(t.b), [0, .42, .02], { size: .27, color: P.paper }));
    // the eight bits, split so the tag reads apart from the payload
    const tagLen = t.lead ? (t.ch === 'H' ? 1 : t.ch === 'á' ? 3 : t.ch === '→' ? 4 : 5) : 2;
    const s = bin(t.b);
    p.add(num(s.slice(0, tagLen), [-.42 + tagLen * .052, -.02, .02], { size: .145, color: col }));
    p.add(num(s.slice(tagLen), [-.42 + tagLen * .104 + (8 - tagLen) * .052, -.02, .02],
      { size: .145, color: P.soft }));
    p.add(caps(t.lead ? 'inicio' : 'sigue', [0, -.48, .02], { size: .115, color: col }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 1.42), mEmis(col, .5, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .014; p.add(glow);
    return { p, glow, t, i };
  });

  g.add(caps(`«Há→🜍»  —  4 caracteres, ${tape.length} bytes`, [0, -1.34, 0], { size: .2, color: P.faint }));

  /* --- the characters above their bytes ---------------------------------- */
  let cursor = 0;
  CHARS.forEach((c) => {
    const a = cursor, b = cursor + c.bytes.length - 1;
    cursor = b + 1;
    const mid = (px(a) + px(b)) / 2, w = (px(b) - px(a)) + 1.14;
    const card = plate(w, 1.24, { color: 0x1e1a14, border: P.rule, opacity: .9 });
    card.position.set(mid, 2.35, 0); g.add(card);
    card.add(sprite(c.ch, [0, .2, .02], { size: .46, color: P.paper }));
    card.add(num(c.cp, [0, -.34, .02], { size: .16, color: P.brassHi }));
    card.add(caps(`${c.bytes.length} B`, [0, .58, .02], { size: .12, color: P.faint }));
    g.add(line([V(mid, 1.72, 0), V(mid, .78, 0)], P.rule, .55));
  });

  /* --- the cut ------------------------------------------------------------ */
  const knife = new THREE.Group(); g.add(knife);
  knife.add(line([V(0, 1.05, .05), V(0, -1.05, .05)], P.red, .95));
  const blade = new THREE.Mesh(new THREE.ConeGeometry(.13, .3, 3), mEmis(P.red, 2.0));
  blade.rotation.z = Math.PI; blade.position.set(0, 1.22, .05); knife.add(blade);

  // the walk-back marker: what a decoder does to re-align
  const back = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), mEmis(P.green, 2.2));
  back.visible = false; g.add(back);

  const verdict = new Readout('', { size: .3, color: P.paper, align: 'center' });
  verdict.at(0, 4.35, 0); g.add(verdict.sprite);
  const note = new Readout('', { size: .21, color: P.faint, align: 'center' });
  note.at(0, 3.88, 0); g.add(note.sprite);

  /* --- the prefix table --------------------------------------------------- */
  const tbl = new THREE.Group(); tbl.position.set(0, -3.55, 0); g.add(tbl);
  tbl.add(plate(9.6, 3.5, { color: 0x1e1a14, border: P.rule, opacity: .92 }));
  tbl.add(caps('el primer byte declara el largo', [0, 1.4, .02], { size: .18, color: P.brass }));
  PREFIX.forEach((r, i) => {
    const y = .9 - i * .52;
    tbl.add(num(r[0], [-3.1, y, .02], { size: .2, color: i === 4 ? P.violet : P.brassHi }));
    tbl.add(sprite(r[1], [1.15, y, .02], { size: .195, color: i === 4 ? P.violet : P.soft }));
  });

  g.add(caps('autosincronizante: caes en cualquier byte, retrocedes hasta uno que no empiece con 10, y estás alineado',
    [0, -5.68, 0], { size: .19, color: P.brass }));
  g.add(caps('cortar por bytes parte caracteres — P4 abre con tokenize.open, no con open(encoding="utf-8")',
    [0, -6.16, 0], { size: .175, color: P.faint }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 1.55;
  return {
    group: g,
    view: { pos: [0, .4, 22], target: [0, -1.0, 0], min: 10, max: 34, fog: .004 },
    update(t) {
      const step = Math.floor(t / BEAT) % (tape.length - 1) + 1;   // cut before byte `step`
      const sub = (t % BEAT) / BEAT;
      const x = (px(step - 1) + px(step)) / 2;
      knife.position.x = x;
      knife.children[1].position.y = 1.22 + .06 * Math.sin(t * 8);

      const cut = tape[step];
      const ok = cut.lead;
      verdict.set(ok ? `corte en el byte ${step} — límite válido` : `corte en el byte ${step} — parte «${cut.ch}» al medio`);
      verdict.color(ok ? '#86b96b' : '#d4574a');

      // walking back to the lead byte is exactly the resync rule
      let lead = step;
      while (lead > 0 && !tape[lead].lead) lead--;
      if (!ok && sub > .35) {
        const k = clamp((sub - .35) / .45, 0, 1);
        back.visible = true;
        back.position.set(px(step) + (px(lead) - px(step)) * k, -1.0, .1);
        note.set('retrocede hasta el byte que no empieza con 10');
        note.color('#86b96b');
      } else {
        back.visible = false;
        note.set(ok ? 'un byte de inicio: aquí se puede cortar' : 'una secuencia rota decodifica a basura');
        note.color(ok ? '#6b6257' : '#d4574a');
      }

      cells.forEach((c) => {
        const inCut = !ok && c.t.ci === cut.ci;
        const target = inCut ? .3 : (c.i === step ? .18 : 0);
        c.glow.material.opacity += (target - c.glow.material.opacity) * .16;
        c.glow.material.color.setHex(inCut ? P.red : (c.t.lead ? P.brass : P.violet));
      });
    },
  };
}
