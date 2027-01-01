import * as THREE from 'three';
import { clamp, TAU } from '../core/util.js';
import { softDot } from '../world/textures.js';
import { Toy } from './toy.js';

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), tmp = new V(), tmp2 = new V(), q0 = new Q(), rnd = (a, b) => a + (b - a) * Math.random();

/**
 * Things that stand on shelves and tables. Paw them toward the edge until they topple. Whatever is china breaks on the floor, never on the shelf.
 * `kit` is the house, `room` half of its floor: { ix, iz }. A subclass puts the things there with `put`, then calls `shade`.
 * A surface is { y, x0, x1, z0, z1, out, full }: `out` lists the sides things can fall off, `full` what is in the way: [x, z, radius].
 */
export class Knock extends Toy {
  constructor(level, id, kit, room) {
    super(level, id); this.k = kit; this.room = room; this.list = []; this.shards = []; this.count = 0; this.root = new THREE.Group(); this.root.position.set(kit.o.x, kit.o.y, kit.o.z); this.root.rotation.y = kit.yaw; level.scene.add(this.root);
  }
  /** One thing: g its shape with the middle at 0, h height, r radius. shards and mat: it breaks. soft: it thuds. flatX: it lands on its side, like a book. metal, wood, wet, size, name, say: what to say when it is down. */
  put(S, x, z, o) { const it = { surf: S, x, z, vx: 0, vz: 0, y: S.y + o.h / 2, wob: 0, wv: 0, state: 'up', yaw: 0, base: new Q(), ...o }; it.g.position.set(x, it.y, z); it.g.quaternion.setFromAxisAngle(UP, it.yaw).multiply(it.base); it.g.traverse((m) => { m.receiveShadow = true; }); this.root.add(it.g); this.list.push(it); return it; }
  /** One soft shadow under each thing, so nothing looks as if it floats. */
  shade() { this.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), this.list.length); this.blob.frustumCulled = false; this.blob.renderOrder = 1; this.root.add(this.blob); this.ob = new THREE.Object3D(); this.#blobs(); }
  /** For a subclass: something has been pushed, has broken (may return what to say), has come down, and every frame while the cat is near. */
  nudged() {} smashed() {} fallen() {} more() {}
  /** For a subclass: is this a place that things bounce off without breaking? */
  springy() { return false; }
  /** Puts something back where it stood. */
  back(o, { x, z }) { Object.assign(o, { x, z, vx: 0, vz: 0, wob: 0, wv: 0, state: 'up', lie: null }); o.g.position.set(x, o.y, z); o.g.quaternion.setFromAxisAngle(UP, o.yaw).multiply(o.base); this.#blobs(); }
  /** The broken pieces are swept up. */
  sweep() { for (const s of this.shards) this.root.remove(s.m); this.shards = []; }
  #blobs() { this.list.forEach((o, i) => { const on = o.state === 'up', b = this.ob; b.position.set(o.x, o.surf.y + 0.003, o.z); b.scale.setScalar(on ? o.r * 3.1 : 0); b.updateMatrix(); this.blob.setMatrixAt(i, b.matrix); }); this.blob.instanceMatrix.needsUpdate = true; }

  /** Cat position in the room's own coordinates. */
  local(p, out = tmp) { return out.copy(p).sub(this.root.position).applyAxisAngle(UP, -this.k.yaw); }
  markers() { return this.list.filter((o) => o.state === 'up' && !o.holds).slice(0, 12).map((o) => ({ pos: this.root.localToWorld(tmp.set(o.x, o.y, o.z)).clone(), label: 'Breakables' })); }
  #reach(p) { const c = this.local(p.pos, tmp2); let best = null, bd = 0.98; if (Math.abs(c.x) > this.room.ix + 0.9 || Math.abs(c.z) > this.room.iz + 0.9) return null; const fx = Math.sin(p.yaw - this.k.yaw), fz = Math.cos(p.yaw - this.k.yaw); for (const o of this.list) { if (o.state !== 'up') continue; const up = o.surf.y - c.y; if (up > 0.82 || up < -0.3) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), f = d > 0.05 ? (dx * fx + dz * fz) / d : 1, s = d * (1.35 - f * 0.35) + Math.max(0, up) * 0.15; if (d < 0.92 && s < bd) { bd = s; best = o; } } return best; }
  target(p) { const o = this.#reach(p); return o && { pos: this.root.localToWorld(tmp.set(o.x, o.y, o.z)).clone(), label: `Nudge the ${o.name || o.kind}`, range: 1, act: () => this.nudge(o) }; }
  /** Which way is off? Down on the floor a paw hooks things toward the cat; up on the shelf it pushes them away. */
  #way(o, c) { const S = o.surf; if (S.out.length === 1) return S.out[0]; const pull = c.y < S.y - 0.3 ? -1 : 1, dx = (o.x - c.x) * pull, dz = (o.z - c.z) * pull; let best = S.out[0], b = -9; for (const w of S.out) { const s = w[0] * dx + w[1] * dz; if (s > b) { b = s; best = w; } } return best; }
  nudge(o) {
    const p = this.cat, c = this.local(p.pos, tmp2), t = this.level.time, again = o.way && t - (o.at ?? -9) < 9, w = again ? o.way : this.#way(o, c); /* the same way as before, and a little harder each time */ o.times = again ? o.times + 1 : 0; o.at = t; p.yaw = Math.atan2(o.x - c.x, o.z - c.z) + this.k.yaw; p.swat(); const v = rnd(0.72, 0.84) * (1 + Math.min(4, o.times) * 0.28); o.vx = w[0] * v + rnd(-0.06, 0.06); o.vz = w[1] * v + rnd(-0.06, 0.06); o.way = w; o.wv += rnd(2, 2.8); if (o.metal || o.soft) this.game.audio.thud(); else if (o.wood) this.game.audio.tone({ f: rnd(420, 560) / (0.6 + o.size), f1: 300, t: 0.07, g: 0.07, type: 'triangle' }); else { this.game.audio.tone({ f: rnd(1500, 2100) * (1.2 - o.size * 0.5), t: 0.14, g: 0.05, type: 'triangle' }); this.game.audio.hiss({ f0: 1500, t: 0.16, g: 0.03, q: 2 }); } this.nudged(o);
  }

  update(dt) {
    const p = this.cat, k = this.k, room = this.room, near = Math.hypot(p.pos.x - k.o.x, p.pos.z - k.o.z) < 14; if (!near && !this.busy) return; this.busy = 0; const c = this.local(p.pos, tmp2).clone(), ph = this.level.physics; let moved = false;
    for (const o of this.list) {
      if (o.state === 'gone') continue;
      if (o.state === 'up') {
        // Walking into something shoves it along
        const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), R = o.r + 0.16; if (d < R && Math.abs(c.y - o.surf.y) < 0.22 && !p.host) { const w = this.#way(o, c), s = Math.max(0.35, p.speed * 0.8), nx = d ? dx / d : 1, nz = d ? dz / d : 0; o.x += nx * (R - d) * 0.6; o.z += nz * (R - d) * 0.6; o.vx = Math.max(-1.4, Math.min(1.4, nx * s * 0.6 + w[0] * s * 0.6)); o.vz = Math.max(-1.4, Math.min(1.4, nz * s * 0.6 + w[1] * s * 0.6)); o.wv += dt * 14; o.way = w; }
        const v = Math.hypot(o.vx, o.vz), S = o.surf; if (v > 0.001 || o.wob || o.wv) {
          moved = true; const dec = Math.max(0, v - 2.3 * dt) / (v || 1); o.vx *= dec; o.vz *= dec; o.x += o.vx * dt; o.z += o.vz * dt; o.wv += (-o.wob * 260 - o.wv * 5) * dt; o.wob += o.wv * dt; if (Math.abs(o.wob) < 0.002 && Math.abs(o.wv) < 0.03) o.wob = o.wv = 0;
          for (const [bx, bz, br] of S.full || []) { const ex = o.x - bx, ez = o.z - bz, e = Math.hypot(ex, ez) || 1, k = br + o.r - e; if (k > 0) { o.x += (ex / e) * k; o.z += (ez / e) * k; const into = (o.vx * ex + o.vz * ez) / e; if (into < 0) { o.vx -= (ex / e) * into; o.vz -= (ez / e) * into; } } }
          const open = (x, z) => S.out.some((w) => w[0] === x && w[1] === z), m = o.r * 0.9; if (!open(-1, 0)) o.x = Math.max(o.x, S.x0 + m); if (!open(1, 0)) o.x = Math.min(o.x, S.x1 - m); if (!open(0, -1)) o.z = Math.max(o.z, S.z0 + m * 0.6);
          const w = S.out.find((q) => (q[0] ? (q[0] > 0 ? o.x > S.x1 - o.r * 0.25 : o.x < S.x0 + o.r * 0.25) : q[1] > 0 ? o.z > S.z1 - o.r * 0.25 : o.z < S.z0 + o.r * 0.25)); if (w) this.#tip(o, w);
          const a = tmp.set(o.way?.[1] || 0, 0, -(o.way?.[0] || 1)); o.g.position.set(o.x, o.y, o.z); o.g.quaternion.setFromAxisAngle(a, o.wob).multiply(q0.setFromAxisAngle(UP, o.yaw)).multiply(o.base);
        } continue;
      }
      this.busy = 1;
      if (o.state === 'tip') {
        o.av += 11 * Math.sin(Math.max(0.12, o.a)) * dt; o.a += o.av * dt; q0.setFromAxisAngle(o.ax, o.a); o.g.position.copy(o.off).applyQuaternion(q0).add(o.edge); o.g.quaternion.copy(q0).multiply(o.q);
        if (o.a > 1.05) { o.state = 'fall'; o.from = o.surf.y; o.v = new V(o.w[0], 0, o.w[1]).multiplyScalar(0.55 + o.av * 0.06).setY(-0.5); o.v.x += rnd(-0.15, 0.15); o.v.z += rnd(-0.15, 0.15); o.g.traverse((m) => { m.castShadow = true; }); } continue;
      }
      if (o.state === 'fall') {
        o.v.y -= 13 * dt; o.g.position.addScaledVector(o.v, dt); q0.setFromAxisAngle(o.ax, o.av * dt); o.g.quaternion.premultiply(q0); const w = this.root.localToWorld(tmp.copy(o.g.position)), g = ph.ground(w.x, w.z, w.y + 0.02).y - k.o.y, low = o.flatX ? 0.03 : o.r * 0.9;
        if (o.g.position.y < g + low && this.springy(o.g.position.x, o.g.position.z, g)) { const [a, b] = o.surf.out[0]; o.g.position.y = g + low; o.v.set(a * 1.9 + o.v.x * 0.3, 2.7, b * 1.9 + o.v.z * 0.3); o.av = 5; this.game.audio.rustle(0.18); this.game.audio.whump(0.25); } else if (o.g.position.y < g + low) { o.floor = g; if (o.shards) this.#break(o); else this.#bounce(o, g + low); } continue;
      }
      if (o.state === 'roll') { const s = Math.hypot(o.v.x, o.v.z); if (o.lie) { o.g.quaternion.slerp(o.lie, 1 - Math.exp(-11 * dt)); if (!o.flatX) { q0.setFromAxisAngle(tmp.set(o.v.z, 0, -o.v.x).normalize(), (s * dt) / o.r); if (s > 0.02) o.lie.premultiply(q0); } } const f = Math.max(0, s - (o.flatX ? 3 : 0.7) * dt) / (s || 1); o.v.x *= f; o.v.z *= f; o.g.position.x += o.v.x * dt; o.g.position.z += o.v.z * dt; const w = this.root.localToWorld(tmp.copy(o.g.position)), g = ph.ground(w.x, w.z, w.y + 0.05).y - k.o.y; o.v.y -= 13 * dt; o.g.position.y += o.v.y * dt; if (o.g.position.y < g + o.rest) { o.g.position.y = g + o.rest; o.v.y = o.v.y < -0.8 ? -o.v.y * 0.3 : 0; } if (s < 0.01 && (o.t += dt) > 1) o.state = 'gone'; if (Math.abs(o.g.position.x) > room.ix - 0.1 || Math.abs(o.g.position.z) > room.iz - 0.1) { o.v.x *= -0.4; o.v.z *= -0.4; o.g.position.x = clamp(o.g.position.x, -room.ix + 0.1, room.ix - 0.1); o.g.position.z = clamp(o.g.position.z, -room.iz + 0.1, room.iz - 0.1); } }
    }
    if (moved) this.#blobs(); this.#debris(dt, ph); this.more(dt, c, near);
  }
  #tip(o, w) { o.state = 'tip'; o.w = w; const S = o.surf; o.edge = new V(w[0] ? (w[0] > 0 ? S.x1 : S.x0) : o.x, S.y, w[1] ? (w[1] > 0 ? S.z1 : S.z0) : o.z); o.off = new V(o.x, o.y, o.z).sub(o.edge); o.ax = new V(w[1], 0, -w[0]); o.a = 0; o.av = 0.9 + Math.hypot(o.vx, o.vz); o.q = o.g.quaternion.clone(); this.game.audio.hiss({ f0: 1200, f1: 700, t: 0.18, g: 0.04, q: 2 }); }
  #score(o, label) { this.count++; this.earn(o.shards ? 3 : 2, label, this.root.localToWorld(tmp.copy(o.g.position)).clone()); this.fallen(o); }
  #break(o) {
    o.state = 'gone'; this.root.remove(o.g); this.game.audio.crash(o.size); const at = o.g.position, w = this.root.localToWorld(tmp.copy(at)).clone(); this.game.particles.dust(w, 9, [0.75, 0.72, 0.66]); if (o.wet) this.game.particles.splash(w, 10);
    const M = (o.mat.userData.shard ||= (() => { const m = o.mat.clone(); m.side = THREE.DoubleSide; return m; })()); for (const g of o.shards) { const m = new THREE.Mesh(g, M), off = g.userData.c.clone().applyQuaternion(o.g.quaternion); m.position.copy(at).add(off); m.quaternion.copy(o.g.quaternion); m.receiveShadow = true; this.root.add(m); this.shards.push({ m, v: new V(o.v.x * 0.35 + off.x * 11 + rnd(-0.5, 0.5), rnd(0.7, 2.1), o.v.z * 0.35 + off.z * 11 + rnd(-0.5, 0.5)), ax: new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), sp: rnd(6, 16), n: g.userData.c.clone().setY(0).normalize(), t: 0, down: false }); }
    while (this.shards.length > 110) this.root.remove(this.shards.shift().m); this.#score(o, this.smashed(o, at) || ['Oops, it just fell.', 'It was like that already.', 'Gravity!', 'Nobody saw that.', 'It was in the way.'][this.count % 5]);
  }
  #bounce(o, y) {
    o.state = 'roll'; o.t = 0; o.rest = y - o.floor; o.g.position.y = y; const s = Math.hypot(o.v.x, o.v.z) || 1; if (o.flatX) { o.lie = new Q().setFromUnitVectors(new V(1, 0, 0), UP).premultiply(new Q().setFromAxisAngle(UP, rnd(-0.6, 0.6))); this.game.audio.thud(); } else { o.lie = new Q().setFromUnitVectors(UP, tmp.set(o.v.z / s, 0, -o.v.x / s)); if (o.wood) { this.game.audio.thud(); for (const d of [0, 0.13, 0.21]) this.game.audio.tone({ f: rnd(330, 460) / (0.6 + o.size), f1: 240, t: 0.06, g: 0.1 - d * 0.3, type: 'triangle', delay: d }); } else this.game.audio.clang(); } o.v.y = 1.1; o.v.x *= 1.3; o.v.z *= 1.3; this.#score(o, o.say || (o.flatX ? 'A gripping read' : 'Clang!'));
  }
  #debris(dt, ph) {
    const room = this.room;
    for (const s of this.shards) { if (s.t > 3) continue; s.t += dt; this.busy = 1; s.v.y -= 13 * dt; s.m.position.addScaledVector(s.v, dt); if (!s.down) { q0.setFromAxisAngle(s.ax, s.sp * dt); s.m.quaternion.premultiply(q0); } else s.m.quaternion.slerp(s.lie, 1 - Math.exp(-14 * dt)); const w = this.root.localToWorld(tmp.copy(s.m.position)), g = ph.ground(w.x, w.z, w.y + 0.08).y - this.k.o.y + 0.008; if (s.m.position.y < g) { s.m.position.y = g; if (!s.down) { s.down = true; s.lie = new Q().setFromUnitVectors(s.n.lengthSq() ? s.n : UP, tmp.set(0, Math.random() < 0.7 ? 1 : -1, 0)).premultiply(new Q().setFromAxisAngle(UP, rnd(0, TAU))); } s.v.y *= -0.28; if (Math.abs(s.v.y) < 0.3) s.v.y = 0; s.v.x *= 0.55; s.v.z *= 0.55; } s.m.position.x = clamp(s.m.position.x, -room.ix + 0.05, room.ix - 0.05); s.m.position.z = clamp(s.m.position.z, -room.iz + 0.05, room.iz - 0.05); }
  }
}
