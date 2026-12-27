import { clamp, damp, dampAngle, lerp, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeDonkey } from '../../../entities/island.js';
import { SEA, brineAt, outAt, siteAt } from '../layout.js';
import { V, flat, rnd, toward } from './base.js';

// Two wild donkeys that hear a foal gallop and want to be in front of it. They come from behind, run beside it for a while, and whoever is ahead at the end has won. A foal that gallops flat out and goes straight on is a little faster than they are.

const tmp = new V(), LEGS = ['bl', 'fl', 'br', 'fr'], TOP = 0.81, TROT = { D: 0.42, A: 0.46, at: [0, 0.5, 0.5, 1], knee: 1.2, hock: 0.75, hop: 0.022, rock: 0 }, RUN = { D: 0.25, A: 0.70, at: [-0.36, 0.08, 0.5, 0.92], knee: 1.6, hock: 1.15, hop: 0.05, rock: 0.080 };
/** A grown donkey at a trot or a gallop, on top of what pose() has done: it only knows how to walk. */
export function gallop(a, dt, v) {
  const on = (a.go = damp(a.go || 0, v > 1.9 ? 1 : 0, 7, dt)); if (on < 0.01) return; const k = smooth(4.5, 10, v), mix = (n) => lerp(TROT[n], RUN[n], k), D = mix('D'), tan = Math.tan(mix('A')), b = a.b, was = a.beat2 || 0; a.beat2 = was + (dt * v * D) / (2 * (TOP * tan + 0.05)); const p = a.beat2 * TAU, y = lerp(-Math.cos(2 * (p - (D / 2) * TAU)), -Math.cos(p - 0.95 * TAU), k) * mix('hop'), tilt = -Math.cos(p - 0.62 * TAU) * mix('rock');
  b.body.position.y = lerp(b.body.position.y, 0.86 + y, on); b.body.rotation.x = lerp(b.body.rotation.x, tilt, on); a.step = 0;
  LEGS.forEach((n, j) => {
    const back = n[0] === 'b', u = (((a.beat2 - lerp(TROT.at[j], RUN.at[j], k)) % 1) + 1) % 1, down = u < D, w = (u - D) / (1 - D), q = down ? lerp(-1, 1, u / D) : lerp(1, -1, smooth(0, 1, w)), lift = down ? 0 : Math.sin(w * Math.PI), th = Math.atan(q * tan); let hip = th + lift * (back ? 0.16 : -0.34), fold = lift * (back ? -mix('hock') : mix('knee')); if (down) a.step |= 1 << j;
    if (down) { const r = (TOP + y - Math.sin(tilt) * (back ? -0.40 : 0.33)) / Math.cos(th) / TOP; if (r < 1) { const f = 2 * Math.acos(Math.max(r, 0.86)); hip += f * (back ? 0.5 : -0.5); fold += f * (back ? -1 : 1); } }
    b[n].rotation.x = lerp(b[n].rotation.x, hip - tilt, on); b[n + '2'].rotation.x = lerp(b[n + '2'].rotation.x, fold, on); if (b[n + '1']) b[n + '1'].rotation.x *= 1 - on; if (b[n + '3']) b[n + '3'].rotation.x = lerp(b[n + '3'].rotation.x, down ? clamp(-th - fold, -0.45, 0.45) : Math.min(0.9, Math.abs(fold) * 0.7), on);
  });
  const f = on * k; b.neck.rotation.x += f * 0.30 - tilt * 0.9 * on; b.head.rotation.x -= f * 0.28; b.tail.rotation.x += f * 0.7; b.tail2.rotation.x -= f * 0.3;
}
/** Dry ground with nothing built on it. */
export const free = (x, z, gap = 2) => outAt(x, z) < -7 && brineAt(x, z) < -2.6 && siteAt(x, z).d > gap;

