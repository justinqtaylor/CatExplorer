import * as THREE from 'three';
import { clamp } from '../../core/util.js';

// The notebook of the girl next to the door to the shaft: a school notebook with lines and a red margin. She writes down what the cat finds, and what she would like to know.
// It is there twice: the one on her knees, written in her own hand, and a page of the pause menu that says the same in print (NotebookPage). Neither of them says more than what has been found.

const V = THREE.Vector3, q9 = new V(), PI = Math.PI, W = 0.148, H = 0.21, PX = 4000, FAT = 0.006;
/** Her letters: strokes through points, 5 high without a tail, 9 with one. How wide each is comes first */
const ABC = Object.fromEntries(Object.entries({
  a: '4|4,4 2,5 0,3 0,1 2,0 4,2|4,5 4,0', b: '4|0,9 0,0|0,3 2,5 4,3 4,1 2,0 0,1', c: '4|4,4 2,5 0,3 0,1 2,0 4,1', d: '4|4,3 2,5 0,3 0,1 2,0 4,1|4,9 4,0', e: '4|0,3 4,3|4,3 3,5 1,5 0,3 0,1 2,0 4,1', f: '4|4,8 3,9 2,8 2,0|0,5 4,5', g: '4|4,4 2,5 0,3 0,1 2,0 4,1|4,5 4,-2 2,-4 0,-3', h: '4|0,9 0,0|0,3 1,5 3,5 4,3 4,0', i: '0.5|0,5 0,0|0,7 0,7.4', j: '2|2,5 2,-2 1,-4 0,-3|2,7 2,7.4', k: '4|0,9 0,0|4,5 0,2|1,3 4,0', l: '1.2|0,9 0,1 1,0', m: '6|0,5 0,0|0,3 1,5 2,5 3,3 3,0|3,3 4,5 5,5 6,3 6,0', n: '4|0,5 0,0|0,3 1,5 3,5 4,3 4,0', o: '4|2,5 0,3 0,1 2,0 4,1 4,3 2,5', p: '4|0,5 0,-4|0,3 2,5 4,3 4,1 2,0 0,1',
  r: '3|0,5 0,0|0,3 1,5 3,5', s: '3.6|3.6,4 2,5 0,4 1,3 3,2 3.6,1 2,0 0,1', t: '4|2,8 2,1 3,0 4,1|0,5 4,5', u: '4|0,5 0,2 1,0 3,0 4,2|4,5 4,0', v: '4|0,5 2,0|2,0 4,5', w: '6|0,5 1,0|1,0 3,4|3,4 5,0|5,0 6,5', x: '4|0,5 4,0|4,5 0,0', y: '4|0,5 2,0|4,5 1,-4', z: '4|0,5 4,5|4,5 0,0|0,0 4,0', T: '6|0,9 6,9|3,9 3,0', W: '8|0,9 2,0|2,0 4,6|4,6 6,0|6,0 8,9', H: '6|0,9 0,0|6,9 6,0|0,5 6,5', S: '5|5,8 3,9 0,7 2,5 5,3 3,0 0,1', D: '5|0,9 0,0|0,9 3,9 5,6 5,3 3,0 0,0', I: '1|0.5,9 0.5,0', A: '6|0,0 3,9|3,9 6,0|1.2,3.4 4.8,3.4', 3: '4|0,7.6 2,9 4,7.4 2,5 4,2.4 2,0 0,1', 7: '4|0,9 4,9|4,9 1.4,0', M: '7|0,0 0,9|0,9 3.5,3|3.5,3 7,9|7,9 7,0', N: '6|0,0 0,9|0,9 6,0|6,0 6,9', E: '5|5,9 0,9|0,9 0,0|0,0 5,0|0,5 4,5', R: '5|0,0 0,9|0,9 3.6,9 5,7 3.6,4.8 0,4.8|2.6,4.8 5.2,0', 0: '4|2,9 0,7 0,2 2,0 4,2 4,7 2,9', 1: '2.2|0,7 2,9|2,9 2,0', 2: '4|0,7 2,9 4,7 3,4 0,0|0,0 4,0', 4: '4.4|3,9 0,3|0,3 4.4,3|3.2,6 3.2,0', 5: '4|4,9 0.6,9|0.6,9 0.2,5|0.2,5 2.4,5.6 4,3 2.4,0 0,0.8', 6: '4|3.4,9 0.8,6 0,2.4 2,0 4,2 2.4,4.6 0.2,3', 8: '4|2,4.8 0.4,6.8 2,9 3.6,6.8 2,4.8 0,2.4 2,0 4,2.4 2,4.8', 9: '4|3.8,6.6 2,9 0.2,6.8 1.8,4.4 3.8,6.6|3.8,6.6 3.2,0', ':': '0.8|0.4,4.6 0.4,4.2|0.4,1 0.4,0.6', ',': '0.8|0.6,0.6 0,-1.6', '?': '4|0,7 1,9 3,9 4,7 2,4 2,3|2,0.5 2,0', '.': '0.6|0,0.4 0,0', ' ': '3',
}).map(([k, s]) => { const [w, ...l] = s.split('|'); return [k, [+w, l.map((q) => q.split(' ').map((p) => p.split(',').map(Number)))]]; }));
/** Small drawings, in the same way: as wide and as high as ten */
const DRAW = {
  screw: '1,8 5,9.4 9,8 5,6.6 1,8|1,8 1,6.8 5,5.6 9,6.8 9,8|3.6,5.8 3.6,1.6|6.4,5.8 6.4,1.6|3.6,5 6.4,4.4|3.6,4 6.4,3.4|3.6,3 6.4,2.4|3.6,1.6 5,0|5,0 6.4,1.6|3.6,8 6.4,8|5,8.8 5,7.2', ribbon: '4,9.6 2.8,8.4 4,7.2 5.2,8.4 4,9.6|3.4,7.2 2.2,5 4.6,3 3,0|6,7.2 5,5 7.4,3 6,0|3,0 4.5,1|4.5,1 6,0', hook: '0,9.4 10,9.4|0,9.4 0,6.6|10,9.4 10,6.6|0,6.6 10,6.6|3,8 3,4 4,2.6 5.4,3.4 5.4,4.6|7,8 7,4 8,2.6 9.4,3.4 9.4,4.6',
  clock: '5,9.6 1.8,8.2 0.4,5 1.8,1.8 5,0.4 8.2,1.8 9.6,5 8.2,8.2 5,9.6|5,8 5,5|5,5 7.4,3.8|1.4,1.2 8.8,9', phone: '1.6,8.8 3.4,9.6 4.2,7.6 3.2,6.4 4.6,4.4 6.6,3.2 7.8,4.2 9.6,3.2 8.8,1.4 7,0.8 3.6,3 1.2,6 1.6,8.8|6.4,9.4 8,8.6 9.2,7|6.2,7.6 7.2,7 7.8,6', three: '1.6,8 0.8,7 1.6,6 2.4,7 1.6,8|1.6,6 1.6,3|0.4,1 1.6,3 2.8,1|5,8 4.2,7 5,6 5.8,7 5,8|5,6 5,3|3.8,1 5,3 6.2,1|8.4,8 7.6,7 8.4,6 9.2,7 8.4,8|8.4,6 8.4,3|7.2,1 8.4,3 9.6,1', strip: '2,10 2,0|8,10 8,0|6.6,10 6.6,8 3.6,7.4 6.6,6.8 6.6,3.6 3.6,3 6.6,2.4 6.6,0',
  pin: '5,9.8 3.6,9.2 3.2,7.9 3.8,6.8 5,6.4 6.2,6.8 6.8,7.9 6.4,9.2 5,9.8|4.3,6.4 4.3,1.2|5.7,6.4 5.7,1.2|4.3,1.2 5,0.2|5,0.2 5.7,1.2|6.6,7.2 8.2,6.2 7.6,4.8 9.2,3.8', valve: '0.4,6.4 9.6,6.4|0.4,3 9.6,3|3.4,6.4 3.4,3|6.6,6.4 6.6,3|3.4,6.4 6.6,3|3.4,3 6.6,6.4|5,4.7 5,9|3.2,9 6.8,9',
  letter: '0.4,8.2 9.6,8.2|9.6,8.2 9.6,1.6|9.6,1.6 0.4,1.6|0.4,1.6 0.4,8.2|0.4,8.2 5,4.4|5,4.4 9.6,8.2', sum: '0.6,7 8.8,7|8.8,7 7.4,8.2|8.8,7 7.4,5.8|9.4,3 1.2,3|1.2,3 2.6,4.2|1.2,3 2.6,1.8', page: '1.6,9.6 8.4,9.6|8.4,9.6 8.4,0.4|8.4,0.4 1.6,0.4|1.6,0.4 1.6,9.6|2.8,7.8 7.2,7.8|2.8,6.2 7.2,6.2|2.8,4.6 7.2,4.6|2.8,3 5.4,3', dish: '1,9 1.2,6 3,3.6 5.8,2.4 8.6,2.6|8.6,2.6 1,9|4.6,6 7.4,8.8|7.4,8.8 7.9,8.2|3.4,3.4 3,0.4|3,0.4 6.4,0.4|6.4,0.4 5.4,2.4',
};
const lines = (s) => s.split('|').map((q) => q.split(' ').map((p) => p.split(',').map(Number)));
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
/** One stroke as many short steps, softly round through its points */
export function soft(l) { if (l.length < 3) return l; const at = (i) => l[clamp(i, 0, l.length - 1)], out = []; for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6, [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map((j) => 0.5 * (2 * q[j] + (r[j] - p[j]) * t + (2 * p[j] - 5 * q[j] + 4 * r[j] - s[j]) * t * t + (3 * q[j] - p[j] - 3 * r[j] + s[j]) * t * t * t))); } out.push(l.at(-1)); return out; }
/** Something written: its strokes in millimeters, from the left end of a line. size: how high a small letter is. from: the same number writes it in the same way again */
export function text(s, x, y, size, from) { if (from) seed = from * 97; const k = size / 5, out = []; for (const c of s) { const [w, l] = ABC[c] || ABC[' ']; const dy = rnd() * 0.25, up = 1 + rnd() * 0.05; for (const q of l) out.push(soft(q).map(([a, b]) => [x + (a + b * 0.06) * k, y - (b * up + dy) * k])); x += (w + 1.7 + rnd() * 0.25) * k; } return out; }
const sketch = (name, x, y, size) => lines(DRAW[name]).map((q) => soft(q).map(([a, b]) => [x + (a * size) / 10, y - (b * size) / 10]));

