/* 20 — El borde tipado.
   Three failures almost every gateway collapses into one: unknown route,
   route with no upstream configured, upstream that will not answer. Here they
   have three codes and three names, because they demand three different
   actions from three different people. The rate limiter, meanwhile, knows
   nothing about HTTP: it returns a frozen two-field decision, and a thin
   adapter at the edge translates it into a protocol. */

import {
  THREE, V, P, clamp, smoothstep, line, dashed, caps, sprite, plate, num, arrow,
  mEmis, Readout,
} from '../lib/kit.js';

const CASES = [
  {
    req: 'POST /v1/chat/unknown', ret: 'upstream_url() → None', code: '404',
    name: 'route_not_found', col: P.brassHi, who: 'el cliente arregla su URL', up: null, limited: false,
  },
  {
    req: 'POST /v1/embeddings', ret: 'upstream_url() → ""', code: '503',
    name: 'upstream_unconfigured', col: P.violet, who: 'habla con quien despliega', up: 'unconfigured', limited: false,
  },
  {
    req: 'POST /v1/chat/completions', ret: 'upstream_url() → "http://…" · httpx falla', code: '502',
    name: 'upstream_down', col: P.red, who: 'esperar — el upstream volverá', up: 'down', limited: false,
  },
  {
    req: 'POST /v1/chat/completions', ret: 'consume(identity) → allowed=False', code: '429',
    name: 'rate_limited  ·  Retry-After: 2', col: P.red, who: 'reintentar en 2 s', up: 'up', limited: true,
  },
  {
    req: 'POST /v1/chat/completions', ret: 'upstream_url() → "http://…" · 200', code: '200',
    name: 'ok', col: P.green, who: '—', up: 'up', limited: false,
  },
];

