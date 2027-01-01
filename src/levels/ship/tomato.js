import * as THREE from 'three';
import { DECK, where } from './plan.js';
import { place } from './furnish.js';
import { Toy } from '../toy.js';
import PLAN from './garden.json';

// A tomato has fallen off, and nobody has picked it up. It lies in the passage beside the tomatoes and rolls when a paw hits it. mugs.js offers that for everything that lies about, and loose.js knows how it rolls and how it floats.
// If it gets as far as Hana's stool, she is glad about it. When the cat leaves the garden it is put back.

const V = THREE.Vector3, at = (i, d, x, y) => { const q = place([i, d, x], 'garden', y); return new V(q.x, q.y, q.z); }, R = 0.034, HOME = at(2, 7.52, 0.62, R), STOOL = at(...PLAN.things.find((o) => o.id === 'stool').on, 0), Y = DECK.garden.y;
const SAY = { here: 'Is that tomato for me? Thank you, I\u2019ll put it in the soup.', late: 'A tomato, for me? Thank you, I\u2019d forgotten to eat.' };

/** A ripe one: flat at both ends, with soft ribs, a little yellow around the stalk, and the green star on top */
function tomato() {
  const g = new THREE.SphereGeometry(R, 40, 26), p = g.attributes.position, c = new Float32Array(p.count * 3), v = new V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(R); const a = Math.atan2(v.x, v.z), h = v.y, rib = Math.cos(a * 5 + 0.4) * 0.5 + 0.5 * Math.cos(a * 3 + 1.9), s = 1 + 0.018 * rib * (1 - h * h) + 0.03 * rib * Math.max(0, h) ** 3, d = Math.exp(-((1 - Math.abs(h)) ** 2) / 0.012); p.setXYZ(i, v.x * s * R, h * (0.90 - 0.13 * d * (h > 0 ? 1 : 0.35)) * R, v.z * s * R); const k = Math.max(0, (h - 0.55) / 0.45) ** 2 * (0.75 + 0.25 * rib); c.set([0.47 - 0.02 * k, 0.018 + 0.12 * k, 0.008 + 0.008 * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.18, envMapIntensity: 0.9 })), P = [], I = []; for (let l = 0; l < 6; l++) { const a = (l / 6) * Math.PI * 2 + 0.2 * Math.sin(l * 2.3), L = R * (0.62 + 0.16 * Math.sin(l * 1.7)); for (let i = 0; i <= 5; i++) { const u = i / 5, r = 0.002 + L * u, w = R * 0.115 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.82)), y = R * 0.80 + R * (0.10 * Math.sin(u * 3) + 0.20 * Math.max(0, u - 0.6) * Math.sin(l * 1.9)); for (const s of [-1, 0, 1]) P.push(Math.sin(a) * r + Math.cos(a) * w * s, y + (s ? 0.0008 : -0.0004), Math.cos(a) * r - Math.sin(a) * w * s); } for (let i = 0; i < 5; i++) for (const s of [0, 1]) { const k = l * 18 + i * 3 + s; I.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); } }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setIndex(I); h.computeVertexNormals(); const green = new THREE.MeshStandardMaterial({ color: 0x3f6a22, roughness: 0.7, side: THREE.DoubleSide }), star = new THREE.Mesh(h, green), stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0022, 0.012, 8), green); stalk.position.y = R * 0.98; stalk.rotation.z = 0.3; m.add(star, stalk); for (const o of [m, star, stalk]) { o.userData.noWall = true; o.frustumCulled = false; } m.name = 'tomato'; return m;
}

export class Tomato extends Toy {
  constructor(level) { super(level, 'tomato'); this.away = 0; }
  /** It comes with the garden, see garden.js */
  join(group) { const m = tomato(); m.position.copy(HOME); m.rotation.set(0.5, 0.4, -0.9); group.add(m); this.o = this.level.loose.add(m, { h: [R, R * 0.9, R], round: true, foot: [150, 0.05], kind: 'tomato' }); this.group = group; this.#home(); }
  #home() { const o = this.o; o.pos.copy(HOME); o.pos.y = this.level.physics.ground(HOME.x, HOME.z, HOME.y + 0.1).y + R * 0.94; o.home.copy(o.pos); o.v.set(0, 0, 0); o.w.set(0, 0, 0); o.still = true; this.told = this.due = false; }
  update(dt) {
    const o = this.o; if (!o) return; const L = this.level, p = this.cat, q = o.pos, r = Math.hypot(q.x, q.z), in_ = where(p.pos.x, p.pos.y + 0.3, p.pos.z) === 'garden'; o.held = !this.group.visible; // nobody sees it, so it has nothing to do
    // It does not leave the garden: at the sill of the hatch it rolls back
    if (r < 4.12 && q.y > Y - 0.5) { const s = (o.v.x * q.x + o.v.z * q.z) / (r || 1); q.x *= 4.12 / r; q.z *= 4.12 / r; if (s < 0) { o.v.x -= (1.5 * s * q.x) / 4.12; o.v.z -= (1.5 * s * q.z) / 4.12; } }
    this.away = in_ ? 0 : this.away + dt; if ((this.away > 6 && !this.group.visible) || !(q.y > Y - 0.3 && q.y < Y + DECK.garden.h)) { this.#home(); return; }
    const H = L.crew.hana, far = Math.hypot(q.x - STOOL.x, q.z - STOOL.z); if (far > 1.6) this.due = false; else if (far < 1.15 && !o.still && L.drift.weight > 0.9) this.due = true; // it has come to her, and she says so as soon as nobody else is talking
    if (H && this.due && !this.told && L.crew.free && this.game.noted('met_hana')) { this.told = true; L.crew.remark('hana', L.crew.grave ? SAY.late : SAY.here); }
  }
}
