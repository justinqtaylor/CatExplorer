import { clamp } from '../../core/util.js';
import { NAMES } from './minimap.js';
import { STOPS, isOpen } from './stops.js';

// The big map, a page of the menu (B). It can be moved with the mouse, looked at from closer, and it takes her to places that she knows. A click anywhere else puts a pin there, and that is where she is led then, see aim.js. The island on it is drawn by minimap.js.

const NEAR = 1.6;   // as close as it goes, in pixels for each meter

export class MapPage {
  constructor(level) { this.id = 'map'; this.name = 'Map'; this.code = 'KeyB'; this.level = level; this.game = level.game; }
  #here(s) { const p = this.game.player.pos; return Math.hypot(p.x - s.x, p.z - s.z) < 90; }
  html() {
    const row = (s, i) => { const open = isOpen(s, this.game), here = this.#here(s); return `<button data-stop="${i}" ${!open || here ? 'disabled' : ''}><svg aria-hidden="true"><use href="#i-${open ? 'donkey' : 'lock'}"/></svg><span><b>${open || !s.hidden ? s.name : 'Not found yet'}</b><small>${here && open ? 'You are here' : open ? s.where : 'Go there yourself first'}</small></span></button>`; }, q = this.level.log.followed;
    return `<div class="chart"><canvas role="img" aria-label="Map of Salt Cay"></canvas><p class="tip" hidden></p><div class="zoom"><button data-z="1.6" aria-label="Closer">+</button><button data-z="0.625" aria-label="Further away">\u2212</button><button data-me>Where am I?</button></div></div><aside><h3>Your destination</h3><div class="aim" aria-live="polite"></div><h3>Go straight to</h3><div class="stops">${STOPS.map(row).join('')}</div>${q ? `<h3>The quest you follow</h3><p class="small"><b></b><br><span></span></p>` : ''}</aside>`;
  }
  /** `about`: { quest } shows where that is. */
  wire(el, menu, about) {
    this.menu = menu; const c = (this.c = el.querySelector('canvas')), box = c.parentNode, tip = el.querySelector('.tip'), q = this.level.log.followed; if (q) { el.querySelector('aside p b').textContent = q.title; el.querySelector('aside p span').textContent = q.next(); }
    this.own = el.querySelector('.aim'); this.#own(); this.v = null; this.hot = null; this.tip = tip; this.size = new ResizeObserver(() => { this.w = box.clientWidth; this.h = box.clientHeight; if (this.w < 40) return; const all = this.#all(); if (!this.v) { this.v = { ...all }; if (about?.quest) this.look(about.quest); } this.v.k = Math.max(this.v.k, all.k); this.#clamp(); this.paint(); }); this.size.observe(box);
    for (const b of el.querySelectorAll('[data-stop]')) { const s = STOPS[b.dataset.stop]; b.onclick = () => this.game.travel(s); b.onpointerenter = b.onfocus = () => this.point(b.disabled ? null : s); b.onpointerleave = b.onblur = () => this.point(null); }
    for (const b of el.querySelectorAll('[data-z]')) b.onclick = () => this.zoom(+b.dataset.z); el.querySelector('[data-me]').onclick = () => { const p = this.game.player.pos; this.v = { x: p.x, z: p.z, k: Math.max(this.v?.k ?? 0, 0.45) }; this.#clamp(); this.paint(); };
    // Dragging moves it, a click without that is for whatever is under the mouse
    let drag = null; const at = (e) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.onpointerdown = (e) => { const [x, y] = at(e); drag = { x, y, v: { ...this.v }, far: false }; c.setPointerCapture(e.pointerId); };
    c.onpointermove = (e) => { const [x, y] = at(e); if (drag) { const dx = x - drag.x, dy = y - drag.y; if (Math.hypot(dx, dy) > 4 && !drag.far) { drag.far = true; this.point(null); } if (drag.far) { this.v.x = drag.v.x + dy / this.v.k; this.v.z = drag.v.z - dx / this.v.k; this.#clamp(); this.paint(); } return; } this.point(this.#under(x, y)); };
    c.onpointerup = (e) => { const d = drag; drag = null; if (!d || d.far) return; const xy = at(e), o = this.#under(...xy); if (!o || NAMES.includes(o)) this.#aim(...xy, o); else if (o === this.level.aim.spot) this.#aim(); else if (!STOPS.includes(o)) menu.show('quests', { quest: o }); else if (!this.#here(o)) this.game.travel(o); };
    c.onpointercancel = () => { drag = null; }; c.onpointerleave = () => { if (!drag) this.point(null); };
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * (e.ctrlKey ? 0.012 : 0.0022)), ...at(e)); }, { passive: false }); // a trackpad says that two fingers are moving apart as if Ctrl were held
    // Safari has events of its own for that
    let was = 1; for (const k of ['gesturestart', 'gesturechange', 'gestureend']) c.addEventListener(k, (e) => { e.preventDefault(); if (k === 'gesturechange') this.zoom(e.scale / was, ...at(e)); was = k === 'gesturechange' ? e.scale : 1; });
  }
  closed() { this.size?.disconnect(); this.c = this.size = null; this.level.log.shown = null; }
  /** Puts the pin where the mouse is, or on `place`, one of NAMES. With nothing at all it takes the pin away. */
  #aim(x, y, place) { const v = this.v, A = this.level.aim; if (!v) return; if (x == null) A.clear(); else A.set(v.x - (y - this.h / 2) / v.k, v.z + (x - this.w / 2) / v.k, place ? NAMES.indexOf(place) : undefined); this.#own(); this.point(null); this.paint(); }
  /** What it says about that at the side. */
  #own() { const A = this.level.aim, e = this.own; e.innerHTML = A.spot ? '<p class="small"><b></b><br><span></span></p><button class="link">Remove it</button>' : '<p class="small">Click anywhere on the map, and the way there will be marked for you.</p>'; if (!A.spot) return; e.querySelector('b').textContent = A.name || 'The place with the pin'; e.querySelector('span').textContent = `${Math.round(A.far)} m from here, marked until you get there`; e.querySelector('button').onclick = () => this.#aim(); }
  /** So that all of the island can be seen. */
  #all() { const a = this.level.chart.whole; return { x: a.x, z: a.z, k: Math.min(this.w / a.w, this.h / a.h) }; }
  /** The island stays in the picture. */
  #clamp() { const v = this.v, all = this.#all(), [x0, x1, z0, z1] = this.level.chart.whole.box; v.k = clamp(v.k, all.k, NEAR); const t = clamp((v.k - all.k) / (all.k * 0.6)); v.x = all.x + (clamp(v.x, x0, x1) - all.x) * t; v.z = all.z + (clamp(v.z, z0, z1) - all.z) * t; }
  /** `f` times as close, and the place at (x, y) stays where it is. */
  zoom(f, x = this.w / 2, y = this.h / 2) { const v = this.v; if (!v) return; /* it is not on the screen yet */ const a = x - this.w / 2, b = y - this.h / 2, wx = v.x - b / v.k, wz = v.z + a / v.k, k = clamp(v.k * f, this.#all().k, NEAR); if (Math.abs(k - v.k) < 1e-6) return; v.k = k; v.x = wx + b / k; v.z = wz - a / k; this.#clamp(); this.paint(); this.point(this.hot); }
  /** At the place of a quest. */
  look(q) { const m = this.level.log.marks(q)[0]; if (m) this.v = { x: m.x, z: m.z, k: clamp(m.r ? Math.min(this.w, this.h) / (m.r * 3.2) : 0.5, 0.2, 0.8) }; }
  key(e) { const m = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.code], v = this.v; if (!v) return; if (m) { e.preventDefault(); v.x += (m[0] * 60) / v.k; v.z += (m[1] * 60) / v.k; this.#clamp(); this.paint(); } else if (e.key === '+' || e.key === '=') this.zoom(1.3); else if (e.key === '-') this.zoom(1 / 1.3); }
  #under(x, y) { let best = null, d = 17; for (const s of this.spots || []) { const l = Math.hypot(s.x - x, s.y - y); if (l < d) { d = l; best = s.stop || s.quest || s.own || s.place; } } return best; }
  point(o) {
    if (!this.c) return; if (o !== this.hot) { this.hot = o; this.paint(); } const s = this.spots?.find((k) => (k.stop || k.quest || k.own || k.place) === o); this.tip.hidden = !s; this.c.style.cursor = o ? 'pointer' : ''; if (!s) return;
    this.tip.textContent = s.own ? 'Remove your destination' : s.place ? `Mark the way to ${o[0].replace(/^The /, 'the ')}` : !s.stop ? o.title : this.#here(o) ? `${o.name}, you are here` : `Go to ${o.name.replace(/^The /, 'the ')}`; this.tip.style.left = clamp(s.x, 90, this.w - 90) + 'px'; this.tip.style.top = s.y + (s.y < 60 ? 24 : -52) + 'px';
  }
  paint() { if (!this.c || !this.w || !this.v) return; this.spots = this.level.chart.paint(this.c, this.w, this.h, this.v, this.hot); }
}
