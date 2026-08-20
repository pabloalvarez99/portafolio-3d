/* 15 — El código no es prosa.
   A prose chunker invents a boundary because prose has none. This one invents
   nothing: it asks Python's own parser where the definitions are and cuts
   there. The visitor keeps a stack of parent definitions, so a method is never
   `handle` — it is `Orchestrator.handle`. The qualified name is the heading
   path the grammar computes for free, with no ambiguity left over. */

import {
  THREE, V, P, clamp, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const SRC = [
  'class Orchestrator:',
  '    def __init__(self, cfg):',
  '        self.cfg = cfg',
  '',
  '    def handle(self, task):',
  '        return self._route(task)',
  '',
  '    def _route(self, task):',
  '        return self.cfg.route(task)',
  '',
  'def build(cfg):',
  '    return Orchestrator(cfg)',
];

// what _DefinitionVisitor emits, in visit order
const DEFS = [
  { qual: 'Orchestrator', kind: 'ClassDef', a: 1, b: 9, stack: [] },
  { qual: 'Orchestrator.__init__', kind: 'FunctionDef', a: 2, b: 3, stack: ['Orchestrator'] },
  { qual: 'Orchestrator.handle', kind: 'FunctionDef', a: 5, b: 6, stack: ['Orchestrator'] },
  { qual: 'Orchestrator._route', kind: 'FunctionDef', a: 8, b: 9, stack: ['Orchestrator'] },
  { qual: 'build', kind: 'FunctionDef', a: 11, b: 12, stack: [] },
];

const NODES = [
  { id: 'Module', txt: 'Module', x: 0, y: 3.5, parent: null, def: -1 },
  { id: 'Orchestrator', txt: 'ClassDef  Orchestrator', x: -2.4, y: 1.85, parent: 'Module', def: 0 },
  { id: 'Orchestrator.__init__', txt: '__init__', x: -5.0, y: .2, parent: 'Orchestrator', def: 1 },
  { id: 'Orchestrator.handle', txt: 'handle', x: -2.9, y: .2, parent: 'Orchestrator', def: 2 },
  { id: 'Orchestrator._route', txt: '_route', x: -.8, y: .2, parent: 'Orchestrator', def: 3 },
  { id: 'build', txt: 'FunctionDef  build', x: 2.9, y: 1.85, parent: 'Module', def: 4 },
];

export default function create() {
  const g = new THREE.Group();

  /* --- the source --------------------------------------------------------- */
  const code = new THREE.Group(); code.position.set(-9.6, 1.2, 0); g.add(code);
  const LH = .5;
  code.add(plate(8.6, SRC.length * LH + 1.1, { color: 0x1e1a14, border: P.rule, opacity: .95 }));
  code.add(caps('orchestrator.py', [0, SRC.length * LH / 2 + .34, .02], { size: .18, color: P.brass }));
  const rows = SRC.map((s, i) => {
    const y = SRC.length * LH / 2 - LH * (i + .8);
    code.add(num(String(i + 1).padStart(2, ' '), [-3.9, y, .02], { size: .185, color: P.faint }));
    const txt = s ? num(s, [0, y, .02], { size: .185, color: P.soft }) : null;
    if (txt) {
      // left-align by hand: sprites are centred on their own width
      txt.position.x = -3.45 + txt.scale.x / 2;
      code.add(txt);
    }
    const hl = new THREE.Mesh(new THREE.PlaneGeometry(8.2, LH * .92), mEmis(P.brassHi, .45, { opacity: 0 }));
    hl.material.transparent = true; hl.position.set(0, y, .012);
    code.add(hl);
    return { hl, txt };
  });

  /* --- the tree ----------------------------------------------------------- */
  const tree = new THREE.Group(); tree.position.set(-.4, 1.4, 0); g.add(tree);
  const byId = new Map();
  NODES.forEach((n) => {
    const w = Math.max(1.5, n.txt.length * .155);
    const c = plate(w, .58, { color: 0x1e1a14, border: n.def < 0 ? P.rule : P.ruleHi, opacity: .95 });
    c.position.set(n.x, n.y, 0); tree.add(c);
    c.add(num(n.txt, [0, 0, .02], { size: .175, color: n.def < 0 ? P.faint : P.paper }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, .58), mEmis(P.brassHi, .5, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .014; c.add(glow);
    byId.set(n.id, { n, c, glow });
  });
  NODES.forEach((n) => {
    if (!n.parent) return;
    const p = NODES.find(m => m.id === n.parent);
    tree.add(line([V(p.x, p.y - .29, 0), V(p.x, (p.y + n.y) / 2, 0),
      V(n.x, (p.y + n.y) / 2, 0), V(n.x, n.y + .29, 0)], P.ruleHi, .6));
  });
  tree.add(caps('ast.parse(source, filename=path)', [0, 4.3, 0], { size: .19, color: P.brass }));
  tree.add(caps('el árbol que Python ya construye para compilar', [0, 3.9, 0], { size: .185, color: P.faint }));
  g.add(arrow(V(-5.2, 2.6, 0), V(-3.0, 4.4, 0), { color: P.brass, head: .22, width: .014 }));

  /* --- the parent stack --------------------------------------------------- */
  const stk = new THREE.Group(); stk.position.set(-.4, -1.9, 0); g.add(stk);
  stk.add(plate(6.4, 1.5, { color: 0x1e1a14, border: P.violet, opacity: .93 }));
  stk.add(caps('pila de definiciones padre', [0, .48, .02], { size: .16, color: P.violet }));
  const stackTxt = new Readout('', { size: .24, color: P.paper, align: 'center' });
  stackTxt.at(0, -.12, .02); stk.add(stackTxt.sprite);
  stk.add(num('qualname = ".".join((*parents, node.name))', [0, -.55, .02], { size: .185, color: P.faint }));

  /* --- the emitted chunk -------------------------------------------------- */
  const out = new THREE.Group(); out.position.set(8.9, 1.6, 0); g.add(out);
  out.add(plate(8.2, 4.6, { color: 0x1e1a14, border: P.brassHi, opacity: .95 }));
  out.add(caps('el bloque que sale', [0, 1.95, .02], { size: .18, color: P.brassHi }));
  const idText = new Readout('', { size: .23, color: P.brassHi, align: 'center' });
  idText.at(0, 1.28, .02); out.add(idText.sprite);
  const kindText = new Readout('', { size: .2, color: P.soft, align: 'center' });
  kindText.at(0, .72, .02); out.add(kindText.sprite);
  const lineText = new Readout('', { size: .22, color: P.signal, align: 'center' });
  lineText.at(0, .18, .02); out.add(lineText.sprite);
  out.add(dashed([V(-3.7, -.24, .02), V(3.7, -.24, .02)], P.rule, { dash: .12, gap: .1, opacity: .6 }));
  out.add(num('identidad P4 · {path}::{qualname}', [0, -.72, .02], { size: .175, color: P.paper }));
  out.add(caps('sobrevive a ediciones que no tocan la definición', [0, -1.1, .02], { size: .185, color: P.faint }));
  out.add(num('identidad P1 · uuid5(path, idx, sha256)', [0, -1.6, .02], { size: .175, color: P.violet }));
  out.add(caps('cambia con cualquier edición — direccionada por contenido', [0, -1.98, .02], { size: .185, color: P.faint }));

  /* --- the numbers -------------------------------------------------------- */
  const foot = new THREE.Group(); foot.position.set(0, -4.6, 0); g.add(foot);
  foot.add(plate(20.4, 1.4, { color: 0x1e1a14, border: P.rule, opacity: .92 }));
  [['chunk_python.py · 107 líneas', -7.6], ['heurísticas · 0', -2.4],
  ['apertura · tokenize.open (PEP 263)', 2.6], ['líneas · start_line / end_line del AST', 8.0]]
    .forEach(([txt, x]) => foot.add(num(txt, [x, .3, .02], { size: .185, color: P.brassHi })));
  foot.add(caps('el código tiene nombres que vale la pena conservar; la prosa no',
    [0, -.36, .02], { size: .19, color: P.brass }));

  g.add(caps('las líneas vienen del árbol, no de un conteo posterior — por eso la cita apunta a la línea verdadera y se puede verificar',
    [0, -5.9, 0], { size: .185, color: P.faint }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 2.3;
  return {
    group: g,
    view: { pos: [0, .6, 30], target: [0, -.4, 0], min: 13, max: 44, fog: .0035 },
    update(t) {
      const k = Math.floor(t / BEAT) % DEFS.length;
      const d = DEFS[k];

      rows.forEach((r, i) => {
        const ln = i + 1;
        const on = ln >= d.a && ln <= d.b;
        const target = on ? (ln === d.a ? .22 : .12) : 0;
        r.hl.material.opacity += (target - r.hl.material.opacity) * .18;
        if (r.txt) r.txt.material.opacity = on ? 1 : .42;
      });

      byId.forEach(({ n, c, glow }) => {
        const on = n.def === k;
        const anc = n.def >= 0 && d.stack.includes(n.id);
        glow.material.opacity += ((on ? .34 : anc ? .14 : 0) - glow.material.opacity) * .16;
        glow.material.color.setHex(on ? P.brassHi : P.violet);
        c.userData.edge.material.color.setHex(on ? P.brassHi : anc ? P.violet : (n.def < 0 ? P.rule : P.ruleHi));
      });

      stackTxt.set(d.stack.length ? `[ ${d.stack.join(' · ')} ]` : '[ ]  — nivel de módulo');
      stackTxt.color(d.stack.length ? '#a98bd6' : '#6b6257');
      idText.set(`orchestrator.py::${d.qual}`);
      kindText.set(d.kind);
      lineText.set(`start_line ${d.a}   ·   end_line ${d.b}`);
    },
  };
}