/** What stands in it, from which step on (see Inquiry). Millimeters, from the upper left corner of the left page; the right one begins at 148 */
const PAGES = [
  [2, () => text('Tern 1', 34, 24, 7)],
  [3, () => [...sketch('screw', 30, 53, 17), ...text('The screw is', 52, 43, 5), ...text('from the fan.', 52, 52.5, 5)]],
  [5, () => [...sketch('ribbon', 30, 91, 18), ...text('The pin is gone.', 52, 71.5, 5), ...text('Somebody untied', 52, 81, 5), ...text('the ribbon.', 52, 90.5, 5)]],
  [6, () => [...sketch('hook', 30, 128, 18), ...text('The hook is', 52, 119, 5), ...text('empty.', 52, 128.5, 5)]],
];
export const ASKED = ['When?', 'Where?', 'Why?'];
const QUESTIONS = () => ASKED.map((t, i) => text(t, 192, 43 + i * 57, 11));

/** The one that she writes in. `group` lies in the frame of whoever it belongs to: x to the reader's right, z down the page, y up */
export class Notebook {
  constructor(level, solid) {
    this.level = level; const g = (this.group = new THREE.Group()), book = level.picture.piece('cahier', 'commons', solid); book.position.set(0, 0, 0); g.add(book); this.book = book; this.pen = new V(0.05, 0, 0); this.now = null; this.n = -1;
    const c = (this.c = document.createElement('canvas')); c.width = (2 * W * PX) | 0; c.height = (H * PX) | 0; this.x = c.getContext('2d'); const t = (this.map = new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, level.game.renderer.capabilities.getMaxAnisotropy());
    const P = [], U = [], I = [], M = [], n = 14; for (const s of [-1, 1]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const u = i / n; for (const v of [0, 1]) { P.push(s * W * u, Notebook.high(u) + 0.0005, (v - 0.5) * H); U.push((s * u + 1) / 2, 1 - v); M.push(0, 1, 0); } if (i < n) { const k = o + i * 2; s > 0 ? I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3) : I.push(k, k + 2, k + 1, k + 2, k + 3, k + 1); } } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: t, color: 0xb4b4b4, envMapIntensity: 0.5, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.userData.noWall = true; g.add(m); this.ink = m;
  }
  /** How high the paper lies, from the fold (0) to the edge (1) */
  static high(u) { return 0.0022 + FAT * (Math.sin(Math.min(1, u * 1.25) * PI) ** 0.7 * 0.55 + 0.45 * (1 - u)); }
  /** Empty pages: lines, and a red margin on the left of both */
  #blank() { const x = this.x, k = PX / 1000, w = this.c.width, h = this.c.height; x.fillStyle = '#ddd3b8'; x.fillRect(0, 0, w, h); const f = x.createLinearGradient(w / 2 - 26 * k, 0, w / 2 + 26 * k, 0); for (const [t, o] of [[0, 0], [0.42, 0.10], [0.5, 0.34], [0.58, 0.10], [1, 0]]) f.addColorStop(t, `rgba(70,50,25,${o})`); x.fillStyle = f; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(60,95,145,.5)'; for (let y = 24; y < 204; y += 9.5) x.fillRect(0, y * k, w, 0.32 * k); x.fillStyle = 'rgba(190,60,45,.6)'; for (const s of [25, 173]) x.fillRect(s * k, 0, 0.4 * k, h); }
  #line(l, from = 0, to = l.length - 1) { const x = this.x, k = PX / 1000; x.lineCap = x.lineJoin = 'round'; for (let i = from; i < to; i++) { x.strokeStyle = `rgba(30,30,38,${0.84 + 0.12 * Math.sin(i * 1.7 + l[0][0])})`; x.lineWidth = (1.1 + 0.16 * Math.sin(i * 0.9 + l[0][1])) * k; x.beginPath(); x.moveTo(l[i][0] * k, l[i][1] * k); x.lineTo(l[i + 1][0] * k, l[i + 1][1] * k); x.stroke(); } }
  /** Everything that has been found up to this step. asked: the three questions as well */
  fill(n) { if (this.n === n) return; this.n = n; this.now = null; seed = 7; this.#blank(); for (const [k, f] of PAGES) { const l = f(); if (n >= k) l.forEach((q) => this.#line(q)); } const Q = QUESTIONS(); if (n > 6) [...Q.flat(), ...(this.more?.() || [])].forEach((q) => this.#line(q)); this.map.needsUpdate = true; }
  /** Two other pages, with everything that stands on them */
  sheet(l) { this.n = -1; this.now = null; this.#blank(); l.forEach((q) => this.#line(q)); this.map.needsUpdate = true; }
  /** She turns the leaf, and `draw` fills the two pages that come up. back: the other way round */
  leaf(draw, back = false) {
    const c = this.c, w = c.width / 2, h = c.height, half = (s) => { const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(c, s * w, 0, w, h, 0, 0, w, h); return o; }, map = (o, flip) => { const t = new THREE.CanvasTexture(o); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (flip) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; } return t; }, old = half(back ? 0 : 1), stays = half(back ? 1 : 0); draw(); const fresh = half(back ? 1 : 0); // what lies under the leaf on the far side stays until it has come down there
    this.x.drawImage(stays, back ? w : 0, 0); this.map.needsUpdate = true; const g = new THREE.PlaneGeometry(W, H, 6, 1).rotateX(-PI / 2).translate(W / 2, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin((p.getX(i) / W) * PI) * 0.006); g.computeVertexNormals(); const o = new THREE.Group(), side = (t, s) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, color: 0xb4b4b4, envMapIntensity: 0.5, roughness: 0.95, side: s })); m.userData.noWall = true; o.add(m); }; side(map(back ? fresh : old), THREE.FrontSide); side(map(back ? old : fresh, true), THREE.BackSide);
    o.position.y = Notebook.high(0) + 0.002; this.group.add(o); this.turning = { o, t: 0, back, end: () => { this.x.drawImage(fresh, back ? w : 0, 0); this.map.needsUpdate = true; } }; this.level.game.audio.rustle?.(0.09); this.#turns(0);
  }
  #turns(dt) { const L = this.turning; if (!L) return; L.t += dt / 0.85; const k = clamp(L.t), u = k * k * (3 - 2 * k); L.o.rotation.z = 0.02 + (L.back ? 1 - u : u) * (PI - 0.04); if (k < 1) return; this.turning = null; L.end(); this.group.remove(L.o); for (const m of L.o.children) { m.material.map.dispose(); m.material.dispose(); } L.o.children[0].geometry.dispose(); }
  /** She writes one of the questions, letter by letter. True when it is there */
  write(i) { seed = 7; for (const [, f] of PAGES) f(); this.writes(QUESTIONS()[i]); }
  writes(l) { this.hurry = false; this.now = { l, k: 0, j: 0, rest: 0 }; }
  get busy() { return !!this.now || !!this.turning; }
  update(dt) {
    this.#turns(dt); const S = this.now; if (!S) return; let step = dt * (this.hurry ? 9999 : 190) /* millimeters each second */; while (step > 0 && S.k < S.l.length) { const l = S.l[S.k]; if (S.rest > 0) { const d = Math.min(step, S.rest); S.rest -= d; step -= d; if (S.rest > 0) break; this.level.game.audio.hiss({ f0: 3300 + Math.random() * 900, f1: 2700, t: 0.09, g: 0.016, q: 1.1 }); } if (S.j >= l.length - 1) { S.k++; S.j = 0; S.rest = 5; continue; } step -= Math.hypot(l[S.j + 1][0] - l[S.j][0], l[S.j + 1][1] - l[S.j][1]); this.#line(l, S.j, S.j + 1); S.j++; }
    const l = S.l[Math.min(S.k, S.l.length - 1)], q = l[Math.min(S.j, l.length - 1)]; q9.copy(this.pen); this.at(q[0], q[1], S.rest > 0 ? 0.004 : 0); this.pen.lerpVectors(q9, this.pen.clone(), 1 - Math.exp(-16 * dt)); /* the hand does not follow every small turn */ this.map.needsUpdate = true; if (S.k >= S.l.length) { this.now = null; this.hurry = false; }
  }
  /** A place on the pages, in the frame of the group */
  spot(x, y, out) { const X = x / 1000 - W; return out.set(X, Notebook.high(Math.min(1, Math.abs(X) / W)) + 0.0015, y / 1000 - H / 2); }
  /** Where the tip of the pencil is */
  at(x, y, up = 0) { const X = x / 1000 - W; this.pen.set(X, Notebook.high(Math.min(1, Math.abs(X) / W)) + 0.001 + up, y / 1000 - H / 2); return this.pen; }
}

