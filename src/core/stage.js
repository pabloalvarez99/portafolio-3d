/* ---------------------------------------------------------------------------
   stage.js — the one renderer, the one camera, the one loop.

   Stations never touch the renderer. They hand back a Group and an update();
   the stage owns everything else: the composer, the orbit rig, the frame
   budget, and the "scroll past the end of the zoom" gate that makes the
   twenty-two scales feel like one continuous descent instead of a slideshow.
   --------------------------------------------------------------------------- */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { P, clamp, ease, disposeTree, lights } from '../lib/kit.js';

export class Stage {
  constructor(el) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setClearColor(P.ink, 1);
    el.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(P.ink, 0.0125);
    this.rig = lights();
    this.scene.add(this.rig);

    // near/far are deliberately tight. A 0.01 near plane against a 4000 far
    // plane collapses the whole depth buffer into the top of its range, and the
    // first casualty is every depth-tested label. Every station lives inside a
    // ~40 unit box, so this range is all we need — and it keeps 24-bit depth
    // resolution at ~5e-5 world units, fine enough for coplanar card edges.
    this.camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.25, 400);
    this.camera.position.set(0, 3.4, 11);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = .055;
    this.controls.rotateSpeed = .55;
    this.controls.zoomSpeed = .8;
    this.controls.panSpeed = .6;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 40;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Restrained on purpose: bloom is here to say "this is carrying charge",
    // not to melt the drawing. Threshold sits above paper-white so labels stay
    // crisp and only genuinely emissive material blooms.
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.34, 0.42, 0.94);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.clock = new THREE.Clock();
    this.station = null;
    this.group = null;
    this.autoRotate = 0;
    this.paused = false;
    this._flight = null;
    this._frames = 0; this._slow = 0; this._degraded = false;

    // --- zoom gate --------------------------------------------------------
    this.gate = { charge: 0, dir: 0, cooldown: 0, armed: true };
    this.onGate = null;         // (dir) => void, fires once per crossing
    this.onGateProgress = null; // (dir, 0..1)

    this._userMoved = false;
    this.controls.addEventListener('start', () => { this._userMoved = true; });

    this._onWheel = (e) => this._wheel(e);
    this.renderer.domElement.addEventListener('wheel', this._onWheel, { passive: true });
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; });
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.frame();
  }

  /* --- station lifecycle -------------------------------------------------- */

  mount(built) {
    this.unmount();
    this.station = built;
    this.group = built.group;
    this.scene.add(this.group);
    const v = built.view || {};
    this.autoRotate = v.autoRotate ?? 0;
    if (v.fog !== undefined) this.scene.fog.density = v.fog;
    if (v.fov) { this.camera.fov = v.fov; this.camera.updateProjectionMatrix(); }
    this.gate.charge = 0; this.gate.cooldown = .75; this.gate.armed = true;
    this._userMoved = false;
    this.frame(built);
    // Sell the zoom: the incoming scale settles into place.
    this.group.scale.setScalar(.86);
    this._settle = 0;
  }

  /**
   * Frame the station automatically.
   *
   * A station declares a viewing *direction*, not a distance: the distance is
   * derived from what it actually built, so nothing a station adds can fall
   * outside the frame. The HUD then gets its own space via setViewOffset —
   * shifting the projection rather than the camera, so the composition slides
   * clear of the panel and the caption without the perspective skewing.
   */
  frame(built = this.station) {
    if (!built || !this.group) return;
    const v = built.view || {};
    this.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.group);
    if (box.isEmpty()) return;
    const centre = box.getCenter(new THREE.Vector3());

    const dir = new THREE.Vector3(...(v.pos || [0, 3, 12]))
      .sub(new THREE.Vector3(...(v.target || [0, 0, 0])));
    if (dir.lengthSq() < 1e-6) dir.set(0, 3, 12);
    dir.normalize();

    // A bounding sphere is the wrong ruler for these scenes: they are wide and
    // flat, so the sphere is dominated by the diagonal and the drawing ends up
    // filling half the frame. Project the box's eight corners onto the camera
    // basis instead and solve for the smallest distance that still contains
    // every one of them — tight for a flat card, still correct for the lattice.
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(dir, right).normalize();

    const wide = innerWidth > 900;
    const fovY = THREE.MathUtils.degToRad(this.camera.fov);
    const tY = Math.tan(fovY / 2), tX = tY * this.camera.aspect;
    // What is left of the frame once the HUD has taken its share.
    const fit = v.fit ?? 1;
    const sx = fit * (wide ? .64 : .84);
    const sy = fit * (wide ? .62 : .80);

    let d = 0;
    const c = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
        .sub(centre);
      // Charging the full depth offset would size the frame for the nearest
      // corner of the bounding box — a corner that is usually empty air on the
      // volumetric scenes (the lattice, the die, the globe), and it costs them
      // a quarter of the frame. Discount it: the box still fits, it just stops
      // being framed for a point nothing occupies.
      const z = c.dot(dir) * .30;            // toward the camera
      d = Math.max(d, z + Math.abs(c.dot(right)) / (tX * sx));
      d = Math.max(d, z + Math.abs(c.dot(up)) / (tY * sy));
    }
    d = Math.max(d, 1);

    this.controls.target.copy(centre);
    this.camera.position.copy(centre).addScaledVector(dir, d);
    this.controls.minDistance = d * .30;
    this.controls.maxDistance = d * 1.35;
    this.controls.update();

    // The panel eats the right edge, the caption the bottom-left. Shifting the
    // projection (not the camera) slides the drawing into the clear band
    // without skewing the perspective.
    const W = innerWidth, H = innerHeight;
    if (wide) this.camera.setViewOffset(W, H, W * .075, H * .035, W, H);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  unmount() {
    if (!this.group) return;
    this.scene.remove(this.group);
    disposeTree(this.group);
    if (this.station?.dispose) this.station.dispose();
    this.station = null; this.group = null;
  }

  /** Snap camera without animation (used under the veil, mid-transition). */
  setView(v) {
    if (!v) return;
    this.camera.position.set(...(v.pos || [0, 3, 11]));
    this.controls.target.set(...(v.target || [0, 0, 0]));
    this.controls.update();
  }

  /** Animated dolly, used for in-station moves. */
  flyTo(v, ms = 900) {
    this._flight = {
      t: 0, ms,
      p0: this.camera.position.clone(), p1: new THREE.Vector3(...(v.pos || [0, 3, 11])),
      t0: this.controls.target.clone(), t1: new THREE.Vector3(...(v.target || [0, 0, 0])),
    };
  }

  /* --- the gate ----------------------------------------------------------- */

  _wheel(e) {
    if (this.gate.cooldown > 0) return;
    const d = this.camera.position.distanceTo(this.controls.target);
    const atFar = d >= this.controls.maxDistance - .06;
    const atNear = d <= this.controls.minDistance + .04;
    const out = e.deltaY > 0;
    const push = Math.min(Math.abs(e.deltaY), 120) / 120;

    if (out && atFar)       this._charge(+1, push);
    else if (!out && atNear) this._charge(-1, push);
    else { this.gate.charge *= .55; if (this.gate.charge < .02) this.gate.dir = 0; this._emitProgress(); }
  }

  _charge(dir, push) {
    if (this.gate.dir !== dir) { this.gate.dir = dir; this.gate.charge = 0; }
    this.gate.charge += push * .34;
    if (this.gate.charge >= 1) {
      this.gate.charge = 0; this.gate.cooldown = 1.1;
      this._emitProgress();
      this.onGate?.(dir);
    } else this._emitProgress();
  }

  _emitProgress() { this.onGateProgress?.(this.gate.dir, clamp(this.gate.charge, 0, 1)); }

  /* --- the loop ----------------------------------------------------------- */

  start() {
    const tick = () => {
      this._raf = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), .066);
      if (this.paused) return;
      const t = this.clock.elapsedTime;

      if (this.gate.cooldown > 0) {
        this.gate.cooldown -= dt;
        if (this.gate.cooldown <= 0) { this.gate.charge = 0; this._emitProgress(); }
      }

      if (this._settle !== undefined && this._settle < 1 && this.group) {
        this._settle = clamp(this._settle + dt * 2.6, 0, 1);
        this.group.scale.setScalar(.86 + .14 * ease.out(this._settle));
      }

      if (this._flight) {
        const f = this._flight;
        f.t += dt * 1000;
        const k = ease.inOut(clamp(f.t / f.ms, 0, 1));
        this.camera.position.lerpVectors(f.p0, f.p1, k);
        this.controls.target.lerpVectors(f.t0, f.t1, k);
        if (k >= 1) this._flight = null;
      }

      if (this.autoRotate && !this._userMoved) {
        const a = this.autoRotate * dt;
        const p = this.camera.position.clone().sub(this.controls.target);
        p.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
        this.camera.position.copy(this.controls.target).add(p);
      }

      this.controls.update();
      try { this.station?.update?.(t, dt, this.camera); }
      catch (err) { console.error('[station update]', err); this.station.update = null; }

      this.composer.render();
      this._bloomProbe();
      this._budget(dt);
    };
    tick();
  }

  /**
   * Some GL implementations (SwiftShader, a few mobile drivers) hand back a
   * black frame from UnrealBloomPass's float targets instead of failing. A
   * silently black page is the worst outcome here, so read the middle of the
   * canvas once and turn bloom off if nothing survived it.
   */
  _bloomProbe() {
    if (this._probed || !this.bloom.enabled) return;
    if ((this._probeFrames = (this._probeFrames || 0) + 1) < 50) return;
    this._probed = true;
    const gl = this.renderer.getContext();
    const cw = this.renderer.domElement.width, ch = this.renderer.domElement.height;
    const w = Math.min(400, cw), h = Math.min(260, ch);
    const buf = new Uint8Array(w * h * 4);
    try {
      this.renderer.setRenderTarget(null);
      gl.readPixels((cw - w) >> 1, (ch - h) >> 1, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    } catch { return; }
    let max = 0;
    for (let i = 0; i < buf.length; i += 4) {
      if (buf[i] > max) max = buf[i];
      if (buf[i + 1] > max) max = buf[i + 1];
      if (buf[i + 2] > max) max = buf[i + 2];
    }
    if (max < 6) {
      this.bloom.enabled = false;
      console.info('[stage] bloom returned a black frame — disabled for this device');
    }
  }

  /** If the machine cannot hold the frame, drop bloom before dropping frames. */
  _budget(dt) {
    if (this._degraded) return;
    this._frames++;
    if (dt > .034) this._slow++;
    if (this._frames > 140) {
      if (this._slow > 60) {
        this._degraded = true;
        this.bloom.enabled = false;
        this.renderer.setPixelRatio(1);
        this.resize();
        console.info('[stage] frame budget exceeded — bloom off, DPR 1');
      }
      this._frames = 0; this._slow = 0;
    }
  }
}
