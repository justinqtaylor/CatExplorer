import * as THREE from 'three';
import { clamp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { SEA } from './layout.js';
import { seaward } from './island.js';

// A fish on the sand does not stay there. It flops, hop after hop, down the beach and into the sea, and one can see it swim away.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), HALF = Math.PI / 2, HOP = 7.5;

export class Flop {
  /** f: { group, bones } of the fish, in the scene. from, to: through the air to where it lands first. thin: half as thick as it is, lying on its side. size: how big it is once it is out, so that one can follow it with the eye. */
  constructor(level, f, from, to, { thin = 0.012, up = 0.42, secs = 0.5, size, home } = {}) { Object.assign(this, { level, f, g: f.group, thin, home, size, size0: f.group.scale.x, pos: from.clone(), yaw: Math.atan2(to.x - from.x, to.z - from.z), side: 1, t: 0, n: 0, state: 'air', way: null, wet: 0 }); level.scene.add(this.g); this.g.visible = true; this.#leap(to, up, secs, 2); }
  get far() { return this.pos.distanceTo(this.level.game.player.pos); }
  #water(x, z) { const L = this.level, h = L.heightAt(x, z) - SEA; return SEA + (L.sheltered?.(x, z) ? L.tide.y : L.tide.surf(x, z, h)); }
  #leap(to, up, secs, turns = 1) { this.from = this.pos.clone(); this.to = to.clone(); this.up = up; this.secs = secs; this.turns = turns; this.t = 0; this.state = 'air'; this.roll0 = this.side * HALF; this.side *= turns % 2 ? -1 : 1; }
  /** The next hop: toward the water, never quite straight, and round whatever lies in the way. */
  #hop() {
    const L = this.level, P = this.pos, [sx, sz] = seaward(P.x, P.z), a0 = Math.atan2(sx, sz), len = rnd(0.6, 1.05) * (1 + 0.5 * clamp(this.n / 10)); let to = null; for (let i = 0; i < 9 && !to; i++) { const a = a0 + (i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.45 : rnd(-0.4, 0.4)), x = P.x + Math.sin(a) * len, z = P.z + Math.cos(a) * len, y = L.physics.ground(x, z, P.y + 0.3).y; if (!L.physics.solid(x, y + 0.12, z, 0.05)) to = new V(x, y + this.thin, z); }
    this.yaw += wrapAngle(Math.atan2((to?.x ?? P.x) - P.x, (to?.z ?? P.z) - P.z) - this.yaw) * 0.7; const up = rnd(0.17, 0.30); this.#leap(to || P, up, Math.sqrt((8 * up) / HOP), 1); this.n++;
  }
  #slap(g) { const k = smooth(26, 3, this.far), A = this.level.game.audio; if (k > 0.02) { A.hiss({ f0: rnd(1300, 1800), f1: 800, t: 0.045, g: 0.10 * g * k, q: 0.9 }); A.tone({ f: rnd(150, 200), f1: 90, t: 0.05, g: 0.05 * g * k }); } }
  #splash(n) { const G = this.level.game, k = smooth(40, 4, this.far); G.particles.splash(tmp.set(this.pos.x, this.#water(this.pos.x, this.pos.z) + 0.03, this.pos.z), n); if (k > 0.02) G.audio.hiss({ f0: 900, f1: 3200, t: 0.16, g: 0.012 * n * k, q: 0.6 }); }
  /** True as long as there is something of it to see. */
  update(dt) {
    const L = this.level, P = this.pos, g = this.g, T = L.time, tail = this.f.bones?.tail; this.t += dt; dt = Math.min(dt, 0.05);
    if (this.state === 'air') {
      const u = clamp(this.t / this.secs); P.lerpVectors(this.from, this.to, u); P.y += 4 * this.up * u * (1 - u); g.position.copy(P); if (this.size && !this.n) g.scale.setScalar(lerp(this.size0, this.size, u)); g.rotation.set(-0.5 * Math.cos(u * Math.PI), this.yaw, this.roll0 + Math.PI * this.turns * smooth(0.05, 0.95, u) * (this.roll0 > 0 ? -1 : 1), 'YXZ'); if (tail) tail.rotation.y = Math.sin(T * 34) * 0.7;
      if (u >= 1) { const x = P.x, z = P.z, deep = this.#water(x, z) - L.heightAt(x, z); if (deep > 0.09) { this.state = 'swim'; this.t = 0; this.v = 0.6; this.roll = wrapAngle(g.rotation.z); this.y = P.y; this.#splash(14); this.home?.(this); } else { this.state = 'lie'; this.t = 0; this.rest = this.n % 5 === 4 ? rnd(0.35, 0.55) : rnd(0.10, 0.22); this.#slap(1); if (deep > 0) this.#splash(6); else { L.game.particles.dust(P, 3, [0.80, 0.74, 0.62]); L.prints?.dent(x, z, 0.05, 0.075, this.yaw, 0.6); } } }
    } else if (this.state === 'lie') { // Flat on its side, tail going
      const q = Math.sin(this.t * 38); P.y = L.physics.ground(P.x, P.z, P.y + 0.2).y + this.thin; g.position.copy(P); g.position.y += 0.006 * Math.abs(q); g.rotation.set(0, this.yaw, this.side * HALF + q * 0.10, 'YXZ'); if (tail) tail.rotation.y = q * 0.75; if (this.t > this.rest) this.#hop();
    } else { // It has water under it: off it goes, and once more out of the water when it is well out
      const [sx, sz] = seaward(P.x, P.z); this.v = lerp(this.v, 2.3, 1 - Math.exp(-2.2 * dt)); this.yaw = dampAngle(this.yaw, Math.atan2(sx, sz) + Math.sin(this.t * 1.7) * 0.25, 5, dt); P.x += Math.sin(this.yaw) * this.v * dt; P.z += Math.cos(this.yaw) * this.v * dt; const w = this.#water(P.x, P.z), bed = L.heightAt(P.x, P.z) + this.thin * 2; let y = Math.max(bed, w - 0.05 - 0.03 * this.t), nose = 0; const u = (this.t - 2.4) / 0.62;
      if (u > 0 && u < 1) { if (this.wet === 0) { this.wet = 1; this.#splash(10); } y = w - 0.06 + Math.sin(u * Math.PI) * 0.5; nose = -Math.cos(u * Math.PI) * 0.95; } else if (u >= 1 && this.wet === 1) { this.wet = 2; this.#splash(16); }
      this.y = u > 0 && u < 1 ? y : lerp(this.y, y, 1 - Math.exp(-14 * dt)); P.y = this.y; g.position.copy(P); this.roll *= Math.exp(-9 * dt); g.rotation.set(nose, this.yaw + Math.sin(T * 17) * 0.22, this.roll, 'YXZ'); if (tail) tail.rotation.y = Math.sin(T * 17 - 0.8) * 0.55; if (this.t > 5) { g.visible = false; if (this.size) g.scale.setScalar(this.size0); return false; }
    }
    return true;
  }
}
