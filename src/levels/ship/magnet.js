import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';

// While the engines rest, Lint is the only one on board who stays on the floor: it has magnets in its tracks. She can put her front paws on its back and hold on. Then it goes where she wants to go, and the rest of her floats along behind and above it like a flag.
// She lets go with the same keys as anywhere else and floats on. When the weight comes back while she holds on, she comes down on her paws behind it.

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), RIGHT = new V(1, 0, 0), a = new V(), b = new V(), paw = new V(), q1 = new Q(), q2 = new Q(), PI = Math.PI;
/** The place for her paws, from the bone of its body. How much room she needs round her middle, how fast it goes with her, and how far behind it she lands */
const HOLD = [0, 0.118, -0.05], R = 0.22, FAST = [1.5, 2.3], BEHIND = 0.56, HIGH = 0.3;

export class Magnet extends Toy {
  constructor(level) { super(level, 'magnet'); this.exit = 'Let go'; this.holds = true; /* she stays with it when the engines start or stop, see drift.js */ this.feet = new V(0, 0, 0.3); this.p0 = new V(); this.q0 = new Q(); this.Q = new Q(); this.at = new V(); }
  get bot() { return this.game.robot; }
  /** Where her paws are to be, in the world */
  #grip(out) { return this.bot.body.b.body.localToWorld(out.set(...HOLD)); }
  /** The middle of her, when she trails behind it along `yaw`, `up` radians above the floor, LONG from her paws. Further back are her hips and her hind paws */
  #body(yaw, up, out, LONG = 0.36) { this.#grip(out); return out.set(out.x - Math.sin(yaw) * Math.cos(up) * LONG, out.y + 0.05 + Math.sin(up) * LONG, out.z - Math.cos(yaw) * Math.cos(up) * LONG); }
  #free(c, r) { let deep = 0; this.level.physics.touch(c.x, c.y, c.z, r, (x, y, z, d) => { deep = Math.max(deep, r - d); }); return deep < 0.03; }
  /** How steep she can hang there, best as steep as `want`, or null if there is no room for her: not for her head over it, or not for the rest of her */
  #fits(yaw, want) { const L = this.bot, s = Math.sin(yaw), c = Math.cos(yaw); this.#grip(b); b.set(b.x + s * 0.13, b.y + 0.18, b.z + c * 0.13); if (!this.#free(b, 0.09)) return null; const near = this.up; return [want, near, 0.45, 0.2, 0.9, 1.25].find((k) => this.#free(this.#body(yaw, k, b), R) && this.#free(this.#body(yaw, k, b, 0.6), 0.14) && this.#free(this.#body(yaw, k, b, 0.8), 0.06)) ?? null; }
  target(p) {
    const D = this.level.drift, L = this.bot; if (!L?.on || !L.group.visible || p.host !== D.paddler || D.phase !== 'drift' || D.left < 3 || !L.job?.floats) return null; a.copy(L.group.position).y += 0.17; const d = Math.hypot(a.x - p.pos.x, a.y - p.pos.y - HIGH, a.z - p.pos.z); return d < 1.35 ? { pos: a.clone(), label: 'Hold on to Lint', range: 1.7, weight: 0.3, act: () => this.#takes(p) } : null;
  }
  #takes(p) {
    const D = this.level.drift, L = this.bot, U = D.paddler; this.p0.copy(U.c); this.q0.copy(U.Q); this.t = 0; this.v = 0; this.up = 0.75; this.yaw = L.yaw; this.down = null; this.no = -9; this.up1 = null; p.release(); p.attach(this); p.model.paddle = 0; const how = (this.how = { speed: 0, look: new V(), mood: {} });
    L.send(() => (this.cat.host === this ? how : null)); L.job.floats = true; L.say('hello', 0.7); this.game.audio.tone({ f: 210, f1: 150, t: 0.06, g: 0.06, type: 'triangle', a: 0.002 });
  }
  control(dt, p, input, mv) {
    const D = this.level.drift, L = this.bot, how = this.how; this.t += dt; if (!L.on || !L.group.visible) return this.#off(p); const g = D.phase === 'back' ? D.weight : D.phase === 'drift' ? 0 : 1, t = this.t; p.hostSpeed = p.speed = 0; p.vel.set(0, 0, 0); this.stands = false;
    if (t > 0.6 && g < 0.2 && (input.hit('jump') || input.hit('act'))) return this.#off(p);
    // Where she wants to go, seen from the camera. It turns first, as tracks do, and then drives
    const go = t > 0.5 && g < 0.15 ? mv.mag : 0; let turn = 0; if (go > 0.1) { const e = wrapAngle(Math.atan2(mv.x, mv.z) - L.yaw), y0 = L.yaw; L.yaw = dampAngle(L.yaw, L.yaw + clamp(e, -1.2, 1.2), 4.5, dt); turn = wrapAngle(L.yaw - y0); this.v = damp(this.v, (input.is('sprint') ? FAST[1] : FAST[0]) * go * smooth(1.3, 0.4, Math.abs(e)), 3.5, dt); } else this.v = damp(this.v, 0, 5, dt);
    const lag = this.yaw, want = 0.2 + 0.62 * smooth(1.6, 0, this.v) + 0.07 * Math.sin(t * 0.9), P = L.pos, x = P.x, y = P.y, z = P.z, was = this.up1 ?? null; let up = null;
    if (this.v > 0.02) { a.set(x + Math.sin(L.yaw), y, z + Math.cos(L.yaw)); const yaw = L.yaw, ok = L.walk(a, this.v, dt); L.yaw = yaw; if (!ok) this.v *= Math.exp(-8 * dt); }
    // Behind it and above it, as flat as she has to be. Where there's no room for her, such as under a table, Lint doesn't go: it is careful
    L.group.position.x += P.x - x; L.group.position.z += P.z - z; L.group.updateMatrixWorld(true); this.yaw = dampAngle(lag, L.yaw, 5, dt); up = this.#fits(this.yaw, want); if (up === null) { /* no room to swing round: Lint turns below her, and she stays as she is */ const y1 = this.yaw; this.yaw = lag; up = this.#fits(lag, want); if (up === null && was === null) this.yaw = y1; } if (up === null && was !== null) { L.group.position.x -= P.x - x; L.group.position.z -= P.z - z; L.group.updateMatrixWorld(true); P.set(x, y, z); this.v = 0; up = was; if (t - (this.no || -9) > 2.5) { this.no = t; L.say('no', 0.6); } } else this.up1 = up; up ??= 1.25; this.up = damp(this.up, up, up === want ? 3 : 9, dt);
    how.speed = this.v; how.look.set(L.pos.x + Math.sin(L.yaw) * 2, L.pos.y + 0.3, L.pos.z + Math.cos(L.yaw) * 2); if (t < 1.6 || (this.v < 0.1 && Math.sin(t * 0.7) > 0.4)) how.look.set(p.pos.x, p.pos.y + 0.4, p.pos.z); how.mood = { high: -0.015, cap: 0.95, wide: 1, fx: -0.06 };
    // The weight comes back: her hind end sinks, and she puts her paws on the floor behind it
    if (g > 0 && !this.down) this.down = this.#floor(); const k = smooth(0.05, 0.75, g); if (this.down) this.up *= 1 - k; this.k = k; this.#body(this.yaw, this.up, b); p.pos.copy(b).y -= HIGH; if (this.down) p.pos.lerp(this.down, k); p.yaw = dampAngle(p.yaw, this.down ? to(this.down, L.pos) : this.yaw, 12, dt); p.pose = k > 0.35 ? 'stand' : 'pounce'; this.stands = k > 0.9;
    const H = p.model.lookT; H.yaw = clamp(turn * 12, -0.6, 0.6); H.pitch = -0.5 * (1 - k); if (g >= 1) { p.pos.copy(this.down); p.pose = 'stand'; return this.#ends(p); } return true;
  }
  /** Behind it, or beside it: a place on the floor with room for her */
  #floor() { const L = this.bot, ph = this.level.physics; for (const d of [BEHIND, 0.7]) for (const w of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) { const y = this.yaw + PI + w; b.set(L.pos.x + Math.sin(y) * d, L.pos.y, L.pos.z + Math.cos(y) * d); const f = ph.ground(b.x, b.z, L.pos.y + 0.3).y; if (Math.abs(f - L.pos.y) < 0.12 && !ph.solid(b.x, f + 0.25, b.z, 0.16) && !ph.resolve(paw.set(b.x, f, b.z), 0.2, 0.4, 0.2)) return b.clone().setY(f); } return b.copy(L.pos).clone(); }
  #ends(p) { const m = p.model.group; m.rotation.set(0, p.yaw, 0); p.release(0, 0, 0); p.pos.y += 0.005; return true; }
  /** She lets go and floats on from there */
  #off(p) { const D = this.level.drift, q = this.Q.clone(), v = this.v || 0, y = this.yaw; if (!D.floating || D.weight > 0.5) return this.#ends(p); D.paddler.begin(p); const U = D.paddler; U.Q.copy(q); U.aim.copy(q); U.was.copy(q); U.v.set(Math.sin(y) * v * 0.7, 0.35, Math.cos(y) * v * 0.7); this.game.audio.jump(); return true; }
  released(p) { p.hostSpeed = 0; this.stands = false; const L = this.bot; if (L?.on) L.say('yes', 0.5); }

  /** After the player has put her where she is: turns her so that her front paws lie on its back */
  update(dt) {
    const p = this.cat; if (p.host !== this) return; const m = p.model, o = m.group, B = m.bones, k = this.k || 0; if (!B?.fFootL) return; o.updateMatrixWorld(true); q1.copy(o.quaternion).invert(); a.setFromMatrixPosition(B.fFootL.matrixWorld).add(b.setFromMatrixPosition(B.fFootR.matrixWorld)).multiplyScalar(0.5).sub(o.position).applyQuaternion(q1); this.feet.lerp(a, dt ? 1 - Math.exp(-14 * dt) : 1); // her paws, in her own measures
    q1.setFromAxisAngle(UP, p.yaw); q2.setFromAxisAngle(RIGHT, this.up); this.Q.copy(q1).multiply(q2); this.#grip(a).y += 0.012; a.sub(b.copy(this.feet).applyQuaternion(this.Q)); if (k > 0) a.lerp(p.pos, k);
    const u = smooth(0, 0.6, this.t); if (u < 1) { q2.copy(this.q0).slerp(this.Q, u); b.set(0, HIGH, 0).applyQuaternion(this.q0); b.set(this.p0.x - b.x, this.p0.y - b.y, this.p0.z - b.z).lerp(a, u); o.quaternion.copy(q2); o.position.copy(b); } else { o.quaternion.copy(this.Q); o.position.copy(a); }
  }
}
const to = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
