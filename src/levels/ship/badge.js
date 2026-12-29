import * as THREE from 'three';
import { clamp } from '../../core/util.js';

// The card of the night watch. There is one of them: the one who had it lays it on the long table, and the captain hangs it round the neck of the cat on a blue ribbon (table.js). From then on she wears it wherever she goes on board.

const V = THREE.Vector3, TAU = Math.PI * 2, W = 0.040, H = 0.058, NECK = new V(0, 0.335, 0.16), LEAN = 0.72, v = new V(), w = new V();
/** What is printed on it: the ship, a small gull, and what it is for */
let map; function print() {
  if (map) return map; const c = document.createElement('canvas'), w = (c.width = 420), h = (c.height = 609), x = c.getContext('2d'); x.fillStyle = '#e9e4d6'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f3d63'; x.fillRect(0, 0, w, 150); x.fillRect(0, h - 118, w, 118); x.textAlign = 'center'; x.textBaseline = 'middle'; const say = (t, y, size, color, most) => { x.fillStyle = color; x.font = `700 ${size}px Helvetica, Arial, sans-serif`; x.fillText(t, w / 2, y, most); };
  x.fillStyle = '#0c1826'; x.beginPath(); x.roundRect(w / 2 - 46, 20, 92, 20, 10); x.fill(); say('KITTIWAKE', 98, 66, '#f3eee0', w - 44); x.strokeStyle = '#1f3d63'; x.lineWidth = 17; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(78, 262); x.quadraticCurveTo(140, 184, w / 2, 262); x.quadraticCurveTo(w - 140, 184, w - 78, 262); x.stroke(); say('CREW', 386, 118, '#1f3d63', w - 60); say('NIGHT WATCH', h - 58, 54, '#f3eee0', w - 44); map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return map;
}
/** The card alone, its upper edge at the middle, its print toward z */
export function pass(size = 1) {
  const g = new THREE.Group(), side = new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: 0.5, envMapIntensity: 0.7 }), face = new THREE.MeshStandardMaterial({ map: print(), roughness: 0.42, envMapIntensity: 0.7 }), m = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.0012), [side, side, side, side, face, side]); m.position.y = -H / 2; m.userData.noWall = true; m.castShadow = true; g.add(m); g.scale.setScalar(size); return g;
}

/** What she wears: the ribbon lies on her fur, high on her neck, and the card hangs straight down in front. over: under a collar (1), or over a scarf (2) */
export class Badge {
  constructor(model, over = 0) {
    const bone = model.bones.neck, F = model.real.field, lie = model.real.L.fur * [0.72, 0.95, 0.45][over] + [0.0016, 0.0030, 0.0245][over], n = 72, P = [], I = [], up = new V(0, Math.cos(LEAN), Math.sin(LEAN)), fore = new V(0, -Math.sin(LEAN), Math.cos(LEAN)); this.model = model;
    const skin = (s, a) => { const x = Math.sin(a), c = Math.cos(a), at = (r, o) => o.copy(NECK).addScaledVector(up, s).addScaledVector(fore, c * r).setX(x * r); let r = 0.03; while (r < 0.17 && F(...at(r, v).toArray()) < 0) r += 0.003; for (let e = 0.0015; e > 1e-4; e /= 2) r += F(...at(r, v).toArray()) < 0 ? e : -e; return [r, at]; }, low = (a) => [0.040, 0.020, 0.024][over] - 0.014 * ((1 + Math.cos(a)) / 2) ** 2;
    // Never tighter than what is next to it, or the ribbon would dip into every little hollow
    const R = Array.from({ length: n }, (_, i) => skin(low((i / n) * TAU), (i / n) * TAU)[0]), wide = R.map((_, i) => { let m = 0; for (let k = -4; k <= 4; k++) m = Math.max(m, R[(i + k + n) % n] - 0.0007 * k * k); return m + lie; });
    for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * TAU, s = low(a), [, at] = skin(s, a); at(wide[i % n], w).sub(NECK); for (const e of [-0.0058, 0.0058]) { v.copy(w).addScaledVector(up, e); P.push(v.x, v.y, v.z); } if (i < n) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const band = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x24508c, roughness: 0.7, side: THREE.DoubleSide, envMapIntensity: 0.8 })); band.castShadow = band.receiveShadow = true;
    this.group = new THREE.Group(); this.hang = pass(); this.hang.position.set(P[0], (P[1] + P[4]) / 2 - 0.004, (P[2] + P[5]) / 2 + 0.0035); const clip = new THREE.Mesh(new THREE.TorusGeometry(0.0036, 0.0011, 7, 18), new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.3, metalness: 1 })); clip.position.set(0, 0.0012, 0); this.hang.add(clip); this.group.add(band, this.hang);
    // Where a place that moves with her neck is in the shape she was made from, seen from her neck and from her chest: when she sits, her chest comes forward
    const inv = model.mesh?.skeleton, id = inv ? inv.bones.indexOf(model.bones.chest) : -1; this.field = F; this.lie = Math.min(lie * 1.15, 0.013); this.rest = id < 0 ? null : inv.boneInverses[id].clone().invert(); this.at_ = 9; this.#room();
    const lit = model.lit?.[0], mats = new Set(); this.group.traverse((o) => { for (const m of [o.material || []].flat()) mats.add(m); }); if (lit) for (const m of mats) { model.lit.push([m, m.envMapIntensity]); m.envMap = lit[0].envMap; m.envMapIntensity *= lit[0].envMapIntensity / lit[1]; } bone.add(this.group); this.lean = this.spin = 0;
  }
  /** How far the card can swing in before it lies on her fur */
  #room() {
    const B = this.model.bones, k = B.neck.rotation.x; if (Math.abs(k - this.at_) < 0.02) return; this.at_ = k; B.neck.updateMatrix(); const M = this.rest && (this.turn ||= new THREE.Matrix4()).multiplyMatrices(this.rest, B.neck.matrix), F = this.field, P = this.hang.position, lie = this.lie; this.most = -1.4;
    for (let q = -1.4; q < 0.6; q += 0.05) { let deep = false; for (const u of [0.35, 0.7, 1]) { v.set(0, -H * u, 0).applyAxisAngle(X, q).add(P); w.copy(v).add(NECK); if (F(w.x, w.y, w.z) < lie) deep = true; if (M) { w.copy(v).applyMatrix4(M); if (F(w.x, w.y, w.z) < lie) deep = true; } } if (deep) break; this.most = q; }
  }
  update(dt) {
    this.#room(); const m = this.model, B = m.bones, a = m.tilt.rotation.x + B.body.rotation.x + B.chest.rotation.x + B.neck.rotation.x, want = clamp(-a, -1.4, this.most) + Math.sin(m.time * 13) * 0.10 * (m.gait || 0); const n = Math.min(4, Math.max(1, Math.round(dt * 120))), h = dt / n; for (let i = 0; i < n && dt > 0; i++) { this.spin += ((want - this.lean) * 190 - this.spin * 14) * h; this.lean += this.spin * h; } this.hang.rotation.set(Math.min(this.lean, this.most + 0.04), 0, Math.sin(m.time * 9) * 0.10 * (m.gait || 0));
  }
  off() { this.group.removeFromParent(); }
}
const X = new V(1, 0, 0);
