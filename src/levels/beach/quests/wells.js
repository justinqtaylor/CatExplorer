import * as THREE from 'three';
import { rng, smooth, TAU, noise2 } from '../../../core/util.js';
import { buildCreature, instantiate } from '../../../world/creature.js';
import { beads, once, skin } from '../../../entities/animals.js';
import { both, pair } from '../../../entities/shore.js';
import { TownKit, rubble } from '../town/parts.js';
import { Quest } from './quest.js';

// The south wells, near South Point: four shallow wells in a hollow, where the cattle drink. Whoever calls into one hears something back.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random();
const RIM = 0.62, AT = [[-2947.4, 257.6, 0.78], [-2939.4, 256.2, 0.7], [-2936.4, 263.8, 0.86], [-2944.6, 266.0, 0.74]];

/** Still, dark water that has the sky in it. */
export const wellWater = (level) => (level.dark ||= new THREE.MeshStandardMaterial({ color: 0x1d2a24, roughness: 0.06, envMap: level.env, envMapIntensity: 1.1 }));
/** A ring of rough stones round it, two or three courses, without mortar. Local 0, 0 is the middle, r the inside. It can be sat on. */
export function ring(k, c, r, seed, { high = RIM, gap = -1 } = {}) {
  const R = rng(seed), rows = Math.round(high / 0.2); for (let j = 0; j < rows; j++) { const n = Math.round((TAU * (r + 0.15)) / 0.36), h = high / rows; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5 + R.range(-0.12, 0.12)) / n) * TAU; if (gap >= 0 && j === rows - 1 && Math.abs(i - gap) < 2) continue; const w = (TAU * (r + 0.15)) / n, g = new THREE.BoxGeometry(w * R.range(0.88, 1.04), h * R.range(0.9, 1.06), 0.3 * R.range(0.85, 1.2), 3, 2, 2), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const x = p.getX(q), y = p.getY(q), z = p.getZ(q), l = 1 - 0.10 * smooth(0.55, 1, Math.max(Math.abs(x) / w, Math.abs(y) / h, Math.abs(z) / 0.3) * 1.2) - 0.16 * (noise2(x * 9 + i * 3.1, y * 9 + z * 7 + j * 5) - 0.4); p.setXYZ(q, x * l, y * l, z * l); } g.computeVertexNormals(); k.add(R() < 0.3 ? c.ruinPale : c.ruin, g, Math.sin(a) * (r + 0.15), j * h + h / 2 - 0.05, Math.cos(a) * (r + 0.15), R.range(-0.06, 0.06), a + R.range(-0.08, 0.08), R.range(-0.05, 0.05)); } }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, l = 0.15; k.solid(((r + 0.15) * TAU) / 10 + 0.04, 0.3, Math.sin(a) * (r + l), Math.cos(a) * (r + l), high - 0.05, -0.6, a, 'nocam'); }
}

