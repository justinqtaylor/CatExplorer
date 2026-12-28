// What all the finds in the old rooms have in common, and two small helpers for making them.
import * as THREE from 'three';
import { clamp, dampAngle, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';

const V = THREE.Vector3, PI = Math.PI;
export const own = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o }), mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
export const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); f(g, w, h); return g; };
/** A picture of heights, 0 to 1, as the two maps that a material needs: how the surface leans, and where it is dark because it is deep. `see`: how much of it shows at a place */
export function relief(g, w, h, strong, see) {
  const s = g.getImageData(0, 0, w, h).data, at = (x, y) => s[(clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)) * 4] / 255, n = new Uint8Array(w * h * 4), c = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((h - 1 - y) * w + x) * 4, a = (at(x - 1, y) - at(x + 1, y)) * strong, b = (at(x, y + 1) - at(x, y - 1)) * strong, l = Math.hypot(a, b, 1), [k, q] = see(at(x, y), x / w, y / h); n[o] = ((a / l) * 0.5 + 0.5) * 255; n[o + 1] = ((b / l) * 0.5 + 0.5) * 255; n[o + 2] = ((1 / l) * 0.5 + 0.5) * 255; n[o + 3] = 255; c[o] = c[o + 1] = c[o + 2] = k * 255; c[o + 3] = q * 255; }
  return [n, c].map((d) => { const t = new THREE.DataTexture(d, w, h); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; });
}

/** Somebody or something that holds still while she looks. All places are in the frame of the hut. at: where it is. stand: where she sits meanwhile, and `way`, what she looks at. view: [where the camera is, what it looks at, how wide]. ask, again: the prompt before and after. said: the word at the points, line: what there is to know about it */
export class Thing extends Toy {
  constructor(T, o) { super(T.level, 'tomb'); this.T = T; Object.assign(this, { pose: 'sit', reach: 1.1, points: 2 }, o); this.pos = T.to(...o.at); this.s = -1; this.g = new THREE.Group(); T.things.add(this.g); this.make(this.g); }
  get got() { return this.game.noted('tomb_' + this.key); }
  /** Can it be used from where she is? */
  get here() { return this.T.below; }
  target(p) { if (this.s >= 0 || !this.here || p.pos.distanceTo(this.pos) > this.reach || (this.shy && !this.got)) return null; return { pos: this.pos, label: this.got ? this.again : this.ask, range: 1, weight: this.weight ?? -0.3, act: () => this.touch(p) }; }
  markers() { return this.here && !(this.shy && !this.got) ? [{ pos: this.pos, label: this.got ? this.name : 'Something down here' }] : []; }
  exit = 'Get up';
  get stands() { return this.pose !== 'loaf' && this.pose !== 'sleep'; }
  touch(p) { this.frame(this.view_); this.from = p.pos.clone(); this.seat = this.T.to(...this.stand); this.turn = this.T.to(...(this.way || this.at), new V()); this.t = 0; this.s = -1; p.attach(this); this.game.hud.hush(); if (Math.abs(this.seat.y - p.pos.y) > 0.12) this.game.audio.jump(); }
  /** A view that has been chosen by hand, from the place of the camera and what it looks at */
  frame([a, b, fov]) { const at = this.T.to(...a, new V()), to = this.T.to(...b, new V()), d = at.clone().sub(to), l = d.length(); this.view = { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y / l), dist: l, dip: 0.12, look: to, fov }; }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, this.slow || 0.45, t), up = this.seat.y - this.from.y; p.pos.lerpVectors(this.from, this.seat, u); if (Math.abs(up) > 0.12) p.pos.y += Math.sin(u * PI) * 0.2; p.hostSpeed = u < 1 ? 1.2 : 0; p.yaw = dampAngle(p.yaw, this.face ?? Math.atan2(this.turn.x - this.seat.x, this.turn.z - this.seat.z), 9, dt); p.pose = u < 1 ? 'walk' : t < 0.7 ? 'stand' : this.pose; if (this.pose !== 'sleep' && this.pose !== 'loaf') (p.gaze ||= new V()).copy(this.pos); else p.gaze = null;
    if ((t > 0.75 && was <= 0.75) || (t > 2.4 && this.s < 0 && input.hit('act'))) { this.s = 0; this.start?.(p); } if (t > 1.6) this.game.hud.prompt(this.s < 0 && !this.quiet ? this.again : null); this.during?.(dt, p);
    return !(t > 0.9 && !this.held && (input.hit('jump') || mv.mag > 0.4) && (p.vel.set(0, 0, 0), true));
  }
  released(p) { p.gaze = null; p.hostSpeed = 0; p.model.press = p.model.palm = null; p.model.purr = 0; this.game.rig.pitch = Math.min(this.game.rig.pitch, 0.5); }
  /** She has found it: points and a note the first time, and what there is to say about it */
  known(line = this.line) { const G = this.game; if (line) G.hud.hint(line, 7); if (this.got) return; G.note('tomb_' + this.key); this.earn(this.points, this.said, this.pos); this.glint(); this.T.moved(); }
  /** A few small sparks. The usual ones are made for the square and would fill the picture here */
  glint() { const E = this.game.particles, r = () => Math.random() - 0.5, p = this.pos; E.points.layers.enable(7); for (let i = 0; i < 12; i++) E.emit({ x: p.x + r() * 0.16, y: p.y + r() * 0.08, z: p.z + r() * 0.16, vx: r() * 0.22, vy: 0.05 + Math.random() * 0.2, vz: r() * 0.22, g: -0.06, drag: 1.2, life: 0.7 + Math.random() * 0.8, size: 0.014 + Math.random() * 0.018, r: 2.2, gr: 1.5, b: 0.7, shape: 2, spin: r() * 4 }); }
  update(dt) { if (this.s >= 0) this.s += dt; if (this.T.things.visible || this.always) this.play(dt, this.s); }
  /** true once, when the scene goes past t */
  on(t, dt) { return this.s >= t && this.s - dt < t; }
  make() {} play() {}
}
