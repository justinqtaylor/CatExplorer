import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { Grains } from './grains.js';
import { Pit, look } from './pit.js';
import { AT, F, RING, TOP, W, across, before } from './place.js';
import { Hum, knock, note, patter, rush } from './sound.js';
import { COUNT, FALLEN, edgeOf, faceOf, lit, makeStone } from './stone.js';

// What Kevin finds in the dune. Only for somebody who comes back to the island with him: he smells it, digs, and then more comes to light than he can have wanted. How he behaves is in kevin.js, this is the place itself.
// The hollow stays open for good (note `dug`), with or without him. The stone answers when it is touched, once with everything it has (note `dugring`), and later one sign at a time. When all of them are lit at the same time it sounds again.
// Nobody says what it is. Not even here.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), TEAL = [0.1, 0.86, 0.8];
/** Seconds: until all has slid down, until the sound breaks off, and how long a sign stays lit */
const SLIDE = 9, SONG = 10.2, STAY = 17;
/** The signs that can be seen, from the right foot to the piece on the ground. The first and the last stone are too deep in the sand */
const SIGNS = [1, 2, 3, 4, 5, 6, 7], LOW = [1, 2, 7];

export class Dug extends Toy {
  constructor(level) {
    super(level, 'dug'); const G = this.game; this.pit = new Pit(level); this.grains = new Grains(level, this.pit); this.hum = new Hum(G.audio); this.spot = new V(TOP.x, TOP.y, TOP.z); this.left = new Float32Array(COUNT); this.glow = new Float32Array(COUNT); this.t = -1; this.song = -1; this.rest = 0; this.tray = 0; this.cols = this.#solid(); this.faces = SIGNS.map((i) => faceOf(i, new V()));
    if (G.noted('dug')) this.#lay(); else { look.uDamp.value = 1; lit.uCling.value = 1; look.uSing.value = 0; }
  }
  get open() { return this.pit.open >= 1; } get hole() { return this.pit.dig; } get sliding() { return this.t >= 0 && this.t < SLIDE; } get singing() { return this.song >= 0 && this.song < SONG; }
  /** As it lies there when somebody comes back */
  #lay() { this.pit.set(1, 1); for (const c of this.cols) c.on = true; look.uDamp.value = 0.4; lit.uCling.value = 0; look.uSing.value = this.game.noted('dugring') ? 0.4 : 0; }
  /** To stand on, to go under, to bump into. Not there before it has been dug out. */
  #solid() {
    const P = this.level.physics, { ro, ri, thick, lean, sunk } = RING, S = Math.sin(lean), K = Math.cos(lean), yaw = Math.atan2(W.x, W.z), L = [], out = (u) => Math.sqrt(Math.max(0, ro * ro - u * u)), inn = (u) => Math.sqrt(Math.max(0, ri * ri - u * u)), y = (v) => AT.y + (v - sunk) * K;
    const box = (a, b, top, low) => { const t = Array.isArray(top) ? (top[0] + top[1]) / 2 : top, d = -(t - 0.2 - sunk) * S, u = (a + b) / 2; L.push(P.addBox({ x: AT.x + W.x * u + F.x * d, z: AT.z + W.z * u + F.z * d, hx: thick / 2 + 0.04, hz: (b - a) / 2, yaw, top: Array.isArray(top) ? top.map(y) : y(top), bottom: Array.isArray(low) ? low.map(y) : y(low) })); };
    const n = 13, from = -1.36, to = 1.3; for (let i = 0; i < n; i++) { const a = lerp(from, to, i / n), b = lerp(from, to, (i + 1) / n); box(a, b, [out(a), out(b)], [inn(a) - 0.07, inn(b) - 0.07]); }
    box(1.3, 1.62, 1.44, 0.3); box(1.62, 1.92, 1.0, 0); box(-1.97, -1.42, [0.6, 0.79], 0); const f = FALLEN; L.push(P.addBox({ x: f.at.x, z: f.at.z, hx: 0.25, hz: 0.28, yaw: Math.atan2(f.t.x, f.t.z), top: f.at.y + thick / 2 - 0.01, bottom: f.at.y - 0.4 })); for (const c of L) { c.foot = 'hard'; c.on = false; } return L;
  }

  // ---- Digging
  /** Kevin's paws are at work, for `dt`. `power`: how high it flies */
  scrape(dt, yaw, power, more) {
    const G = this.game, P = G.particles, A = G.audio, y = this.level.heightAt(TOP.x, TOP.z), s = Math.sin(yaw), c = Math.cos(yaw); if (more) this.pit.set(Math.min(1, this.pit.dig + dt * more), 0); this.grains.bout(true, yaw, power);
    if (Math.random() < dt * 16) P.emit({ x: TOP.x - s * 0.5, y: y + 0.25, z: TOP.z - c * 0.5, vx: -s * 0.9 + rnd(-0.3, 0.3), vy: rnd(0.6, 1.9), vz: -c * 0.9 + rnd(-0.3, 0.3), drag: 1.3, life: rnd(0.9, 1.9), size: 0.32, grow: 0.8, r: 0.92, gr: 0.85, b: 0.72, a: 0.22 });
    if ((this.claw = (this.claw || 0) - dt) < 0) { this.claw = rnd(0.10, 0.15); A.from(this.spot, () => A.hiss({ f0: rnd(700, 1200), f1: 480, t: 0.1, g: 0.11 * this.#near(34), q: 1 })); }
  }
  knock(g = 1) { const A = this.game.audio; A.from(this.spot, () => knock(A, g * this.#near(26))); }
  /** 1 close by, 0 so far away that nobody hears it */
  #near(far) { const p = this.cat.pos; return 1 - smooth(3, far, Math.hypot(p.x - AT.x, p.z - AT.z)) * 0.92; }
  /** And now all of it goes. From here on it is saved. */
  slide() { if (this.t >= 0 || this.open) return; const G = this.game, A = G.audio; this.t = 0; G.note('dug'); for (const c of this.cols) c.on = true; A.from(this.spot, () => rush(A, SLIDE * 0.95)); this.pit.set(1, 0.001); }
  #slides(dt) {
    const t = (this.t += dt), G = this.game, u = clamp(t / SLIDE), R = G.rig, k = this.#near(30); G.audio.hark(0.12); this.odd = !this.odd; if (this.pit.open < 1 && (this.odd || u >= 1 || G.settings.quality !== 'low')) this.pit.set(1, Math.max(this.pit.open, u >= 1 ? 1 : 0.06 * smooth(0, 0.05, u) + 0.94 * (1 - (1 - clamp((u - 0.05) / 0.95)) ** 1.45)));
    const run = smooth(0.05, 0.5, t) * (1 - smooth(SLIDE - 1.6, SLIDE + 1.4, t)), g = this.grains.u; look.uFlow.value = run; g.uSlide.value = smooth(0.2, 1, t) * (1 - smooth(SLIDE - 1, SLIDE + 3.5, t)); g.uPour.value = smooth(0.9, 2.2, t) * (1 - smooth(5, SLIDE + 6, t)); lit.uCling.value = 1 - smooth(1.6, SLIDE + 3, t); if (t < 2.6 && k > 0.3) R.shake = Math.max(R.shake, 0.34 * k * (1 - smooth(0.8, 2.6, t)));
    // Dust over all of it
    if (Math.random() < dt * 15 * run) { const a = rnd(0, 6.28), r = rnd(0.4, 3.4) * (0.4 + 0.6 * u), x = AT.x + Math.cos(a) * r, z = AT.z + Math.sin(a) * r; G.particles.emit({ x, y: this.level.heightAt(x, z) + 0.12, z, vx: -Math.cos(a) * 0.5 + rnd(-0.2, 0.2), vy: rnd(0.15, 0.7), vz: -Math.sin(a) * 0.5 + rnd(-0.2, 0.2), drag: 0.9, life: rnd(1.4, 2.8), size: 0.4, grow: 0.75, r: 0.93, gr: 0.865, b: 0.745, a: 0.10 }); }
    if (t > SLIDE + 7) { this.t = -1; g.uPour.value = g.uSlide.value = look.uFlow.value = 0; }
  }

  // ---- The stone
  /** What she can reach with a paw from the ground */
  target(p) {
    if (!this.open || this.song >= 0 || this.sliding || p.surface && this.cols.includes(p.surface)) return null; let best = null, d = 1.3; for (const i of LOW) { const q = this.faces[i - 1], l = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (l < d && Math.abs(q.y - p.pos.y) < 0.95) { d = l; best = i; } } if (!best) return null; const q = this.faces[best - 1];
    return { pos: q, label: 'Touch the stone', range: 1.5, act: () => { p.model.startSwat(); this.aim = { q, t: 0.35 }; this.touch(best, 0.16); } };
  }
  touch(i, delay = 0) {
    const G = this.game, A = G.audio; if (this.song >= 0) return; if (this.left[i] < STAY - 1.2) { A.from(this.faces[i - 1], () => note(A, i, 1, delay)); if (this.glow[i] < 0.3) this.#motes(this.faces[i - 1], 5); } this.left[i] = STAY;
    if (!G.noted('dugring') || SIGNS.every((k) => this.left[k] > 0)) { this.song = 0; this.first = !G.noted('dugring'); this.from = i; this.sunny = this.level.sun.intensity; this.order = SIGNS.filter((k) => k !== i && !(this.left[k] > 0)).sort((a, b) => Math.abs(a - i) - Math.abs(b - i)); this.next = 0; }
  }
  #motes(q, n) { for (let j = 0; j < n; j++) this.game.particles.emit({ x: q.x + rnd(-0.12, 0.12), y: q.y + rnd(-0.1, 0.1), z: q.z + rnd(-0.12, 0.12), vy: -0.1, g: -1.4, life: rnd(0.4, 0.9), size: rnd(0.012, 0.022), r: 0.9, gr: 0.84, b: 0.72, a: 0.9 }); }
  /** Everything it has left, and then it breaks off. */
  #sings(dt) {
    const t = (this.song += dt), G = this.game, L = this.level, A = G.audio, g = this.grains.u, on = t < SONG, e = t - SONG; A.hark(0); while (on && this.next < this.order.length && t > 1.1 + this.next * 0.42) { const i = this.order[this.next++]; this.left[i] = STAY; A.from(this.faces[i - 1], () => note(A, i, 0.75)); }
    const up = on ? smooth(0.5, 5.2, t) : 0; this.hum.set(up * (0.5 + 0.5 * this.#near(40))); g.uHum.value = on ? smooth(1.4, 4.2, t) : 0; look.uShake.value = g.uHum.value * 0.5; look.uSing.value = Math.max(look.uSing.value, smooth(2.2, 5.6, t)); g.uRise.value = smooth(3.2, 6.4, t);
    lit.uAll.value = on ? smooth(3.6, 5.6, t) * (0.9 + 0.1 * Math.sin(t * 27)) : damp(lit.uAll.value, 0, 9, dt); g.uTeal.value = lit.uAll.value; look.uGlow.value = lit.uAll.value * 1.5 + (on ? smooth(1, 3.5, t) * 0.25 : 0);
    // The light goes, as if a cloud had come in front of the sun
    const dim = smooth(2.6, 6, t) * (1 - smooth(0.4, 3.4, e)) * 0.56; L.sun.intensity = this.sunny * (1 - dim); g.uSunny.value = 1 - dim * 0.72; if (on && up > 0.6 && this.#near(20) > 0.4) G.rig.shake = Math.max(G.rig.shake, 0.05 * up);
    const D = L.portal; if (D?.isOpen && t > 5.6 && on) D.amount = damp(D.amount, 1.75, 3, dt); // sixteen meters away there is another one
    if (!on && g.uDrop.value < 0) { g.uDrop.value = 0; this.left.fill(0); this.hum.stop(); A.tone({ f: 58, f1: 31, t: 0.9, g: 0.42 }); L.later(0.42, () => A.from(this.spot, () => patter(A))); } if (!on) { g.uDrop.value = e; this.quiet = 1; }
    if (this.first && e > 2.1) { this.first = false; G.note('dugring'); G.treat(15, 'A ring of stone in the sand', tmp.set(AT.x, AT.y + 1.2, AT.z).clone()); }
    if (e > 4.4) { L.sun.intensity = this.sunny; this.song = -1; g.uDrop.value = -1; g.uRise.value = g.uHum.value = 0; lit.uAll.value = look.uGlow.value = 0; this.rest = 1.5; }
  }

  update(dt) {
    const G = this.game, p = this.cat, d = Math.hypot(p.pos.x - AT.x, p.pos.z - AT.z); if (d > 90 && this.t < 0 && this.song < 0) return; look.uDigT.value = (look.uDigT.value + dt) % 600; if (this.t >= 0) this.#slides(dt); if (this.song >= 0) this.#sings(dt); this.grains.update(dt, G.camera, G.renderer.domElement.height); if (!this.open) return;
    // Fresh sand dries
    if (this.t < 0) look.uDamp.value = damp(look.uDamp.value, 0.4, 0.008, dt); if (this.song < 0) look.uSing.value = damp(look.uSing.value, G.noted('dugring') ? 0.4 : 0, 0.05, dt);
    if (this.aim) { this.aim.t -= dt; if (this.aim.t < 0 || p.host) this.aim = null; else p.yaw = dampAngle(p.yaw, Math.atan2(this.aim.q.x - p.pos.x, this.aim.q.z - p.pos.z), 14, dt); }
    // On top of the ring the sign under her paws answers
    if ((this.rest -= dt) < 0 && !this.sliding && p.grounded && p.surface && this.cols.includes(p.surface)) { let i = 0; if (p.surface === this.cols[this.cols.length - 1]) i = RING.fallen; else { const u = across(p.pos.x, p.pos.z), a = (Math.acos(clamp(u / RING.ro, -1, 1)) * 180) / Math.PI, J = RING.joints; for (let k = 0; k < COUNT; k++) if (a >= J[k] && a < J[k + 1]) i = k; } if (i !== this.under && i > 0 && i < COUNT - 1) this.touch(i); this.under = i; } else if (p.grounded) this.under = -1;
    for (let i = 0; i < COUNT; i++) { this.left[i] = Math.max(0, this.left[i] - dt); const want = this.left[i] > 0 ? 0.75 * smooth(0, 2.5, this.left[i]) + 0.25 : 0; this.glow[i] = damp(this.glow[i], want, want > this.glow[i] ? 5 : this.quiet ? 6 : 1.5, dt); lit.uLit.value[i] = this.glow[i] < 0.004 ? 0 : this.glow[i]; } if (this.song < 0) this.quiet = 0;
  }
}
/** Only fetched for somebody who has Kevin, or who has been here with him. */
export async function dugToys(level) { const d = new Dug(level); d.stone = await makeStone(level); return [d]; }
