import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/util.js';
import { Stance, footing as sole } from './stance.js';

const V = THREE.Vector3, tmp = new V(), eye = new V(), spot = new V(), probe = { pos: spot };
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Somebody on four legs who goes with the cat, see pup.js and kevinBuddy.js. The cat leaves a trail of points behind it, jumps and all, and whoever follows goes exactly
 * that way a few steps later, so it gets everywhere the cat gets. It never stops in mid-air, and it waits below if there is no room yet.
 * It can be sent home and called again at any time: leave() and come(), see core/buddies.js.
 *
 * A subclass gives the measures: size, r (how much room it needs), high (of its head), gap (how far behind her: moving, napping, standing, behind something she rides), girth (steps aside when she is nearer than that), paw (its print: apart, wide, long, a step).
 * And it says how it looks and what it does: show(dt, how), hello(loud), idle(dt, d, nap), quirk(dt), answer(d).
 */
export class Follower {
  constructor(game, group, stance, { size, r = 0.15, high = 0.3, gap = [0.95, 0.5, 0.68, 1.5], girth = 0.42, paw = [0.03, 0.026, 0.032, 0.12], air = 'pounce' }) {
    Object.assign(this, { game, group, size, r, high, gap, girth, paw, air }); group.rotation.order = 'YXZ'; this.stand = new Stance(game.level, ...stance);
    this.pos = new V(); this.yaw = 0; this.v = 0; this.tilt = 0; this.off = new V(); this.push = new V(); this.best = { goal: -1, s: 0 }; this.seen = new V(); this.trail = []; this.s = 0; this.on = false; this.gone = 0; this.still = 0; this.step = 0; this.call = 0; group.visible = false; game.level.scene.add(group);
  }
  /** Goes with the cat from here on. */
  follow(pos, yaw = 0) { this.on = true; this.bye = this.far = false; this.gone = 0; this.pos.copy(pos); this.yaw = yaw; this.restart(pos); }
  /** Turns up beside the cat as soon as it stands somewhere. */
  join(wait = 0.3) { this.on = true; this.bye = this.far = false; this.gone = wait; }
  /** Goes home. It lets go of whatever it was doing, and trots out of the picture. */
  leave() { this.on = this.loose = false; this.job = this.play = null; this.call = 0; this.bye = this.group.visible; }
  /** Comes running, from where it is if that is not far, or else from somewhere that cannot be seen. If she is in a lap it sits down beside it, on a donkey it runs after her, and as long as she is in the water or on a cart it waits. */
  come() { const p = this.game.player, seat = p.host && !p.host.chase ? this.beside(p) : null, near = this.group.visible && (!p.host || !!seat) && flat(this.pos, p.pos) < 25; this.on = true; this.bye = this.loose = false; this.play = null; this.low = undefined; this.off.set(0, 0, 0); this.far = !near; this.seen.set(0, 0, 0); this.gone = near ? 0 : 0.3; if (near) this.dash(seat); else this.group.visible = false; }
  restart(p) { this.led = null; this.trail = [{ x: p.x, y: p.y, z: p.z, s: 0, air: false }]; this.s = 0; this.v = 0; this.skip = this.loose = false; this.off.set(0, 0, 0); this.still = 0; this.play = null; this.job = null; this.best.goal = -1; this.stand.reset(); }
  /** Lets it do something of its own. `job(dt)` moves it and says how it looks, as { pose, speed, look, up, tilt, then }, or nothing when it is done: from there it goes with the cat again. */
  send(job) { this.pos.x += this.off.x; this.pos.z += this.off.z; this.pos.y = this.low ?? this.pos.y; this.off.set(0, 0, 0); this.play = null; this.pace = 0; this.job = job; this.loose = false; }
  /** The same for something short close by. The way she takes meanwhile is still written down, and when it is done it finds back to it. `far`: how far from her it may get before it drops everything, and `apart` how much higher or lower. */
  roam(job, far = 7) { this.send(job); this.loose = true; this.leash = far; this.apart = 0.9; }
  /** How far in front of its usual place each paw is right now, if its body can say so (a Beast in wild.js can). */
  get toes() { return this.fox?.feet; }
  /** Its place, as it is drawn. */
  get x() { return this.pos.x + this.off.x; } get z() { return this.pos.z + this.off.z; }

