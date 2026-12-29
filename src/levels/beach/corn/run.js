import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../../core/util.js';
import { AT, POND, SEA, brineAt, inLand, outAt, siteAt, whole } from '../layout.js';
import { SIZE } from './model.js';

// How it gets about. On the ground it is the way of the foals, see foals.js, with two differences: it takes some ten seconds to get up to its full speed, and it looks far ahead, so that it slows down in front of a house instead of against it.
// In the air it knows all the time where it would come down. Where that is a roof, a yard or deep water, it comes down before that or stays up a little longer.
// Water carries it, the ponds and the sea alike, waves and all. It goes out over the shallows, but not to where the bottom falls away.

const V = THREE.Vector3, q = new V(), rnd = (a, b) => a + Math.random() * (b - a);
/** Speeds: without and with Shift. How fast it picks up, how fast it slows down, both in metres a second and second. */
export const EASY = 24, FULL = 66; const PICK = 6.3, SLOW = 15, STOP = 33;
/** The leap: how fast it goes up, and how it is pulled down on the way up and on the way down, and the fastest it falls. */
const LEAP = 19.6, UPWARD = 20, DOWNWARD = 14.5, FALL = 15.5, HOP = 5.6;
export const BACK = 0.895 * SIZE, TALL = 1.35 * SIZE; const STEP = 0.46;
/** How far its hooves go into the water. How deep the sea may be under it, counted from the middle water level, and how far from the shore. */
export const SINK = 0.035; const DEEP = 2.42, OUT = 92;
const BODY = [[0, 0.29], [0.40, 0.22], [-0.33, 0.23]], HIGH = { cart: 0.2, mill: 0.2, cannon: 0.45, light: 0.6 };
/** Where it looks for something in the way, in metres ahead. */
const LOOK = [2.5, 4, 6, 8.5, 11.5, 15, 19, 24, 30, 37, 45, 54, 64, 76];
/** The big animals it goes round, as in foals.js. */
const BULK = { donkey: [0.36, [0.36, -0.06, -0.46]], cow: [0.50, [0.45, -0.1, -0.65]], calf: [0.32, [0.22, -0.26]], foal: [0.24, [0.22, -0.2]] };

