import * as THREE from 'three';
import { Bag, block, drum, Face, rod } from '../town/kit.js';
import { K } from '../town/matter.js';
import { Sheet } from '../town/rooms.js';

/** What everything here is built with: one bag of surfaces per place, and boards with writing */
export class Kit {
  constructor(level) { this.level = level; this.ph = level.physics; this.H = level.heightAt; this.sheet = new Sheet(2048); this.glass = []; this.bags = []; }
  bag() { const B = new Bag(); this.bags.push(B); return B; }
  env(B) { return { B, ph: this.ph, H: this.H, blooms: [], flags: [], signs: { add() {} } }; }
  finish() {
    const { scene, townMat } = this.level; for (const B of this.bags) { if (!B.i.length) continue; const m = new THREE.Mesh(B.geometry(), townMat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); } this.sheet.build(scene);
  }
}
/** A place with its own directions: u along `yaw`, v to the left of it (north, where u is east), y over `base` */
export class Plot {
  constructor(kit, x, z, turn, base) { Object.assign(this, { kit, x, z, base, c: Math.cos(turn), s: Math.sin(turn) }); this.turn = turn; this.B = kit.bag(); this.env = kit.env(this.B); this.yaw = -turn; }
  at(u, v, y = 0) { return [this.x + u * this.c + v * this.s, this.base + y, this.z + u * this.s - v * this.c]; }
  of(x, z) { const a = x - this.x, b = z - this.z; return [a * this.c + b * this.s, a * this.s - b * this.c]; }
  /** A wall, looking south, north, east or west; u runs to the right of whoever stands before it */
  face(side, u, v, half) { const { c, s } = this, r = { S: [c, s], N: [-c, -s], E: [s, -c], W: [-s, c] }[side], p = this.at(u, v); return new Face(this.env, [p[0], p[2]], r, half, this.base); }
  quad(a, b, c, d, tint, k = K.paint, uv) { const l = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), L = l(a, b), h = Math.max(l(a, d), l(b, c)); this.B.quad(a, b, c, d, uv || [[0, 0], [L, 0], [L, h], [0, h]], typeof tint === 'string' ? new THREE.Color(tint).toArray() : tint, k); }
  cube(u0, u1, v0, v1, y0, y1, tint, k = K.paint) { const p = this.at((u0 + u1) / 2, (v0 + v1) / 2), g = (y) => (Array.isArray(y) ? y.map((q) => q + this.base).reverse() : y + this.base); block(this.B, p[0], p[2], this.yaw, (u1 - u0) / 2, (v1 - v0) / 2, this.base + y0, g(y1), tint, k); }
  solid(u0, u1, v0, v1, y0, y1, tag, foot = 'hard') { const p = this.at((u0 + u1) / 2, (v0 + v1) / 2), c = this.kit.ph.addBox({ x: p[0], z: p[2], hx: (u1 - u0) / 2, hz: (v1 - v0) / 2, yaw: this.yaw, top: Array.isArray(y1) ? y1.map((q) => q + this.base).reverse() : y1 + this.base, bottom: y0 + this.base, tag }); c.foot = foot; return c; }
  both(u0, u1, v0, v1, y0, y1, tint, k, tag) { this.cube(u0, u1, v0, v1, y0, y1, tint, k); return this.solid(u0, u1, v0, v1, y0, y1, tag); }
  drum(u, v, r0, r1, y0, y1, tint, k, n) { const p = this.at(u, v); drum(this.B, p[0], p[2], r0, r1, this.base + y0, this.base + y1, tint, k, n); }
  rod(pts, r, tint, k, n) { rod(this.B, pts.map((p) => this.at(...p)), r, tint, k, n); }
  /** Writing on a board, seen from `side` */
  board(side, u, v, y, w, h, key, paint, px = 200) { const f = this.face(side, u, v, w / 2); this.kit.sheet.put([f.at(-w / 2, y, 0.004), f.at(w / 2, y, 0.004), f.at(w / 2, y + h, 0.004), f.at(-w / 2, y + h, 0.004)], key, paint, { px }); }
}
