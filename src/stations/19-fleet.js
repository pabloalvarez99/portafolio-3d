/* 19 — Handoffs.
   Agents are not prompts with a personality: they are a protocol. One handler
   per specialist, verified at registration rather than at use. An unknown
   dispatch fails loudly. And the ledger cannot skip a number, because the
   ordinal *is* the length of the trace — so two runs of the same task on the
   free path produce identical sequences, and the book always closes on `stop`. */

import {
  THREE, V, P, clamp, smoothstep, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const ORCH = { x: -5.6, y: 4.3 };
const SPEC = {
  researcher: { x: -10.0, y: 1.5, c: P.signal },
  analyst: { x: -5.6, y: 1.5, c: P.violet },
  writer: { x: -1.2, y: 1.5, c: P.green },
};
const MAX_HANDOFFS = 4;

const RUNS = [
  {
    name: 'ruta feliz', status: 'ok',
    ev: [
      { a: 'researcher', k: 'handoff', s: 'handoff → researcher' },
      { a: 'researcher', k: 'result', s: 'researcher devuelve 4 fuentes' },
      { a: 'analyst', k: 'handoff', s: 'handoff → analyst' },
      { a: 'analyst', k: 'result', s: 'analyst devuelve 2 hallazgos' },
      { a: 'writer', k: 'handoff', s: 'handoff → writer' },
      { a: 'writer', k: 'result', s: 'writer devuelve el borrador' },
      { a: null, k: 'stop', s: '{action:"stop", reason:"complete"}' },
    ],
  },
  {
    name: 'especialista caído', status: 'degraded',
    ev: [
      { a: 'researcher', k: 'handoff', s: 'handoff → researcher' },
      { a: 'researcher', k: 'result', s: 'researcher devuelve 4 fuentes' },
      { a: 'analyst', k: 'handoff', s: 'handoff → analyst' },
      { a: 'analyst', k: 'error', s: 'analyst revienta — la corrida no muere ni disimula' },
      { a: null, k: 'stop', s: '{action:"stop", reason:"error"} · active: analyst' },
    ],
  },
  {
    name: 'presupuesto agotado', status: 'stopped',
    ev: [
      { a: 'researcher', k: 'handoff', s: 'handoff → researcher' },
      { a: 'analyst', k: 'handoff', s: 'handoff → analyst' },
      { a: 'researcher', k: 'handoff', s: 'handoff → researcher (otra vez)' },
      { a: 'writer', k: 'handoff', s: 'handoff → writer' },
      { a: null, k: 'stop', s: '{action:"stop", reason:"max_handoffs"}' },
    ],
  },
];

export default function create() {
  const g = new THREE.Group();

  /* --- the fleet ---------------------------------------------------------- */
  const orch = plate(4.6, 1.15, { color: 0x1e1a14, border: P.brassHi, opacity: .95 });
  orch.position.set(ORCH.x, ORCH.y, 0); g.add(orch);
  orch.add(num('orchestrator', [0, 0, .02], { size: .25, color: P.brassHi }));

  const cards = {};
  for (const [k, s] of Object.entries(SPEC)) {
    const c = plate(3.9, 1.05, { color: 0x1e1a14, border: P.rule, opacity: .95 });
    c.position.set(s.x, s.y, 0); g.add(c);
    c.add(num(k, [0, 0, .02], { size: .23, color: s.c }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.05), mEmis(s.c, .55, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .014; c.add(glow);
    g.add(dashed([V(ORCH.x, ORCH.y - .62, 0), V(s.x, s.y + .58, 0)], P.ruleHi, { dash: .14, gap: .12, opacity: .45 }));
    cards[k] = { c, glow, s };
  }
  g.add(caps('un handler por especialista — verificado al registrar, no al usar', [-5.6, 5.45, 0], { size: .19, color: P.brass }));
  g.add(caps('un despacho desconocido falla ruidosamente', [-5.6, .38, 0], { size: .185, color: P.faint }));
  g.add(caps('handoffs síncronos · grafo de rutas en un frozenset', [-5.6, -.02, 0], { size: .185, color: P.faint }));

  const tok = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 14), mEmis(P.paper, 1.0));
  g.add(tok);

  /* --- the ledger --------------------------------------------------------- */
  const LED = new THREE.Group(); LED.position.set(6.6, .5, 0); g.add(LED);
  const NROW = 7;
  LED.add(plate(8.4, NROW * .78 + 1.9, { color: 0x1e1a14, border: P.rule, opacity: .95 }));
  LED.add(caps('el libro mayor', [0, NROW * .39 + .62, .02], { size: .19, color: P.brass }));
  LED.add(num('sequence = len(trace)', [0, NROW * .39 + .24, .02], { size: .185, color: P.faint }));
  const ledRows = [];
  for (let i = 0; i < NROW; i++) {
    const y = NROW * .39 - .35 - i * .78;
    const r = plate(7.6, .64, { color: 0x1e1a14, border: P.rule, opacity: 0 });
    r.position.set(0, y, .02); LED.add(r);
    const seq = new Readout('', { size: .19, color: P.faint, align: 'center' });
    seq.at(-3.2, 0, .02); r.add(seq.sprite);
    const kind = new Readout('', { size: .19, color: P.paper, align: 'center' });
    kind.at(-1.5, 0, .02); r.add(kind.sprite);
    const who = new Readout('', { size: .19, color: P.soft, align: 'center' });
    who.at(1.9, 0, .02); r.add(who.sprite);
    ledRows.push({ r, seq, kind, who });
  }
  LED.add(caps('el último evento es stop en los cuatro caminos de salida', [0, -NROW * .39 - .62, .02],
    { size: .16, color: P.violet }));

  /* --- the budget --------------------------------------------------------- */
  const B = new THREE.Group(); B.position.set(-5.6, -3.5, 0); g.add(B);
  B.add(plate(8.2, 4.4, { color: 0x1e1a14, border: P.rule, opacity: .94 }));
  B.add(caps('limits.max_handoffs', [0, 1.82, .02], { size: .18, color: P.brass }));
  const pips = [];
  for (let i = 0; i < MAX_HANDOFFS; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), mEmis(P.brassHi, 1.2, { opacity: .08 }));
    p.material.transparent = true;
    p.position.set(-1.1 + i * .74, 1.15, .02); B.add(p);
    pips.push(p);
  }
  const runTxt = new Readout('', { size: .24, color: P.paper, align: 'center' });
  runTxt.at(0, .45, .02); B.add(runTxt.sprite);
  const statusTxt = new Readout('', { size: .26, color: P.green, align: 'center' });
  statusTxt.at(0, -.15, .02); B.add(statusTxt.sprite);
  B.add(caps('cuando se agota, la corrida no devuelve un 200 vacío', [0, -.78, .02], { size: .185, color: P.faint }));
  B.add(caps('devuelve un final con nombre', [0, -1.12, .02], { size: .175, color: P.brassHi }));
  B.add(num('el presupuesto de P2, un nivel más arriba:', [0, -1.62, .02], { size: .185, color: P.faint }));
  B.add(num('ya no se acotan herramientas — se acota la coordinación', [0, -1.94, .02], { size: .15, color: P.violet }));

  /* --- the reading -------------------------------------------------------- */
  const head = new Readout('', { size: .28, color: P.paper, align: 'center' });
  head.at(0, 6.4, 0); g.add(head.sprite);

  g.add(caps('un crash se contiene en el límite que el protocolo ya había dibujado — el resultado registra qué agente estaba activo',
    [0, -6.55, 0], { size: .19, color: P.brass }));
  g.add(caps('ningún evento se inserta sin renumerar, ninguno se pierde sin dejar hueco',
    [0, -7.05, 0], { size: .185, color: P.faint }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 1.35;
  return {
    group: g,
    view: { pos: [0, .4, 33], target: [-.4, -.3, 0], min: 15, max: 48, fog: .0035 },
    update(t) {
      const lens = RUNS.map(r => r.ev.length + 2);
      const cycle = lens.reduce((a, b) => a + b, 0) * BEAT;
      let u = t % cycle, ri = 0;
      while (u >= lens[ri] * BEAT) { u -= lens[ri] * BEAT; ri++; }
      const run = RUNS[ri];
      const i = clamp(Math.floor(u / BEAT), 0, run.ev.length - 1);
      const sub = clamp((u % BEAT) / BEAT, 0, 1);
      const e = run.ev[i];

      const target = e.a ? SPEC[e.a] : ORCH;
      const prev = i > 0 && run.ev[i - 1].a ? SPEC[run.ev[i - 1].a] : ORCH;
      const from = (e.k === 'handoff' || e.k === 'stop') ? ORCH : prev;
      tok.position.set(
        from.x + (target.x - from.x) * smoothstep(sub),
        from.y + (target.y - from.y) * smoothstep(sub),
        .3,
      );
      const bad = e.k === 'error';
      tok.material.color.setHex(bad ? P.red : P.paper);
      tok.material.emissive.setHex(bad ? P.red : P.paper);

      for (const [k, c] of Object.entries(cards)) {
        const on = e.a === k;
        c.glow.material.opacity += ((on ? .17 : 0) - c.glow.material.opacity) * .18;
        c.glow.material.color.setHex(bad && on ? P.red : c.s.c);
        c.c.userData.edge.material.color.setHex(on ? (bad && on ? P.red : c.s.c) : P.rule);
      }

      const used = run.ev.slice(0, i + 1).filter(x => x.k === 'handoff').length;
      pips.forEach((p, k) => {
        p.material.opacity = k < used ? .6 : .08;
        const over = run.status === 'stopped' && k === MAX_HANDOFFS - 1 && e.k === 'stop';
        p.material.color.setHex(over ? P.red : P.brassHi);
        p.material.emissive.setHex(over ? P.red : P.brassHi);
      });

      ledRows.forEach((r, k) => {
        const ev = run.ev[k];
        const shown = ev && k <= i;
        r.r.userData.face.material.opacity = shown ? .5 : 0;
        r.r.userData.edge.material.opacity = shown ? 1 : 0;
        r.r.userData.edge.material.color.setHex(shown && ev.k === 'error' ? P.red
          : shown && ev.k === 'stop' ? P.brassHi : P.rule);
        r.seq.set(shown ? String(k) : '');
        r.kind.set(shown ? ev.k : '');
        r.kind.color(!shown ? '#6b6257' : ev.k === 'error' ? '#d4574a' : ev.k === 'stop' ? '#ffb765' : '#f3ede1');
        r.who.set(shown ? (ev.a || '—') : '');
      });

      runTxt.set(`corrida: ${run.name}`);
      const done = e.k === 'stop';
      statusTxt.set(done
        ? (run.status === 'ok' ? 'status: ok' : run.status === 'degraded' ? 'status: degraded' : 'status: stopped')
        : `handoffs ${used} / ${MAX_HANDOFFS}`);
      statusTxt.color(!done ? '#a89e8d' : run.status === 'ok' ? '#86b96b' : run.status === 'degraded' ? '#d4574a' : '#ffb765');

      head.set(e.s);
      head.color(bad ? '#d4574a' : e.k === 'stop' ? '#ffb765' : '#f3ede1');
    },
  };
}