export default function create() {
  const g = new THREE.Group();

  /* --- the request -------------------------------------------------------- */
  const req = new THREE.Group(); req.position.set(-1.4, 5.05, 0); g.add(req);
  req.add(plate(6.4, 1.7, { color: 0x1e1a14, border: P.signal, opacity: .95 }));
  req.add(caps('petición', [0, 1.05, .02], { size: .185, color: P.faint }));
  const reqTxt = new Readout('', { size: .23, color: P.paper, align: 'center' });
  reqTxt.at(0, .22, .02); req.add(reqTxt.sprite);
  const idTxt = new Readout('identity: api-key-7f2a', { size: .18, color: P.faint, align: 'center' });
  idTxt.at(0, -.34, .02); req.add(idTxt.sprite);

  /* --- the gateway -------------------------------------------------------- */
  const gw = new THREE.Group(); gw.position.set(-1.4, 1.6, 0); g.add(gw);
  gw.add(plate(8.2, 4.6, { color: 0x1e1a14, border: P.brass, opacity: .95 }));
  gw.add(caps('gateway', [0, 2.0, .02], { size: .2, color: P.brass }));
  gw.add(num('upstream_url(route) → str | None', [0, 1.4, .02], { size: .2, color: P.paper }));
  const retTxt = new Readout('', { size: .21, color: P.brassHi, align: 'center' });
  retTxt.at(0, .82, .02); gw.add(retTxt.sprite);
  gw.add(dashed([V(-3.7, .42, .02), V(3.7, .42, .02)], P.rule, { dash: .12, gap: .1, opacity: .6 }));
  const TRI = [['None', '404', 'route_not_found', P.brassHi], ['""', '503', 'upstream_unconfigured', P.violet],
  ['URL + fallo', '502', 'upstream_down', P.red]];
  const triRows = TRI.map(([a, code, name, col], i) => {
    const y = -.05 - i * .62;
    const r = plate(7.6, .54, { color: 0x1e1a14, border: P.rule, opacity: 0 });
    r.position.set(0, y, .03); gw.add(r);
    gw.add(num(a, [-2.85, y, .04], { size: .18, color: P.soft }));
    gw.add(num(code, [-.6, y, .04], { size: .19, color: col }));
    gw.add(num(name, [1.9, y, .04], { size: .175, color: col }));
    return r;
  });
  gw.add(caps('tres fallos distintos, tres acciones distintas', [0, -1.95, .02], { size: .185, color: P.faint }));

  const tok = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 14), mEmis(P.signal, 1.0));
  g.add(tok);

  /* --- the upstreams ------------------------------------------------------ */
  const ups = new THREE.Group(); ups.position.set(6.6, 1.6, 0); g.add(ups);
  ups.add(caps('upstreams', [0, 2.5, 0], { size: .19, color: P.brass }));
  const UP = [['up', P.green, 'responde'], ['down', P.red, 'no responde'], ['unconfigured', P.violet, 'no hay URL']];
  const upCards = UP.map(([k, col, note], i) => {
    const c = plate(4.6, 1.1, { color: 0x1e1a14, border: P.rule, opacity: .95 });
    c.position.set(0, 1.5 - i * 1.5, 0); ups.add(c);
    c.add(num(k, [-1.15, .16, .02], { size: .21, color: col }));
    c.add(caps(note, [1.1, .16, .02], { size: .185, color: P.faint }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.1), mEmis(col, .55, { opacity: 0 }));
    glow.material.transparent = true; glow.position.z = .014; c.add(glow);
    return { k, c, glow, col };
  });

  /* --- the rate limiter --------------------------------------------------- */
  const rl = new THREE.Group(); rl.position.set(-5.6, -4.4, 0); g.add(rl);
  rl.add(plate(9.6, 4.2, { color: 0x1e1a14, border: P.violet, opacity: .94 }));
  rl.add(caps('el limitador no sabe qué es HTTP', [0, 1.68, .02], { size: .19, color: P.violet }));
  rl.add(num('@dataclass(frozen=True)', [0, 1.16, .02], { size: .18, color: P.faint }));
  rl.add(num('class RateLimitDecision:', [0, .76, .02], { size: .21, color: P.paper }));
  const allowTxt = new Readout('', { size: .21, color: P.green, align: 'center' });
  allowTxt.at(0, .3, .02); rl.add(allowTxt.sprite);
  const retryTxt = new Readout('', { size: .21, color: P.soft, align: 'center' });
  retryTxt.at(0, -.12, .02); rl.add(retryTxt.sprite);
  rl.add(dashed([V(-4.4, -.5, .02), V(4.4, -.5, .02)], P.rule, { dash: .12, gap: .1, opacity: .6 }));
  rl.add(num('enforce_rate_limit() — el adaptador traduce a 429', [0, -.92, .02], { size: .18, color: P.brassHi }));
  rl.add(caps('el reloj es un argumento: los tests le pasan uno falso y aseveran sobre valores',
    [0, -1.38, .02], { size: .185, color: P.faint }));
  rl.add(caps('sin cliente HTTP, sin fixture de app', [0, -1.74, .02], { size: .185, color: P.faint }));

  /* --- the response ------------------------------------------------------- */
  const res = new THREE.Group(); res.position.set(5.0, -4.4, 0); g.add(res);
  res.add(plate(9.2, 4.2, { color: 0x1e1a14, border: P.rule, opacity: .94 }));
  res.add(caps('respuesta', [0, 1.68, .02], { size: .19, color: P.brass }));
  const codeTxt = new Readout('', { size: .82, color: P.paper, align: 'center' });
  codeTxt.at(0, .62, .02); res.add(codeTxt.sprite);
  const nameTxt = new Readout('', { size: .24, color: P.soft, align: 'center' });
  nameTxt.at(0, -.24, .02); res.add(nameTxt.sprite);
  const whoTxt = new Readout('', { size: .2, color: P.faint, align: 'center' });
  whoTxt.at(0, -.78, .02); res.add(whoTxt.sprite);
  res.add(dashed([V(-4.2, -1.12, .02), V(4.2, -1.12, .02)], P.rule, { dash: .12, gap: .1, opacity: .6 }));
  res.add(num('[REDACTED] ≠ [OMITTED]', [0, -1.5, .02], { size: .19, color: P.violet }));
  res.add(caps('un valor que existía y se ocultó no es un campo que nunca vino', [0, -1.86, .02], { size: .185, color: P.faint }));

  const head = new Readout('', { size: .28, color: P.paper, align: 'center' });
  head.at(-1.4, 6.55, 0); g.add(head.sprite);

  g.add(caps('un cliente con 404 arregla su URL · uno con 503 habla con quien despliega · uno con 502 espera',
    [0, -7.1, 0], { size: .19, color: P.brass }));

  /* --- motion ------------------------------------------------------------- */
  const BEAT = 2.6;
  return {
    group: g,
    view: { pos: [0, -.4, 33], target: [-.6, -.6, 0], min: 15, max: 48, fog: .0035 },
    update(t) {
      const k = Math.floor(t / BEAT) % CASES.length;
      const c = CASES[k];
      const sub = (t % BEAT) / BEAT;

      reqTxt.set(c.req);
      retTxt.set(c.ret);
      retTxt.color('#' + c.col.toString(16).padStart(6, '0'));

      // the packet: client → gateway → (upstream) → back
      const a = V(-1.4, 4.1, .3), b = V(-1.4, 1.6, .3), d = V(6.6, 3.1, .3);
      const legs = c.up === 'up' && !c.limited ? [a, b, d, b] : [a, b, b, b];
      const seg = clamp(Math.floor(sub * 3), 0, 2);
      const f = clamp(sub * 3 - seg, 0, 1);
      tok.position.lerpVectors(legs[seg], legs[seg + 1], smoothstep(f));
      tok.material.color.setHex(c.code === '200' ? P.green : c.col);
      tok.material.emissive.setHex(c.code === '200' ? P.green : c.col);

      triRows.forEach((r, i) => {
        const on = (i === 0 && c.code === '404') || (i === 1 && c.code === '503') || (i === 2 && c.code === '502');
        r.userData.face.material.opacity += ((on ? .5 : 0) - r.userData.face.material.opacity) * .18;
        r.userData.edge.material.opacity = on ? 1 : .25;
        r.userData.edge.material.color.setHex(TRI[i][3]);
      });

      upCards.forEach((u) => {
        const on = u.k === c.up;
        u.glow.material.opacity += ((on ? .10 : 0) - u.glow.material.opacity) * .16;
        u.c.userData.edge.material.color.setHex(on ? u.col : P.rule);
      });

      allowTxt.set(c.limited ? 'allowed: False' : 'allowed: True');
      allowTxt.color(c.limited ? '#d4574a' : '#86b96b');
      retryTxt.set(c.limited ? 'retry_after: 1.4' : 'retry_after: None');
      retryTxt.color(c.limited ? '#ffb765' : '#a89e8d');

      codeTxt.set(c.code);
      codeTxt.color('#' + (c.code === '200' ? P.green : c.col).toString(16).padStart(6, '0'));
      nameTxt.set(c.name);
      whoTxt.set(c.who === '—' ? 'la respuesta del upstream, sin tocar' : c.who);
      head.set(c.code === '200' ? 'la ruta feliz — todo lo demás existe para cuando no lo es' : `fallo tipado — ${c.name}`);
      head.color(c.code === '200' ? '#86b96b' : '#f3ede1');
    },
  };
}
