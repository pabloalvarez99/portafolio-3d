/* ---------------------------------------------------------------------------
   hud.js — the chrome around the glass.

   The rail, the caption, the technical panel, the keyboard. It knows nothing
   about three.js; it takes an index and paints it, and reports back when the
   reader asks to move.
   --------------------------------------------------------------------------- */

import { STATIONS, BANDS } from './registry.js';

const $ = (s) => document.querySelector(s);
const pad2 = (n) => String(n).padStart(2, '0');

export class Hud {
  constructor(onNav) {
    this.onNav = onNav;
    this.i = -1;
    this.panelOpen = true;

    this.rail = $('#rail .rail-inner');
    this.caption = $('#caption');
    this.panel = $('#panel');
    this.counter = $('#controls .counter b');

    this._buildRail();

    $('#prev').onclick = () => this.onNav(this.i - 1);
    $('#next').onclick = () => this.onNav(this.i + 1);
    $('#info').onclick = () => this.togglePanel();
    $('#panel-close').onclick = () => this.togglePanel(false);

    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key) {
        case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ':
          e.preventDefault(); this.onNav(this.i + 1); break;
        case 'ArrowLeft': case 'ArrowUp': case 'PageUp':
          e.preventDefault(); this.onNav(this.i - 1); break;
        case 'Home': this.onNav(0); break;
        case 'End': this.onNav(STATIONS.length - 1); break;
        case 'i': case 'I': this.togglePanel(); break;
      }
    });

    // The hint has done its job once the reader moves.
    let used = false;
    const retire = () => { if (used) return; used = true; setTimeout(() => $('#hint').classList.add('fade'), 2600); };
    addEventListener('wheel', retire, { passive: true, once: true });
    addEventListener('keydown', retire, { once: true });
    addEventListener('pointerdown', retire, { once: true });
  }

  _buildRail() {
    let band = null;
    this.ticks = [];
    STATIONS.forEach((s, idx) => {
      if (s.band !== band) {
        band = s.band;
        const l = document.createElement('div');
        l.className = 'band-label';
        l.textContent = BANDS[band].label;
        this.rail.appendChild(l);
      }
      const b = document.createElement('button');
      b.className = 'tick';
      b.type = 'button';
      b.title = `${pad2(idx + 1)} · ${s.title}`;
      b.innerHTML = `<span class="n">${pad2(idx + 1)}</span><span class="bar"></span><span class="t"></span>`;
      b.querySelector('.t').textContent = s.title;
      b.querySelector('.bar').style.width = '14px';
      b.onclick = () => this.onNav(idx);
      this.rail.appendChild(b);
      this.ticks.push(b);
    });
  }

  /** Fill the chrome for station `i`. */
  show(i) {
    const s = STATIONS[i];
    this.i = i;

    this.ticks.forEach((t, k) => {
      t.classList.toggle('on', k === i);
      t.classList.toggle('done', k < i);
      t.querySelector('.bar').style.width = k === i ? '30px' : (Math.abs(k - i) <= 2 ? '20px' : '14px');
    });

    this.caption.querySelector('.cap-band').textContent = BANDS[s.band].label;
    this.caption.querySelector('.cap-unit').textContent = s.unit;
    this.caption.querySelector('.cap-no').textContent = `Escala ${pad2(i + 1)} de ${STATIONS.length}`;
    this.caption.querySelector('.cap-title').textContent = s.title;
    this.caption.querySelector('.cap-lede').textContent = s.lede;
    this.caption.classList.remove('swap');
    void this.caption.offsetWidth;   // restart the entrance animation
    this.caption.classList.add('swap');

    const dl = this.panel.querySelector('.facts');
    dl.innerHTML = s.facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    this.panel.querySelector('.mech').innerHTML = s.mech || '';
    this.panel.querySelector('.links').innerHTML =
      (s.links || []).map(l => `<a href="${l.href}">${l.t}</a>`).join('');
    this.panel.querySelector('.links').style.display = s.links?.length ? '' : 'none';
    this.panel.scrollTop = 0;

    this.counter.textContent = pad2(i + 1);
    $('#prev').disabled = i === 0;
    $('#next').disabled = i === STATIONS.length - 1;
  }

  togglePanel(force) {
    this.panelOpen = force !== undefined ? force : !this.panelOpen;
    this.panel.classList.toggle('off', !this.panelOpen);
    $('#info').classList.toggle('on', this.panelOpen);
  }

  /** The zoom gate charging up: brighten the tick the reader is heading toward. */
  gateProgress(dir, amount) {
    this.ticks.forEach(t => { t.style.opacity = ''; });
    if (!dir || amount <= 0) return;
    const target = this.ticks[this.i + dir];
    if (!target) return;
    target.style.opacity = String(0.35 + amount * 0.65);
    target.querySelector('.bar').style.width = `${14 + amount * 16}px`;
  }

  boot(done) { $('#boot').classList.toggle('gone', done); }
}