  /** Can the camera not see this place? It is outside the picture, or behind something, or a long way off. */
  unseen(q) {
    const c = this.game.camera, k = this.high * 1.5; c.updateMatrixWorld(); tmp.copy(q).setY(q.y + 0.2); const far = tmp.distanceTo(c.position); tmp.applyMatrix4(c.matrixWorldInverse); const h = -tmp.z * Math.tan((c.fov * Math.PI) / 360);
    return far > 28 || tmp.z > k * 0.9 || Math.abs(tmp.x) > h * c.aspect + k || Math.abs(tmp.y) > h + k || (far > 1 && !!this.game.rig.walls?.between(c.position, tmp.copy(q).setY(q.y + this.high * 0.67)));
  }
  /** Is there water at this place? */
  wet(x, y, z) { spot.set(x, y, z); return y < 0 || this.game.level.soak?.depth(probe) > 0.03; }
  /** Can it stand here? Gives back how high the ground is, or null. `y`: about how high that should be. */
  footing(x, z, y, step = 0.3) { const ph = this.game.level.physics, g = ph.ground(x, z, y + step + 0.1).y; return Math.abs(g - y) > step || ph.solid(x, g + this.high, z, this.r * 0.85) || ph.resolve(spot.set(x, g, z), this.r, 0.4, 0.3) || this.wet(x, g, z) ? null : g; }
  /** Is there dry, open ground all the way from a to b? */
  open(a, b, step = 0.25) { const d = flat(a, b), n = Math.max(1, Math.ceil(d / step)); let y = a.y; for (let i = 1; i <= n; i++) { const g = this.footing(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, y); if (g === null) return false; y = g; } return true; }
  /** Room on the floor beside a seat, and not where the other one already sits or is about to. */
  beside(p) {
    const ph = this.game.level.physics, L = this.game.buddies.pack, room = (x, z) => L.every((o) => o === this || (Math.hypot(o.x - x, o.z - z) > 0.6 && !(o.bed?.host === p.host && Math.hypot(o.bed.x - x, o.bed.z - z) < 0.6))); const view = p.host?.view?.yaw, at = [0.75, 1, 1.3].flatMap((r) => Array.from({ length: 10 }, (_, i) => { const a = p.yaw + i * 0.628; return [r, a, view === undefined ? r : r + Math.max(0, Math.cos(a - view) ** 2 - 0.5) * 3]; })); if (view !== undefined) at.sort((a, b) => a[2] - b[2]); /* to her left or right, not in front of what there is to see, nor in front of the camera */
    for (const alone of L.length > 1 ? [false, true] : [true]) for (const [r, a] of at) { const x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r, g = ph.ground(x, z, p.pos.y + 0.15).y; if (p.pos.y - g < 1.3 && !ph.solid(x, g + this.high, z, this.r * 0.87) && !ph.resolve(spot.set(x, g, z), this.r, 0.4, 0.3) && !this.wet(x, g, z) && (alone || room(x, z))) { this.bed = { x, z, host: p.host }; return new V(x, g, z); } } return null;
  }
  /** The nearest place that cannot be seen, between `min` and `max` metres from `from` in a straight line over dry, open ground. */
  nook(from, min, max) {
    const G = this.game, ph = G.level.physics, cat = G.player.pos, c = G.camera.position, a0 = Math.random() * 7, own = flat(from, cat) < 0.1, swim = this.wet(from.x, from.y, from.z), q = new V(); let best = null;
    for (let i = 0; i < 20; i++) {
      const s = Math.sin(a0 + i * 0.314), k = Math.cos(a0 + i * 0.314); let y = from.y; for (let d = 0.25; d <= max; d += 0.25) {
        const x = from.x + s * d, z = from.z + k * d, g = ph.ground(x, z, y + 0.4).y; if (Math.abs(g - y) > 0.3 || ph.solid(x, g + this.high, z, this.r * 0.87) || (!swim && this.wet(x, g, z))) break; y = g; if (ph.resolve(q.set(x, g, z), this.r, 0.4, 0.3)) break;
        if ((!own && flat(q, cat) < 0.45) || (flat(q, c) < 0.5 && c.y < g + 0.7)) break; // not through the cat, nor through the camera
        if (d >= min && this.unseen(q)) { best = q.clone(); max = d - 0.25; break; }
      }
    }
    return best;
  }
  /** A step over the ground towards `q`, round what is in the way as far as that goes, but not over an edge. Gives back whether it got on. `dry`: not into water either. */
  walk(q, v, dt, dry) {
    const P = this.pos, x = P.x, z = P.z, d = flat(P, q), s = Math.min(v * dt, d); if (d < 0.01) return false; P.x += ((q.x - x) / d) * s; P.z += ((q.z - z) / d) * s; const ph = this.game.level.physics; ph.resolve(P, this.r, 0.4, 0.3); this.yaw = dampAngle(this.yaw, Math.atan2(q.x - x, q.z - z), 11, dt); const g = ph.ground(P.x, P.z, P.y + 0.4).y; if (P.y - g > 0.7 || (dry && this.wet(P.x, g, P.z))) { P.x = x; P.z = z; return false; } P.y = damp(P.y, g, 22, dt); this.print(P.x, P.z, v, dt); return d - flat(P, q) > s * 0.4;
  }
  /** The next place on the way to `goal` that does not lead through the cat: past her, on the shorter side */
  round(goal, room, out) { const P = this.pos, m = this.game.player.pos, dx = goal.x - P.x, dz = goal.z - P.z, l = dx * dx + dz * dz || 1, c = clamp(((m.x - P.x) * dx + (m.z - P.z) * dz) / l), x = P.x + dx * c - m.x, z = P.z + dz * c - m.z, o = Math.hypot(x, z) || 0.01; if (c < 0.01 || o > room || Math.abs(m.y - P.y) > 0.6) return goal; return out.set(m.x + (x / o) * room * 1.25, goal.y, m.z + (z / o) * room * 1.25); }
  /** Off it goes. False if there is no good way: then it is simply not there any more. */
  away() {
    const P = this.pos; if (Math.abs(P.y - this.game.level.physics.ground(P.x, P.z, P.y + 0.4).y) > 0.3) return false; let at = this.nook(P, 0.75, 18), t = 0, v = 0, lost = 0, tries = 3; if (!at) return false; const how = { speed: 0 }; this.hello(0.5);
    this.send((dt) => { t += dt; v = damp(v, 6.5, 5, dt); lost = this.walk(at, v, dt) ? 0 : lost + dt; if (t > 0.25 && this.unseen(P)) return null; if (flat(P, at) < 0.1 || lost > 0.3) { at = tries-- > 0 ? this.nook(P, 0.5, 18) : null; lost = 0; if (!at) return null; } how.speed = v; return how; }); return true;
  }
  /** And back to her, or to the place beside her seat. */
  dash(seat = null) {
    const P = this.pos, p = this.game.player, how = { speed: 0, look: new V() }; let t = 0, lost = 0; this.hello(0.6);
    this.send((dt) => {
      const h = p.host, q = (h && seat) || h?.feet || p.pos, d = flat(P, q); t += dt; if (d < (!h ? this.girth + 0.68 : seat ? 0.12 : 2) || (h && !seat && !h.chase) || (!h && d < 2.4 && !this.free(P.x, P.z))) return null; /* nor into the other one, who has just come too */ if (lost > 0.5 || t > 7) { if (h && !seat) { this.group.visible = false; this.far = true; this.gone = 1; } return null; }
      how.speed = clamp(d * 2.5, seat ? 1 : 2.5, Math.max(9, p.speed * 1.3)); lost = this.walk(q, how.speed, dt) ? 0 : lost + dt; how.look.set(p.pos.x, p.pos.y + 0.38, p.pos.z); return how;
    });
  }
  arrive(p) {
    const seat = p.host && !p.host.chase ? this.beside(p) : null, q = seat || p.host?.feet || p.pos; if (p.host && !seat && !p.host.feet) return false; const at = this.nook(q, 4.5, 14) || this.nook(q, 1.8, 4.5); if (!at) return false; this.far = false; this.pos.copy(at); this.low = undefined; this.yaw = Math.atan2(p.pos.x - at.x, p.pos.z - at.z); this.restart(at); this.group.visible = true; this.dash(seat); return true;
  }
  appear(p) {
    this.far = false; const ph = this.game.level.physics, k = this.r / 0.15; let at = null, low = Infinity; for (const [d, a] of [[0.8, 0], [0.75, 0.9], [0.75, -0.9], [0.6, 2.2], [0.6, -2.2], [0, 0]]) { const x = p.pos.x - Math.sin(p.yaw + a) * d * k, z = p.pos.z - Math.cos(p.yaw + a) * d * k, y = d ? ph.ground(x, z, p.pos.y + 0.4).y : p.pos.y; if (d && (Math.abs(y - p.pos.y) > 0.3 || ph.solid(x, y + 0.28, z, 0.06 * k) || (this.shares && !this.free(x, z)))) continue; const bad = d ? this.stand.rough(x, y, z) * 10 + (this.stand.room(x, y, z, p.yaw, this.push) ? 1 : 0) : 9; if (bad < low) { low = bad; at = tmp.set(x, y, z); } if (bad < 0.4) break; } // the first that is level and has room for all of it
    this.pos.copy(at); this.yaw = p.yaw; this.restart(at); this.mark(p); this.group.visible = true; if (this.game.state === 'play') { this.game.particles.sparkle(this.pos.clone().setY(this.pos.y + 0.2), 8, undefined, 0.3); this.hello(0.6); }
  }
  /** Is nobody else who goes with her standing here? */
  free(x, z, more = 0) { return this.game.buddies.pack.every((o) => o === this || Math.hypot(o.x - x, o.z - z) > o.r + this.r + 0.12 + more); }
  /** Before it goes with anybody, and in every scene that somebody else plays with it: where `pos` is, looking along `yaw`. */
  put(dt, yaw, how = {}) { this.yaw = yaw; const S = this.stand.update(dt, this.pos.x, this.pos.y, this.pos.z, yaw, { moved: 0.05, lying: how.lying, feet: this.toes }); this.group.position.set(this.pos.x, S.y + (how.up || 0), this.pos.z); this.group.rotation.set(S.pitch, yaw, S.roll); how.soles = S.soles; this.show(dt, how); }
  /** One more point on the trail. While the cat sits in a lap or swings on a rope nothing is written down: whoever follows takes a jump to catch up. */
  mark(p) {
    const T = this.trail, l = T[T.length - 1], ride = p.host?.chase; let q = p.host?.feet || p.pos; if (p.host && !ride) { q = this.#led(p, l); if (!q) { this.skip = true; return; } this.skip = false; } else if (this.led) { this.led = false; this.skip = true; } if (ride && !p.host.feet && !p.host.air) { const y = this.game.level.heightAt(q.x, q.z); if (q.y - y > 0.5 && q.y - y < 3 && !this.wet(q.x, y, q.z)) q = { x: q.x, y, z: q.z }; } /* she is up on a roof, and they run on the road */ if (this.skip && !p.grounded) return; const d = Math.hypot(q.x - l.x, q.y - l.y, q.z - l.z), air = ride ? !!p.host.air : !p.grounded && !this.led;
    if (d > (this.skip || this.led ? 9 : 2.4)) { this.gone = 0.45; return; } if (d < 0.1 && (air || !l.air)) { if (d < 0.05) this.skip = false; return; } T.push({ x: q.x, y: q.y, z: q.z, s: l.s + Math.max(d, 0.02), air, leap: this.skip && d > 0.5 ? d : 0 }); this.skip = false; if (T.length > 900) { T.splice(0, 300); this.s = Math.max(this.s, T[0].s); }
  }
  /** She sits on somebody who goes his own way over open ground, like the brown cow on Salt Cay: then that is the way to follow. Gives back the place on the ground below her, or null while nothing has moved or there is no going there. */
  #led(p, l) { const d = flat(p.pos, l); if (this.led && d < 0.1) return l; if (d > 6 || (!this.led && (d < 2.6 || !(p.speed > 0.3)))) return (this.led = null); const y = this.game.level.physics.ground(p.pos.x, p.pos.z, p.pos.y).y, q = { x: p.pos.x, y, z: p.pos.z }; return (this.led = p.pos.y - y < 2 && this.open(l, q) ? q : null); }
  /** From wherever it has run to, back to the way she took: to the newest point of it that can be reached from here. */
  back() {
    const T = this.trail, P = this.pos; this.job = null; this.loose = false; this.still = 0; let n = 0; for (let i = T.length - 1; i >= 0 && T[i].s >= this.s && n < 90; i--) { const q = T[i]; if (q.air || q.leap || Math.abs(q.y - P.y) > 0.4 || flat(q, P) > 1.7 || n++ % 3) continue; if (flat(q, P) < 0.05 || this.open(q, P)) return this.#onto(q); }
    // Too far off for that: first walk to where that way goes on
    let at = null, best = 1e9, lost = 0, t = 0; for (let i = T.length - 1; i >= 0 && T[i].s >= this.s; i--) { const q = T[i], d = flat(q, P) + Math.abs(q.y - P.y) * 3; if (!q.air && d < best) { best = d; at = q; } } at ||= T[T.length - 1]; const how = { speed: 0 };
    this.send((dt) => { t += dt; const d = flat(P, at); how.speed = clamp(d * 3, 1.5, Math.max(7.5, this.game.player.speed * 1.3)); lost = this.walk(at, how.speed, dt) ? 0 : lost + dt; if (Math.abs(P.y - at.y) < 0.4 && (d < 0.1 || (d < 0.9 && this.open(at, P)))) { this.job = null; this.loose = false; this.#onto(at); return null; } if (lost > 0.5 || t > 6) { this.gone = 0.2; this.far = true; if (this.unseen(P)) this.group.visible = false; return null; } return how; }); this.loose = 'back'; this.leash = 60;
  }
  /** She has landed further on and stands there now, with no ground on her way that leaves her room: over to her in a straight line, if there is one. */
  #over(p) { const P = this.pos; if (this.job || p.host || !p.grounded || p.speed > 0.3 || Math.abs(p.pos.y - P.y) > 0.5 || !this.open(P, p.pos)) return; const how = { speed: 0, look: new V() }; let lost = 0; this.roam((dt) => { const d = flat(P, p.pos); if (d < this.gap[2] || lost > 0.3) return null; how.speed = clamp(d * 2.6, 1, 5); lost = this.walk(p.pos, how.speed, dt, true) ? 0 : lost + dt; how.look.set(p.pos.x, p.pos.y + 0.38, p.pos.z); return how; }); }
  /** Goes on from this point of her way, a little to one side of it to begin with. */
  #onto(q) { const P = this.pos; this.s = q.s; this.off.set(P.x - q.x, 0, P.z - q.z); P.set(q.x, q.y, q.z); this.low = undefined; this.v = Math.min(this.pace || 0, 5); }

  update(dt) {
    const G = this.game, p = G.player, g = this.group, L = G.level; if (!this.on && !this.bye) return; if (G.state === 'title' || G.state === 'choose' || G.state === 'loading') { g.visible = this.bye = false; this.gone = 0.3; return; }
    if (this.bye && !this.job && !this.away()) { g.visible = this.bye = false; return; }
    if (this.on && this.gone > 0) { if (this.far && p.host && (this.gone -= dt) <= 0) { const calm = p.host.feet || flat(this.seen, p.pos) < 0.05; this.seen.copy(p.pos); if (!calm || !this.arrive(p)) { this.gone = 0.5; return; } } else if (p.grounded && !p.host && (this.gone -= dt) <= 0) { if (!this.far || !this.arrive(p)) this.appear(p); } else { g.visible = flat(this.pos, p.pos) < 40 && g.visible; return; } }
    if (this.job) {
      if (this.loose) { this.mark(p); if (this.gone > 0) { this.job = null; this.loose = false; return; } if (this.loose !== 'back' && (p.host || Math.abs(p.pos.y - this.pos.y) > (this.apart || 0.9) || flat(p.pos, this.pos) > this.leash)) this.back(); }
      const J = this.job, j = J?.(dt); if (j) { const air = j.pose === this.air || j.free, S = this.stand; if (air) S.reset(); else S.update(dt, this.pos.x, this.pos.y, this.pos.z, this.yaw, { moved: 0.05, lying: j.lying, feet: this.toes }); this.low = this.pos.y; this.tilt = damp(this.tilt, (j.tilt || 0) + (air ? 0 : S.pitch), 9, dt); g.visible = true; g.position.set(this.pos.x, (air ? this.pos.y : S.y) + (j.up || 0), this.pos.z); g.rotation.set(this.tilt, this.yaw, (air ? 0 : S.roll) + (j.lean || 0)); j.soles = air ? null : S.soles; this.show(dt, j); j.then?.(); this.pace = j.speed || 0; return; }
      if (this.bye) { g.visible = this.bye = false; this.job = null; return; } if (this.gone > 0) { this.job = null; this.loose = false; return; }
      if (!J || this.job !== J) { if (this.job) return; } else if (this.loose) { this.back(); if (this.job) return; } else { this.restart(this.pos); this.v = Math.min(this.pace, 5); const up = Math.abs(p.pos.y - this.pos.y); this.skip = up > 0.6 && up < 2.2; } // she may be standing on something by now: then it jumps
    }
    this.mark(p); if (this.gone > 0) return;
    const T = this.trail, end = T[T.length - 1].s, d = Math.hypot(p.pos.x - this.x, p.pos.z - this.z), nap = p.pose === 'sleep' || p.pose === 'loaf', K = this.gap, gap = p.host?.chase ? K[3] : p.host && this.led ? K[3] + 0.5 : p.speed > 0.4 ? K[0] : nap ? K[1] : K[2];
    // The furthest place on the ground that leaves the cat some room
    let goal = this.s; for (let i = T.length - 1; i >= 0 && T[i].s > this.s; i--) if (!T[i].air && end - T[i].s >= gap) { goal = T[i].s; break; } if (p.speed < 0.3 && !p.host) goal = this.#halt(goal, end - K[1]);
    let i = 1; while (i < T.length - 1 && T[i].s < this.s) i++; const seg = T[i], jump = !!seg && this.s < goal && (seg.air || seg.leap > 0), left = goal - this.s, want = left > 0.02 ? Math.max(jump ? 5 : 0.6, clamp(left * 3.4, 0, Math.max(9.8, p.speed * 1.25))) : 0;
    this.v = damp(this.v, want, want > this.v ? 9 : 14, dt); const was = tmp.copy(this.pos), sx = this.x, sz = this.z; let up = 0;
    if (left > 0) {
      this.s = Math.min(goal, this.s + Math.max(this.v, jump ? 5 : 0) * dt); while (i < T.length - 1 && T[i].s < this.s) i++; const a = T[i - 1] || T[0], b = T[i] || a, u = b.s > a.s ? clamp((this.s - a.s) / (b.s - a.s)) : 1; this.pos.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u);
      if (b.leap) up = Math.sin(u * Math.PI) * Math.max(0.35, b.leap * 0.16 + Math.max(0, b.y - a.y) * 0.25); if (i > 40) T.splice(0, i - 6);
    }
    const dx = this.pos.x - was.x, dz = this.pos.z - was.z, dy = this.pos.y - was.y, run = Math.hypot(dx, dz); if (left <= 0.02 && run < 1e-4) this.v = damp(this.v, 0, 14, dt); if (run > 1e-3) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 12, dt);
    // Steps aside when the cat comes its way: in time if it sees her coming, and never faster than legs go
    const ox = this.x - p.pos.x, oz = this.z - p.pos.z, od = Math.hypot(ox, oz) || 0.01, R = this.girth, level = !p.host && Math.abs(p.pos.y - this.pos.y) < 0.4, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), on = ox * fx + oz * fz, by = ox * fz - oz * fx, comes = level && p.speed > 0.7 && on > 0 && on < p.speed * 0.6 + R && Math.abs(by) < R; let aside = 0;
    if (level && (od < R || comes)) {
      let side = Math.sign(by) || 1, ax = ox / od, az = oz / od, go = Math.min(R - od, 3.6 * dt); if (comes) { ax = fz; az = -fx; go = Math.min(R - Math.abs(by), Math.max(1.2, (1.25 * (R - Math.abs(by))) / Math.max(0.1, (on - R * 0.5) / p.speed)) * dt, 4.6 * dt); }
      for (const k of comes ? [side, -side] : [1]) { const x = this.off.x + ax * k * go, z = this.off.z + az * k * go; if (go > 0 && Math.hypot(x, z) < Math.max(R * 1.2, this.off.length() + 0.02) && !L.physics.solid(this.pos.x + x + ax * k * 0.1, this.pos.y + 0.3, this.pos.z + z + az * k * 0.1, 0.05)) { this.off.x = x; this.off.z = z; aside = go / Math.max(dt, 1e-3); break; } }
    } else if (this.v > 0.5 || (od > R * 2.38 && this.off.length() > R * 1.25)) this.off.multiplyScalar(Math.exp(-2 * dt));
    // And two of them do not stand in one place. Whoever is busy stays where he is, and between the others the small one goes further
    for (const o of G.buddies.pack) if (o !== this) {
      const q = o.group.position; let ax = this.x - q.x, az = this.z - q.z, l = Math.hypot(ax, az); const room = this.r + o.r + 0.22; if (l > room || Math.abs(q.y - this.pos.y) > 0.5) continue; if (l < 0.03) { const s = this.size < o.size ? 1 : -1; ax = Math.cos(this.yaw) * s; az = -Math.sin(this.yaw) * s; l = 1; }
      const go = Math.min(room - l, (o.job ? 1.6 : this.size < o.size ? 1.4 : 0.7) * dt), x = this.off.x + (ax / l) * go, z = this.off.z + (az / l) * go, X = this.pos.x + x, Z = this.pos.z + z; if (go > 0 && Math.hypot(x, z) < Math.max(0.8, this.off.length()) && !L.physics.solid(X + (ax / l) * 0.1, this.pos.y + 0.3, Z + (az / l) * 0.1, 0.05) && Math.abs(L.physics.ground(X, Z, this.pos.y + 0.4).y - this.pos.y) < 0.3) { this.off.x = x; this.off.z = z; aside = Math.max(aside, go / Math.max(dt, 1e-3)); }
    }

    const wide = Math.hypot(this.off.x, this.off.z); if (wide > 0.55) { if (L.physics.solid(this.x, this.pos.y + 0.3, this.z, 0.05)) this.off.multiplyScalar(Math.exp(-14 * dt)); const mx = this.x - sx, mz = this.z - sz; if (Math.hypot(mx, mz) > 0.3 * dt) this.yaw = dampAngle(this.yaw, Math.atan2(mx, mz), 12, dt); } // on its way over from the side

    // A little to one side of her way there may be a wall: out of it again
    const aw = this.off.lengthSq(); if (aw > 0.0025 && !jump && L.physics.resolve(spot.set(this.x, this.pos.y, this.z), this.r * 0.7, 0.4, 0.3)) { const k = 1 - Math.exp(-12 * dt), X = this.off.x + (spot.x - this.x) * k, Z = this.off.z + (spot.z - this.z) * k; if (X * X + Z * Z < aw + 0.004) { this.off.x = X; this.off.z = Z; } else this.off.multiplyScalar(1 - k); }

    const slip = jump || p.host || this.v > 1.2 ? 0 : this.#space(p, dt); this.still = left > 0.02 ? 0 : slip > 0.12 ? Math.min(this.still + dt, 0.6) : this.still + dt; this.dodge = damp(this.dodge || 0, aside, 10, dt); const how = { pose: 'stand', speed: Math.max(this.v, this.dodge * 0.7), look: eye.set(p.pos.x, p.pos.y + 0.38, p.pos.z) }; if (this.still <= 0.35) this.play = null; else { how.speed = this.dodge > 0.15 ? this.dodge * 0.7 : this.still < 0.9 ? slip : 0; if (!this.play && d > 0.3) this.yaw = dampAngle(this.yaw, Math.atan2(p.pos.x - this.x, p.pos.z - this.z), 4, dt); } this.idle(dt, d, nap, how, G.state === 'play'); if (this.still > 0.4 && d > gap + 0.6 && G.state === 'play' && (this.asked = (this.asked || 0) + 1) % 15 === 0) this.#over(p); if (this.job) return; up = Math.max(up, how.up || 0);
    if (jump || up > 0.02) how.pose = this.air; if (p.host?.id === 'belly' && this.v > 3) how.pose = 'sit'; // sliding along behind on its bottom
    if (G.state === 'play' && G.input.hit('meow') && d < 30) this.call = 0.55; if (this.call > 0 && (this.call -= dt) <= 0) { this.answer(d); if (this.job) return; }

    // Its paws are on the ground that can be seen, which is not the cat's: hers sink into the snow. In the air it goes the way she went
    const x = this.x, z = this.z, S = this.stand, fly = jump || up > 0.02, open = Math.abs(this.pos.y - L.heightAt(x, z)) < 0.3; S.update(dt, x, this.pos.y, z, this.yaw, { moved: run, lying: how.lying, ahead: fly ? 0 : Math.min(run * 3, 0.09), feet: this.toes }); const y = jump ? Math.max(this.pos.y, S.y - 0.02) : S.y;
    this.tilt = damp(this.tilt, jump ? clamp(-Math.atan2(dy, Math.max(run, 1e-3)), -0.7, 0.7) : up > 0.02 ? 0 : S.pitch, fly ? 9 : 24, dt); const drop = (this.low ?? y) - y; this.low = damp(this.low ?? y, y, 40, dt); if (!jump || Math.abs(this.low - y) > 0.5) this.low = y;
    // Off a step or a low wall: down it falls, it does not snap
    if (!jump && drop > 0.14 && drop < 1.5) { this.fall = (this.fall || 0) + drop; this.down = 0; } if (this.fall > 0) { this.down += 16 * dt; this.fall = Math.max(0, this.fall - this.down * dt); up = Math.max(up, this.fall); if (this.fall > 0.12) how.pose = this.air; }
    g.visible = true; g.position.set(x, this.low + up, z); g.rotation.set(this.tilt, this.yaw, fly ? 0 : S.roll); how.look = d < 14 ? how.look : null; how.soles = fly || this.fall > 0 ? null : S.soles; this.show(dt, how);
    if (open && !jump) this.print(x, z, this.v, dt);
  }
  /** She has stopped, and it is going to: a place along her way where all four paws find room, instead of half on a step or a ledge, if there is one close by. */
  #halt(goal, last) {
    const B = this.best, T = this.trail; if (B.goal !== goal) { B.goal = goal; let low = Infinity; const S = this.stand, bed = this.game.level.friend?.at, near = 0.55 + this.r * 1.15, bad = (q) => 12 * Math.max(0, S.rough(q.x, q.y, q.z) - 0.03) + (bed && flat(bed, q) < near && Math.abs(bed.y - q.y) < 0.5 ? 3 : 0); /* nor on top of the cat who is asleep */ for (let i = T.length - 1; i >= 0 && T[i].s >= this.s && T[i].s > goal - 2.5; i--) { const q = T[i]; if (q.air || q.s > Math.max(last, goal)) continue; const c = Math.abs(q.s - goal) + bad(q); if (c < low) { low = c; B.s = q.s; } } if (low === Infinity) B.s = goal; } return Math.max(this.s, B.s);
  }
  /** It is longer than the spot it stands on: nose and tail keep out of walls, furniture, people and the cat. Moves it aside, though not over an edge, and gives back how fast. */
  #space(p, dt) {
    const L = this.game.level, o = this.push, P = this.pos, x = this.x, z = this.z, m = this.r / 0.15, w = 0.11 + 0.08 * m; this.stand.room(x, P.y, z, this.yaw, o); if (Math.abs(p.pos.y - P.y) < 0.4) {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), S = Math.sin(p.yaw), C = Math.cos(p.yaw); let most = 0, a = 0, b = 0; for (const k of [0.18, 0, -0.14]) { const X = x + s * k * m - p.pos.x, Z = z + c * k * m - p.pos.z, t = clamp(X * S + Z * C, -0.18, 0.2), u = X - S * t, v = Z - C * t, d = Math.hypot(u, v) || 0.01; if (w - d > most) { most = w - d; a = (u / d) * most; b = (v / d) * most; } } o.x += a; o.z += b;
    }
    const H = this.stand.hang; if (H.n && Math.hypot(o.x, o.z) < 0.004) { const l = Math.hypot(H.x, H.z); if (l > 0.02) { o.x = (H.x / l) * 0.05; o.z = (H.z / l) * 0.05; } } // a step back from the edge
    const n = Math.hypot(o.x, o.z), k = Math.min(1, 7 * dt), X = this.off.x + o.x * k, Z = this.off.z + o.z * k; if (n < 0.004 || Math.hypot(X, Z) > Math.max(this.girth * 1.2, this.off.length()) || Math.abs(sole(L, P.x + X, P.z + Z, P.y + 0.2) - sole(L, x, z, P.y + 0.2)) > 0.06 || L.physics.solid(P.x + X, P.y + this.high, P.z + Z, 0.03)) return 0; this.off.x = X; this.off.z = Z; return (n * k) / Math.max(dt, 1e-3);
  }
  /** Paw prints in the snow. */
  print(x, z, v, dt) { const S = this.game.level.trail, [a, w, l, far] = this.paw; if (S && v > 0.4 && (this.step -= v * dt) < 0) { this.step = far; this.odd = !this.odd; const k = this.odd ? a : -a; S.dent(x + Math.cos(this.yaw) * k, z - Math.sin(this.yaw) * k, w, l, this.yaw, 0.7); } }
  // ---- What the subclass fills in
  show() {} hello() {} idle() {} answer() {}
}
