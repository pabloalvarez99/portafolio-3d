/* ---------------------------------------------------------------------------
   main.js — boot, route, and the crossing between scales.

   Twenty-two stations, one renderer. A station is a module that returns a
   Group, an update() and a camera view; everything else is here.
   --------------------------------------------------------------------------- */

import './styles.css';
import { Stage } from './core/stage.js';
import { Hud } from './core/hud.js';
import { STATIONS, loaderFor, byId } from './core/registry.js';
import { clamp, plate, sprite, P } from './lib/kit.js';
import * as THREE from 'three';

const wait = (ms) => new Promise(r => setTimeout(r, ms));
const veil = document.getElementById('veil');

const stage = new Stage(document.getElementById('stage'));
const hud = new Hud((i) => goto(i));

let current = -1;
let busy = false;
const warmed = new Set();

/** A station that failed to build still gets a frame and says so. */
function errorStation(id, err) {
  const g = new THREE.Group();
  const card = plate(7, 2.4, { border: P.red });
  g.add(card);
  g.add(sprite('esta escala no montó', [0, .45, .02], { size: .34, color: P.red }));
  g.add(sprite(id, [0, -.05, .02], { size: .24, color: P.soft }));
  g.add(sprite(String(err?.message || err).slice(0, 64), [0, -.55, .02], { size: .16, color: P.faint }));
  return { group: g, view: { pos: [0, 0, 9], target: [0, 0, 0], min: 4, max: 16 }, update() {} };
}

async function build(i) {
  const s = STATIONS[i];
  try {
    const mod = await loaderFor(s.id)();
    const made = mod.default({ stage, meta: s });
    if (!made?.group) throw new Error('station returned no group');
    return made;
  } catch (err) {
    console.error(`[station ${s.id}]`, err);
    return errorStation(s.id, err);
  }
}

/** Warm the neighbouring chunks so a crossing never waits on the network. */
function warm(i) {
  for (const k of [i + 1, i - 1]) {
    const s = STATIONS[k];
    if (!s || warmed.has(s.id)) continue;
    warmed.add(s.id);
    loaderFor(s.id)().catch(() => warmed.delete(s.id));
  }
}

async function goto(i, { instant = false } = {}) {
  i = clamp(i, 0, STATIONS.length - 1);
  if (busy || i === current) return;
  busy = true;

  if (!instant) { veil.classList.add('on'); await wait(250); }

  const built = await build(i);
  stage.mount(built);
  hud.show(i);
  hud.gateProgress(0, 0);

  current = i;
  const hash = `#/${STATIONS[i].id}`;
  if (location.hash !== hash) history.replaceState(null, '', hash);

  veil.classList.remove('on');
  await wait(instant ? 0 : 240);
  busy = false;
  warm(i);
}

stage.onGate = (dir) => goto(current + dir);
stage.onGateProgress = (dir, amount) => hud.gateProgress(dir, amount);

addEventListener('hashchange', () => {
  const i = byId(location.hash.replace('#/', ''));
  if (i >= 0 && i !== current) goto(i);
});

function startIndex() {
  const i = byId(location.hash.replace('#/', ''));
  return i >= 0 ? i : 0;
}

(async function boot() {
  stage.start();
  await goto(startIndex(), { instant: true });
  hud.boot(true);
  hud.togglePanel(innerWidth > 900);
  warm(current);
})();

// Expose for debugging from the console; harmless, and useful when tuning.
Object.assign(globalThis, { __stage: stage, __goto: goto });
