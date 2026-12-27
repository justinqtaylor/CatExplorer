import * as THREE from 'three';
import { clamp, lerp, smooth } from './util.js';

// A twenty-sided die that rolls across a wooden tray and stays lying on the number that was rolled. Drawn on a canvas of its own in the page, so it looks the same in every level and at every setting.

const V = THREE.Vector3, Q = THREE.Quaternion, T = (1 + Math.sqrt(5)) / 2, X = new V(1, 0, 0), Z = new V(0, 0, 1), S = Math.hypot(1, T);
const CORNERS = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map((c) => new V(...c).divideScalar(S));
/** The three corners of the faces 1 to 20, numbered the way real ones are: opposite faces add up to 21 */
const FACES = 'dgi afb gck ejf jib cel igh akl dec ahk dje abh dij fle hbi lkc khg bfj dcg alf'.split(' ').map((f, i) => {
  const c = [...f].map((l) => CORNERS[l.charCodeAt(0) - 97]), mid = c[0].clone().add(c[1]).add(c[2]).divideScalar(3), n = mid.clone().normalize(), up = c[0].clone().sub(mid).normalize(); return { n: i + 1, c, mid, normal: n, up, right: up.clone().cross(n) };
});
const LIGHT = new V(-0.5, 0.62, 0.72).normalize(), HALF = LIGHT.clone().add(Z).normalize(), W = 212, H = 108, R = 44, REST = [82, 54], FAR = 196, ROLL = 1.05;
/** When it knocks against the wood, how hard, and how high it jumps after that */
const HITS = [[0.1, 1, 16], [0.36, 0.7, 9], [0.56, 0.45, 4], [0.7, 0.28, 1.6], [0.8, 0.16, 0]];

