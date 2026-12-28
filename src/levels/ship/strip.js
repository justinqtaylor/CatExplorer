import * as THREE from 'three';
import { smooth } from '../../core/util.js';

// The paper strip of the survey drone. The drone measures all day and night how wide the shaft is, and a pen draws it on a strip of paper. It is on a roll inside, so what comes out first is the newest, and whoever pulls on it goes back in time.
// Three pieces of it can be pulled out, and the last one is what the cat takes along (when.js).

const V = THREE.Vector3, W = 0.16, PART = 0.30, LONG = 3.1 * PART, PX = 2000, N = 64, BEND = 0.055;
/** Where the pen is for a width in meters */
const at = (w) => (0.050 + ((w - 3.6) / 0.8) * 0.088) * PX;

/** All of it, the newest at the lower end */
function print() {
  const c = document.createElement('canvas'); c.width = W * PX; c.height = LONG * PX; const x = c.getContext('2d'), w = c.width, h = c.height, Y = (r) => h - r * PX; let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2; x.fillStyle = '#f3edda'; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(70,110,140,.28)'; for (let r = 0; r < LONG; r += 0.0125) x.fillRect(0, Y(r), w, 1.4); for (const m of [3.6, 3.8, 4, 4.2, 4.4]) x.fillRect(at(m) - 0.8, 0, 1.6, h); x.fillStyle = 'rgba(40,40,40,.5)'; for (let r = 0.008; r < LONG; r += 0.0125) for (const k of [7, w - 7]) { x.beginPath(); x.arc(k, Y(r), 3.4, 0, 7); x.fill(); }
  const write = (t, r, size, how = 'left', px = 22, color = '#23232a', bold = 700) => { x.fillStyle = color; x.font = `${bold} ${size}px Helvetica, Arial, sans-serif`; x.textAlign = how; x.textBaseline = 'middle'; x.fillText(t, px, Y(r)); };
  for (let i = 0; i < 3; i++) { const r = PART * i + 0.283; for (const m of [3.6, 4, 4.4]) write(m.toFixed(1) + (m > 4.3 ? ' m' : ''), r, 21, 'center', at(m), '#5b5b60', 500); }
  // Her own way through the shaft, twice, then many hours in which nobody came past, and then that evening
  const dips = [[0.085, 0.17, 0.007], [0.20, 0.17, 0.007], [0.675, 0.5, 0.0065], [0.795, 0.5, 0.0065]], width = (r) => dips.reduce((m, [d, k, b]) => m - k * smooth(b * 1.5, b * 0.55, Math.abs(r - d)), 4.2 + 0.004 * Math.sin(r * 90)); x.strokeStyle = '#a3170f'; x.lineJoin = 'round'; x.lineWidth = 7; x.beginPath(); for (let r = 0; r <= LONG; r += 0.0009) x.lineTo(at(width(r) + rnd() * 0.004), Y(r)); x.stroke();
  write('JUST NOW', 0.243, 34); write('4.0', 0.200, 38); write('4.0', 0.085, 38); ['21:00', '20:00', '19:00'].forEach((t, i) => write(t, 0.36 + i * 0.09, 32, 'left', 22, '#5b5b60', 500)); write('18:24', 0.735, 56); write('3.7', 0.795, 38, 'left', 22); write('3.7', 0.675, 38, 'left', 22); write('20 s', 0.735, 28, 'right', w - 18, '#5b5b60', 500); x.strokeStyle = '#5b5b60'; x.lineWidth = 2.4; x.beginPath(); for (const [a, b] of [[0.675, 0.725], [0.745, 0.795]]) { x.moveTo(w - 34, Y(a)); x.lineTo(w - 34, Y(b)); } for (const r of [0.675, 0.795]) { x.moveTo(w - 42, Y(r)); x.lineTo(w - 26, Y(r)); } x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class Strip {
  constructor(level) {
    this.level = level; this.mat = new THREE.MeshStandardMaterial({ map: print(), color: 0xffffff, roughness: 0.92, envMapIntensity: 0.8, side: THREE.DoubleSide }); this.m = this.#sheet(N); level.scene.add(this.m); this.piece = this.#sheet(16); this.piece.material = this.mat.clone(); this.piece.material.color.set(0xb9b2a2); this.piece.material.envMapIntensity = 0.5; /* the light in the commons is much brighter than on the gallery */ this.len = this.want = 0; this.top = new V(); this.on = false;
  }
  #sheet(n) { const g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((n + 1) * 4), 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); for (let i = 0; i < n; i++) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } g.setIndex(I); const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.visible = false; m.userData.noWall = true; return m; }
  /** It comes out of the drone at `top`, its print toward `yaw`. floor: how high the floor is */
  hang(top, yaw, floor, len = 0.10) { this.on = true; this.top.copy(top); this.yaw = yaw; this.floor = floor; this.len = this.want = len; this.m.visible = true; this.#lay(); }
  /** The first, second and third piece */
  pull(i) { this.want = PART * (i + 1) + 0.012; }
  get still() { return this.len >= this.want - 0.002; }
  tear() { this.on = false; this.m.visible = false; }
  #lay() {
    const P = this.m.geometry.attributes.position.array, U = this.m.geometry.attributes.uv.array, L = this.len, h = this.top.y - this.floor - 0.004, s0 = Math.min(L, h - BEND), sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), t = this.level.time; for (let i = 0; i <= N; i++) {
      const s = (i / N) * L; let y = -s, o = 0.02 * smooth(0, 0.25, s) + Math.sin(t * 0.7 + s * 5) * 0.004 * smooth(0, 0.3, s); if (s > s0) { const w = Math.min((s - s0) / BEND, Math.PI / 2), rest = s - s0 - w * BEND; y = -s0 - Math.sin(w) * BEND; o += (1 - Math.cos(w)) * BEND + rest; if (rest > 0) y += 0.05 * smooth(0.12, 0.5, rest); }
      for (const e of [0, 1]) { const x = (e - 0.5) * W, j = (i * 2 + e) * 3; P[j] = this.top.x + cos * x + sin * o; P[j + 1] = this.top.y + y; P[j + 2] = this.top.z - sin * x + cos * o; U[(i * 2 + e) * 2] = e; U[(i * 2 + e) * 2 + 1] = (L - s) / LONG; }
    } this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.uv.needsUpdate = true; this.m.geometry.computeVertexNormals();
  }
  /** The last piece, torn off. flat: how flat it lies, from hanging down on both sides (0) to flat on the page (1). x along it, y up, z across */
  bend(flat) {
    const g = this.piece.geometry, P = g.attributes.position.array, U = g.attributes.uv.array, n = 16, L = 0.20, k = (1 - flat) * 1.15; if (this.flat === flat) return; this.flat = flat; let x = 0, y = 0; const c = []; for (let i = 0; i <= n / 2; i++) { c.push([x, y]); const w = k * (i / (n / 2)) * 1.1, d = L / n; x += Math.cos(w) * d; y -= Math.sin(w) * d; }
    for (let i = 0; i <= n; i++) { const [q, h] = c[Math.abs(i - n / 2)], s = i < n / 2 ? -1 : 1; for (const e of [0, 1]) { const j = (i * 2 + e) * 3; P[j] = s * q; P[j + 1] = h; P[j + 2] = (e - 0.5) * W * -1; U[(i * 2 + e) * 2] = 1 - e; U[(i * 2 + e) * 2 + 1] = (0.635 + (i / n) * L) / LONG; } } g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true; g.computeVertexNormals();
  }
  update(dt) {
    if (!this.on) return; if (Math.abs(this.level.cat.pos.y - this.floor) > 6) { this.m.visible = false; return; } this.m.visible = true; const go = Math.min(this.want - this.len, dt * 0.42); if (go > 0) { this.len += go; if ((this.tick = (this.tick || 0) - go) < 0) { this.tick = 0.022; this.level.game.audio.tone({ f: 1500 + Math.random() * 260, t: 0.018, g: 0.012, a: 0.001 }); } } this.#lay();
  }
}
