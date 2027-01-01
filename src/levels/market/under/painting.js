import * as THREE from 'three';
import { clamp, damp, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { CELL, CX, ROOMS, YA } from './plan.js';
import { FIELDS, paint } from './pigment.js';
import { Thing } from './thing.js';

// Old paintings in the old rooms. On four places of the walls some plaster has stayed, and nobody can see any more what is on it, except in the light of the orb (entities/orb.js), and only where it comes close.
// When it has shown her one of them it stays there, and she can wipe the dust off with a paw. From then on that painting can be seen a little by the light of the lamps, too. Each one gives one point, once; the notes are sp_ and the name.
// How the plaster and the colors are drawn on the stones stands in tomb.js (`painted`), what is on them in pigment.js.

const V = THREE.Vector3, tmp = new V(), { hall: H, cell: C } = ROOMS;
/** For each wall: a place on it from the way along and the height, and where its front is. As one looks at it, `s` says whether z or x grows to the right */
const WALLS = { L: { s: -1, at: (a, y, d) => [H.x0 + d, y, a] }, R: { s: 1, at: (a, y, d) => [H.x1 - d, y, a] }, B: { s: 1, at: (a, y, d) => [a, y, H.z0 + d] }, E: { s: 1, at: (a, y, d) => [C.x1 - d, y, a] } };
/** How often she has to wipe */
const WIPES = 3;

class Fresco extends Thing {
  constructor(T, i, o) {
    const f = FIELDS[o.key], W = WALLS[f.wall], at = (u, v, d) => W.at(f.from + W.s * u * f.w, YA + f.y + v * f.h, d); super(T, { pose: 'sit', reach: 1.5, ask: 'Wipe off the dust', again: 'Look at the painting', at: at(0.5, 0.5, 0.02), stand: [...at(o.sit ?? 0.5, 0, o.off ?? 0.42)].map((v, k) => (k === 1 ? YA : v)), ...o });
    this.i = i; this.on_ = at; this.high = f.h; this.lead = new V(); this.dust = this.got ? 1 : 0; this.n = 0; this.lit = 0; this.age = 0; T.mat.uniforms.uPicS.value[i].set(f.w, f.h, this.dust, 0); T.mat.uniforms.uPicM.value[i].copy(this.#lay(f, W)); this.quiet = true;
  }
  /** Keeps the orb on while she looks at it, see #out in entities/orb.js */
  orb = true;
  /** From the world to the field: along it from the left, up from its lower edge, and out of the wall, all in meters */
  #lay(f, W) { const [x, y, z] = W.at(f.from, YA + f.y, 0), side = f.wall === 'B', M = new THREE.Matrix4().set(...(side ? [1, 0, 0, -x] : [0, 0, W.s, -z * W.s]), 0, 1, 0, -y, ...(side ? [0, 0, 1, -z] : [-W.s, 0, 0, x * W.s]), 0, 0, 0, 1); this.T.group.updateMatrixWorld(true); return M.multiply(this.T.group.matrixWorld.clone().invert()); }
  get got() { return this.game.noted('sp_' + this.key); }
  target(p) { return this.got || this.seen ? super.target(p) : null; }
  markers() { return []; }
  /** Does the orb shine, and how far is it from the middle of the painting? */
  get far() { const o = this.game.orb; return o?.on && o.k > 0.6 ? o.pos.distanceTo(this.pos) : 9; }

  update(dt) {
    const T = this.T, G = this.game, p = this.cat, o = G.orb, mine = p.host === this; this.age += dt; this.weight = this.got ? 0.4 : -1.6; /* what the light has just shown her goes before everything else nearby */ if (this.s >= 0 && !mine) this.s = -1; if (!T.below) { this.seen = false; this.lit = 0; this.#free(); return; } const d = p.pos.distanceTo(this.pos), far = this.far;
    if (!this.got) { this.lit = far < 0.8 && d < 1.7 ? this.lit + dt : Math.max(0, this.lit - dt * 0.15); if (this.lit > 0.35) this.seen = true; if (this.seen && !mine && (d > 2.3 || far === 9)) { this.seen = false; this.lit = 0; } }
    // The orb stops at it, and moves slowly from one side to the other
    const stay = mine || (this.seen && !this.got && !p.host && p.speed < 1.2 && d < 1.7); if (!stay || far === 9) this.#free(); else if (!o.now) { o.now = this.hold = { who: 'wall', ok: () => p.host === this || (this.seen && T.below), end: () => { this.hold = null; } }; o.lead = this.lead; this.lead.copy(o.pos); }
    if (this.hold) { const k = this.n && !this.got ? clamp((this.n - 0.5) / WIPES) : 0.5 + 0.33 * Math.sin(this.age * 0.75); const hi = this.got && mine; /* clean: from now on it only gives light */ T.to(...this.on_(hi ? 0.5 + 0.2 * Math.sin(this.age * 0.4) : k, (hi ? 1 + 0.12 / this.high : 0.56) + (hi ? 0.04 : 0.2) * Math.sin(this.age * 1.15), hi ? 0.36 : 0.3), tmp); this.lead.lerp(tmp, 1 - Math.exp(-3 * dt)); o.rate = 5; }
    const S = T.mat.uniforms.uPicS.value[this.i], want = this.got ? 1 : this.n / WIPES; this.dust = damp(this.dust, want, 3.4, dt); S.z = this.dust;
  }
  #free() { if (this.hold && this.game.orb?.now === this.hold) this.game.orb.stop(); this.hold = null; }

  start(p) { this.s = -1; if (this.got) this.#say(); }
  during(dt, p) {
    this.rest = (this.rest || 0) - dt; if (this.got) return; const hud = this.game.hud, dark = this.far === 9;
    if (this.n >= WIPES) { if (this.rest < 0) { this.game.note('sp_' + this.key); this.game.treat(1, 'Old painting', this.pos); this.glint(); this.#say(); p.happy = Math.max(p.happy, 1.5); } return; }
    if (this.t < 0.9 || dark) return; hud.prompt(this.ask); if (this.rest > 0 || !this.game.input.hit('act')) return;
    this.n++; this.rest = this.n >= WIPES ? 1.3 : 0.45; p.model.press = 0.36 + 0.06 * (this.n % 2); p.model.swatSide = this.n % 2 ? 1 : -1; p.swat(); this.game.audio.hiss({ f0: 1100, f1: 480, t: 0.34, g: 0.09, q: 0.8, wet: 0.5 }); this.#fall();
  }
  /** Dust comes off and sinks to the floor along the wall */
  #fall() { const E = this.game.particles, r = () => Math.random() - 0.5; for (let i = 0; i < 26; i++) { const q = this.T.to(...this.on_((this.n - 1 + Math.random()) / WIPES, Math.random() * 0.9, 0.03 + Math.random() * 0.05), tmp); E.emit({ x: q.x, y: q.y, z: q.z, vx: r() * 0.12, vy: -0.05 - Math.random() * 0.12, vz: r() * 0.12, g: 0.25, drag: 1.6, life: 0.9 + Math.random() * 1.1, size: 0.008 + Math.random() * 0.016, grow: 0.012, r: 0.2, gr: 0.145, b: 0.09, a: 0.4 }); } }
  #say() { if (this.line) this.game.hud.hint(this.line, 6); }
  released(p) { super.released(p); this.s = -1; if (!this.got) this.n = Math.min(this.n, WIPES - 1); }
}

export default class Paintings extends Toy {
  constructor(level) {
    super(level, 'paintings'); const T = (this.T = level.tomb), U = T.mat?.uniforms; this.list = []; if (!U?.uPic) return; const t = (this.pic = new THREE.CanvasTexture(paint(level.photo ? 2048 : 1024))); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; U.uPic.value = t; const mid = (f) => f.from + (WALLS[f.wall].s * f.w) / 2;
    const F = FIELDS, a = (k) => mid(F[k]); this.list = [
      { key: 'vine', sit: -0.02, off: 0.42, line: 'A vine with grapes. The paint is very old, and it still sticks to the wall.', view_: [[CX + 0.36, YA + 0.96, H.z0 + 1.42], [a('vine') - 0.06, YA + 0.5, H.z0], 47] },
      { key: 'partridge', sit: -0.14, off: 0.38, line: 'A partridge that is after the grapes.', view_: [[H.x0 + 1.26, YA + 0.84, a('partridge') - 0.1], [H.x0, YA + 0.43, a('partridge') + 0.05], 44] },
      { key: 'peacock', off: 0.44, sit: 0.17, line: 'A peacock. Its tail is longer than the rest of it.', view_: [[H.x1 - 1.3, YA + 1.0, a('peacock') + 0.34], [H.x1, YA + 0.56, a('peacock') - 0.02], 48] },
      { key: 'cat', sit: -0.42, off: 0.36, view_: [[C.x1 - 1.22, YA + 0.68, a('cat') + 0.36], [C.x1, YA + 0.31, a('cat') - 0.07], 45] },
    ].map((o, i) => new Fresco(T, i, o));
  }
  update(dt) { const U = this.T.mat?.uniforms; if (!this.list.length) return; U.uPicOn.value = smooth(0, 1, (this.k = Math.min(1, (this.k || 0) + dt / 1.5))); for (const f of this.list) f.update(dt); }
  target(p) { let b = null, m = 9; for (const f of this.list) { const t = f.target(p), d = t ? p.pos.distanceTo(t.pos) : 9; if (d < m) { b = t; m = d; } } return b; }
}
