import * as THREE from 'three';
import { wrapAngle } from '../../core/util.js';
import { patch, shared } from '../../world/materials.js';
import { Glide } from './glide.js';
import { puff } from './toys.js';
import { PISTE } from './layout.js';

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), HALF = 2.5;

/** The way down, as evenly spaced gates: x, z and the direction of travel. */
const GATES = (() => {
  const curve = new THREE.CatmullRomCurve3(PISTE.map(([x, z]) => new V(x, 0, z))), n = 8;
  return Array.from({ length: n }, (_, i) => { const u = 0.03 + (0.9 * i) / (n - 1), a = curve.getPointAt(u), t = curve.getTangentAt(u); return { x: a.x, z: a.z, yaw: Math.atan2(t.x, t.z) }; });
})();

/** What an honorary penguin may do: run, throw itself down, and go down the mountain on its belly. Little flags show the best way. */
export class Belly extends Glide {
  exit = 'Hop off';
  constructor(level) { super(level, 'belly'); this.asked = 0; this.tips = 0; this.#flags(); }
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
    this.asked = 0; this.used = true; this.t = 0; this.next = 0; this.gates = 0; this.first = -1; this.start(Math.atan2(p.vel.x, p.vel.z), Math.max(7.5, p.speed)); this.tilt = this.roll = 0;
    p.attach(this); p.model.group.rotation.order = 'YXZ'; this.game.audio.trill(); this.game.audio.whump(0.4); puff(this.game.particles, p.pos, 16, 0.5, 0.3); this.off = null;
  }

  control(dt, p, input, mv) {
    this.t += dt; this.slide(dt, mv); const v = this.v, g = p.model.group; g.rotation.x = this.tilt; g.rotation.z = this.roll; p.yaw += wrapAngle(this.head - p.yaw) * (1 - Math.exp(-14 * dt)); p.pose = 'belly'; p.hostSpeed = 0; p.speed = this.speed; p.happy = 1; p.vel.set(v.x, 0, v.z);
    const stop = this.slow > 0.35, hop = this.t > 0.3 && input.hit('jump'), again = this.t > 0.5 && this.was2 === false && input.is('stalk'); this.was2 = input.is('stalk');
    if (stop || hop || again) { p.vel.set(v.x * 0.92, hop ? 6.4 : 1.6, v.z * 0.92); if (hop) this.game.audio.jump(); return false; } return true;
  }
  flew(secs) { if (secs > 0.62) { this.flights = (this.flights || 0) + 1; this.game.hud.pop(0, secs > 0.95 ? 'Penguins cannot do that' : 'Airborne!', this.cat.pos); } }
  /** Between two flags in one slide. */
  passed(x0, z0) {
    const p = this.cat; GATES.forEach((g, i) => { if (i < this.next) return; const s = Math.sin(g.yaw), c = Math.cos(g.yaw), a = (x0 - g.x) * s + (z0 - g.z) * c, b = (p.pos.x - g.x) * s + (p.pos.z - g.z) * c, side = Math.abs((p.pos.x - g.x) * c - (p.pos.z - g.z) * s); if (a >= 0 || b < 0 || side > HALF + 0.3) return;
      this.next = i + 1; if (this.first < 0) this.first = i; this.gates++; const n = [0, 2, 4, 5, 7, 9, 11, 12][Math.min(7, this.gates - 1)]; this.game.audio.tone({ f: 660 * 2 ** (n / 12), t: 0.4, g: 0.07, wet: 1, type: 'triangle' }); this.game.particles.sparkle(tmp.set(p.pos.x, p.pos.y + 0.5, p.pos.z), 8, [1.2, 1.6, 2.6], 0.6); this.earn(1, `Gate ${this.gates}`, p.pos);
      if (this.gates === GATES.length) this.game.award('gates'); if (this.gates === GATES.length) this.level.later(0.6, () => { this.game.audio.gain(6); this.earn(4, 'The whole run! Magnifique', this.cat.pos); }); });
  }
  released(p) {
    const g = p.model.group; g.rotation.x = g.rotation.z = 0; this.rest = 0.6; this.was2 = false; this.was = true; if (this.d < 7.5) return; p.model.dusted = Math.max(p.model.dusted || 0, 0.6); this.earn(Math.min(5, Math.round(this.d / 11)), this.tally('on your belly'), p.pos);
  }
}
