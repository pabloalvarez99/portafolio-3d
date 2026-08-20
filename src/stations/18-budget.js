/* 18 — El loop que debe parar.
   Plan, retrieve, critique, synthesize — and an unusual promise in the
   docstring: this terminates, and here is why. Three bounds kill three
   different infinite loops. None of them lives in the `while` condition: the
   condition is a timetable, the exception inside the state is the law. Any path
   that records step eleven under a budget of ten raises, whatever the loop
   around it believes. */

import {
  THREE, V, P, clamp, smoothstep, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const NODES = {
  plan: { x: 0, y: 3.1, t: 'plan', c: P.signal },
  retrieve: { x: 3.7, y: 0, t: 'retrieve', c: P.brassHi },
  critique: { x: 0, y: -3.1, t: 'critique', c: P.violet },
  synthesize: { x: -3.7, y: 0, t: 'synthesize', c: P.green },
};
const RING = ['plan', 'retrieve', 'critique', 'synthesize'];

const STEP_BUDGET = 10;
const TOOLS = [['search', 3], ['fetch', 2]];

const EVENTS = [
  { n: 'plan', t: 'plan — propone tres sub-preguntas' },
  { n: 'retrieve', t: 'retrieve — «plazo de reembolso»', add: 'plazo de reembolso', tool: 'search' },
  { n: 'critique', t: 'critique — falta la excepción de envíos' },
  { n: 'retrieve', t: 'retrieve — «excepción de envíos»', add: 'excepción de envíos', tool: 'search' },
  { n: 'critique', t: 'critique — vuelve a proponer la primera' },
  { n: 'retrieve', t: 'rechazada — ya está en requested, casefolded', dup: 'plazo de reembolso' },
  { n: 'retrieve', t: 'retrieve — «política 2024»', add: 'política 2024', tool: 'search' },
  { n: 'critique', t: 'critique — pide una cuarta búsqueda' },
  { n: 'retrieve', t: 'ToolBudgetExceeded — search agotó max_calls = 3', toolFail: 'search' },
  { n: 'retrieve', t: 'retrieve — «tabla de plazos»', add: 'tabla de plazos', tool: 'fetch' },
  { n: 'synthesize', t: 'synthesize — responde con la evidencia que hay' },
  { n: 'synthesize', t: 'StepBudgetExceeded — el paso 11 bajo un presupuesto de 10', stepFail: true },
];

export default function create() {
  const g = new THREE.Group();

  /* --- the ring ----------------------------------------------------------- */
  const cards = {};
  for (const [k, n] of Object.entries(NODES)) {
    const c = plate(3.2, 1.0, { color: 0x1e1a14, border: P.rule, opacity: .95 });
    c.position.set(n.x, n.y, 0); g.add(c);
    c.add(num(n.t, [0, 0, .02], { size: .24, color: n.c }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), mEmis(n.c, .55, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .014; c.add(glow);
    cards[k] = { c, glow, n };
  }
  for (let i = 0; i < RING.length; i++) {
    const a = NODES[RING[i]], b = NODES[RING[(i + 1) % RING.length]];
    const from = V(a.x, a.y, 0), to = V(b.x, b.y, 0);
    const d = to.clone().sub(from).normalize();
    g.add(arrow(from.clone().addScaledVector(d, 1.35), to.clone().addScaledVector(d, -1.35),
      { color: P.ruleHi, head: .22, width: .011 }));
  }
  const tok = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 14), mEmis(P.paper, 1.0));
  g.add(tok);
  g.add(caps('el ciclo agéntico', [0, 4.35, 0], { size: .2, color: P.brass }));

  /* --- cota 1: pasos ------------------------------------------------------ */
  const B1 = new THREE.Group(); B1.position.set(-9.6, 2.4, 0); g.add(B1);
  B1.add(plate(6.6, 3.4, { color: 0x1e1a14, border: P.rule, opacity: .94 }));
  B1.add(caps('cota 1 · presupuesto de pasos', [0, 1.32, .02], { size: .175, color: P.brass }));
  const pips = [];
  for (let i = 0; i < STEP_BUDGET; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), mEmis(P.signal, 1.2, { opacity: .08 }));
    p.material.transparent = true;
    p.position.set(-2.75 + i * .61, .55, .02); B1.add(p);
    pips.push(p);
  }
  const stepTxt = new Readout('', { size: .26, color: P.paper, align: 'center' });
  stepTxt.at(0, -.05, .02); B1.add(stepTxt.sprite);
  B1.add(num('se aplica en ResearchState, no en el while', [0, -.62, .02], { size: .185, color: P.faint }));
  const exTxt = new Readout('', { size: .22, color: P.red, align: 'center' });
  exTxt.at(0, -1.18, .02); B1.add(exTxt.sprite);

  /* --- cota 2: requested -------------------------------------------------- */
  const B2 = new THREE.Group(); B2.position.set(9.9, 2.2, 0); g.add(B2);
  B2.add(plate(7.4, 4.0, { color: 0x1e1a14, border: P.rule, opacity: .94 }));
  B2.add(caps('cota 2 · ninguna sub-pregunta dos veces', [0, 1.62, .02], { size: .175, color: P.brass }));
  const reqRows = [];
  for (let i = 0; i < 4; i++) {
    const r = plate(6.6, .58, { color: 0x1e1a14, border: P.rule, opacity: .0 });
    r.position.set(0, 1.0 - i * .68, .02); B2.add(r);
    const txt = new Readout('', { size: .19, color: P.soft, align: 'center' });
    txt.at(0, 0, .02); r.add(txt.sprite);
    reqRows.push({ r, txt });
  }
  B2.add(num('requested: set[str] — casefolded', [0, -1.62, .02], { size: .185, color: P.faint }));

  /* --- cota 3: herramientas ---------------------------------------------- */
  const B3 = new THREE.Group(); B3.position.set(-9.6, -2.6, 0); g.add(B3);
  B3.add(plate(6.6, 2.8, { color: 0x1e1a14, border: P.rule, opacity: .94 }));
  B3.add(caps('cota 3 · max_calls por herramienta', [0, 1.02, .02], { size: .175, color: P.brass }));
  const toolRows = TOOLS.map(([name, max], i) => {
    const y = .34 - i * .78;
    B3.add(num(name, [-2.4, y, .02], { size: .2, color: P.soft }));
    const cells = [];
    for (let k = 0; k < max; k++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(.44, .44), mEmis(P.brassHi, 1.2, { opacity: .08 }));
      p.material.transparent = true;
      p.position.set(-.4 + k * .56, y, .02); B3.add(p);
      cells.push(p);
    }
    const lab = new Readout('', { size: .18, color: P.faint, align: 'left' });
    lab.at(1.6, y, .02); B3.add(lab.sprite);
    return { name, max, cells, lab };
  });
  B3.add(num('consume_tool_budget()', [0, -1.02, .02], { size: .185, color: P.faint }));

  /* --- the trace ---------------------------------------------------------- */
  const TR = new THREE.Group(); TR.position.set(9.9, -3.1, 0); g.add(TR);
  TR.add(plate(7.4, 2.4, { color: 0x1e1a14, border: P.violet, opacity: .94 }));
  TR.add(caps('la traza se niega a cargar un reloj', [0, .82, .02], { size: .175, color: P.violet }));
  TR.add(num('sin timestamps → trazas byte-idénticas', [0, .28, .02], { size: .175, color: P.soft }));
  TR.add(num('billed_usd: 0.0 en la ruta libre', [0, -.2, .02], { size: .175, color: P.soft }));
  TR.add(caps('un test puede aseverar sobre la traza misma', [0, -.72, .02], { size: .185, color: P.faint }));

  /* --- the reading -------------------------------------------------------- */
  const head = new Readout('', { size: .28, color: P.paper, align: 'center' });
  head.at(0, 5.35, 0); g.add(head.sprite);

  g.add(caps('la condición del while es un horario — la excepción dentro del estado es la ley',
    [0, -5.6, 0], { size: .21, color: P.brassHi }));
  g.add(caps('tres cotas, tres loops infinitos distintos: el que nada detiene, el Día de la Marmota del crítico, y el que agota una sola herramienta',
    [0, -6.1, 0], { size: .18, color: P.faint }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 1.6;
  return {
    group: g,
    view: { pos: [0, .4, 32], target: [0, -.6, 0], min: 14, max: 46, fog: .0035 },
    update(t) {
      const total = EVENTS.length + 2;
      const idx = Math.floor(t / BEAT) % total;
      const i = clamp(idx, 0, EVENTS.length - 1);
      const sub = clamp((t % BEAT) / BEAT, 0, 1);
      const e = EVENTS[i];

      // walk the marker toward the active node
      const a = NODES[EVENTS[Math.max(0, i - 1)].n], b = NODES[e.n];
      tok.position.set(a.x + (b.x - a.x) * smoothstep(sub), a.y + (b.y - a.y) * smoothstep(sub), .3);
      const bad = e.dup || e.toolFail || e.stepFail;
      tok.material.color.setHex(bad ? P.red : P.paper);
      tok.material.emissive.setHex(bad ? P.red : P.paper);

      for (const [k, c] of Object.entries(cards)) {
        const on = e.n === k;
        c.glow.material.opacity += ((on ? .13 : 0) - c.glow.material.opacity) * .18;
        c.glow.material.color.setHex(bad && on ? P.red : c.n.c);
        c.c.userData.edge.material.color.setHex(on ? (bad ? P.red : c.n.c) : P.rule);
      }

      // steps: everything up to i that actually consumed a step
      const spent = EVENTS.slice(0, i + 1).filter(x => !x.dup && !x.toolFail).length;
      pips.forEach((p, k) => { p.material.opacity = k < spent ? .55 : .08; p.material.color.setHex(k < STEP_BUDGET ? P.signal : P.red); });
      stepTxt.set(`paso ${Math.min(spent, STEP_BUDGET + 1)} de ${STEP_BUDGET}`);
      stepTxt.color(spent > STEP_BUDGET ? '#d4574a' : '#f3ede1');
      exTxt.set(e.stepFail ? 'raise StepBudgetExceeded' : '');

      // requested set
      const added = EVENTS.slice(0, i + 1).filter(x => x.add).map(x => x.add);
      reqRows.forEach((r, k) => {
        const has = k < added.length;
        r.txt.set(has ? added[k] : '');
        const isDup = e.dup && added[k] === e.dup;
        r.r.userData.face.material.opacity = has ? .55 : 0;
        r.r.userData.edge.material.opacity = has ? 1 : 0;
        r.r.userData.edge.material.color.setHex(isDup ? P.red : P.rule);
        r.txt.color(isDup ? '#d4574a' : '#a89e8d');
      });

      // tool budgets
      toolRows.forEach((tr) => {
        const used = EVENTS.slice(0, i + 1).filter(x => x.tool === tr.name).length;
        tr.cells.forEach((c, k) => {
          c.material.opacity = k < used ? .6 : .08;
          c.material.color.setHex(P.brassHi); c.material.emissive.setHex(P.brassHi);
        });
        const failing = e.toolFail === tr.name;
        tr.lab.set(failing ? 'ToolBudgetExceeded' : `${used} / ${tr.max}`);
        tr.lab.color(failing ? '#d4574a' : '#6b6257');
      });

      head.set(e.t);
      head.color(bad ? '#d4574a' : '#f3ede1');
    },
  };
}
