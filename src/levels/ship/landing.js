import * as THREE from 'three';
import { damp } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK, where } from './plan.js';

// A small round rug in the commons, with three rings. Whoever is above it when the engines come back on comes down on it, and where her paws land counts. Shortly before that the rings begin to glow, so that it explains itself.

const V = THREE.Vector3, AT = new V(-3.1, DECK.commons.y, 8.3), R = [0.23, 0.47, 0.72], HIGH = 1.7;
/** What each landing is worth all in all: the outer ring, the middle one, the center, and the center from right under the ceiling */
const WORTH = [0, 2, 4, 6, 9], NAME = ['', 'The outer ring', 'The middle ring', 'Right in the center', 'The center, all the way from the ceiling'];
export const CARD = { id: 'landing', name: 'A good landing', hint: 'On the small round rug in the commons, between the chessboard and the sofas. Float above it when the engines come back on', cap: 9, got: 0, again: true };

/** Braided out of strips of cloth, in rows from the inside out: gold in the middle, then blue, then red, with a light row between them. What it looks like, and how high it is */
function braid() {
  const n = 768, pic = (f) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); f(x); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }, rows = 24, K = [[196, 138, 34], [38, 74, 122], [156, 44, 28]], rnd = (i) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
  const draw = (x, high) => { x.fillStyle = high ? '#000' : '#4a3326'; x.fillRect(0, 0, n, n); x.translate(n / 2, n / 2); for (let r = 0; r < rows; r++) { const m = ((r + 0.5) / rows) * (n / 2), rel = (r + 0.5) / rows * 0.74, ring = rel < R[0] ? 0 : rel < R[1] ? 1 : 2, light = [R[0], R[1]].some((e) => Math.abs(rel - e) < 0.017) || r === rows - 1, col = light ? [214, 202, 174] : K[ring], h = n / 2 / rows, len = h * 1.5, c = Math.max(5, Math.round((Math.PI * 2 * m) / len)); for (let i = 0; i < c; i++) for (const s of [-1, 1]) { const w = ((i + (s > 0 ? 0.5 : 0)) / c) * Math.PI * 2; x.save(); x.rotate(w); x.translate(m + s * h * 0.20, 0); x.rotate(s * 0.55); const d = 0.80 + 0.30 * rnd(r * 131 + i * 7 + s); x.fillStyle = high ? `rgb(${[0, 0, 0].map(() => Math.round(150 + 60 * d)).join()})` : `rgb(${col.map((k) => Math.min(255, Math.round(k * d))).join()})`; x.beginPath(); x.ellipse(0, 0, h * 0.36, len * 0.52, 0, 0, 7); x.fill(); if (high) { x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(0, 0, h * 0.17, len * 0.36, 0, 0, 7); x.fill(); } x.restore(); } } };
  const map = pic((x) => draw(x, false)); map.colorSpace = THREE.SRGBColorSpace; return { map, bumpMap: pic((x) => draw(x, true)) };
}

export class Landing extends Toy {
  constructor(level) {
    super(level, 'landing'); const G = this.game, g = new THREE.Group(), T = braid(); this.best = [1, 2, 3, 4].filter((k) => G.noted('lnd' + k)).pop() || 0; g.position.copy(AT); level.scene.add(g); const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.userData.noWall = true; g.add(o); return o; };
    add(new THREE.CircleGeometry(0.74, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ ...T, bumpScale: 2.2, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -1 }), 0.013).receiveShadow = true; add(new THREE.CylinderGeometry(0.74, 0.748, 0.013, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a8f78, roughness: 1 }), 0.0065);
    const snap = new THREE.MeshStandardMaterial({ color: 0xb99a5a, roughness: 0.4, metalness: 0.3 }), dot = new THREE.SphereGeometry(0.011, 12, 6).scale(1, 0.4, 1); for (let i = 0; i < 6; i++) { const o = add(dot, snap, 0.014); o.position.x = Math.sin(i * 1.0472 + 0.3) * 0.715; o.position.z = Math.cos(i * 1.0472 + 0.3) * 0.715; } // snapped to the floor, or it would float like everything else
    this.rings = R.map((r, i) => { const o = add(new THREE.RingGeometry(r - 0.046, r + 0.008, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color([0xffc45a, 0x6cb4ff, 0xff7a50][i]).multiplyScalar(1.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }), 0.017); o.visible = false; o.lit = 0; return o; }); this.a = 0; this.fell = null;
    level.drift.on.back.push(() => { const p = this.cat, c = level.drift.paddler.c, d = Math.hypot(c.x - AT.x, c.z - AT.z); this.fell = p.host === level.drift.paddler && where(c.x, c.y, c.z) === 'commons' && d < 2 && c.y - AT.y > 0.75 ? { high: c.y - AT.y, t: 0 } : null; });
  }
  /** She has come down: on which ring? */
  #lands(p, high) {
    const G = this.game, d = Math.hypot(p.pos.x - AT.x, p.pos.z - AT.z), ring = R.findIndex((r) => d < r); G.audio.land(0.5); G.audio.whump?.(0.25); p.model.squash = Math.max(p.model.squash || 0, 0.45); if (ring < 0) return; const n = ring ? 3 - ring : high > HIGH ? 4 : 3; this.rings[ring].lit = 1; G.particles.dust?.(p.pos, 8, [0.5, 0.45, 0.38]); [[392], [392, 494], [392, 494, 587], [392, 494, 587, 784]][n - 1].forEach((f, i) => G.audio.tone({ f, t: 0.35, g: 0.05, type: 'triangle', wet: 0.7, delay: 0.05 + i * 0.09 }));
    const pos = p.pos.clone().setY(p.pos.y + 0.4); if (n <= this.best) { G.hud.pop(0, NAME[n], pos); return; } const more = WORTH[n] - WORTH[this.best]; for (let k = 1; k <= n; k++) G.progress.notes.add('lnd' + k); this.best = n; this.earn(more, NAME[n], pos); G.remember();
  }
  update(dt) {
    const L = this.level, D = L.drift, p = this.cat, G = this.game, here = Math.abs(p.pos.y - AT.y) < 3.2 && Math.hypot(p.pos.x - AT.x, p.pos.z - AT.z) < 9, near = D.phase === 'back' || (D.phase === 'drift' && D.left < 16); this.a = damp(this.a, near && here && !L.asking && !L.farewell?.on && !L.parting ? 1 : 0, 2.5, dt);
    for (const [i, o] of this.rings.entries()) { o.lit = damp(o.lit, 0, 1.4, dt); o.material.opacity = this.a * (0.46 + 0.20 * Math.sin(L.time * 3.2 - i * 0.9)) + o.lit * 0.9; o.visible = o.material.opacity > 0.01; }
    if (this.fell) { this.fell.t += dt; if (p.host !== D.paddler) { if (p.host || this.fell.t > 4) this.fell = null; else if (p.grounded) { const h = this.fell.high; this.fell = null; if (p.pos.y < AT.y + 0.06) this.#lands(p, h); } } }
    if (this.a > 0.5 && D.phase === 'drift' && D.left > 7 && !G.noted('lnd_seen') && p.host === D.paddler && Math.hypot(p.pos.x - AT.x, p.pos.z - AT.z) < 5 && where(p.pos.x, p.pos.y + 0.3, p.pos.z) === 'commons') { G.note('lnd_seen'); G.hud.hint('The round rug is glowing. Float above its center, and land there when the engines come back on', 7); }
  }
  markers() { return this.best < 4 ? [this.level.lead(new V(AT.x, AT.y + 0.1, AT.z), 'The small round rug')] : []; }
}