export class Runner {
  constructor(level) { this.level = level; this.game = level.game; }
  water(x, z) { return brineAt(x, z) > -1 ? SEA + POND : outAt(x, z) < -25 ? -99 : SEA + this.level.tide.y; }
  deep(a) { return this.water(a.pos.x, a.pos.z) - this.level.physics.ground(a.pos.x, a.pos.z, a.pos.y + 0.1).y; }
  /** How high the water stands there right now, with its waves. k: how much of them. */
  top(x, z, k = 1) { const w = this.water(x, z); if (w < 0 || k <= 0 || brineAt(x, z) > -1) return w; const T = this.level.tide; return w + (T.surf(x, z, this.level.heightAt(x, z) - SEA) - T.y) * k; }
  /** Would it go out on the water there? */
  bears(x, z) { if (brineAt(x, z) > -1) return true; const u = outAt(x, z); return u > -25 && u < OUT && inLand(x, z, 10) && this.level.heightAt(x, z) > SEA - DEEP; }
  /** What it stands on there: the ground, or the water over it. */
  floor(x, z) { return Math.max(this.level.heightAt(x, z), this.water(x, z)); }
  /** May it set a hoof there? Not out over deep water, not up a wall of rock, not under a roof, and not into the cave. */
  #may(a, x, z, swim) {
    const L = this.level, ph = L.physics, H = L.heightAt, y = a.pos.y; if (a.inside) return true; if (!inLand(x, z, 6)) { a.edge = 0.3; return false; }
    const g = ph.ground(x, z, y + STEP).y, deep = this.water(x, z) - g, ground = this.floor(x, z); if (deep > 0.05 && !swim && !this.bears(x, z) && H(x, z) < H(a.pos.x, a.pos.z) + 0.002) { a.brink = 0.4; return false; }
    if (g <= ground + 0.02) { const dx = x - a.pos.x, dz = z - a.pos.z, l = Math.hypot(dx, dz) || 1; if (this.floor(x + (dx / l) * 0.4, z + (dz / l) * 0.4) - ground > 0.5) return false; }
    if (x > 50 + AT.bluff[0] && x < 78 + AT.bluff[0] && z < AT.bluff[1] && whole(x, z) + SEA - ground > 0.7) return false; if (L.town?.indoors?.({ x, y: g, z }) > 0.02) return false;
    const s = siteAt(x, z); if (!s.s || s.d > 0.2) return true; const id = s.s.id; if (id !== 'basin' && id !== 'slip' && g - ground > (HIGH[id] || 1.3) && g > y - 0.05) return false; return id === 'brown' || ph.ceiling(x, z, y + 1.05) > y + 7.5;
  }
  /** Has somebody's roof over it, as #may() sees it. For places from another day: a house may have been built there since. */
  roofed(x, z, y) { const s = siteAt(x, z); return !!s.s && s.d <= 0.2 && s.s.id !== 'brown' && this.level.physics.ceiling(x, z, y + 1.05) <= y + 7.5; }
  /** Good ground to stand on and to come down on: open to the sky, dry, not on top of anything, and never where the cat could not get away. `stay`: also when the tide is in. */
  good(x, z, stay = false) {
    const L = this.level, ph = L.physics, h = L.heightAt(x, z); if (!inLand(x, z, 10)) return false; const out = outAt(x, z), top = this.water(x, z), wet = !stay && top > h; if (stay ? out > -3 || top > h : out > -3 && !this.bears(x, z)) return false; if (wet) return this.bears(x, z) && ph.ground(x, z, top + 60, 0.3).y < top + 0.3 && ph.ceiling(x, z, top + 0.3, 0.3) > top + 12 && !ph.resolve(q.set(x, top, z), 0.62, 1.9, 0.45); if (stay && out > -26 && h - SEA < 1.25) return false;
    const s = siteAt(x, z); if (s.s && s.d < 1.3) return false; if (L.terrain.slopeAt(x, z) > 0.7) return false; if (x > 44 + AT.bluff[0] && x < 84 + AT.bluff[0] && z < 2 + AT.bluff[1] && whole(x, z) + SEA - h > 0.3) return false;
    const g = ph.ground(x, z, h + 60, 0.3); if (g.y - h > 0.45 || ph.ceiling(x, z, h + 0.3, 0.3) < h + 12) return false; return !ph.resolve(q.set(x, h, z), 0.62, 1.9, 0.45);
  }
  /** The nearest good ground, a little rather ahead than behind. Null if there is none within `far`. */
  spot(x, z, { far = 70, yaw = null, stay = false } = {}) {
    if (this.good(x, z, stay)) return { x, z }; for (let r = 1; r < far; r += r < 12 ? 1 : 2.5) { const n = Math.min(40, Math.ceil(r * 5)); let best = null, bs = 1e9; for (let i = 0; i < n; i++) { const w = (yaw ?? 0) + (i / n) * Math.PI * 2, c = yaw == null ? 0 : 1 - Math.cos(w - yaw), X = x + Math.sin(w) * r, Z = z + Math.cos(w) * r; if (c < bs && this.good(X, Z, stay)) { bs = c; best = { x: X, z: Z }; } } if (best) return best; } return null;
  }
  /** Is there anything over there that it cannot run through? A quick look: houses, deep water and steep ground. */
  #shut(a, x, z) { if (!inLand(x, z, 7)) return true; const h = this.level.heightAt(x, z); if (this.water(x, z) - h > 0.05 && !this.bears(x, z)) return true; const s = siteAt(x, z); return !!s.s && s.d < 0.5 && this.level.physics.ground(x, z, h + 60).y - h > 1.0; }
  /** How far it is free in front of it, as far as it needs to know at this speed. */
  #free(a, s, c) { const far = (a.v * a.v) / (2 * STOP) + 8; for (const d of LOOK) { if (d > far) break; if (this.#shut(a, a.pos.x + s * d, a.pos.z + c * d)) return d; } return 1e9; }
  /** Goes round the big animals, softly, and off the good things of other people. */
  #crowd(a) {
    const F = this.level.town?.folk; if (!F || a.inside) return; const P = a.pos, s = Math.sin(a.yaw), c = Math.cos(a.yaw), push = (o, [r, along]) => { if (Math.abs(o.pos.x - P.x) > 2 || Math.abs(o.pos.z - P.z) > 2 || Math.abs(o.pos.y - P.y) > 1.3) return; const S = Math.sin(o.yaw || 0), C = Math.cos(o.yaw || 0); for (const k of along) for (const m of [0.3, -0.24]) { const dx = P.x + s * m - o.pos.x - S * k, dz = P.z + c * m - o.pos.z - C * k, d = Math.hypot(dx, dz), w = r + 0.26; if (d < w && d > 1e-4) { const f = Math.min(w - d, 0.05 + (w - d) * 0.25) / d; P.x += dx * f; P.z += dz * f; } } };
    for (const o of F.donkeys?.list || []) push(o, BULK.donkey); for (const o of F.cattle?.all || []) push(o, o.calf ? BULK.calf : BULK.cow); for (const o of F.foals?.list || []) push(o, BULK.foal);
  }
  /** Out of walls, posts and trunks. */
  #fit(a) { const ph = this.level.physics, s = Math.sin(a.yaw), c = Math.cos(a.yaw), P = a.pos, y = P.y; let hit = false; for (const [k, r] of BODY) { const x = P.x + s * k, z = P.z + c * k; if (ph.resolve(q.set(x, y, z), r, TALL, a.up ? 0.14 : STEP)) { P.x += q.x - x; P.z += q.z - z; hit = true; } } return hit; }
  /** The top of whatever is there, roofs too. */
  #top(x, z) { return this.level.physics.ground(x, z, 1e4, 0.35).y; }

  /**
   * One frame. want: how fast it should be, goal: which way (null: as it is), jump: now. swim: it may leave the ground under its feet.
   * What it works on: a.pos, yaw, v (along yaw), vy, up (in the air), lean, roll, bend, h (its height, smoothed).
   */
  go(a, dt, want, goal, { jump = false, swim = false } = {}) {
    const ph = this.level.physics, P = a.pos, x0 = P.x, z0 = P.z; let turn = goal == null ? 0 : wrapAngle(goal - a.yaw); a.over = a.inside ? -9 : this.deep(a); a.deep = Math.min(a.over, SINK); const calm = 1 - 0.7 * smooth(12, 45, a.v); /* at a run it goes over the small waves */ a.edge = (a.edge || 0) - dt; a.brink = (a.brink || 0) - dt; a.age = (a.age || 0) + dt;
    if (!a.up) {
      const sharp = smooth(0.45, 1.7, Math.abs(turn)); want *= 1 - (a.v > 10 ? 0.80 : 0.72) * sharp; let least = SLOW; if (want < 0.1) least = a.v < 6 ? 15 : STOP; if (a.v > 5 && !a.inside) { const f = (a.free = this.#free(a, Math.sin(a.yaw), Math.cos(a.yaw))), top = Math.sqrt(2 * STOP * 0.86 * Math.max(0, f - 1.9)); if (top < want) { want = Math.max(top, 2.2); least = STOP * 1.25; } }
      a.v = Math.max(0, a.v + clamp(want - a.v, -least * dt, (a.v < 3 ? 9 : a.v < 14 ? 11 : PICK) * dt));
    } else if (goal != null) a.v += clamp(Math.min(want, Math.max(9, a.v0 || 0)) - a.v, 0, 11 * dt); else a.v = Math.max(0, a.v - (4 + a.v * 0.10) * dt);
    if (a.up) { const aim = this.#fly(a, dt); if (aim != null) turn = wrapAngle(aim - a.yaw); }
    // The faster it is, the wider its turns
    const most = a.up ? (a.out ? 3.2 : 1.1) : lerp(lerp(6, 2.9, smooth(2, 14, a.v)), 1.25, smooth(14, 60, a.v)), by = clamp(turn * lerp(9, 4.5, smooth(10, 45, a.v)), -most, most); a.spin = damp(a.spin || 0, by, lerp(30, 9, smooth(6, 30, a.v)), dt); if (Math.abs(a.spin * dt) > Math.abs(turn) && a.spin * turn > 0) a.spin = turn / Math.max(dt, 1e-3); a.yaw += a.spin * dt; a.bend = damp(a.bend, a.spin, 9, dt); const s = Math.sin(a.yaw), c = Math.cos(a.yaw);
    // A low wall straight ahead: over it, with a small hop that begins early enough
    if (!jump && !a.up && !a.inside && a.v > 1.2) { const d = 0.75 + a.v * 0.17; let top = -99; for (const e of [d, d - a.v * dt * 0.5, d + 0.25]) top = Math.max(top, ph.ground(P.x + s * e, P.z + c * e, P.y + 1.05).y - this.level.heightAt(P.x + s * e, P.z + c * e)); if (top > STEP - 0.06 && top < 1.0 && ph.ground(P.x + s * d, P.z + c * d, P.y + 1.05).y > P.y + STEP - 0.06) { a.up = true; a.small = true; a.vy = HOP; a.v0 = a.v; a.leap = P.y; a.out = null; } }
    if (!jump && !a.up && a.block > 0.16 && a.hops < 3) { let top = -99; for (const d of [0.65, 0.9, 1.15]) top = Math.max(top, ph.ground(P.x + s * d, P.z + c * d, P.y + 1.1).y - P.y); if (top > STEP - 0.05 && top < 0.95 && a.over < 0.05) { a.hops++; a.up = a.small = true; a.vy = HOP; a.v0 = Math.max(a.v, 3); a.leap = P.y; a.out = null; } }
    // Out of the sea onto a ledge of rock: one leap, as high as it has to be
    if (!jump && !a.up && a.over > 0.05 && a.block > 0.1) { let top = -99; for (const d of [0.7, 1.1, 1.6]) top = Math.max(top, this.level.heightAt(P.x + s * d, P.z + c * d) - P.y); if (top > STEP - 0.05 && top < 3.2) { a.up = a.small = a.began = true; a.vy = Math.sqrt(2 * UPWARD * (top + 0.5)); a.v0 = Math.max(a.v, 4.5); a.leap = P.y; a.out = null; a.block = 0; } }
    if (jump && !a.up) { const roof = a.inside ? 1e9 : ph.ceiling(P.x, P.z, P.y + 1, 0.4) - P.y; a.up = true; a.small = roof < 14; a.vy = (roof < 14 ? HOP * 0.8 : LEAP); a.v0 = a.v; a.leap = P.y; a.out = null; a.began = true; }
    const fast = Math.max(a.v, Math.abs(a.vy)), n = Math.max(1, Math.ceil((fast * dt) / lerp(0.12, 0.21, smooth(8, 30, a.v)))), h = dt / n;
    for (let i = 0; i < n; i++) {
      const px = P.x, pz = P.z, d = a.v * h, may = (X, Z) => a.up || this.#may(a, X, Z, swim); if (d > 1e-5) { const x = px + s * d, z = pz + c * d; if (may(x, z)) { P.x = x; P.z = z; } else if (Math.abs(s) > 0.2 && may(x, pz)) P.x = x; else if (Math.abs(c) > 0.2 && may(px, z)) P.z = z; }
      this.#crowd(a); if (!a.inside) { const wx = P.x, wz = P.z; if (this.#fit(a)) { const l = Math.hypot(P.x - wx, P.z - wz); if (l > 0.42 || (l > 1e-4 && !may(P.x, P.z))) { P.x = px; P.z = pz; } } }
      const g = ph.ground(P.x, P.z, P.y + (a.up ? 0.18 : STEP), 0.04), top = a.inside ? -99 : this.top(P.x, P.z, calm) - SINK, y = Math.max(g.y, top); a.on = top > g.y + 0.02 ? null : g.col;
      if (a.up) { a.vy = Math.max(-FALL, a.vy - (a.vy > 0 ? UPWARD : DOWNWARD) * h); if (!a.inside && !a.small && a.vy < -7 && P.y - y < 3.2) a.vy = Math.min(-7, a.vy + 46 * h); P.y += a.vy * h; if (P.y <= y) { P.y = y; if (a.vy <= 0 && (a.small || a.inside || this.good(P.x, P.z))) { a.up = a.small = false; a.out = null; a.landed = a.leap - y; a.vy = 0; } else a.vy = Math.max(a.vy, 1.5); } }
      else if (P.y - y > 0.55) { a.up = true; a.small = P.y - y < 2.5; a.vy = 0; a.v0 = a.v; a.leap = P.y; } else P.y = y;
    }
    const went = ((P.x - x0) * s + (P.z - z0) * c) / Math.max(dt, 1e-3); if (went < a.v * 0.85) a.v = Math.max(0, damp(a.v, Math.max(0, went), a.up ? 5 : 16, dt)); a.block = want > 0.5 && went < Math.min(want, 3) * 0.2 && !a.up ? a.block + dt : 0;
    // Wedged in: it has tried every way for a while, and is still here
    if (want > 0.5 && a.here && Math.hypot(P.x - a.here.x, P.z - a.here.z) < 0.6) { if (went < want * 0.3) { a.held += dt; a.tried += Math.abs(a.spin * dt); } if (a.held > 2.5 && a.tried > 4) { this.leave(a); a.held = a.tried = 0; } } else if (want > 0.5 || !a.here) { (a.here ||= new V()).copy(P); a.held = a.tried = a.hops = 0; }
    a.h = a.up || a.h == null || Math.abs(a.h - P.y) > 0.9 ? P.y : damp(a.h, P.y, 20, dt); let lean = 0; if (!a.up) { const e = 0.40 + a.v * 0.012, at = (x, z) => Math.max(ph.ground(x, z, P.y + 0.5).y, a.over > -0.5 ? this.top(x, z, calm * 0.6) - SINK : -99), f = at(P.x + s * e, P.z + c * e), b = at(P.x - s * e, P.z - c * e); if (Math.abs(f - b) < 0.9 + a.v * 0.02) lean = clamp(-Math.atan2(f - b, 2 * e), -0.45, 0.45); } a.lean = damp(a.lean, lean, 9, dt); a.roll = damp(a.roll, clamp(-a.bend * a.v * 0.0075, -0.26, 0.26), 6, dt);
  }
  /** Wedged in: one leap up, and over to where there is room. */
  leave(a) { a.out = this.spot(a.pos.x, a.pos.z, { yaw: a.yaw, far: 160 }); if (!a.out) return; a.outT = this.game.level.time + 2; a.up = a.began = true; a.small = false; a.vy = 15; a.v0 = a.v; a.leap = a.pos.y; }
  /** In the air: how it has to change its way so that it comes down well. Gives back which way to turn, or null: as she likes. */
  #fly(a, dt) {
    if (a.inside || a.small) return null; const L = this.level, P = a.pos, s = Math.sin(a.yaw), c = Math.cos(a.yaw), here = this.good(P.x, P.z); let aim = null;
    // Something high in front of it, such as a roof: over it, in one long swing
    let need = -1e9; for (const t of [0.10, 0.22, 0.36, 0.52, 0.70]) { const x = P.x + s * a.v * t, z = P.z + c * a.v * t, T = this.#top(x, z); if (T - L.heightAt(x, z) < 0.6) continue; const at = P.y + a.vy * t - 0.5 * (a.vy > 0 ? UPWARD : DOWNWARD) * t * t; if (at < T + 1.2) need = Math.max(need, (T + 1.4 - P.y) / t + 0.5 * DOWNWARD * t); } if (need > a.vy) a.vy = Math.min(need, a.vy + 85 * dt, 24);
    // How long until it is down, and is it good there? If not, it comes down before that
    const H = L.heightAt(P.x, P.z), up = Math.max(0, a.vy), top = P.y + (up * up) / (2 * UPWARD), left = up / UPWARD + Math.sqrt((2 * Math.max(0, top - H)) / DOWNWARD) + 0.15, D = a.v * left;
    if (D > 3 && !this.good(P.x + s * D, P.z + c * D)) { let to = null; for (let k = 1.12; k > 0.05 && to == null; k -= 0.09) if (this.good(P.x + s * D * k, P.z + c * D * k)) to = D * k; if (to != null) a.v += clamp(to / left - a.v, -42 * dt, 8 * dt); else if (outAt(P.x + s * D * 0.5, P.z + c * D * 0.5) > -8) a.v = Math.max(9, a.v - 40 * dt); }
    if (here) { a.out = null; return null; }
    // Nothing good below: it stays up and goes to where there is
    const low = Math.max(this.#top(P.x, P.z), this.water(P.x, P.z)) + 1.7; if (P.y < low + 2) a.vy = Math.max(a.vy, Math.min(9, (low - P.y) * 5)); if (left < 0.9 || (outAt(P.x, P.z) > -3 && !this.bears(P.x, P.z))) { if (!a.out || this.game.level.time - a.outT > 0.7) { a.out = this.spot(P.x, P.z, { yaw: a.yaw, far: 160 }); a.outT = this.game.level.time; } if (a.out) { aim = Math.atan2(a.out.x - P.x, a.out.z - P.z); const l = Math.hypot(a.out.x - P.x, a.out.z - P.z), w = clamp(l * 1.6, 4, 13); a.v += clamp(w - a.v, -45 * dt, 24 * dt); } } return aim;
  }
}
export { rnd };
