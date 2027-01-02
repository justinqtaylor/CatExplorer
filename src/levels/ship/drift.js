import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { deckAt, where } from './plan.js';

// When the engines rest. What holds everybody to the floor is their push, so every eight minutes nothing has any weight for a while, and sooner if somebody asks for it. It is announced ten seconds before, and it ends softly.

/** Seconds: until the first time, under way after that, from the chime until it begins, without weight, how long before its end one hears of it, and until all of it is back */
export const TIMES = { first: 110, way: 480, warn: 10, float: 75, soon: 6, back: 2.2, least: 40 };
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, UP = new V3(0, 1, 0), a = new V3(), b = new V3(), f = new V3(), u = new V3(), n = new V3(), was = new V3(), q = new Q4(), a4 = new Q4(), E = new THREE.Euler(), M = new THREE.Matrix4();

export class Drift {
  constructor(level) { this.level = level; this.phase = 'way'; this.t = 0; this.wait = TIMES.first; /* how much there is of it, from 0 to 1 */ this.weight = 1; this.amber = 0; this.count = 0; this.more = 0; /* seconds that this one pause is longer, see when.js */ this.paddler = new Paddler(this); this.on = { warn: [], drift: [], soon: [], back: [], way: [] }; }
  get floating() { return this.phase === 'drift' || this.phase === 'back'; }
  /** Seconds until the weight goes, or comes back */
  get left() { return { way: this.wait, warn: TIMES.warn, drift: TIMES.float + this.more, back: TIMES.back }[this.phase] - this.t; }
  /** Somebody has asked for it. Not twice in a row */
  get ready() { return this.phase === 'way' && this.t >= TIMES.least && !this.level.parting; }
  ask() { if (!this.ready) return false; this.#to('warn'); return true; }
  /** Somebody else has rung for it, however short a time ago the last one was (farewell.js) */
  ring() { if (this.phase === 'way') this.#to('warn'); }
  /** Nothing is waiting for the rest of it any more: the chime, and then the weight comes back (farewell.js) */
  ends() { if (this.phase === 'drift') this.t = Math.max(this.t, TIMES.float + this.more - TIMES.soon); }
  /** Nothing of the sort for a while: she is in the middle of something for which she needs the floor (page.js) */
  puts(secs) { if (this.phase === 'way') this.t = Math.min(this.t, this.wait - secs); }
  #to(phase) { this.phase = phase; this.t = 0; for (const k of this.on[phase]) k(); }
  update(dt) {
    const { game } = this.level, p = game.player, play = game.state === 'play'; if (play) {
      // Nobody is torn out of a conversation or a seat: it waits until she is on her own feet again. Where she is held anyway (`holds`), such as in a box, it does not matter
      const busy = p.host && p.host !== this.paddler && !p.host.holds; if (this.phase !== 'way' || !(busy || this.level.still || this.level.parting) || this.t < this.wait - 1) this.t += dt;
      if (this.phase === 'drift' && this.left < TIMES.soon !== !!this.near) { this.near = !this.near; if (this.near) for (const k of this.on.soon) k(); }
      if (this.left <= 0) { if (this.phase === 'way') this.#to('warn'); else if (this.phase === 'warn') { this.count++; this.#to('drift'); if (!p.host?.holds) this.paddler.begin(p); } else if (this.phase === 'drift') this.#to('back'); else { this.wait = TIMES.way; this.more = 0; this.#to('way'); this.paddler.end(p); } }
    }
    this.weight = this.phase === 'drift' ? 1 - smooth(0, 1.3, this.t) : this.phase === 'back' ? smooth(0, TIMES.back, this.t) : 1; this.amber = damp(this.amber, this.phase === 'way' ? 0 : 1, 2.2, dt); this.paddler.settle(dt, p); if (game.rig && play) this.paddler.sink(dt, game.rig);
  }
}

const R = 0.28, HIGH = 0.3, HEAD = 0.125, MOUTH = [0.185, 0.47]; // she is a ball of this size, this high above her paws, with a smaller one for her head. Her mouth: how far above the middle of the big one and in front of it, when she looks straight ahead

/**
 * How she gets about without weight. She pushes off with Space from whatever is near, the way the camera looks, glides until she touches something, and holds on to it. Space held down takes her up, and C down. The usual keys make her paddle: slow, but it brings her everywhere.
 * It takes over like a toy does (`control`, see player.js), and `settle` turns her afterwards, because the player only knows upright cats.
 */
class Paddler {
  constructor(drift) { this.drift = drift; this.level = drift.level; this.c = new V3(); this.v = new V3(); this.ok = new V3(); this.Q = new Q4(); this.was = new Q4(); this.skull = new V3(0, 0.3, 0.36); this.nose = new V3(0, ...MOUTH); this.aim = new Q4(); this.n = new V3(0, 1, 0); this.far = 1; this.on = false; this.t = 0; this.legs = 0; this.rest = 1; this.tip = new THREE.Vector2(); this.low = 0; this.exit = 'Push off'; }
  begin(p) {
    if (p.host) p.release(); const v = p.vel.clone(); this.c.copy(p.pos).y += HIGH; this.ok.copy(this.c); this.v.set(v.x * 0.6, clamp(v.y * 0.5, 0, 2) + 0.2, v.z * 0.6).clampLength(0, 3); this.Q.setFromAxisAngle(UP, p.yaw); this.aim.copy(this.Q); this.was.copy(this.Q); this.t = this.push = this.stroke = this.wish = 0; this.goal = this.out = null; this.on = true; p.hostSpeed = p.speed = 0; p.stalking = false; p.attach(this);
  }
  /** The way the camera looks. Level when it stands where it usually does, and steeper up and down than the camera itself can go */
  static look(rig, out, low) { const t = rig.pitch + low, at = -(rig.tilt ?? rig.pitch); /* and always somewhere in the picture or above it: under a ceiling the camera stands lower and looks up, and where she went to lay below the edge of the picture, so that W and S seemed to be the wrong way round */ const e = clamp((0.24 - t) * (t < 0.24 ? 2.3 : 1.24), Math.max(-1.35, at - 0.25), Math.min(1.35, at + 1.3)); return out.set(-Math.sin(rig.yaw) * Math.cos(e), Math.sin(e), -Math.cos(rig.yaw) * Math.cos(e)); }
  /** Right under a ceiling, on the counter under the cupboards or under a table there is no room for a camera above and behind her: it sinks until there is, and where she steers stays the same */
  sink(dt, rig) {
    const t = rig.pitch + this.low, F = rig.focus, ph = this.level.physics, p = this.level.cat.pos, low = p.y > deckAt(p.y).y + 0.6 && ph.ceiling(p.x, p.z, p.y + 0.3, 0.25) - p.y < 1; let to = 0; if (low || (this.on && this.level.drift.floating)) { let top = 0.9; for (let d = 0.5; d < 2.8; d += 0.3) top = Math.min(top, (ph.ceiling(F.x + Math.sin(rig.yaw) * d, F.z + Math.cos(rig.yaw) * d, F.y - 0.35) - 0.2 - F.y) / d); to = Math.max(0, t - Math.asin(Math.max(top, -0.3))); }
    const under = this.under = !low && !(this.on && this.level.drift.floating) && ph.ceiling(p.x, p.z, p.y + 0.3, 0.02) - p.y < 0.95; ph.sag = damp(ph.sag, under ? 0.17 : 0, 5, dt); if (under) to = t - this.#below(rig, t, dt); const v = this.level.cat.vel; if (under || ph.ceiling(p.x + v.x * 0.3, p.z + v.z * 0.3, p.y + 0.3, 0.02) - p.y < 0.95) rig.over = damp(rig.over || 0, 0, 9, dt); // and from above she does not dive under there with a jump
    this.low = damp(this.low, to, to > this.low || under ? 6 : 1.5, dt); if (Math.abs(this.low) < 1e-4) this.low = 0; rig.pitch = t - this.low;
  }
  /** Under a table: out under its edge, over a bench or under it, but never into one, and not into somebody who sits there. Looks a little to both sides as well, so that it knows early what is coming */
  #below(rig, t, dt) {
    const F = rig.focus, p = this.level.cat, H = f.set(p.pos.x + Math.sin(p.yaw) * 0.3, p.pos.y + 0.5, p.pos.z + Math.cos(p.yaw) * 0.3), ph = this.level.physics, at = (o, e, w, d, pad, all) => ph.solid(o.x + Math.sin(rig.yaw + w) * Math.cos(e) * d, o.y + Math.sin(e) * d, o.z + Math.cos(rig.yaw + w) * Math.cos(e) * d, pad, all), far = (o, e, w, pad, max, all) => { for (let d = 0.15; d < max; d += 0.1) if (at(o, e, w, d, pad, all)) return d - 0.1; return max; };
    let best = -9, to = 0; for (let i = 0; i <= 9; i++) { const e = -0.18 + i * 0.07; let d = 1.95; for (const w of [0, -0.3, 0.3]) { d = Math.min(far(F, e, w, 0.14, d), far(H, e, w, 0.02, d) + 0.4, d); while (d > 0.5 && at(F, e, w, d, 0.15, true)) d -= 0.1; } const s = d - (d - far(F, e, 0, 0.02, d, true)) * 0.25 - Math.abs(e - t) * 0.4 + (Math.abs(e - this.e) < 0.04 ? 0.12 : 0); if (s > best) { best = s; to = e; this.back = d; } }
    // The leg of a table right in front of her, and it stays there: then the view comes round to this side of it
    const on = far(F, to, 0, 0.05, this.back, true); this.hid = clamp((this.hid || 0) + (on < this.back - 0.05 ? dt : -2 * dt)); if (this.hid > 0.4 && on > 0.75) this.back = on - 0.05; rig.hides = 0; return (this.e = to);
  }

  /** Where her mouth is */
  mouth(out) { return out.copy(this.nose).applyQuaternion(this.Q).add(this.c); }
  /** Where her head really is, seen from the middle of her body: she looks about, stretches and curls up */
  #measure(p) { const h = p.model.bones?.head; if (!h) return; h.updateWorldMatrix(true, false); q.copy(this.Q).invert(); a.set(0, 0.035, 0.02).applyMatrix4(h.matrixWorld).sub(this.c).applyQuaternion(q); b.set(0, 0.002, 0.115).applyMatrix4(h.matrixWorld).sub(this.c).applyQuaternion(q); if (a.length() < 0.7) { this.skull.lerp(a, 0.4); this.nose.lerp(b, 0.4); } }
  control(dt, p, input) {
    const { level, drift, c, v } = this, ph = level.physics, G = level.game, rig = G.rig, m = input.move, g = drift.phase === 'back' ? drift.weight : 0; this.#measure(p); this.t += dt; this.push -= dt; this.stroke -= dt;
    // The nearest thing round her
    this.far = 1.1; ph.touch(c.x, c.y, c.z, 1.1, (x, y, z, d) => { if (d < this.far) { this.far = d; this.n.set(x, y, z); } }); const by = this.far < R + 0.24;
    Paddler.look(rig, f, this.low); a.copy(f).multiplyScalar(m.y); a.x += Math.cos(rig.yaw) * m.x; a.z -= Math.sin(rig.yaw) * m.x; if (input.is('stalk')) a.y -= 1; if (input.is('jump') && this.push < 0 && this.t > 0.6) a.y += 0.9; const want = Math.min(1, a.length()); if (want > 0.05) a.normalize(); this.wish = want > 0.05 || input.hit('act') || input.hit('jump') ? 2.5 : this.wish - dt; // for how long after a key she is still on her way of her own accord
    if (input.hit('jump') && g < 0.3) {
      b.copy(want > 0.05 ? a : by ? f : UP); if (by && this.push <= 0) { const out = b.dot(this.n); b.addScaledVector(this.n, out < 0.3 ? 0.55 - Math.min(0, out) : 0).normalize(); v.copy(b).multiplyScalar(input.is('sprint') ? 4.6 : 3.3); this.push = 0.5; this.legs = 0; G.audio.jump(); }
      else if (this.stroke <= 0) { const s = v.dot(b); v.addScaledVector(b, clamp(1.7 - s, 0, 0.8)); this.stroke = 0.6; this.legs = 1; G.audio.hiss?.({ f0: 500, f1: 900, t: 0.18, g: 0.03 }); }
    } input.asked = false;
    if (input.hit('act')) { const t = level.bestTarget(p); if (t) { t.act(); if (p.host !== this) return true; } else p.swat(); }
    // On her way to something she has reached for: her nose comes to it. Any key of the player's ends that
    const o = this.goal; if (o && ((o.t -= dt) < 0 || want > 0.05 || g > 0.2 || !o.on())) this.goal = null; if (this.goal) { if (!((o.next -= dt) > 0)) { o.next = 0.25; this.#reach(o); } b.copy(o.spot).sub(c); const l = b.length(); v.lerp(b.multiplyScalar(Math.min(l * 2.8, 1.6) / Math.max(l, 1e-3)), 1 - Math.exp(-6 * dt)); this.legs = damp(this.legs, 1, 5, dt); }
    // Paddling: slowly up to a walking pace, and what goes another way fades
    else if (want > 0.05 && g < 0.5) { const s = v.dot(a), top = (input.is('sprint') ? 1.5 : 1.05) * want; if (s < top) v.addScaledVector(a, Math.min(2 * dt, top - s)); b.copy(v).addScaledVector(a, -v.dot(a)); v.addScaledVector(b, -(1 - Math.exp(-1.1 * dt))); }
    else if (by && this.push < 0.1 && this.t > 2.5 && v.length() < 1.3) v.multiplyScalar(Math.exp(-3.4 * dt)); // her claws hold on
    else v.multiplyScalar(Math.exp(-(v.length() < 0.4 ? 0.3 : 0.07) * dt));
    this.legs = damp(this.legs, want > 0.05 ? 1 : this.stroke > 0 ? 0.8 : 0, want > 0.05 ? 5 : 2.2, dt); this.rest = damp(this.rest, by && v.length() < 0.35 && want < 0.05 && this.t > 1.5 ? 1 : 0, 4, dt);
    if (g > 0) { v.y = Math.max(v.y - 9 * g * dt, -5); v.x *= Math.exp(-1.2 * g * dt); v.z *= Math.exp(-1.2 * g * dt); }
    if (this.#go(dt, G) && g > 0.25) { this.#leave(p); return true; }
    this.#turn(dt, want, g); if (!this.out) this.#clear(); f.set(0, 0, 1).applyQuaternion(this.Q); if (Math.hypot(f.x, f.z) > 0.25) p.yaw = Math.atan2(f.x, f.z);
    // Her head stays level and looks where the camera looks, however the rest of her hangs there
    const L = p.model.lookT; if (!level.bestTarget(p)) { Paddler.look(rig, f, this.low).applyQuaternion(q.copy(this.Q).invert()); L.yaw = clamp(Math.atan2(f.x, f.z), -1, 1); L.pitch = clamp(-Math.atan2(f.y, Math.hypot(f.x, f.z)), -0.6, 0.6); if (f.z < -0.5) L.yaw *= smooth(-1, -0.5, f.z); }
    p.pos.copy(c).y -= HIGH; p.vel.set(0, 0, 0); p.speed = 0; p.model.paddle = this.legs; p.pose = this.push > 0.18 ? 'pounce' : this.rest > 0.55 ? 'stand' : 'float'; return true;
  }
  /** Where to go, and which way to look, so that her mouth comes to `o.at`: the nearest place where all of her fits */
  #reach(o) {
    const ph = this.level.physics; let best = 9; o.spot ||= new V3(); o.face ||= new V3(); for (let i = 0; i < 49; i++) {
      const e = [0, 0.4, -0.4][i % 3], w = Math.floor(i / 3) * (Math.PI / 8); if (i < 48) f.set(Math.sin(w) * Math.cos(e), Math.sin(e), Math.cos(w) * Math.cos(e)); else if (best < 9) break; else f.copy(o.at).sub(this.c).normalize(); u.copy(UP).addScaledVector(f, -f.y).normalize(); b.copy(o.at).addScaledVector(f, -MOUTH[1]).addScaledVector(u, -MOUTH[0]);
      let cost = b.distanceTo(this.c); if (i < 48) { if (cost >= best || !where(b.x, b.y, b.z)) continue; let bad = false; const no = () => { bad = true; }; ph.touch(b.x, b.y, b.z, R, no); if (!bad) { a.copy(b).addScaledVector(f, 0.36).addScaledVector(u, 0.3); ph.touch(a.x, a.y, a.z, HEAD, no); } if (!bad) { a.copy(b).add(this.c).multiplyScalar(0.5); ph.touch(a.x, a.y, a.z, 0.1, no); } if (bad) continue; } best = cost; o.spot.copy(b); o.face.copy(f);
    }
  }
  /** One step on her way, in pieces small enough not to miss anything. True if she has come down on a floor */
  #go(dt, G) {
    if (this.out) { this.c.lerp(this.out, 1 - Math.exp(-9 * dt)); if (this.c.distanceTo(this.out) < 0.01) { this.ok.copy(this.c); this.out = null; } return false; } if (this.#cut(this.c)) { this.#free(); if (this.out) return false; }
    const { c, v, ok } = this, ph = this.level.physics, k = Math.max(1, Math.ceil((v.length() * dt) / 0.08)), h = dt / k; let floor = false, bump = 0; for (let i = 0; i < k; i++) {
      c.addScaledVector(v, h); for (let j = 0; j < 3; j++) {
        let deep = 0; const see = (r) => (x, y, z, d) => { const w = r - d; if (w <= deep) return; deep = w; n.set(x, y, z); }; ph.touch(c.x, c.y, c.z, R, see(R)); a.copy(this.skull).applyQuaternion(this.Q).add(c); ph.touch(a.x, a.y, a.z, HEAD, see(HEAD)); if (deep <= 0) break;
        c.addScaledVector(n, Math.min(deep, 0.08) + 1e-4); if (n.y > 0.7) floor = true; const s = v.dot(n); if (s < 0) { bump = Math.max(bump, -s); v.addScaledVector(n, -s * 1.1); if (s < -0.5) v.multiplyScalar(0.72); }
      }
      let bad = !where(c.x, c.y, c.z); if (!bad) ph.touch(c.x, c.y, c.z, R - 0.07, () => { bad = true; }); if (bad) { if ((this.stuck = (this.stuck || 0) + 1) > 90) this.#free(); else { c.copy(ok); v.multiplyScalar(-0.2); } } else { ok.copy(c); this.stuck = 0; }
    } if (bump > 0.8) { G.audio.land(clamp(bump / 9, 0.08, 0.5)); this.level.game.player.model.squash = clamp(bump / 16); } return floor;
  }
  /** Turning brings her head to another place: if there is something, all of her gives way, and if there is no room for that, she does not turn */
  #clear() {
    const { c, ok, Q } = this, ph = this.level.physics; for (let j = 0; j < 5; j++) { let deep = 0; const see = (r) => (x, y, z, d) => { if (r - d > deep) { deep = r - d; n.set(x, y, z); } }; a.copy(this.skull).applyQuaternion(Q).add(c); ph.touch(a.x, a.y, a.z, HEAD, see(HEAD)); if (j) ph.touch(c.x, c.y, c.z, R - 0.03, see(R - 0.03)); if (deep <= 0.002) { ok.copy(c); this.was.copy(Q); return; } c.addScaledVector(n, Math.min(deep, 0.06) + 1e-4); }
    c.copy(ok); Q.copy(this.was); this.aim.copy(this.was);
  }
  /** Something thin between her body and her head? She stood with her chin over the back of a chair when the engines stopped, and would hang there */
  #cut(at) { let cut = false; const see = (x, y, z, d) => { if (d < -0.005) cut = true; }; for (const k of [0.45, 0.6, 0.75]) { a.copy(this.skull).multiplyScalar(k).applyQuaternion(this.Q).add(at); this.level.physics.touch(a.x, a.y, a.z, 0.01, see); } return cut; }
  /** Something has closed round her, such as a gate: to the nearest place where she fits, with her head if there is one */
  #free() { const { c, ok } = this, ph = this.level.physics; for (const all of [1, 0]) for (let r = 0.1; r < 3; r += 0.15) for (let i = 0; i < 40; i++) { const y = 1 - (2 * i + 1) / 40, s = Math.sqrt(1 - y * y), w = i * 2.4; b.set(ok.x + Math.cos(w) * s * r, ok.y + y * r, ok.z + Math.sin(w) * s * r); let bad = !where(b.x, b.y, b.z); if (!bad) ph.touch(b.x, b.y, b.z, R, () => { bad = true; }); if (!bad && all) { a.copy(this.skull).applyQuaternion(this.Q).add(b); ph.touch(a.x, a.y, a.z, HEAD, () => { bad = true; }); bad ||= this.#cut(b); } if (!bad) { if (all) this.out = b.clone(); else { c.copy(b); ok.copy(b); } this.v.set(0, 0, 0); this.stuck = 0; return; } } }

  /** She turns the way she goes, mostly level, and paws first toward whatever she comes near */
  #turn(dt, want, g) {
    const { v, Q, aim, t } = this, s = v.length(); f.set(0, 0, 1).applyQuaternion(aim); u.copy(UP); const o = this.goal, near = g > 0 || this.push > 0 || o ? 0 : smooth(0.85, R + 0.06, this.far) * smooth(0.35, -0.05, v.dot(this.n) - (this.rest > 0.3 ? 1 : 0));
    if (o?.spot) { if (o.spot.distanceTo(this.c) < 0.45) f.copy(o.face); else f.copy(o.at).sub(this.c).normalize(); } else if (s > 0.25) { b.copy(v).divideScalar(s); b.y *= lerp(0.25, 0.6, smooth(1.2, 3, s)); f.lerp(b.normalize(), smooth(0.25, 1.2, s) * 0.8); } if (near > 0.02 && this.t > 1) u.lerp(this.n, near).normalize();
    if (g > 0) f.y *= 1 - smooth(0, 0.4, g); f.addScaledVector(u, -f.dot(u) * Math.max(near, g > 0 ? 1 : 0)); const lie = f.length(); if (lie < 0.2) { f.copy(Math.abs(u.y) > 0.7 ? was.set(0, 0, 1).applyQuaternion(Q) : UP); f.addScaledVector(u, -f.dot(u)); } f.normalize();
    if (near < 0.98 && g <= 0) f.y = clamp(f.y, lerp(-0.55, -1, near), lerp(0.55, 1, near)); a.crossVectors(u, f); if (a.lengthSq() < 0.01) a.set(1, 0, 0).applyQuaternion(aim); a.normalize(); u.crossVectors(f, a).normalize(); f.crossVectors(a, u); M.makeBasis(a, u, f); q.setFromRotationMatrix(M); aim.slerp(q, 1 - Math.exp(-(g > 0 ? 6 : near > 0.3 ? 5 : o ? 5.5 : 2.4) * dt));
    // Never quite still in the air: her whole body leans, slowly, up to about 15 degrees forward and back and 10 to the side, each in its own rhythm and more to where she drifts. It settles while she paddles
    const k = (1 - near) * (1 - smooth(0, 0.3, g)) * smooth(0.3, 2.5, t) * (1 - this.legs * 0.65), w = b.copy(v).applyQuaternion(q.copy(aim).invert()), T = this.tip; T.x = damp(T.x, clamp((Math.sin(t * 0.53 + 0.8) * 0.13 + Math.sin(t * 0.31) * 0.08) * k + clamp(w.z * 0.07 - w.y * 0.1, -0.12, 0.12) * k, -0.27, 0.27), 2, dt); T.y = damp(T.y, clamp((Math.sin(t * 0.41 + 2) * 0.09 + Math.sin(t * 0.23 + 1) * 0.06) * k - clamp(w.x * 0.12, -0.08, 0.08) * k, -0.18, 0.18), 2, dt);
    q.copy(aim).multiply(a4.setFromEuler(E.set(T.x, 0, T.y))); Q.slerp(q, 1 - Math.exp(-7 * dt));
  }
  #leave(p) { p.pos.copy(this.c).y -= HIGH - 0.03; p.release(this.v.x, Math.min(this.v.y, 0), this.v.z); }
  /** The weight is all there again, and she is still in the air: from here on she falls like any cat */
  end(p) { if (p.host === this) this.#leave(p); }
  released(p) { this.on = false; p.model.paddle = 0; f.set(0, 0, 1).applyQuaternion(this.Q); if (Math.hypot(f.x, f.z) > 0.2) p.yaw = Math.atan2(f.x, f.z); this.over = 1; this.left = this.Q.clone().premultiply(q.setFromAxisAngle(UP, -p.yaw)); }
  /** After the player has put her where she is: turns her round her own middle, and lets go of the last of it when she stands again */
  settle(dt, p) {
    const o = p.model.group; if (p.host === this) q.copy(this.Q); else if (this.over > 0) { this.over -= dt * 3.2; if (this.over <= 0) { o.rotation.set(0, p.yaw, 0); return; } q.setFromAxisAngle(UP, p.yaw).multiply(a4.identity().slerp(this.left, smooth(0, 1, this.over))); } else return;
    o.quaternion.copy(q); a.set(0, HIGH, 0).applyQuaternion(q); o.position.set(p.pos.x - a.x, p.pos.y + HIGH - a.y, p.pos.z - a.z);
  }
}
