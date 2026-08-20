/* 17 — La negativa vive en el grafo.
   If the evidence does not hold up, the LLM is not called. Not because the
   system prompt asks nicely — because no edge reaches it. The guard node routes
   to `refuse`, and `refuse` goes straight to END. The other half is the same
   idea applied to citations: a marker that points at a block which does not
   exist is not ignored, it is deleted and counted. */

import {
  THREE, V, P, clamp, smoothstep, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const N = {
  start: { x: -8.3, y: 0, w: 2.0, t: 'START', c: P.faint },
  retrieve: { x: -5.6, y: 0, w: 2.6, t: 'retrieve', c: P.signal },
  rerank: { x: -2.7, y: 0, w: 2.6, t: 'rerank', c: P.signal },
  guard: { x: .3, y: 0, w: 2.7, t: 'guard', c: P.brassHi },
  generate: { x: 3.5, y: 2.1, w: 2.8, t: 'generate', c: P.green },
  cite: { x: 6.5, y: 2.1, w: 2.2, t: 'cite', c: P.green },
  finalise: { x: 9.3, y: 2.1, w: 2.6, t: 'finalise', c: P.green },
  refuse: { x: 3.5, y: -2.1, w: 2.6, t: 'refuse', c: P.red },
  end: { x: 11.9, y: 0, w: 2.0, t: 'END', c: P.faint },
};

const PATH_OK = ['start', 'retrieve', 'rerank', 'guard', 'generate', 'cite', 'finalise', 'end'];
const PATH_NO = ['start', 'retrieve', 'rerank', 'guard', 'refuse', 'end'];

export default function create() {
  const g = new THREE.Group();

  /* --- the graph ---------------------------------------------------------- */
  const cards = {};
  for (const [k, n] of Object.entries(N)) {
    const c = plate(n.w, .92, { color: 0x1e1a14, border: P.rule, opacity: .95 });
    c.position.set(n.x, n.y, 0); g.add(c);
    c.add(num(n.t, [0, 0, .02], { size: .23, color: n.c }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(n.w, .92), mEmis(n.c, .55, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .014; c.add(glow);
    cards[k] = { c, glow, n };
  }

  const EDGES = [
    ['start', 'retrieve'], ['retrieve', 'rerank'], ['rerank', 'guard'],
    ['guard', 'generate'], ['generate', 'cite'], ['cite', 'finalise'], ['finalise', 'end'],
    ['guard', 'refuse'], ['refuse', 'end'],
  ];
  const edgeAt = (a, b) => {
    const A = N[a], B = N[b];
    const from = V(A.x + A.w / 2, A.y, 0), to = V(B.x - B.w / 2, B.y, 0);
    if (A.y !== B.y) { from.set(A.x + A.w / 2 - .2, A.y + Math.sign(B.y - A.y) * .46, 0); }
    if (B.y !== A.y && b === 'end') { to.set(B.x - B.w / 2 + .1, B.y + Math.sign(A.y - B.y) * .46, 0); }
    return [from, to];
  };
  for (const [a, b] of EDGES) {
    const [f, t2] = edgeAt(a, b);
    const col = (a === 'guard' && b === 'refuse') || a === 'refuse' ? P.red
      : (a === 'guard' && b === 'generate') || N[a].y > 0 ? P.green : P.ruleHi;
    g.add(arrow(f, t2, { color: col, head: .22, width: .011 }));
  }
  g.add(caps('rama válida — hay evidencia', [6.5, 3.15, 0], { size: .175, color: P.green }));
  g.add(caps('rama vacía — el modelo nunca se llama', [3.5, -3.15, 0], { size: .175, color: P.red }));

  const tok = new THREE.Mesh(new THREE.SphereGeometry(.115, 16, 14), mEmis(P.paper, 1.0));
  g.add(tok);

  /* --- the state ---------------------------------------------------------- */
  const st = new THREE.Group(); st.position.set(-5.4, -6.0, 0); g.add(st);
  st.add(plate(8.0, 4.4, { color: 0x1e1a14, border: P.violet, opacity: .94 }));
  st.add(caps('QueryState  (pydantic)', [0, 1.85, .02], { size: .19, color: P.violet }));
  const FIELDS = ['question: str', 'chunks: list[Chunk]', 'answer: str | None', 'citations: list[Citation]', 'invalid_markers: int', 'refused: bool'];
  const fieldTxt = FIELDS.map((f, i) => {
    const y = 1.25 - i * .58;
    const s = num(f, [0, y, .02], { size: .19, color: P.soft });
    s.position.x = -3.85 + s.scale.x / 2;
    st.add(s);
    return s;
  });
  const guardTxt = new Readout('', { size: .21, color: P.brassHi, align: 'center' });
  guardTxt.at(0, -1.85, .02); st.add(guardTxt.sprite);

  /* --- citations ---------------------------------------------------------- */
  const ci = new THREE.Group(); ci.position.set(5.2, -6.0, 0); g.add(ci);
  ci.add(plate(10.4, 4.4, { color: 0x1e1a14, border: P.green, opacity: .94 }));
  ci.add(caps('cite — los marcadores se resuelven contra los bloques', [0, 1.85, .02], { size: .18, color: P.green }));
  const MARKS = [
    ['[1]', 'production-rag/class03.html', 'Generación anclada', 'chunk 4', true],
    ['[2]', 'production-rag/class02.html', 'Geometría de embeddings', 'chunk 11', true],
    ['[7]', '—', 'no existe ese bloque', '—', false],
  ];
  const markRows = MARKS.map(([m, path, head, idx, ok], i) => {
    const y = 1.1 - i * .92;
    const r = plate(9.8, .78, { color: 0x1e1a14, border: ok ? P.rule : P.red, opacity: .92 });
    r.position.set(0, y, .02); ci.add(r);
    r.add(num(m, [-4.4, 0, .02], { size: .21, color: ok ? P.green : P.red }));
    r.add(num(path, [-1.9, .16, .02], { size: .155, color: P.soft }));
    r.add(sprite(head, [-1.9, -.2, .02], { size: .165, color: ok ? P.paper : P.red }));
    r.add(num(idx, [2.9, 0, .02], { size: .185, color: P.faint }));
    r.add(caps(ok ? 'Citation' : 'invalid_markers += 1', [4.0, 0, .02], { size: .14, color: ok ? P.green : P.red }));
    return { r, ok };
  });
  ci.add(caps('source_path · title · heading · chunk_index — los campos que el capítulo uno exigió en la ingesta',
    [0, -1.85, .02], { size: .185, color: P.faint }));

  /* --- the reading -------------------------------------------------------- */
  const head = new Readout('', { size: .3, color: P.paper, align: 'center' });
  head.at(1.4, 4.5, 0); g.add(head.sprite);

  g.add(caps('un anclaje que vive en el prompt es una sugerencia', [1.4, -8.9, 0], { size: .21, color: P.faint }));
  g.add(caps('un anclaje que vive en el grafo es una garantía', [1.4, -9.42, 0], { size: .225, color: P.brassHi }));
  g.add(caps('una cita alucinada se convierte en una métrica', [1.4, -9.98, 0], { size: .19, color: P.brass }));

  /* --- motion ------------------------------------------------------------- */
  const STEP = .85;
  return {
    group: g,
    view: { pos: [1.2, -.6, 34], target: [1.4, -2.2, 0], min: 15, max: 50, fog: .003 },
    update(t) {
      const RUN = STEP * 9;
      const good = Math.floor(t / RUN) % 2 === 0;
      const path = good ? PATH_OK : PATH_NO;
      const local = (t % RUN) / STEP;
      const i = clamp(Math.floor(local), 0, path.length - 1);
      const sub = clamp(local - i, 0, 1);

      const a = N[path[Math.max(0, i - 1)]], b = N[path[i]];
      tok.position.set(
        a.x + (b.x - a.x) * smoothstep(sub),
        a.y + (b.y - a.y) * smoothstep(sub),
        .25,
      );
      tok.material.emissiveIntensity = .9 + .35 * Math.sin(t * 7);
      tok.material.color.setHex(good ? P.paper : P.red);
      tok.material.emissive.setHex(good ? P.paper : P.red);

      for (const [k, c] of Object.entries(cards)) {
        const on = path[i] === k;
        const past = path.slice(0, i).includes(k);
        c.glow.material.opacity += ((on ? .20 : past ? .07 : 0) - c.glow.material.opacity) * .18;
        c.c.userData.edge.material.color.setHex(on ? c.n.c : (past ? P.ruleHi : P.rule));
      }

      const stage = path[i];
      head.set(
        stage === 'guard' ? (good ? 'guard — hay evidencia: sigue a generate' : 'guard — recuperación vacía: enruta a refuse')
          : stage === 'refuse' ? 'refuse — el modelo nunca se llamó'
            : stage === 'generate' ? 'generate — la única rama que invoca el LLM'
              : stage === 'cite' ? 'cite — cada [n] se resuelve o se elimina'
                : stage === 'end' ? (good ? 'END — respuesta con citas verificables' : 'END — negativa, no una alucinación')
                  : `${stage}`);
      head.color(good ? '#f3ede1' : '#d4574a');

      guardTxt.set(good ? 'refuse_without_evidence → False' : 'refuse_without_evidence → True');
      guardTxt.color(good ? '#86b96b' : '#d4574a');

      fieldTxt.forEach((s, k) => { s.material.opacity = (!good && k >= 2 && k <= 3) ? .32 : 1; });
      markRows.forEach((m, k) => {
        const live = good && (stage === 'cite' || stage === 'finalise' || stage === 'end');
        m.r.userData.face.material.opacity = live ? .92 : .3;
        m.r.children.forEach(ch => { if (ch.isSprite) ch.material.opacity = live ? 1 : .3; });
      });
    },
  };
}
