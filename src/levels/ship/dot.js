import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { Glow } from '../beach/glow.js';
import { Toy } from '../toy.js';
import { DECK } from './plan.js';

// The survey drone hangs in the shaft in front of the commons and measures the walls with a point of red light. It runs over the gallery, rests for a moment, and runs on when somebody comes too near. She can catch it: five times, and then the drone has had enough and puts out its lamp.

const V = THREE.Vector3, v = new V(), Y = DECK.commons.y, HIGH = 1.7, SAY = ['Got it', 'And again', 'It\u2019s quick', 'Not quick enough', 'The drone has given up'];
export const PIP = { vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; vec4 p = projectionMatrix*modelViewMatrix*vec4(position, 1.); p.z -= .0006*p.w; gl_Position = p; }', fragmentShader: 'uniform float uK; varying vec2 vP; void main(){ float r = length(vP); if (r > 1.) discard; float core = smoothstep(.52, .40, r), halo = pow(1. - r, 2.2); gl_FragColor = vec4(mix(vec3(2.6, .04, .02), vec3(3.2, .16, .10), core), (core + halo*.55)*uK); }' };

export class Dot extends Toy {
  constructor(level) {
    super(level, 'dot'); const G = this.game, S = level.scene; this.n = [1, 2, 3, 4, 5].filter((k) => G.noted('dot' + k)).length; this.drone = level.picture.piece('drone', 'shaft'); this.drone.matrixAutoUpdate = true; S.add(this.drone); this.home = new V(0.5, Y + HIGH, 0.2); this.drone.position.copy(this.home); this.want = new V();
    this.pip = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...PIP, transparent: true, depthWrite: false, uniforms: { uK: { value: 0 } } })); this.pip.scale.setScalar(0.07); this.pip.renderOrder = 5; S.add(this.pip); this.glow = new Glow(S, [2.6, 0.16, 0.06], { r: 0.15, least: 0.014, k: 0.75 });
    this.a = 0.5; this.r = 2.9; this.k = 0; this.t = 2; this.go = null; this.pos = new V(); this.#at(this.a, this.r); this.eye = this.pos.clone();
  }
  #at(a, r) { this.pos.set(Math.sin(a) * r, Y + 0.006, Math.cos(a) * r); }
  /** Off to another place on the gallery, not behind the lift, and rather away from her than toward her */
  #run(far = 1) { const p = this.cat.pos, w = Math.atan2(p.x, p.z), away = Math.sign(this.a - w) || 1, s = Math.random() < 0.72 ? away : -away; let to = this.a + s * (0.42 + Math.random() * 0.5) * far; if (Math.abs(to) > 2.25) to = this.a - Math.sign(this.a) * (0.6 + Math.random() * 0.5); const n = 2.55 + Math.random() * 0.65; this.go = { t: 0, a: this.a, r: this.r, to, n, T: 0.28 + Math.abs(to - this.a) * 0.42, wave: (Math.random() - 0.5) * 0.35 }; }
  get here() { const p = this.cat.pos; return Math.abs(p.y - Y) < 2.4 && Math.hypot(p.x, p.z) < 6.5; }
  /** The girl right behind the hatch waits for the cat: then a click next to her is for her */
  get second() { const L = this.level, J = L.crew.juno.f.pos, p = this.cat.pos; return L.case.some((q) => q?.wants) && Math.hypot(J.x - p.x, J.z - p.z) < 3.4; }
  target(p) {
    if (this.stay || this.n > 4 || this.k < 0.6 || !this.here || this.second) return null; const fly = p.host === this.level.drift.paddler; if (p.host && !fly) return null; const d = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z); if (d > (fly ? 1.7 : 2.5) || Math.abs(p.pos.y - Y) > (fly ? 1.8 : 0.7)) return null;
    return { pos: this.pos, label: 'Catch the red dot', range: fly ? 1.7 : 2.5, weight: -0.6, pounce: true, act: () => { p.swat(); if (d < 0.95) this.#caught(); else p.host.goal = { at: this.pos, t: 2.4, near: 0.3, on: () => this.k > 0.4 && this.n < 5 }; } };
  }
  #caught() {
    const G = this.game; if (this.off > 0) return; this.n++; G.note('dot' + this.n); this.off = this.n > 4 ? 9e9 : 1.5; this.go = null; this.earn(3, SAY[this.n - 1], this.pos.clone()); G.audio.tone({ f: 1320, f1: 990, t: 0.09, g: 0.035, delay: 0.25, wet: 1 }); if (this.n < 5) return; for (const [f, d] of [[990, 0.7], [740, 0.9], [520, 1.1]]) G.audio.tone({ f, t: 0.12, g: 0.04, delay: d, wet: 1 }); this.level.later(1.8, () => G.hud.hint('The drone has turned off its red light. It\u2019s measuring something else now', 5));
  }
  update(dt) {
    const p = this.cat, L = this.level, D = this.drone, near = Math.abs(p.pos.y - Y) < 9; D.visible = near; if (!near) { this.pip.visible = false; this.glow.at(this.pos, false, dt); return; } const t = L.time, fly = p.host === L.drift.paddler, over = this.n > 4; this.off = Math.max(0, (this.off || 0) - dt); if (this.off > 1e3) this.off = 9e9;
    // The dot: it runs, and it rests. While she is in the air it stays where it is, because the drone has seen her too late
    const on = !over && !this.off && this.here && !this.stay; if (this.off > 0 && this.off < 0.3 && !this.go) { this.#run(1.5); this.go.t = this.go.T; } this.k = damp(this.k, on ? 1 : 0, on ? 7 : 16, dt); const d = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
    if (this.go) { const g = this.go, u = smooth(0, 1, (g.t += dt) / g.T); this.a = g.a + (g.to - g.a) * u; this.r = clamp(g.r + (g.n - g.r) * u + Math.sin(u * Math.PI) * g.wave, 2.4, 3.3); if (g.t >= g.T) { this.go = null; this.t = 1.5 + Math.random() * 1.3; this.shy = 0; } } else if (on && !p.lunging) { this.t -= dt; this.shy = d < 0.8 && !fly ? (this.shy || 0) + dt : 0; if (this.t < 0 || this.shy > 0.22) this.#run(this.shy ? 1.2 : 1); }
    const j = this.go ? 0 : 0.012; this.#at(this.a + Math.sin(t * 9.1) * j * 0.5 + Math.sin(t * 2.3) * j, this.r + Math.sin(t * 7.3) * j); this.pip.position.copy(this.pos); this.pip.material.uniforms.uK.value = this.k; this.pip.visible = this.k > 0.02; this.glow.at(v.copy(this.pos).setY(Y + 0.05), on, dt);
    if (on && this.k > 0.5) { const a = fly ? v.copy(p.pos).setY(p.pos.y + 0.2) : p.front(v, 0.3).setY(p.pos.y); const m = Math.hypot(a.x - this.pos.x, a.z - this.pos.z); if ((p.lunging && m < 0.42 && p.pos.y - Y < 0.45) || (!fly && p.swatT > 0 && m < 0.42 && p.pos.y - Y < 0.3) || (fly && p.host.goal?.at === this.pos && p.host.mouth(v).distanceTo(this.pos) < 0.42)) { if (fly) p.host.goal = null; this.#caught(); } }
    // The drone keeps out of the way of the camera, and looks at its dot
    const c = this.game.camera.position; this.want.copy(this.home); this.want.x += Math.sin(t * 0.31) * 0.22; this.want.z += Math.cos(t * 0.27) * 0.2; this.want.y += Math.sin(t * 0.8) * 0.05; v.set(this.want.x - c.x, 0, this.want.z - c.z); const e = v.length(); if (Math.abs(c.y - this.want.y) < 1 && e < 1.1) this.want.addScaledVector(e > 0.05 ? v.divideScalar(e) : v.set(1, 0, 0), 1.1 - e); const r = Math.hypot(this.want.x, this.want.z); if (r > 1.6) { this.want.x *= 1.6 / r; this.want.z *= 1.6 / r; } if (this.stay) this.want.copy(this.stay).y += Math.sin(t * 0.8) * 0.004; /* it holds still for whoever wants to look at its strip (when.js) */ D.position.x = damp(D.position.x, this.want.x, 1.6, dt); D.position.y = damp(D.position.y, this.want.y, 1.6, dt); D.position.z = damp(D.position.z, this.want.z, 1.6, dt);
    const look = this.stay ? v.copy(this.faces) : over || !this.here ? v.set(Math.sin(t * 0.13) * 3.4, Y + 1.6 + Math.sin(t * 0.17), Math.cos(t * 0.13) * 3.4) : v.copy(this.pos); this.eye.x = damp(this.eye.x, look.x, 5, dt); this.eye.y = damp(this.eye.y, look.y, 5, dt); this.eye.z = damp(this.eye.z, look.z, 5, dt); D.lookAt(this.eye);
  }
  markers() { return this.n > 4 ? [] : this.k > 0.5 && this.cat.pos.distanceTo(this.pos) < 7 ? [{ pos: this.pos, label: 'A red dot' }] : [this.level.lead(v.set(0, Y + 0.6, 2.9).clone(), 'The gallery in front of the commons')]; }
}
