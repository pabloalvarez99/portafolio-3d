/* 22 — El atlas.
   Five systems, one discipline: say what is true, in code. The ring is the
   whole series — each node carries its real chapter count, and clicking one
   opens the real chapter, served from this same deploy. The rule that runs
   through all five is the free path: every project runs end to end on a laptop
   with no API keys, no network and no accounts. Not as a fallback — by default. */

import {
  THREE, V, P, clamp, frac, line, dashed, loop, caps, sprite, plate, num,
  mEmis, Readout,
} from '../lib/kit.js';

const PF = '/portafolio';
const REPOS = [
  { id: 'production-rag', t: 'P1 · production-rag', n: 4, note: 'flagship · RAG que no miente', c: P.brassHi },
  { id: 'agentic-rag-research', t: 'P2 · agentic-rag-research', n: 4, note: 'el loop que debe parar', c: P.signal },
  { id: 'multi-agent-orchestration', t: 'P3 · multi-agent-orchestration', n: 5, note: 'coordinación sin disfraz', c: P.violet },
  { id: 'repomind', t: 'P4 · repomind', n: 4, note: 'el código no es prosa', c: P.green },
  { id: 'ai-platform', t: 'P5 · ai-platform', n: 5, note: 'el borde tipado', c: P.brass },
  { id: 'cross', t: '⁂ tríptico transversal', n: 3, note: 'ruta libre · errores · oráculos', c: P.soft },
];

const HEBRAS = ['protocolos', 'fake-first', 'evals', 'costuras de observabilidad', 'ADRs', 'CI con llaves vacías', 'READMEs honestos'];

export default function create({ stage } = {}) {
  const g = new THREE.Group();
  const RAD = 7.4;

  /* --- the centre --------------------------------------------------------- */
  const hub = plate(6.4, 2.0, { color: 0x1e1a14, border: P.brassHi, opacity: .96 });
  g.add(hub);
  hub.add(sprite('The Portfolio Series', [0, .38, .02], { size: .34, color: P.paper }));
  hub.add(num('5 repos · 26 capítulos · 1 disciplina', [0, -.28, .02], { size: .2, color: P.brassHi }));

  /* --- the ring ----------------------------------------------------------- */
  const nodes = REPOS.map((r, i) => {
    const a = -Math.PI / 2 + i / REPOS.length * Math.PI * 2;
    const x = Math.cos(a) * RAD * 1.42, y = Math.sin(a) * RAD * .82;
    const c = plate(5.6, 1.9, { color: 0x1e1a14, border: P.rule, opacity: .95 });
    c.position.set(x, y, 0); g.add(c);
    c.add(sprite(r.t, [0, .5, .02], { size: .215, color: r.c }));
    c.add(num(`${r.n} capítulos`, [0, .02, .02], { size: .19, color: P.paper }));
    c.add(caps(r.note, [0, -.44, .02], { size: .185, color: P.faint }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.9), mEmis(r.c, .5, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .014; c.add(glow);
    // the hit target: one invisible plane so a click never misses the card
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.9),
      new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, y, .05); hit.userData.href = `${PF}/${r.id}/index.html`;
    g.add(hit);

    g.add(dashed([V(Math.cos(a) * 3.4, Math.sin(a) * 1.3, 0), V(x - Math.sign(x) * 2.6, y, 0)],
      P.ruleHi, { dash: .16, gap: .14, opacity: .4 }));

    // one satellite per chapter
    const sats = [];
    for (let k = 0; k < r.n; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), mEmis(r.c, 1.6));
      g.add(s); sats.push(s);
    }
    return { r, c, glow, hit, x, y, sats };
  });

  /* --- the free path ------------------------------------------------------ */
  const F = new THREE.Group(); F.position.set(0, -8.4, 0); g.add(F);
  F.add(plate(20.4, 2.9, { color: 0x1e1a14, border: P.brass, opacity: .95 }));
  F.add(caps('la regla de la ruta libre', [0, 1.06, .02], { size: .2, color: P.brass }));
  F.add(sprite('cada proyecto corre de punta a punta en un laptop sin API keys, sin red y sin cuentas — no como respaldo, por defecto',
    [0, .58, .02], { size: .205, color: P.paper }));
  ['P1 · embedder falso dim 32', 'P2 · corpus falso, no contacta nada', 'P3 · billed_usd: 0.0 en la traza',
    'P4 · repo de fixtures mínimo', 'P5 · cero upstreams configurados']
    .forEach((t, i) => F.add(num(t, [-8.8 + i * 4.4, -.02, .02], { size: .16, color: P.soft })));
  F.add(caps(`las siete hebras: ${HEBRAS.join(' · ')}`, [0, -.98, .02], { size: .185, color: P.faint }));

  const hint = new Readout('haz clic en un repositorio para abrir el capítulo real', { size: .24, color: P.faint, align: 'center' });
  hint.at(0, 8.0, 0); g.add(hint.sprite);

  /* --- clicking opens the book ------------------------------------------- */
  const el = stage?.renderer?.domElement;
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let hovered = null;
  let down = null;

  const pick = (e) => {
    if (!el || !stage) return null;
    const r = el.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, stage.camera);
    const hits = ray.intersectObjects(nodes.map(n => n.hit), false);
    return hits.length ? nodes.find(n => n.hit === hits[0].object) : null;
  };
  const onMove = (e) => {
    hovered = pick(e);
    if (el) el.style.cursor = hovered ? 'pointer' : '';
  };
  // pointerdown/up on the same node: an orbit drag must not open a tab
  const onDown = (e) => { down = pick(e); };
  const onUp = (e) => {
    const up = pick(e);
    if (up && up === down) window.open(up.hit.userData.href, '_blank', 'noopener');
    down = null;
  };
  el?.addEventListener('pointermove', onMove);
  el?.addEventListener('pointerdown', onDown);
  el?.addEventListener('pointerup', onUp);

  /* --- motion ------------------------------------------------------------- */
  return {
    group: g,
    view: { pos: [0, -1.6, 34], target: [0, -1.6, 0], min: 15, max: 50, fog: .003 },
    update(t) {
      nodes.forEach((n, i) => {
        const on = hovered === n;
        n.glow.material.opacity += ((on ? .12 : .03 + .02 * Math.sin(t * 1.3 + i)) - n.glow.material.opacity) * .16;
        n.c.userData.edge.material.color.setHex(on ? n.r.c : P.rule);
        n.sats.forEach((s, k) => {
          const a = t * .5 + k / n.sats.length * Math.PI * 2 + i;
          s.position.set(n.x + Math.cos(a) * 3.55, n.y + Math.sin(a) * 1.35, Math.sin(a * .7) * .4);
          s.material.emissiveIntensity = 1.2 + .7 * Math.sin(t * 2 + k);
        });
      });
      hint.set(hovered
        ? `abrir  ${hovered.r.t.replace(/^.. · /, '')}  —  ${hovered.r.n} capítulos`
        : 'haz clic en un repositorio para abrir el capítulo real');
      hint.color(hovered ? '#ffb765' : '#6b6257');
    },
    dispose() {
      el?.removeEventListener('pointermove', onMove);
      el?.removeEventListener('pointerdown', onDown);
      el?.removeEventListener('pointerup', onUp);
      if (el) el.style.cursor = '';
    },
  };
}
