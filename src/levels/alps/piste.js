import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../core/util.js';
import { patch, shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import { puff } from './toys.js';
import { BOUND, PISTE, lakeAt } from './layout.js';

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), PULL = 11.5, TOP = 17, HALF = 2.5;

/** The way down, as evenly spaced gates: x, z and the direction of travel. */
const GATES = (() => {
  const curve = new THREE.CatmullRomCurve3(PISTE.map(([x, z]) => new V(x, 0, z))), n = 8;
  return Array.from({ length: n }, (_, i) => { const u = 0.03 + (0.9 * i) / (n - 1), a = curve.getPointAt(u), t = curve.getTangentAt(u); return { x: a.x, z: a.z, yaw: Math.atan2(t.x, t.z) }; });
})();

/** What an honorary penguin may do: run, throw itself down, and go down the mountain on its belly. Little flags show the best way. */
export class Belly extends Toy {
  constructor(level) { super(level, 'belly'); this.chase = true; this.n = new V(); this.v = new V(); this.asked = 0; this.tips = 0; this.#flags(); }
  get able() { return this.game.pockets.has('card'); }
  markers() { const g = GATES[0]; return this.able ? [{ pos: new V(g.x, this.level.heightAt(g.x, g.z) + 1, g.z), label: 'The penguin run' }] : []; }

  /** Pairs of flags in blue, white and red. The penguins put them out as soon as there is somebody to use them. */
  #flags() {
    const H = this.level.terrain.heightAt, poles = [], S = GATES.flatMap((g) => [-1, 1].map((s) => ({ x: g.x + Math.cos(g.yaw) * HALF * s, z: g.z - Math.sin(g.yaw) * HALF * s, yaw: g.yaw, s }))), n = S.length, o = new THREE.Object3D(), g = (this.group = new THREE.Group());
    const cloth = new THREE.PlaneGeometry(0.42, 0.27, 18, 4).translate(0.225, 1.02, 0), c = [], P = cloth.attributes.position; for (let i = 0; i < P.count; i++) { const u = (P.getX(i) - 0.015) / 0.42; c.push(...(u < 0.34 ? [0.03, 0.09, 0.42] : u < 0.67 ? [0.86, 0.88, 0.9] : [0.72, 0.03, 0.05])); } cloth.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), { key: 'flag', uniforms: { uTime: shared.uTime }, vertHead: 'uniform float uTime;', vert: { begin_vertex: 'transformed.z += sin(position.x*13. - uTime*9. + instanceMatrix[3].x*3.)*.055*position.x/.42 + sin(position.x*5. - uTime*3.7)*.05*position.x; transformed.y += sin(position.x*9. - uTime*7.)*.012;' } });
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.014, 1.45, 8).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.7 }), n), flag = new THREE.InstancedMesh(cloth, mat, n);
    S.forEach((k, i) => { o.position.set(k.x, H(k.x, k.z), k.z); o.rotation.set(rnd(-0.06, 0.06), 0, rnd(-0.06, 0.06)); o.updateMatrix(); pole.setMatrixAt(i, o.matrix); o.rotation.y = -0.4 + (i % 5) * 0.06; o.updateMatrix(); flag.setMatrixAt(i, o.matrix); poles.push(k); });
    for (const m of [pole, flag]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); } this.level.scene.add(g);
  }

  update(dt) {
    const p = this.cat, G = this.game, input = G.input, c = input.is('stalk'), hit = c && !this.was; this.was = c; this.group.visible = this.able; if (!this.able || G.state !== 'play' || p.host) return; this.asked = hit ? 0.7 : this.asked - dt; this.rest = (this.rest || 0) - dt;
    if (!p.grounded || p.surface || this.rest > 0 || this.level.indoors(p.pos) > 0.3) return; this.level.terrain.normalAt(p.pos.x, p.pos.z, this.n); const down = p.vel.x * this.n.x + p.vel.z * this.n.z;
    if (!this.used && this.tips < 3 && p.speed > 7 && down > 0.6) { this.tipT = (this.tipT || 0) + dt; if (this.tipT > 0.8) { this.tipT = -25; this.tips++; G.hud.hint('You are an honorary penguin now. Press C at a run and slide on your belly', 5); } }
    if (this.asked > 0 && (p.speed > 5 || (p.speed > 1.5 && down > 0.4))) this.go(p);
  }
  go(p) {
    this.asked = 0; this.used = true; this.t = 0; this.d = 0; this.slow = 0; this.up = 0; this.on = true; this.vy = 0; this.next = 0; this.gates = 0; this.first = -1; this.v.set(p.vel.x, 0, p.vel.z); const s = this.v.length() || 1; this.v.multiplyScalar(Math.max(7.5, s) / s); this.head = Math.atan2(this.v.x, this.v.z); this.tilt = this.roll = 0; this.fast = 0;
    p.attach(this); p.model.group.rotation.order = 'YXZ'; this.game.audio.trill(); this.game.audio.whump(0.4); puff(this.game.particles, p.pos, 16, 0.5, 0.3); this.off = null;
  }

  control(dt, p, input, mv) {
    const L = this.level, G = this.game, T = L.terrain, ph = L.physics, v = this.v, P = G.particles; this.t += dt; let speed = Math.hypot(v.x, v.z); const n = Math.max(1, Math.ceil((speed * dt) / 0.2)), h = dt / n; let turn = 0;
    for (let i = 0; i < n; i++) {
      const powder = T.coverAt(p.pos.x, p.pos.z, 1), ice = lakeAt(p.pos.x, p.pos.z) > 0.55;
      if (this.on) {
        T.normalAt(p.pos.x, p.pos.z, this.n); v.x += this.n.x * this.n.y * PULL * h; v.z += this.n.z * this.n.y * PULL * h; speed = Math.hypot(v.x, v.z) || 1e-4;
        const drag = (ice ? 0.12 : 0.62) + speed * speed * 0.0095 + (powder > 0.3 ? powder * 5 : powder < -0.35 ? 7 : 0) + (this.brake || 0) * 6, s1 = Math.max(0, speed - drag * h); v.multiplyScalar(s1 / speed); speed = s1;
      } else { this.vy -= 15 * h; this.up += h; }
      if (mv.mag > 0.05 && speed > 0.3) { const a = Math.atan2(v.x, v.z), d = wrapAngle(Math.atan2(mv.x, mv.z) - a); this.brake = Math.abs(d) > 2.3 ? mv.mag : 0; const k = this.brake ? 0 : clamp(d, -1, 1) * (this.on ? (ice ? 0.9 : 2.1) : 0.5) * mv.mag * h; const c = Math.cos(k), s = Math.sin(k), x = v.x * c + v.z * s; v.z = v.z * c - v.x * s; v.x = x; turn += k; } else this.brake = 0;
      const x0 = p.pos.x, z0 = p.pos.z; p.pos.x += v.x * h; p.pos.z += v.z * h; const mx = p.pos.x, mz = p.pos.z;
      if (ph.resolve(p.pos, 0.24, 0.34, 0.14)) { const nx = p.pos.x - mx, nz = p.pos.z - mz, l = Math.hypot(nx, nz) || 1, into = (v.x * nx + v.z * nz) / l; if (into < 0) { v.x -= ((nx / l) * into) * 1.45; v.z -= ((nz / l) * into) * 1.45; if (into < -2.5) this.#bump(p, -into); } if (l > 0.6) { p.pos.x = x0; p.pos.z = z0; } }
      const R = Math.hypot(p.pos.x, p.pos.z), B = BOUND - 2; if (R > B) { const nx = p.pos.x / R, nz = p.pos.z / R, o = v.x * nx + v.z * nz; p.pos.x = nx * B; p.pos.z = nz * B; if (o > 0) { v.x -= nx * o; v.z -= nz * o; G.hud.hint(L.text.far, 3); } }
      const g = ph.ground(p.pos.x, p.pos.z, p.pos.y + 0.4); this.d += Math.hypot(p.pos.x - x0, p.pos.z - z0);
      if (this.on) {
        // Over a crest the ground drops away faster than the cat does
        const k = 0.17, ahead = ph.ground(p.pos.x + v.x * k, p.pos.z + v.z * k, p.pos.y + 1.6).y, back = T.heightAt(p.pos.x - v.x * 0.12, p.pos.z - v.z * 0.12), rise = clamp((g.y - back) / 0.12, -9, 6); if (speed > 6 && g.y + rise * k - 0.5 * 15 * k * k - ahead > 0.1) { this.on = false; this.vy = Math.max(rise, rise * 0.6 + 1.1); this.up = 0; } p.pos.y = g.y;
      }
      if (!this.on) { p.pos.y += this.vy * h; if (this.vy < 0 && p.pos.y <= g.y) { const hard = -this.vy, far = this.up; p.pos.y = g.y; this.on = true; this.vy = 0; if (hard > 2.5) { puff(P, p.pos, 10 + Math.round(hard * 2), 0.6, 0.3); G.audio.whump(Math.min(0.9, hard * 0.09)); p.model.squash = clamp(hard / 16); } if (far > 0.62) { this.flights = (this.flights || 0) + 1; G.hud.pop(0, far > 0.95 ? 'Penguins cannot do that' : 'Airborne!', p.pos); } } }
      this.#gate(p, x0, z0);
    }
    speed = Math.hypot(v.x, v.z); this.fast = Math.max(this.fast, speed); if (speed > 0.4) this.head = Math.atan2(v.x, v.z); const g = p.model.group, d = 0.42, s = Math.sin(this.head) * d, c = Math.cos(this.head) * d, a = this.on ? -Math.atan2(ph.ground(p.pos.x + s, p.pos.z + c, p.pos.y + 0.8).y - ph.ground(p.pos.x - s, p.pos.z - c, p.pos.y + 0.8).y, 2 * d) : -Math.atan2(this.vy, Math.max(4, speed)) * 0.8;
    this.tilt = damp(this.tilt, clamp(a, -0.9, 0.9), 11, dt); this.roll = damp(this.roll, clamp((-turn / dt) * 0.24, -0.5, 0.5), 8, dt); g.rotation.x = this.tilt; g.rotation.z = this.roll; p.yaw += wrapAngle(this.head - p.yaw) * (1 - Math.exp(-14 * dt)); p.pose = 'belly'; p.hostSpeed = 0; p.speed = speed; p.happy = 1; p.vel.set(v.x, 0, v.z); this.#snow(dt, p, speed, Math.abs(turn / dt));
    this.slow = speed < 1.4 && this.on ? this.slow + dt : 0; const stop = this.slow > 0.35, hop = this.t > 0.3 && input.hit('jump'), again = this.t > 0.5 && this.was2 === false && input.is('stalk'); this.was2 = input.is('stalk');
    if (stop || hop || again) { p.vel.set(v.x * 0.92, hop ? 6.4 : 1.6, v.z * 0.92); if (hop) G.audio.jump(); return false; } return true;
  }
  /** Something solid. Trees let go of their snow. */
  #bump(p, k) {
    const G = this.game; if (this.off && this.level.time - this.off < 0.35) return; this.off = this.level.time; G.audio.thud(); puff(G.particles, p.pos, 14, 0.6, 0.3); G.rig.shake = clamp(k / 14, 0.2, 0.7); const trees = this.level.toys.find((t) => t.id === 'trees'), t = trees.target(p); if (t) t.act(); else G.hud.pop(0, 'Bump', p.pos);
  }
  /** Between two flags in one slide. */
  #gate(p, x0, z0) {
    GATES.forEach((g, i) => { if (i < this.next) return; const s = Math.sin(g.yaw), c = Math.cos(g.yaw), a = (x0 - g.x) * s + (z0 - g.z) * c, b = (p.pos.x - g.x) * s + (p.pos.z - g.z) * c, side = Math.abs((p.pos.x - g.x) * c - (p.pos.z - g.z) * s); if (a >= 0 || b < 0 || side > HALF + 0.3) return;
      this.next = i + 1; if (this.first < 0) this.first = i; this.gates++; const n = [0, 2, 4, 5, 7, 9, 11, 12][Math.min(7, this.gates - 1)]; this.game.audio.tone({ f: 660 * 2 ** (n / 12), t: 0.4, g: 0.07, wet: 1, type: 'triangle' }); this.game.particles.sparkle(tmp.set(p.pos.x, p.pos.y + 0.5, p.pos.z), 8, [1.2, 1.6, 2.6], 0.6); this.earn(1, `Gate ${this.gates}`, p.pos);
      if (this.gates === GATES.length) this.level.later(0.6, () => { this.game.audio.gain(6); this.earn(4, 'The whole run! Magnifique', this.cat.pos); }); });
  }
  /** Spray from the shoulders, a furrow behind, and a hiss that rises with the speed. */
  #snow(dt, p, speed, bend) {
    if (!this.on || speed < 0.8) return; const P = this.game.particles, L = this.level, h = this.head, k = clamp(speed / 14); L.trail.dent(p.pos.x - Math.sin(h) * 0.1, p.pos.z - Math.cos(h) * 0.1, 0.15, 0.24 + speed * dt * 0.6, h, 0.85);
    for (let i = dt * (18 + 120 * k + 60 * bend * k); i > 0; i--) if (Math.random() < i) { const side = Math.random() < 0.5 ? -1 : 1, a = h + side * rnd(0.5, 1.25), r = speed * rnd(0.16, 0.42), big = Math.random() < 0.28; P.emit({ x: p.pos.x + Math.cos(h) * side * 0.12 + Math.sin(h) * 0.16, y: p.pos.y + 0.05, z: p.pos.z - Math.sin(h) * side * 0.12 + Math.cos(h) * 0.16, vx: Math.sin(a) * r + this.v.x * 0.3, vy: rnd(0.6, 1.6) + speed * 0.09, vz: Math.cos(a) * r + this.v.z * 0.3, g: big ? -2.5 : -7, drag: big ? 1.8 : 0.6, life: big ? 0.9 : 0.6, size: big ? 0.16 : 0.035, grow: big ? 0.5 : 0, r: 1.02, gr: 1.06, b: 1.14, a: big ? 0.2 : 0.9 }); }
    if ((this.hiss = (this.hiss || 0) - dt) < 0) { this.hiss = 0.12; this.game.audio.hiss({ f0: 1100 + speed * 150, f1: 900 + speed * 130, t: 0.22, g: 0.012 + 0.05 * k, q: 0.8 }); }
  }
  released(p) {
    const g = p.model.group; g.rotation.x = g.rotation.z = 0; this.rest = 0.6; this.was2 = false; this.was = true; const d = Math.round(this.d); if (d < 8) return; p.model.dusted = Math.max(p.model.dusted || 0, 0.6); this.earn(Math.min(5, Math.round(d / 11)), `${d} metres on your belly${this.fast > 13 ? `, at ${Math.round(this.fast * 3.6)} km/h` : ''}`, p.pos);
  }
}
