import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../core/util.js';
import { Fox } from './wild.js';
import { Stance } from './stance.js';

const V = THREE.Vector3, tmp = new V(), eye = new V(), spot = new V(), probe = { pos: spot }, SIZE = 0.5, rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * A fox pup that has decided to be a cat. The cat leaves a trail of points behind it, jumps and all, and the pup goes exactly
 * that way a few steps later, so it gets everywhere the cat gets. It never stops in mid-air, and it waits below if there is no room yet.
 * It can be sent home and called again at any time: leave() and come(), see core/buddies.js.
 */
export class Pup {
  constructor(game) {
    this.game = game; this.fox = new Fox({ env: game.level.env }); const g = (this.group = this.fox.group), b = this.fox.b; g.scale.setScalar(SIZE); g.rotation.order = 'YXZ';
    // Puppy fat: a big head, and a short brush
    b.head.scale.setScalar(1.34); b.t0.scale.setScalar(0.82); for (const e of [b.earl, b.earr]) e.scale.setScalar(0.9);
    this.stand = new Stance(game.level, 0.17 * SIZE, 0.228 * SIZE, 0.053 * SIZE); this.pos = new V(); this.yaw = 0; this.v = 0; this.tilt = 0; this.off = new V(); this.seen = new V(); this.trail = []; this.s = 0; this.on = false; this.gone = 0; this.still = 0; this.next = 5; this.step = 0; this.call = 0; g.visible = false; game.level.scene.add(g);
  }
  /** Goes with the cat from here on. */
  follow(pos, yaw = 0) { this.on = true; this.bye = this.far = false; this.gone = 0; this.pos.copy(pos); this.yaw = yaw; this.#restart(pos); }
  /** Turns up beside the cat as soon as it stands somewhere. */
  join(wait = 0.3) { this.on = true; this.bye = this.far = false; this.gone = wait; }
  /** Goes home. It lets go of whatever it was doing, and trots out of the picture. */
  leave() { this.on = false; this.job = this.play = null; this.call = 0; this.bye = this.group.visible; }
  /** Comes running, from where it is if that is not far, or else from somewhere that cannot be seen. If she is in a lap it sits down beside it, on a donkey it runs after her, and as long as she is in the water or on a cart it waits. */
  come() { const p = this.game.player, seat = p.host && !p.host.chase ? this.#beside(p) : null, near = this.group.visible && (!p.host || !!seat) && flat(this.pos, p.pos) < 25; this.on = true; this.bye = false; this.play = null; this.low = undefined; this.off.set(0, 0, 0); this.far = !near; this.seen.set(0, 0, 0); this.gone = near ? 0 : 0.3; if (near) this.#run(seat); else this.group.visible = false; }
  #restart(p) { this.trail = [{ x: p.x, y: p.y, z: p.z, s: 0, air: false }]; this.s = 0; this.v = 0; this.skip = false; this.off.set(0, 0, 0); this.still = 0; this.play = null; this.job = null; this.stand.reset(); }
  /** Lets it do something of its own. `job(dt)` moves it and says how it looks, as { pose, speed, look, up, tilt, then }, or nothing when it is done: from there it goes with the cat again. */
  send(job) { this.pos.x += this.off.x; this.pos.z += this.off.z; this.pos.y = this.low ?? this.pos.y; this.off.set(0, 0, 0); this.play = null; this.pace = 0; this.job = job; }
  yip(g = 1) { const k = rnd(0.92, 1.12), A = this.game.audio; for (const d of [0, 0.17]) A.voice({ pitch: [760 * k, 1180 * k, 820 * k], form1: [900, 1500, 1000], form2: [2600, 3100, 2500], t: 0.11, g: 0.13 * g, delay: d }); }
  whine(g = 1) { const k = rnd(0.94, 1.08); this.game.audio.voice({ pitch: [900 * k, 1240 * k, 1050 * k, 780 * k], form1: [900, 1200, 900], form2: [2500, 2900, 2400], t: 0.42, g: 0.075 * g, vib: 7 }); }

  /** Can the camera not see this place? It is outside the picture, or behind something, or a long way off. */
  unseen(q) {
    const c = this.game.camera; c.updateMatrixWorld(); tmp.copy(q).setY(q.y + 0.2); const far = tmp.distanceTo(c.position); tmp.applyMatrix4(c.matrixWorldInverse); const h = -tmp.z * Math.tan((c.fov * Math.PI) / 360);
    return far > 28 || tmp.z > 0.4 || Math.abs(tmp.x) > h * c.aspect + 0.45 || Math.abs(tmp.y) > h + 0.45 || (far > 1 && !!this.game.rig.walls?.between(c.position, tmp.copy(q).setY(q.y + 0.2)));
  }
  /** Is there water at `spot`? */
  #wet() { return spot.y < 0 || this.game.level.soak?.depth(probe) > 0.03; }
  /** Room on the floor beside a seat. */
  #beside(p) {
    const ph = this.game.level.physics; for (const r of [0.75, 1, 1.3]) for (let i = 0; i < 10; i++) { const a = p.yaw + i * 0.628, x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r, g = ph.ground(x, z, p.pos.y + 0.15).y; if (p.pos.y - g < 1.3 && !ph.solid(x, g + 0.3, z, 0.13) && !ph.resolve(spot.set(x, g, z), 0.15, 0.4, 0.3) && !this.#wet()) return spot.clone(); } return null;
  }
  /** The nearest place that cannot be seen, between `min` and `max` metres from `from` in a straight line over dry, open ground. */
  #nook(from, min, max) {
    const G = this.game, L = G.level, ph = L.physics, cat = G.player.pos, c = G.camera.position, a0 = Math.random() * 7, own = flat(from, cat) < 0.1; let best = null; spot.copy(from); const swim = this.#wet();
    for (let i = 0; i < 20; i++) {
      const s = Math.sin(a0 + i * 0.314), k = Math.cos(a0 + i * 0.314); let y = from.y; for (let d = 0.25; d <= max; d += 0.25) {
        const x = from.x + s * d, z = from.z + k * d, g = ph.ground(x, z, y + 0.4).y; if (Math.abs(g - y) > 0.3 || ph.solid(x, g + 0.3, z, 0.13) || (!swim && (spot.set(x, g, z), this.#wet()))) break; y = g; if (ph.resolve(spot.set(x, g, z), 0.15, 0.4, 0.3)) break;
        if ((!own && flat(spot, cat) < 0.45) || (flat(spot, c) < 0.5 && c.y < g + 0.7)) break; // not through the cat, nor through the camera
        if (d >= min && this.unseen(spot)) { best = spot.clone(); max = d - 0.25; break; }
      }
    }
    return best;
  }
  /** A step over the ground towards `q`, round what is in the way as far as that goes, but not over an edge. Gives back whether it got on. */
  #walk(q, v, dt) {
    const P = this.pos, x = P.x, z = P.z, d = flat(P, q), s = Math.min(v * dt, d); if (d < 0.01) return false; P.x += ((q.x - x) / d) * s; P.z += ((q.z - z) / d) * s; const ph = this.game.level.physics; ph.resolve(P, 0.15, 0.4, 0.3); this.yaw = dampAngle(this.yaw, Math.atan2(q.x - x, q.z - z), 11, dt); const g = ph.ground(P.x, P.z, P.y + 0.4).y; if (P.y - g > 0.7) { P.x = x; P.z = z; return false; } P.y = damp(P.y, g, 22, dt); this.#print(P.x, P.z, v, dt); return d - flat(P, q) > s * 0.4;
  }
  /** Off it goes. False if there is no good way: then it is simply not there any more. */
  #away() {
    const P = this.pos; if (Math.abs(P.y - this.game.level.physics.ground(P.x, P.z, P.y + 0.4).y) > 0.3) return false; let at = this.#nook(P, 0.75, 18), t = 0, v = 0, lost = 0, tries = 3; if (!at) return false; const how = { speed: 0 }; this.yip(0.5);
    this.send((dt) => { t += dt; v = damp(v, 6.5, 5, dt); lost = this.#walk(at, v, dt) ? 0 : lost + dt; if (t > 0.25 && this.unseen(P)) return null; if (flat(P, at) < 0.1 || lost > 0.3) { at = tries-- > 0 ? this.#nook(P, 0.5, 18) : null; lost = 0; if (!at) return null; } how.speed = v; return how; }); return true;
  }
  /** And back to her, or to the place beside her seat. */
  #run(seat = null) {
    const P = this.pos, p = this.game.player, how = { speed: 0, look: new V() }; let t = 0, lost = 0; this.yip(0.6);
    this.send((dt) => {
      const h = p.host, q = (h && seat) || h?.feet || p.pos, d = flat(P, q); t += dt; if (d < (!h ? 1.1 : seat ? 0.12 : 2) || (h && !seat && !h.chase)) return null; if (lost > 0.5 || t > 7) { if (h && !seat) { this.group.visible = false; this.far = true; this.gone = 1; } return null; }
      how.speed = clamp(d * 2.5, seat ? 1 : 2.5, Math.max(9, p.speed * 1.3)); lost = this.#walk(q, how.speed, dt) ? 0 : lost + dt; how.look.set(p.pos.x, p.pos.y + 0.38, p.pos.z); return how;
    });
  }
  #arrive(p) {
    const seat = p.host && !p.host.chase ? this.#beside(p) : null, q = seat || p.host?.feet || p.pos; if (p.host && !seat && !p.host.feet) return false; const at = this.#nook(q, 4.5, 14) || this.#nook(q, 1.8, 4.5); if (!at) return false; this.far = false; this.pos.copy(at); this.low = undefined; this.yaw = Math.atan2(p.pos.x - at.x, p.pos.z - at.z); this.#restart(at); this.group.visible = true; this.#run(seat); return true;
  }

  #appear(p) {
    this.far = false; const ph = this.game.level.physics; let at = null; for (const [d, a] of [[0.8, 0], [0.75, 0.9], [0.75, -0.9], [0.6, 2.2], [0.6, -2.2], [0, 0]]) { const x = p.pos.x - Math.sin(p.yaw + a) * d, z = p.pos.z - Math.cos(p.yaw + a) * d, g = ph.ground(x, z, p.pos.y + 0.4); if (d && (Math.abs(g.y - p.pos.y) > 0.3 || ph.solid(x, g.y + 0.28, z, 0.06))) continue; at = tmp.set(x, d ? g.y : p.pos.y, z); break; }
    this.pos.copy(at); this.yaw = p.yaw; this.#restart(at); this.#mark(p); this.group.visible = true; if (this.game.state === 'play') { this.game.particles.sparkle(this.pos.clone().setY(this.pos.y + 0.2), 8, undefined, 0.3); this.yip(0.6); }
  }
  /** Before it goes with anybody: sitting where it has been put, or trotting out. */
  rest(dt, yaw, see, walk) { this.yaw = yaw; const S = this.stand.update(dt, this.pos.x, this.pos.y, this.pos.z, yaw, { moved: 0.05 }); this.group.position.set(this.pos.x, S.y, this.pos.z); this.group.rotation.set(S.pitch, yaw, S.roll); this.fox.update(dt, { soles: S.soles, pose: walk ? 'stand' : 'sit', speed: walk ? 3 : 0, look: see ? eye.copy(see.pos).setY(see.pos.y + 0.35) : null }); }
  /** One more point on the trail. While the cat sits in a lap or swings on a rope nothing is written down: the pup takes a jump to catch up. */
  #mark(p) {
    const T = this.trail, l = T[T.length - 1], ride = p.host?.chase, q = p.host?.feet || p.pos; if (p.host && !ride) { this.skip = true; return; } if (this.skip && !p.grounded) return; const d = Math.hypot(q.x - l.x, q.y - l.y, q.z - l.z), air = ride ? !!p.host.air : !p.grounded;
    if (d > (this.skip ? 9 : 2.4)) { this.gone = 0.45; return; } if (d < 0.1 && (air || !l.air)) { if (d < 0.05) this.skip = false; return; } T.push({ x: q.x, y: q.y, z: q.z, s: l.s + Math.max(d, 0.02), air, leap: this.skip && d > 0.5 ? d : 0 }); this.skip = false; if (T.length > 900) { T.splice(0, 300); this.s = Math.max(this.s, T[0].s); }
  }

  update(dt) {
    const G = this.game, p = G.player, g = this.group, L = G.level; if (!this.on && !this.bye) return; if (G.state === 'title' || G.state === 'choose' || G.state === 'loading') { g.visible = this.bye = false; this.gone = 0.3; return; }
    if (this.bye && !this.job && !this.#away()) { g.visible = this.bye = false; return; }
    if (this.on && this.gone > 0) { if (this.far && p.host && (this.gone -= dt) <= 0) { const calm = p.host.feet || flat(this.seen, p.pos) < 0.05; this.seen.copy(p.pos); if (!calm || !this.#arrive(p)) { this.gone = 0.5; return; } } else if (p.grounded && !p.host && (this.gone -= dt) <= 0) { if (!this.far || !this.#arrive(p)) this.#appear(p); } else { g.visible = flat(this.pos, p.pos) < 40 && g.visible; return; } }
    if (this.job) { const j = this.job(dt); if (j) { const air = j.pose === 'pounce', S = this.stand; if (air) S.reset(); else S.update(dt, this.pos.x, this.pos.y, this.pos.z, this.yaw, { moved: 0.05 }); this.low = this.pos.y; this.tilt = damp(this.tilt, (j.tilt || 0) + (air ? 0 : S.pitch), 9, dt); g.visible = true; g.position.set(this.pos.x, (air ? this.pos.y : S.y) + (j.up || 0), this.pos.z); g.rotation.set(this.tilt, this.yaw, air ? 0 : S.roll); this.fox.update(dt, { speed: Math.min((j.speed || 0) / SIZE, 9.5), pose: j.pose || 'stand', look: j.look, soles: air ? null : S.soles }); j.then?.(); this.pace = j.speed || 0; return; } if (this.bye) { g.visible = this.bye = false; this.job = null; return; } this.#restart(this.pos); this.v = Math.min(this.pace, 5); const up = Math.abs(p.pos.y - this.pos.y); this.skip = up > 0.6 && up < 2.2; } // she may be standing on something by now: then it jumps
    this.#mark(p); if (this.gone > 0) return;
    const T = this.trail, end = T[T.length - 1].s, d = flat(p.pos, this.pos), nap = p.pose === 'sleep' || p.pose === 'loaf', gap = p.host?.chase ? 1.5 : p.speed > 0.4 ? 0.95 : nap ? 0.5 : 0.68;
    // The furthest place on the ground that leaves the cat some room
    let goal = this.s; for (let i = T.length - 1; i >= 0 && T[i].s > this.s; i--) if (!T[i].air && end - T[i].s >= gap) { goal = T[i].s; break; }
    let i = 1; while (i < T.length - 1 && T[i].s < this.s) i++; const seg = T[i], jump = !!seg && this.s < goal && (seg.air || seg.leap > 0), left = goal - this.s, want = left > 0.02 ? Math.max(jump ? 5 : 0.6, clamp(left * 3.4, 0, Math.max(9.8, p.speed * 1.25))) : 0;
    this.v = damp(this.v, want, want > this.v ? 9 : 14, dt); const was = tmp.copy(this.pos); let up = 0;
    if (left > 0) {
      this.s = Math.min(goal, this.s + Math.max(this.v, jump ? 5 : 0) * dt); while (i < T.length - 1 && T[i].s < this.s) i++; const a = T[i - 1] || T[0], b = T[i] || a, u = b.s > a.s ? clamp((this.s - a.s) / (b.s - a.s)) : 1; this.pos.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u);
      if (b.leap) up = Math.sin(u * Math.PI) * Math.max(0.35, b.leap * 0.16 + Math.max(0, b.y - a.y) * 0.25); if (i > 40) T.splice(0, i - 6);
    }
    const dx = this.pos.x - was.x, dz = this.pos.z - was.z, dy = this.pos.y - was.y, run = Math.hypot(dx, dz); if (left <= 0.02 && run < 1e-4) this.v = damp(this.v, 0, 14, dt); if (run > 1e-3) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 12, dt);
    // Steps aside when the cat turns round and walks into it
    const ox = this.pos.x + this.off.x - p.pos.x, oz = this.pos.z + this.off.z - p.pos.z, od = Math.hypot(ox, oz) || 0.01; if (od < 0.42 && !p.host && Math.abs(p.pos.y - this.pos.y) < 0.4) { const x = this.off.x + (ox / od) * (0.42 - od), z = this.off.z + (oz / od) * (0.42 - od); if (Math.hypot(x, z) < 0.5 && !L.physics.solid(this.pos.x + x, this.pos.y + 0.3, this.pos.z + z, 0.05)) { this.off.x = x; this.off.z = z; } } else if (this.v > 0.5 || od > 1) this.off.multiplyScalar(Math.exp(-2 * dt));

    this.still = left <= 0.02 ? this.still + dt : 0; let pose = 'stand', speed = this.v, look = eye.set(p.pos.x, p.pos.y + 0.38, p.pos.z);
    if (this.still > 0.35) { pose = this.still < 0.9 ? 'stand' : (nap && this.still > 2.5) || this.still > 26 ? 'sleep' : 'sit'; speed = 0; if (!this.play && d > 0.3) this.yaw = dampAngle(this.yaw, Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 4, dt); this.#fidget(dt, d, pose === 'sit' && G.state === 'play'); } else this.play = null;
    if (this.play?.kind === 'spin') { pose = 'stand'; speed = 1.1; this.yaw += this.play.a * 8.5 * dt; look = null; } if (this.play?.kind === 'hop') { const t = this.play.t, u = clamp(t / 0.42); up = Math.sin(u * Math.PI) * 0.3; pose = u < 1 ? 'pounce' : 'stand'; if (u >= 1 && !this.play.hit) { this.play.hit = true; G.audio.footstep?.(L.footing?.(this.pos) || 'grass', 0.3); } }
    if (jump || up > 0.02) pose = 'pounce'; if (p.host?.id === 'belly' && this.v > 3) pose = 'sit'; // sliding along behind on its bottom
    if (G.state === 'play' && G.input.hit('meow') && d < 30) this.call = 0.55; if (this.call > 0 && (this.call -= dt) <= 0) { this.yip(smooth(30, 3, d)); this.play = { kind: 'hop', t: 0 }; this.still = Math.min(this.still, 1); }

    // Its paws are on the ground that can be seen, which is not the cat's: hers sink into the snow. In the air it goes the way she went
    const x = this.pos.x + this.off.x, z = this.pos.z + this.off.z, S = this.stand, fly = jump || up > 0.02, open = Math.abs(this.pos.y - L.heightAt(x, z)) < 0.3; S.update(dt, x, this.pos.y, z, this.yaw, { moved: run, lying: pose === 'sleep' }); const y = jump ? Math.max(this.pos.y, S.y - 0.02) : S.y;
    this.tilt = damp(this.tilt, jump ? clamp(-Math.atan2(dy, Math.max(run, 1e-3)), -0.7, 0.7) : up > 0.02 ? 0 : S.pitch, fly ? 9 : 24, dt); this.low = damp(this.low ?? y, y, 40, dt); if (!jump || Math.abs(this.low - y) > 0.5) this.low = y;
    g.visible = true; g.position.set(x, this.low + up, z); g.rotation.set(this.tilt, this.yaw, fly ? 0 : S.roll); this.fox.update(dt, { speed: Math.min(speed / SIZE, 9.5), pose, look: d < 14 ? look : null, soles: fly ? null : S.soles });
    if (open && !jump) this.#print(x, z, this.v, dt);
  }
  /** Small paw prints in the snow. */
  #print(x, z, v, dt) { const S = this.game.level.trail; if (S && v > 0.4 && (this.step -= v * dt) < 0) { this.step = 0.12; this.odd = !this.odd; const k = this.odd ? 0.03 : -0.03; S.dent(x + Math.cos(this.yaw) * k, z - Math.sin(this.yaw) * k, 0.026, 0.032, this.yaw, 0.7); } }
  /** It cannot sit still for long. */
  #fidget(dt, d, free) {
    if (this.play) { this.play.t += dt; if (this.play.t > (this.play.kind === 'spin' ? 1.5 : 0.6)) { this.play = null; this.next = rnd(3.5, 9); } return; } if (!free || d > 6) return;
    if ((this.next -= dt) < 0) { this.play = Math.random() < 0.4 ? { kind: 'spin', t: 0, a: Math.random() < 0.5 ? 1 : -1 } : { kind: 'hop', t: 0 }; if (Math.random() < 0.6) this.yip(0.5); }
  }
}