/** A tree frog, brown with warts, and toes with round tips. It sits; `pose(k)`: 0 sitting, 1 stretched out in a jump. */
function makeFrog() {
  const m = once('frog', () => { const bones = { body: { pos: [0, 0.02, 0] }, ...pair({ leg: ['body', 0.016, 0.018, -0.026], shin: ['leg', 0.034, 0.014, 0.004], arm: ['body', 0.014, 0.02, 0.02] }) };
    return buildCreature({ bones, cell: 0.0032, k: 0.008, prims: [{ a: [0, 0.026, 0.018], b: [0, 0.017, -0.030], r: 0.020, r2: 0.014, bone: 'body', sq: [1.1, 0.85, 1] }, { a: [0, 0.031, 0.030], r: 0.0165, bone: 'body', sq: [1.15, 0.8, 1.1] }, ...both({ a: [0.0125, 0.042, 0.031], r: 0.0062, bone: 'body', k: 0.003 }), ...both({ a: [0.014, 0.017, -0.026], b: [0.034, 0.014, 0.004], r: 0.0085, r2: 0.006, bone: 'legl', boneR: 'legr', k: 0.005 }), ...both({ a: [0.034, 0.013, 0.004], b: [0.026, 0.006, -0.028], r: 0.0055, r2: 0.0036, bone: 'shinl', boneR: 'shinr', k: 0.004 }), ...both({ a: [0.026, 0.004, -0.028], b: [0.036, 0.003, 0.004], r: 0.0036, r2: 0.0046, bone: 'shinl', boneR: 'shinr', k: 0.003 }), ...both({ a: [0.014, 0.022, 0.018], b: [0.024, 0.012, 0.022], r: 0.0052, r2: 0.0038, bone: 'arml', boneR: 'armr', k: 0.004 }), ...both({ a: [0.024, 0.012, 0.022], b: [0.022, 0.003, 0.034], r: 0.0036, r2: 0.0042, bone: 'arml', boneR: 'armr', k: 0.003 })],
      color: (x, y, z, n) => { const s = noise2(x * 190 + 9, z * 190 + 9), l = noise2(x * 60 + 3, z * 60 + 7), c = l > 0.55 ? [0.17, 0.14, 0.075] : [0.34, 0.29, 0.17], w = Math.max(0, -n[1]); return c.map((v, i) => (v * (0.75 + s * 0.5)) * (1 - w * 0.7) + [0.66, 0.62, 0.50][i] * w * 0.7); } }); });
  const { mesh, bones: b } = instantiate(m, once('frogskin', () => skin({ roughness: 0.42 }))), group = new THREE.Group(); group.add(mesh); mesh.castShadow = true; beads(b.body, [0, 0.02, 0], [0.0160, 0.0440, 0.0330], 0.0044); group.scale.setScalar(1.35);
  return { group, pose(k) { b.body.rotation.x = -0.28 - k * 0.35; for (const [n, s] of [['l', 1], ['r', -1]]) { b['leg' + n].rotation.set(k * 0.4, s * k * 1.9, 0); b['shin' + n].rotation.set(0, -s * k * 2.2, 0); b['arm' + n].rotation.x = k * 0.9; } } };
}

