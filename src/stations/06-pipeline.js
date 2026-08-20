/* 06 — El pipeline.
   Five stages, all busy at once, and the price of that: the machine has to
   guess which way a branch went. Every eleventh beat it guesses wrong, and you
   watch twenty cycles of work get thrown away. This is the first station where
   an unbounded loop would be visibly fatal — the argument P2 makes explicit. */

import {
  THREE, V, P, clamp, line, dashed, caps, sprite, plate, num, tag,
  mEmis, mStd, mFlat, Readout, ring, boxEdges,
} from '../lib/kit.js';

const STAGES = [
  ['IF', 'buscar'], ['ID', 'decodificar'], ['EX', 'ejecutar'],
  ['MEM', 'memoria'], ['WB', 'escribir'],
];
const PROGRAM = [
  'ld   r1,[r2]', 'add  r3,r1,4', 'cmp  r3,r9', 'bne  loop',
  'mul  r4,r3,r3', 'st   [r5],r4', 'sub  r6,r6,1', 'shl  r7,r7,2',
];
const SLOT_X = (i) => -6.2 + i * 3.1;

export default function create() {
  const g = new THREE.Group();

  /* --- the five stages --------------------------------------------------- */
  STAGES.forEach(([k, name], i) => {
    const s = plate(2.7, 3.4, { color: 0x1e1a14, border: P.rule, opacity: .55 });
    s.position.set(SLOT_X(i), 0, -.15);
    g.add(s);
    g.add(caps(k, [SLOT_X(i), 2.05, 0], { size: .3, color: P.brass }));
    g.add(caps(name, [SLOT_X(i), -2.05, 0], { size: .17, color: P.faint }));
    if (i < 4) g.add(line([V(SLOT_X(i) + 1.42, 0, 0), V(SLOT_X(i) + 1.66, 0, 0)], P.ruleHi, .8));
  });

  /* --- instruction chips ------------------------------------------------- */
  const chips = [];
  for (let i = 0; i < 6; i++) {
    const c = plate(2.36, .92, { color: 0x1d1a12, border: P.ruleHi, opacity: .95 });
    const txt = new Readout('', { size: .21, color: P.paper, align: 'center', width: 512 });
    txt.at(0, 0, .03); c.add(txt.sprite);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.36, .92), mEmis(P.signal, .5, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .012; c.add(glow);
    c.visible = false;
    g.add(c);
    chips.push({ mesh: c, txt, glow, slot: -1, name: '', dead: false });
  }

  /* --- clock ------------------------------------------------------------- */
  const clk = new THREE.Group(); clk.position.set(-9.6, 0, 0); g.add(clk);
  const r1 = ring(1.0, { color: P.ruleHi, opacity: .85 }); r1.rotation.x = Math.PI / 2; clk.add(r1);
  const hand = line([V(0, 0, 0), V(0, .92, 0)], P.brassHi, 1); clk.add(hand);
  const tickDot = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 10), mEmis(P.brassHi, 2.2));
  clk.add(tickDot);
  clk.add(caps('reloj', [0, 1.42, 0], { size: .2, color: P.faint }));
  clk.add(num('0.25 ns', [0, -1.4, 0], { size: .2, color: P.brassHi }));
  clk.add(caps('un ciclo', [0, -1.78, 0], { size: .15, color: P.faint }));

  /* --- counters ---------------------------------------------------------- */
  const panel = plate(5.0, 3.2, { border: P.rule, opacity: .55 });
  panel.position.set(10.6, .1, -.2); panel.rotation.y = -.4; g.add(panel);
  panel.add(caps('el contador honesto', [0, 1.28, .02], { size: .16, color: P.brass }));
  const mk = (y, lbl) => {
    panel.add(caps(lbl, [-2.1, y, .02], { size: .16, color: P.faint }));
    const r = new Readout('0', { size: .28, color: P.paper, align: 'right', width: 512 });
    r.at(1.05, y, .03); panel.add(r.sprite); return r;
  };
  const cCycles = mk(.72, 'ciclos');
  const cRetired = mk(.22, 'instrucciones retiradas');
  const cIPC = mk(-.28, 'IPC');
  const cFlush = mk(-.78, 'ciclos perdidos');
  const verdict = new Readout('', { size: .21, color: P.red, align: 'center', width: 512 });
  verdict.at(0, -1.28, .03); panel.add(verdict.sprite);

  /* --- annotation -------------------------------------------------------- */
  g.add(caps('en 0.25 ns la luz recorre 7.5 cm — la única forma de ir rápido es solapar',
    [0, 3.35, 0], { size: .2, color: P.brass }));
  g.add(caps('la máquina especula: ejecuta por la rama que cree probable y descarta si erró',
    [0, -3.35, 0], { size: .185, color: P.faint }));
  g.add(dashed([V(-8, 2.7, 0), V(8, 2.7, 0)], P.rule, { dash: .16, gap: .12, opacity: .45 }));

  /* --- motion ------------------------------------------------------------ */
  const BEAT = .58;
  let beat = -1, pc = 0, cycles = 0, retired = 0, lost = 0, flushAt = -99;
  const MISPREDICT_EVERY = 11, PENALTY = 18;

  return {
    group: g,
    view: { pos: [1.5, 1.2, 19], target: [.5, 0, 0], min: 10, max: 32, fog: .006 },
    update(t, dt) {
      const b = Math.floor(t / BEAT);
      if (b !== beat) {
        beat = b; cycles++;

        // retire whatever is leaving WB, then shift everyone right
        for (const c of chips) {
          if (c.slot === 4) { if (!c.dead) retired++; c.slot = -1; c.mesh.visible = false; c.dead = false; }
        }
        for (const c of chips) if (c.slot >= 0) c.slot++;

        const flushing = cycles - flushAt < 3;
        if (cycles % MISPREDICT_EVERY === 0) {
          // Branch resolved in EX and it went the other way: everything younger dies.
          flushAt = cycles; lost += PENALTY;
          for (const c of chips) if (c.slot >= 0 && c.slot < 3) { c.dead = true; }
          verdict.set(`fallo de predicción · −${PENALTY} ciclos`);
        } else if (cycles - flushAt > 3) verdict.set('');

        // clear the dead once they have been seen
        for (const c of chips) if (c.dead && c.slot >= 2) { c.slot = -1; c.mesh.visible = false; c.dead = false; }

        // fetch a new instruction unless we are refilling after a flush
        if (!flushing) {
          const free = chips.find(c => c.slot < 0);
          if (free) {
            free.slot = 0; free.name = PROGRAM[pc % PROGRAM.length]; pc++;
            free.txt.set(free.name); free.mesh.visible = true; free.dead = false;
          }
        }

        cCycles.set(String(cycles));
        cRetired.set(String(retired));
        cIPC.set((retired / cycles).toFixed(2));
        cFlush.set(String(lost));
      }

      const u = (t / BEAT) % 1;
      for (const c of chips) {
        if (c.slot < 0) continue;
        const from = SLOT_X(clamp(c.slot - 1, 0, 4)), to = SLOT_X(clamp(c.slot, 0, 4));
        c.mesh.position.set(from + (to - from) * Math.min(1, u * 2.2), 0, .05);
        const col = c.dead ? P.red : P.signal;
        c.glow.material.color.setHex(col);
        c.glow.material.emissive.setHex(col);
        c.glow.material.opacity = c.dead ? .30 : .10 + .06 * Math.sin(t * 5 + c.slot);
        c.mesh.userData.edge.material.color.setHex(c.dead ? P.red : P.ruleHi);
      }

      hand.rotation.z = -u * Math.PI * 2;
      tickDot.position.set(Math.sin(u * Math.PI * 2) * .92, Math.cos(u * Math.PI * 2) * .92, 0);
      tickDot.material.emissiveIntensity = 1.2 + 2.2 * Math.pow(1 - u, 6);
    },
  };
}