const safe = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const svg = (k) => `<svg viewBox="-1 -1 12 12" aria-hidden="true">${lines(DRAW[k]).map((q) => `<path d="M${soft(q).map(([a, b]) => `${a.toFixed(1)} ${(10 - b).toFixed(1)}`).join('L')}"/>`).join('')}</svg>`;
/** The same in the pause menu. finds: [{ icon, text }] in the order in which they were found; asked: the three questions, as soon as they have been asked, each with what is known about it */
export class NotebookPage {
  constructor(data) { this.id = 'notebook'; this.name = "Juno's notebook"; this.data = data; }
  html() {
    const { finds, asked, now } = this.data(), l = [now || []].flat(); return `<style>.menu .page.notebook{display:grid;grid-template-columns:1.25fr 1fr;gap:0;padding:14px 26px 22px;overflow:auto;align-content:start;grid-auto-rows:max-content}.menu .page.notebook.one{grid-template-columns:minmax(0,46em)}.notebook section{padding:14px 26px 18px 58px;background:#efe6d0 repeating-linear-gradient(#0000 0 33px,#8fa3bb55 33px 34px);background-position:0 21px;color:#2b2a30;font:19px/34px var(--serif);min-height:min(400px,56vh);position:relative}.notebook section::before{content:"";position:absolute;left:44px;top:0;bottom:0;width:1px;background:#c4574a88}.notebook section+section:not(.now+section){border-left:2px solid #b9ab8a;padding-left:30px}.notebook section+section:not(.now+section)::before{display:none}.menu .page.notebook h3{margin:0;font:600 25px/34px var(--serif);color:inherit;opacity:1}.notebook ul{list-style:none;margin:0;padding:0}.notebook li{display:grid;grid-template-columns:54px 1fr;margin:0 0 34px}.notebook li:last-child{margin:0}.notebook svg{width:42px;height:42px;margin-top:9px;fill:none;stroke:#3a3a44;stroke-width:.45;stroke-linecap:round;stroke-linejoin:round}.notebook p{margin:0;max-width:30em}.notebook .none{opacity:.62}.menu .page.notebook .now p{max-width:46em}.notebook .now{grid-column:1/-1;min-height:0;padding-bottom:28px;border-bottom:2px solid #b9ab8a}@media(max-width:760px){.menu .page.notebook{grid-template-columns:1fr;padding:0 10px 16px}.notebook section+section:not(.now+section){border-left:0;border-top:2px solid #b9ab8a;min-height:0}}</style>${l.length ? `<section class="now"><h3>What Juno wants to know now</h3>${l.map((t) => `<p>${safe(t)}</p>`).join('')}</section>` : ''}<section><h3>Tern 1</h3>${finds.length ? `<ul>${finds.map((f) => `<li>${svg(f.icon)}<p>${safe(f.text)}</p></li>`).join('')}</ul>` : '<p class="none">There is nothing in it yet.</p>'}</section>${asked ? `<section>${ASKED.map((q, i) => `<h3>${q}</h3><p class="${asked[i] ? '' : 'none'}">${asked[i] ? safe(asked[i]) : 'Nobody knows yet.'}</p><p>&nbsp;</p>`).join('')}</section>` : ''}`;
  }
  wire(el) { el.classList.toggle('one', !this.data().asked); }
}