export class Wells extends Quest {
  constructor(level) {
    super(level, 'wells'); const c = level.town.mats.c; this.group = new THREE.Group(); this.frogs = []; this.wait = 0; this.list = AT.map(([x, z, r], i) => {
      const y = level.heightAt(x, z) - 0.03, k = new TownKit(level.physics, { x, y, z, yaw: i }); ring(k, c, r, i * 5 + 3, { gap: i === 2 ? 4 : -1 }); rubble(k, c.ruin, rng(i + 30), 7, 0, 0, r * 3.6, r * 3.6, 0, { min: 0.07, max: 0.2 }); k.finish(this.group);
      const w = new THREE.Mesh(new THREE.CircleGeometry(r + 0.1, 40).rotateX(-Math.PI / 2), wellWater(level)); w.position.set(x, y + 0.19, z); w.receiveShadow = true; this.group.add(w); return { x, z, r, y, pos: new V(x, y + RIM, z), heard: false };
    }); level.scene.add(this.group); level.fade(this.group, 0, 260); makeFrog(); // so that it is ready when it is needed
  }
  markers() { return this.list.filter((w) => !w.heard).map((w) => ({ pos: w.pos, label: 'A well' })); }
  update(dt) {
    const G = this.game, p = this.cat, A = G.audio; if (this.frogs.length) this.#hop(dt); if (this.far > 60) return; this.greet(13, 'Four old wells. Press M to call into one'); this.wait -= dt;
    if (G.state !== 'play' || p.host || this.wait > 0 || !G.input.hit('meow')) return; const w = this.list.reduce((a, b) => (Math.hypot(b.x - p.pos.x, b.z - p.pos.z) < Math.hypot(a.x - p.pos.x, a.z - p.pos.z) ? b : a)); if (Math.hypot(w.x - p.pos.x, w.z - p.pos.z) > w.r + 1.1) return;
    this.wait = 1.9; const n = this.list.filter((q) => q.heard).length, last = !w.heard && n === 3 && !this.done; const back = (delay, g, k) => A.voice({ pitch: [400 * k, 640 * k, 590 * k, 380 * k], form1: [420, 900, 800, 460], form2: [1500, 1400, 1200, 900], t: 0.55, g, delay });
    if (last) { w.heard = true; for (let i = 0; i < 7; i++) this.#croak(0.9 + i * 0.36, 0.20, i % 2 ? 0.86 : 1); this.level.later(1.1, () => G.hud.hint('That was not an echo', 3)); this.level.later(3.1, () => this.#out(w)); this.wait = 6; return; }
    back(0.45, 0.20, 0.97); back(1.0, 0.08, 0.95); if (!w.heard) { w.heard = true; if (!this.done) this.earn(1, ['An echo', 'It says the same', 'And again the same'][n % 3], w.pos); }
  }
  #croak(delay, g, k) { const A = this.game.audio; for (let i = 0; i < 4; i++) A.voice({ pitch: [150 * k, 210 * k, 165 * k], form1: [620, 900, 700], form2: [1500, 1900, 1600], t: 0.055, g, delay: delay + i * 0.045 }); }
  #out(w) {
    for (let i = 0; i < 5; i++) { const f = makeFrog(), a = rnd(0, TAU); f.pos = new V(w.x, w.y + 0.25, w.z); f.yaw = a; f.wait = i * 0.42; f.n = 0; f.group.visible = false; f.well = w; this.level.scene.add(f.group); this.frogs.push(f); } this.level.later(1.2, () => this.finish('Five frogs', w.pos));
  }
  /** One hop after the other: up on the rim, down into the grass, and away. */
  #hop(dt) {
    for (const f of this.frogs) {
      if ((f.wait -= dt) > 0) { if (f.group.visible && f.k === 0) f.pose(0); continue; } if (!f.to) { f.group.visible = true; f.from = f.pos.clone(); f.k = 0; const w = f.well, d = f.n === 0 ? w.r + 0.15 : f.n === 1 ? 1.0 : rnd(0.5, 1.0); if (f.n > 1) f.yaw += rnd(-0.6, 0.6); f.to = f.n === 0 ? new V(w.x + Math.sin(f.yaw) * d, 0, w.z + Math.cos(f.yaw) * d) : new V(f.pos.x + Math.sin(f.yaw) * d, 0, f.pos.z + Math.cos(f.yaw) * d); f.to.y = this.level.physics.ground(f.to.x, f.to.z, f.pos.y + 0.6).y; f.high = f.n === 0 ? 0.3 : 0.26; if (f.n && Math.hypot(this.cat.pos.x - f.pos.x, this.cat.pos.z - f.pos.z) < 6) this.game.audio.hiss({ f0: 900, f1: 500, t: 0.05, g: 0.04 }); else if (!f.n) { this.game.audio.lap(); this.game.particles.splash(tmp.copy(f.pos), 6); } }
      f.k = Math.min(1, f.k + dt / 0.36); f.pos.lerpVectors(f.from, f.to, f.k); f.pos.y += Math.sin(f.k * Math.PI) * f.high; f.pose(Math.sin(f.k * Math.PI)); f.group.position.copy(f.pos); f.group.rotation.y = f.yaw; if (f.k >= 1) { f.to = null; f.k = 0; f.n++; f.wait = f.n === 1 ? rnd(0.5, 1.6) : rnd(0.25, 1.1); if (f.n > 11) { this.level.scene.remove(f.group); f.gone = true; } }
    }
    if (this.frogs.some((f) => f.gone)) this.frogs = this.frogs.filter((f) => !f.gone);
  }
}
