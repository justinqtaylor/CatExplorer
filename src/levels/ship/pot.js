import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { material } from './matter.js';
import { PROBES } from './picture.js';

// The big pot on the stove, and its lid. In the model the two are one with everything else in the room, so the lid is cut out here: the cook takes it off to stir, and holds it down while nothing has any weight.

const V = THREE.Vector3, v = new V();
/** The middle of its rim (tools/ship/commons.py, `stove`), how wide it is, and where he holds the lid meanwhile: in front of him, to his left */
const RIM = new V(-10.302, 19.4483, 6.358), R = 0.125, HOLD = new V(0.215, 1.115, 0.50), KNOB = 0.056;

export class Pot {
  constructor(level) {
    this.k = 0; this.lid = new THREE.Group(); this.lid.position.copy(RIM); this.lid.rotation.order = 'YXZ'; level.scene.add(this.lid); this.#cut(level.picture);
    const s = (this.inside = new THREE.Group()), add = (g, color, o) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.4, envMapIntensity: 0.6, ...o })); m.userData.noWall = true; s.add(m); return m; }; s.position.copy(RIM); s.visible = false; level.scene.add(s);
    add(new THREE.CylinderGeometry(R * 0.972, R * 0.972, 0.07, 36, 1, true).translate(0, -0.035, 0), 0x8f8f8c, { side: THREE.BackSide, metalness: 0.6 }); add(new THREE.CircleGeometry(R * 0.975, 36).rotateX(-Math.PI / 2).translate(0, -0.05, 0), 0x5e3812, { roughness: 0.25 });
    this.rings = [0.3, 1.5, 2.4, 3.6, 4.7, 5.6].map((a, i) => { const m = add(new THREE.TorusGeometry(0.011 + (i % 3) * 0.003, 0.0022, 6, 18).rotateX(Math.PI / 2), 0xd8b676); m.userData.at = [a, 0.045 + (i % 2) * 0.042]; return m; }); this.turn = 0; this.#float();
  }
  #float() { for (const m of this.rings) { const [a, r] = m.userData.at, t = a + this.turn * (1.3 - r * 6); m.position.set(Math.cos(t) * r, -0.049, Math.sin(t) * r); } }
  /** All the triangles above the rim become a thing of their own */
  #cut(picture) {
    for (const o of picture.parts) { if (o.name !== 'goods_commons') continue; const p = picture.world.parts.find((q) => q.list.includes(o.geometry)), P = o.geometry.attributes.position, I = o.geometry.index, own = []; if (!p) continue;
      const near = (i) => { v.fromBufferAttribute(P, i); const x = p.lo[0] + v.x * p.size[0] - RIM.x, y = p.lo[1] + v.y * p.size[1] - RIM.y, z = p.lo[2] + v.z * p.size[2] - RIM.z; return y > -0.002 && y < 0.08 && x * x + z * z < 0.0185 ? y : null; };
      for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], y = near(t[0]) ?? -1, y1 = y < 0 && y === -1 ? null : near(t[1]), y2 = y1 === null ? null : near(t[2]); if (y2 === null || y === -1 || Math.max(y, y1, y2) < 0.003) continue; own.push(...t); I.setX(i + 1, t[0]); I.setX(i + 2, t[0]); }
      if (!own.length) continue; I.needsUpdate = true; const g = new THREE.BufferGeometry(); for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]); g.setIndex(own); const m = new THREE.Mesh(g, material({ ...p, kind: 'loose', map: null }, PROBES.commons[0])); m.position.copy(RIM).negate(); m.frustumCulled = false; m.userData.noWall = true; this.lid.add(m); }
  }
  /** on: he wants it off. The left hand takes the knob first */
  update(on, dt, f) {
    this.k = clamp(this.k + (on ? dt : -dt) / 1.5); const u = smooth(0.35, 1, this.k); this.inside.visible = this.k > 0.35; this.lid.position.lerpVectors(RIM, f.world(v.copy(HOLD)), u); this.lid.position.y += Math.sin(u * Math.PI) * 0.10; this.lid.rotation.set(0.35 * u, f.yaw, 0); if (this.k === 1) { this.turn += dt; this.#float(); }
  }
  /** Where its knob is, in front of the cook */
  knob(f, out) { return f.local(out.set(0, KNOB, 0).applyEuler(this.lid.rotation).add(this.lid.position), out); }
}