export class Die {
  constructor(canvas) { this.canvas = canvas; this.x = canvas.getContext('2d'); this.q = new Q(); this.last = new Q(); this.a = new V(); this.b = new V(); }
  /** `calm`: it does not tumble, it only lies there */
  roll(n, calm) {
    const f = FACES[n - 1], m = new THREE.Matrix4().makeBasis(f.right, f.up, f.normal); this.n = n; this.t = 0; this.calm = calm; this.hit = 0; this.glow = 0; this.tilt = (Math.random() - 0.5) * 0.5; this.dir = new V(-1, -0.18 - Math.random() * 0.2, 0).normalize(); this.axis = Z.clone().cross(this.dir); this.spin = (2.2 + Math.random()) * (Math.random() < 0.5 ? -1 : 1);
    this.last.setFromRotationMatrix(m).invert().premultiply(this.q.setFromAxisAngle(Z, this.tilt)); if (calm) this.t = ROLL; this.draw();
  }
  get lies() { return this.t >= ROLL; }
  skip() { this.t = Math.max(this.t, ROLL); }
  /** Returns how hard it has just hit the wood, or 0 */
  update(dt) { const was = this.t; this.t += dt; let k = 0; if (!this.calm) for (const [t, g] of HITS) if (was < t && this.t >= t) k = g; if (this.lies) this.glow = Math.min(1, this.glow + dt * 2.6); this.draw(); return k; }
  #place() {
    const u = clamp(this.t / ROLL), left = (1 - u) ** 2.3; let h = 0; for (let i = 0; i < HITS.length; i++) { const t0 = i ? HITS[i - 1][0] : -0.16, t1 = HITS[i][0], up = i ? HITS[i - 1][2] : 26; if (this.t >= t0 && this.t < t1) { const k = (this.t - t0) / (t1 - t0); h = up * 4 * k * (1 - k); } }
    this.px = REST[0] - this.dir.x * left * FAR; this.py = REST[1] + this.dir.y * left * FAR; this.h = this.calm ? 0 : h; const a = -left * (FAR / R) * 1.75;
    this.q.setFromAxisAngle(this.axis, a).multiply(this.last); if (left > 0) this.q.premultiply(new Q().setFromAxisAngle(Z, left * this.spin)); }
  draw() {
    const c = this.canvas, x = this.x, d = Math.min(3, (devicePixelRatio || 1) * (c.currentCSSZoom || 1)); if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); c.style.width = W + 'px'; c.style.height = H + 'px'; this.tray = null; } this.#place();
    if (!this.tray) this.#wood(d); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.tray, 0, 0); x.setTransform(d, 0, 0, d, 0, 0); x.save(); x.beginPath(); x.roundRect(5, 5, W - 10, H - 10, 9); x.clip();
    const { px, h } = this, py = this.py - h * 0.25, r = R * (1 + h * 0.007), sx = this.px + 5 + h * 0.55, sy = this.py + 7 + h * 0.6, soft = R * (1.12 + h * 0.022), g = x.createRadialGradient(sx, sy, R * 0.35, sx, sy, soft); g.addColorStop(0, `rgba(12, 5, 2, ${0.72 - h * 0.012})`); g.addColorStop(0.6, `rgba(12, 5, 2, ${0.42 - h * 0.008})`); g.addColorStop(1, 'rgba(12, 5, 2, 0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // A twenty shines on the wood round it
    if (this.n === 20 && this.glow > 0) { const k = this.glow, s = x.createRadialGradient(px, py, r * 0.8, px, py, r * 2.1); s.addColorStop(0, `rgba(255, 206, 110, ${0.75 * k})`); s.addColorStop(0.45, `rgba(240, 160, 60, ${0.28 * k})`); s.addColorStop(1, 'rgba(240, 150, 50, 0)'); x.fillStyle = s; x.fillRect(0, 0, W, H); }
    for (const f of FACES) { const n = this.a.copy(f.normal).applyQuaternion(this.q), m = this.b.copy(f.mid).applyQuaternion(this.q); if (n.z * 5.5 - n.dot(m) > 0.02) this.#face(x, f, px, py, r, n.clone()); } x.restore();
  }
  /** One face: a lighter edge, the flat inside it, and the number, all seen from a little above */
  #face(x, f, px, py, r, n) {
    const E = 5.5, at = (v) => { const p = this.b.copy(v).applyQuaternion(this.q), k = (E / (E - p.z)) * r; return [px + p.x * k, py - p.y * k]; }, P = f.c.map(at), M = at(f.mid), poly = (k) => { x.beginPath(); P.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](M[0] + (a - M[0]) * k, M[1] + (b - M[1]) * k)); x.closePath(); };
    const lit = Math.max(0, n.dot(LIGHT)), shine = Math.max(0, n.dot(HALF)) ** 26, k = 0.2 + 0.8 * lit, col = (e, s = 0) => `rgb(${Math.min(255, (138 * k + 150 * shine) * e + s) | 0}, ${Math.min(255, (20 * k + 96 * shine) * e + s * 0.7) | 0}, ${Math.min(255, (30 * k + 92 * shine) * e + s * 0.62) | 0})`;
    x.lineJoin = 'round'; poly(1); x.fillStyle = x.strokeStyle = col(1.35, 26 + 60 * lit); x.lineWidth = 0.8; x.fill(); x.stroke(); const lx = LIGHT.x * r * 0.75, ly = -LIGHT.y * r * 0.75, g = x.createLinearGradient(M[0] + lx, M[1] + ly, M[0] - lx, M[1] - ly); g.addColorStop(0, col(1.22, 5)); g.addColorStop(1, col(0.74)); poly(0.925); x.fillStyle = g; x.fill();
    if (n.z < 0.2) return; const u = this.a.copy(f.up).applyQuaternion(this.q).clone(), s = this.b.copy(f.right).applyQuaternion(this.q).clone(), z = r / 38; x.save(); x.transform(s.x * z, -s.y * z, -u.x * z, u.y * z, M[0], M[1]); x.font = `700 ${f.n > 9 ? 21 : 24}px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`; x.textAlign = 'center'; const m = x.measureText(f.n), y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 + 1.5, mark = f.n === 6 || f.n === 9;
    for (const [o, c] of [[-0.9, 'rgba(30, 0, 4, .75)'], [0.7, 'rgba(255, 190, 170, .22)'], [0, this.#gold(x, lit, shine)]]) { x.fillStyle = c; x.fillText(f.n, o * 0.6, y + o); if (mark) x.fillRect(-5 + o * 0.6, y + 3 + o, 10, 1.6); } x.restore();
  }
  #gold(x, lit, shine) { const k = lerp(0.42, 1.08, clamp(lit + shine * 0.3)), c = (r, g, b) => `rgb(${Math.min(255, r * k) | 0}, ${Math.min(255, g * k) | 0}, ${Math.min(255, b * k) | 0})`, l = x.createLinearGradient(0, -12, 0, 12); l.addColorStop(0, c(255, 236, 170)); l.addColorStop(0.5, c(238, 188, 84)); l.addColorStop(1, c(196, 132, 40)); return l; }
  /** The tray: dark boards, a rim, and the shade along it */
  #wood(d) {
    const c = (this.tray = document.createElement('canvas')), x = c.getContext('2d'), w = 8; c.width = this.canvas.width; c.height = this.canvas.height; x.setTransform(d, 0, 0, d, 0, 0); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const b = x.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#7c4a25'); b.addColorStop(1, '#5d341a'); x.fillStyle = b; x.fillRect(0, 0, W, H); for (let i = 0; i < 3; i++) { x.fillStyle = `rgba(${i % 2 ? '255, 200, 140' : '30, 10, 0'}, .07)`; x.fillRect(0, (i * H) / 3, W, H / 3); x.fillStyle = 'rgba(25, 8, 0, .6)'; if (i) x.fillRect(0, (i * H) / 3 - 0.5, W, 1); }
    for (let i = 0; i < 90; i++) { const y = rnd() * H, a = rnd() * 40, l = 40 + rnd() * W, y1 = y + (rnd() - 0.5) * 3; x.strokeStyle = rnd() < 0.6 ? `rgba(40, 16, 4, ${0.08 + rnd() * 0.2})` : `rgba(230, 170, 110, ${0.04 + rnd() * 0.09})`; x.lineWidth = 0.4 + rnd() * 0.8; x.beginPath(); x.moveTo(a, y); x.bezierCurveTo(a + l * 0.3, y1 + rnd() * 3, a + l * 0.6, y1 - rnd() * 3, a + l, y1); x.stroke(); }
    const v = x.createRadialGradient(W * 0.36, H * 0.3, 10, W * 0.45, H * 0.5, W * 0.62); v.addColorStop(0, 'rgba(255, 205, 140, .22)'); v.addColorStop(1, 'rgba(20, 6, 0, .5)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
    const rim = (inset, wide, style) => { x.lineWidth = wide; x.strokeStyle = style; x.beginPath(); x.roundRect(inset, inset, W - 2 * inset, H - 2 * inset, 12 - inset * 0.7); x.stroke(); }; for (let i = 0; i < 7; i++) rim(5 + i, 2, `rgba(15, 5, 0, ${0.3 * (1 - i / 7) ** 2})`); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#b07a45'); g.addColorStop(0.5, '#8a5a30'); g.addColorStop(1, '#6b4221'); rim(2.5, 5, g); rim(0.4, 0.8, '#3a1f0c'); rim(5, 0.8, 'rgba(30, 12, 2, .85)');
  }
}