const SECS = 17, SIDE = [3.9, 6.6];
export class Race {
  constructor(home) { this.home = home; this.level = home.level; this.gone = true; this.end = false; }
  /** On a foal, at full speed, with open country in front of it. */
  can(c) { if (!c.riding || c.v < 12 || !this.gone) return 0; for (let s = 10; s <= 170; s += 10) if (!free(c.pos.x + c.dir.x * s, c.pos.z + c.dir.z * s)) return 0; for (const s of [1, -1]) { this.side = s; if ([20, 45, 80].every((d) => { const q = this.#off(c, d, s * SIDE[1]); return free(q.x, q.z); }) && [-50, -46, -30, -14].every((d) => { const q = this.#off(c, d, s * 9.5); return free(q.x, q.z); }) && this.home.unseen(this.#off(c, -47, s * 10))) return 1; } return 0; }
  #off(c, along, side) { return new V(c.pos.x + c.dir.x * along + c.dir.z * side, 0, c.pos.z + c.dir.z * along - c.dir.x * side); }
  begin(c) {
    if (!this.list) { this.list = [1, 3].map((kind, i) => Object.assign(makeDonkey(kind), { i, pos: new V(), v: 0, yaw: 0, r: 0.42, bray: 0, lat: 0, was: 0 })); for (const a of this.list) this.level.scene.add(a.group); }
    this.gone = this.end = false; this.t = 0; this.phase = 'come'; this.slow = 0; const F = this.home.foals; for (const a of this.list) { const q = this.#off(c, -46 - a.i * 4, this.side * (8 + a.i * 3)); a.pos.set(q.x, this.level.heightAt(q.x, q.z), q.z); a.yaw = Math.atan2(c.dir.x, c.dir.z); a.v = 24; a.side = this.side * SIDE[a.i]; a.lat = this.side * (8 + a.i * 3); a.group.visible = true; a.state = 'run'; a.t = 0; if (!F.others.includes(a)) F.others.push(a); }
  }
  /** Where it is now, seen from her: how far in front. */
  #ahead(a, c) { return (a.pos.x - c.pos.x) * c.dir.x + (a.pos.z - c.pos.z) * c.dir.z; }
  update(dt, c) {
    this.t += dt; const G = this.home.game, F = this.home.foals; if (this.end) { this.#after(dt, c); return; }
    if (this.phase === 'come') { if (this.list.some((a) => this.#ahead(a, c) > -3)) { this.phase = 'race'; this.t = 0; this.home.donkeys.bray(this.list[0], 1, 3, 26); this.home.say('Two of the wild ones. They want to know who is faster', 5); } else if (this.t > 16) return this.#stop(c); }
    else if (this.t > SECS) { const first = this.list.every((a) => this.#ahead(a, c) < -0.4); this.home.earn(first ? 3 : 1, first ? 'Faster than the wild ones' : 'They were faster', c.pos.clone().setY(c.pos.y + 0.9)); if (first) this.home.cat.happy = 2; this.home.donkeys.bray(this.list[first ? 1 : 0], 1, 6, 30); return this.#stop(c); }
    this.slow = !c.riding || c.v < 5 ? this.slow + dt : 0; if (this.slow > 1.6 || (!c.riding && this.t > 0.3)) return this.#stop(c);
    for (const a of this.list) {
      const lead = this.#ahead(a, c), come = this.phase === 'come'; let want = come ? c.v + clamp(-lead * 0.35, 4, 9) : (this.t < 4.5 ? 23.6 - a.i * 0.5 : 21.0) + 0.9 * Math.sin(this.t * 0.7 + a.i * 2.4 + 1); if (!come) { if (lead > 8) want = Math.min(want, c.v - 1); if (lead < -8) want = c.v + 2; want = Math.min(want, c.v + 4.5); }
      // Beside her where there is room, and close to her where there is not. If there is none at all it runs behind her
      a.side = this.side * SIDE[a.i]; const q = this.#off(c, lead + 9, a.side); let lat = a.side; if (!free(q.x, q.z)) { lat = this.side * (2.3 + a.i * 0.4); const e = this.#off(c, lead + 9, lat); if (!free(e.x, e.z)) { lat = this.side * 0.9; want = Math.min(want, lead > -5 ? c.v - 4 : c.v); } } a.lat = damp(a.lat, lat, 1.4, dt); const to = this.#off(c, lead + 7, a.lat); this.#run(a, dt, want, toward(a.pos, to), 4.2);
    }
    if (F.rider == null) this.#stop(c);
  }
  /** One frame of running or walking. */
  #run(a, dt, want, goal, turn) {
    a.v = Math.max(0, a.v + clamp(want - a.v, -13 * dt, 11 * dt)); if (goal != null) a.yaw = dampAngle(a.yaw, goal, a.v > 3 ? turn : 1.6, dt); const x = a.pos.x, z = a.pos.z; this.home.folk.step(a, dt, 0.45); if (!free(a.pos.x, a.pos.z, 0.4) && free(x, z, 0.4)) { a.pos.x = x; a.pos.z = z; a.v *= 0.6; a.stuck = (a.stuck || 0) + dt; }
    this.#show(a, dt);
  }
  #show(a, dt) {
    const c = this.home.cat, C = this.home.game.camera.position; a.bray = Math.max(0, a.bray - dt); const B = a.bray > 0 ? a.called - a.bray : -1, blow = B >= 0 && this.home.donkeys.breath(B), run = a.v > 1.9; a.pose(dt, run ? 0 : a.v, { down: a.eat && a.v < 0.1, ears: B >= 0 ? -0.4 : run ? 0.35 : 0.2, yaw: a.look || 0, raise: B >= 0 ? 1 : 0, jaw: blow ? (blow[2] ? 0.55 : 1) : 0 }); gallop(a, dt, a.v); const d = C.distanceTo(a.pos); a.detail(d);
    const fresh = run ? a.step & ~a.was : 0; a.was = run ? a.step : 0; const k = clamp(1.15 - c.pos.distanceTo(a.pos) / 42); if (!fresh || k < 0.04) return; const A = this.home.game.audio; for (let j = 0; j < 4; j++) if (fresh & (1 << j)) { A.tone({ f: 104 + Math.random() * 20, f1: 50, t: 0.08, g: 0.10 * k }); A.hiss({ f0: 540 + Math.random() * 200, f1: 240, t: 0.06, g: 0.045 * k, q: 0.8 }); if (j % 2 && d < 60) this.home.game.particles.dust(tmp.set(a.pos.x, a.pos.y + 0.02, a.pos.z), 2, this.level.dust); }
  }
  /** Off to the side, slower and slower, and then they graze as if nothing had been. */
  #stop(c) { this.missed = this.phase === 'come'; /* they never got to her */ this.end = true; this.t = 0; for (const a of this.list) { a.away = Math.atan2(c.dir.x, c.dir.z) + this.side * (0.7 + a.i * 0.25); a.eat = false; } }
  #after(dt, c) {
    for (const a of this.list) { a.stuck = Math.min(a.stuck || 0, 2); const x = a.pos.x + Math.sin(a.away) * 8, z = a.pos.z + Math.cos(a.away) * 8; if (!free(x, z)) a.away += this.side * dt * 1.6; const want = this.t < 1.2 ? 14 : this.t < 3 ? 8 : this.t < 5 ? 3.6 : this.t < 8 ? 1 : 0; a.eat = this.t > 10 + a.i * 2; a.look = this.t > 5 ? clamp(wrapAngle(toward(a.pos, this.home.cat.pos) - a.yaw), -1, 1) : 0; this.#run(a, dt, want, want ? a.away : null, 2.6); if (want === 0) this.home.folk.block(a, this.home.cat, 0.44, 0.9, [0.3, -0.35]); }
    if ((this.t > 14 && this.list.every((a) => flat(a.pos, this.home.cat.pos) > 90 && this.home.folk.unseen(a.pos))) || this.list.every((a) => flat(a.pos, this.home.cat.pos) > 260)) this.leave();
  }
  leave() { if (!this.list) return; this.gone = this.end = true; const o = this.home.foals.others; for (const a of this.list) { a.group.visible = false; const i = o.indexOf(a); if (i >= 0) o.splice(i, 1); } }
}
