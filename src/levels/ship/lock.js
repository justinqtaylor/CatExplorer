import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { DECK } from './plan.js';

// An airlock in the cargo hold that opens. The hatch and its light are part of the finished picture of the hold, where it is always shut. So the triangles of the leaf are taken out of it and drawn with a turn of their own as long as the hatch is open, and behind it there is a small room with a second hatch at its end. As soon as it is shut everything is as it was.
// new Lock(level, 105): the one of Tern 1. 255 is the one next to Tern 2. `want` 0 or 1 is where it goes to, `open` how far it is.

const V = THREE.Vector3, IN = 8.1, WIDE = 0.85, LOW = 0.16, HIGH = 2.16, DEEP = 1.95;

export class Lock {
  constructor(level, deg) {
    this.level = level; this.open = this.want = 0; const a = (deg * Math.PI) / 180, side = deg < 180 ? 1 : -1, y = DECK.hold.y, along = new V(Math.sin(a), 0, Math.cos(a)), into = new V(-Math.cos(a) * side, 0, Math.sin(a) * side); // along the wall, and into the room
    this.at = along.clone().multiplyScalar(IN).setY(y); this.along = along; this.into = into; this.frame = new THREE.Matrix4().makeBasis(new V().crossVectors(new V(0, 1, 0), into), new V(0, 1, 0), into).setPosition(this.at); // x along the wall, z into the room
    this.group = new THREE.Group(); this.group.visible = false; this.leaves = []; this.#take(); const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o }), add = (g, m) => { const o = new THREE.Mesh(g, m); o.applyMatrix4(this.frame); o.userData.noWall = true; this.group.add(o); return o; };
    const plate = new THREE.Shape([[-4.3, 0], [4.6, 0], [4.6, 7], [-4.3, 7]].map((p) => new THREE.Vector2(...p))); plate.holes.push(new THREE.Path([[-WIDE, LOW], [-WIDE, HIGH], [WIDE, HIGH], [WIDE, LOW]].map((p) => new THREE.Vector2(...p)))); add(new THREE.ShapeGeometry(plate).translate(0, 0, -0.09), new THREE.MeshBasicMaterial({ color: 0 }));
    const room = new THREE.BoxGeometry(1.9, 2.2, DEEP); room.translate(0, 1.18, -DEEP / 2 - 0.10); add(room, std(0x8d928c, { side: THREE.BackSide })); for (const x of [-0.78, 0.78]) { add(new THREE.BoxGeometry(0.05, 0.05, DEEP - 0.3).translate(x, 1.0, -DEEP / 2 - 0.1), std(0x1b4f8f, { roughness: 0.35 })); add(new THREE.BoxGeometry(0.06, 2.2, 0.10).translate(x * 1.18, 1.1, -DEEP * 0.55), std(0x6f7d68)); }
    const lamp = add(new THREE.BoxGeometry(0.62, 0.04, 0.12).translate(0, 2.17, -DEEP / 2 - 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.7, 4.2) })); this.lamp = lamp; this.light = new V(0, 2.0, -DEEP / 2 + 0.1).applyMatrix4(this.frame); level.scene.add(this.group);
  }
  /** Everything of the hold that belongs to the leaf, once for the leaf itself and once for the hatch at the other end. What hangs together and lies inside the frame is a piece of the leaf; the bare wall behind it goes as well, a plate with a hole stands in for it */
  #take() {
    const inv = this.frame.clone().invert(), v = new V(), found = (this.found = []); for (const o of this.level.picture.parts) {
      if (o.userData.area !== 'hold' || o.name.includes('lens')) continue; const g = o.geometry, idx = g.index, pos = g.attributes.position, n = pos.count, at = new Float32Array(n * 3), up = new Int32Array(n).fill(-1), same = new Map(), box = new Map(); let any = 0;
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrix).applyMatrix4(inv); if (Math.abs(v.x) > 1.1 || v.y > 2.5 || Math.abs(v.z) > 0.4) continue; v.toArray(at, i * 3); const k = `${Math.round(v.x * 400)},${Math.round(v.y * 400)},${Math.round(v.z * 400)}`; if (same.has(k)) up[i] = same.get(k); else same.set(k, (up[i] = i)); any++; } if (!any) continue;
      const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, near = [], rest = []; for (let i = 0; i < idx.count; i += 3) { const [p, q, r] = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]; if (up[p] < 0 || up[q] < 0 || up[r] < 0) continue; up[top(q)] = top(p); up[top(r)] = top(p); }
      for (let i = 0; i < n; i++) if (up[i] >= 0) { const t = top(i), b = box.get(t) || new THREE.Box3(); box.set(t, b); b.expandByPoint(v.fromArray(at, i * 3)); } const leaf = (i) => { const b = up[i] >= 0 && box.get(top(i)); return b && b.min.x > -WIDE - 0.01 && b.max.x < WIDE + 0.01 && b.min.y > 0.15 && b.max.y < HIGH + 0.01 && b.max.z > -0.1; };
      for (let i = 0; i < idx.count; i += 3) { const t = [0, 1, 2].map((k) => idx.getX(i + k)); if (t.every(leaf)) near.push(...t); else { const w = t.map((j) => v.fromBufferAttribute(pos, j).applyMatrix4(o.matrix).applyMatrix4(inv).toArray()); if (!w.every((c) => Math.abs(c[2] + 0.09) < 0.004) || Math.max(...w.map((c) => c[0])) - Math.min(...w.map((c) => c[0])) < 5) rest.push(...t); } } if (rest.length < idx.count) found.push([o, near, idx, new THREE.BufferAttribute(new idx.array.constructor(rest), 1)]);
    }
    for (const far of [0, 1]) { const u = { value: new THREE.Matrix4() }; this.leaves.push(u); for (const [o, near] of found) { if (!near.length) continue; const g = o.geometry.clone(), U = o.material.uniforms; g.setIndex(near); o.material.uniforms = {}; const m = o.material.clone(); o.material.uniforms = U; /* its maps stay the same ones: a copy of a picture that was drawn here would be empty */ m.uniforms = { ...U, uLeaf: u }; m.defines = { ...o.material.defines, LEAF: 1 }; const k = new THREE.Mesh(g, m); k.position.copy(o.position); k.scale.copy(o.scale); k.frustumCulled = false; k.userData.noWall = true; this.group.add(k); } }
  }
  /** The picture of the hold with its hatch, or without */
  #out(on) { if (on === this.taken) return; this.taken = on; this.group.visible = on; for (const [o, , all, rest] of this.found) o.geometry.setIndex(on ? rest : all); }
  /** Where he has to stand: d meters behind the wall */
  inside(d, x = 0) { return new V(x, 0, -d).applyMatrix4(this.frame); }
  update(dt) {
    if (this.open === this.want && !this.open) return this.#out(false); this.open = clamp(this.open + Math.sign(this.want - this.open) * Math.min(dt / 1.7, Math.abs(this.want - this.open))); this.#out(this.open > 0); const F = this.frame, inv = this.inv ||= F.clone().invert(), k = smooth(0, 1, this.open), x = -WIDE + 0.01, z = -0.05, M = THREE.Matrix4;
    // First it comes loose, a hand's breadth inward, and then it swings
    this.leaves[0].value.copy(F).multiply(new M().makeTranslation(x, 0, z - 0.10 * smooth(0, 0.25, this.open))).multiply(new M().makeRotationY(1.72 * smooth(0.12, 1, k))).multiply(new M().makeTranslation(-x, 0, -z)).multiply(inv); this.leaves[1].value.copy(F).multiply(new M().makeTranslation(0, 0, -DEEP)).multiply(inv);
  }
}
