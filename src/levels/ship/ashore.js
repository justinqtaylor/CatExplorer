import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { flat } from '../../entities/follower.js';
import { powderAt } from '../alps/layout.js';

// Lint away from the ship. It was built to keep a floor in order, and here it finds floors of another kind: deep snow, sand, and a yard with hens in it.
// How such a scene works is said in levels/visits.js. They stay here, next to robot.js, which brings them along. Nobody says anything, there is nothing to get, and nothing announces it.

const V = THREE.Vector3, PI = Math.PI, tmp = new V(), past = new V(), rnd = (a, b) => a + (b - a) * Math.random(), to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), off = (q, a, d, o = new V()) => o.set(q.x + Math.sin(a) * d, q.y, q.z + Math.cos(a) * d);
/** Where Lint is, as it is drawn */
const here = (b) => new V(b.x, b.pos.y, b.z);
/** A lane of lines behind it, `gap` apart, as a rake leaves them: how far it has come since the last time, and whether the rake is down */
class Rake {
  constructor(map, gap, [w, l, deep], step) { this.map = map; this.at = [-1.5, -0.5, 0.5, 1.5].map((k) => k * gap); this.w = w; this.l = l; this.deep = deep; this.step = step; this.last = null; }
  /** Lint is at P and looks along yaw. The lines begin behind it */
  pull(P, yaw, down = 1) { const q = off(P, yaw, -0.15, tmp); if (!this.last || down < 0.05 || flat(this.last, q) > 0.6) { this.last = q.clone(); return 0; } const d = flat(this.last, q), n = Math.floor(d / this.step); if (!n) return 0; const a = to(this.last, q), c = Math.cos(a), s = Math.sin(a); for (let i = 1; i <= n; i++) { const x = this.last.x + s * this.step * i, z = this.last.z + c * this.step * i; for (const k of this.at) this.map.dent(x + c * k, z - s * k, this.w, this.l, a, this.deep * down); } this.last.x += s * this.step * n; this.last.z += c * this.step * n; return this.step * n; }
}

/** Whoever else is along, on feet of his own */
const other = (G) => G.buddies.pack.find((o) => o !== G.robot), idle = (o) => !o.held && o.gone <= 0 && (!o.job || o.loose === true) && !(o.fear > 0);
/** He goes to the first of these places where he can stand, sits down there and looks on. Gives back a question: is he still on his way? */
function watches(s, spots) {
  const o = other(s.game), p = s.p; if (!o || !idle(o)) return () => false; const spot = spots.find((q) => { const y = o.footing(q.x, q.z, p.pos.y, 0.45); if (y !== null) q.y = y; return y !== null; }); s.mate = o; o.act = null; if (!spot) return () => false; const how = { pose: 'stand', speed: 0, look: new V() }; let sat = 0, lost = 0, there = false, fast = 0, v = 0, first = 0;
  o.roam((dt) => { fast = p.speed > 1.8 ? fast + dt : 0; if (s.over || fast > 0.25 || o.fear > 0) { s.mate = null; return null; } const d = flat(o.pos, spot), P = s.robot.f.pos; how.look.set(P.x, P.y + 0.15, P.z); if (!there && first < 1.6 && flat(o.pos, P) < 0.75 && Math.abs(wrapAngle(to(o.pos, P) - to(o.pos, spot))) < 1.5) { first += dt; v = how.speed = 0; how.pose = 'stand'; return how; } /* after you */ if (!there && d > 0.1 && lost < 0.5) { v = damp(v, clamp(d * 2.6, 0.5, 2.6), 8, dt); how.speed = v; how.pose = 'stand'; lost = o.walk(o.round(spot, 0.6, new V()), v, dt, true) ? 0 : lost + dt; return how; } there = true; sat += dt; how.speed = 0; o.yaw = dampAngle(o.yaw, to(o.pos, P), 3, dt); how.pose = sat > 0.7 ? 'sit' : 'stand'; return how; }, 9); return () => !there;
}

// ---------------------------------------------------------------- the Alps: a track through deep snow

/** Snow that has been pressed down: small squares of ground that carry her. 1 is as high as the snow is, 0 is where her paws go without it */
const CELL = 0.1, key = (i, j) => (i + 5000) * 10000 + j + 5000;
class Firm {
  constructor(level) {
    this.map = new Map(); this.level = level; const h0 = level.heightAt, top = level.surfaceAt; // the ground she walks on, for everybody who asks
    level.heightAt = level.physics.heightAt = (x, z) => { const h = h0(x, z); if (!this.map.size) return h; const k = this.at(x, z); return k > 0.002 ? h + Math.max(0, top(x, z) - 0.02 - h) * k : h; };
    level.firmAt = (x, z) => (this.map.size ? this.at(x, z) : 0);
  }
  at(x, z) { const X = x / CELL, Z = z / CELL, i = Math.floor(X), j = Math.floor(Z), u = X - i, v = Z - j, g = (a, b) => this.map.get(key(a, b)) || 0; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; }
  press(x, z, k, r = 0.18, edge = 0.24) { const n = Math.ceil((r + edge) / CELL), I = Math.round(x / CELL), J = Math.round(z / CELL); for (let i = I - n; i <= I + n; i++) for (let j = J - n; j <= J + n; j++) { const w = k * smooth(r + edge, r, Math.hypot(i * CELL - x, j * CELL - z)); if (w > 0.01) { const q = key(i, j); if (w > (this.map.get(q) || 0)) this.map.set(q, w); } } }
  /** New snow on top of it */
  melt(k) { for (const [q, w] of this.map) { if (w - k < 0.01) this.map.delete(q); else this.map.set(q, w - k); } }
}

/** She goes through snow up to her belly. It comes past her with its brush down, throws the snow aside, and leaves a firm lane with fine lines in it, as the machines do down in the valley. She walks on top of it from then on */
const lane = {
  id: 'v_lane', who: 'robot', far: 9, leash: 10, apart: 1.6, rest: 14,
  ready(v, p, R) {
    const L = v.level, W = L.weather; const x = p.pos.x + p.vel.x * 0.9, z = p.pos.z + p.vel.z * 0.9; this.deep = p.grounded && !p.surface && powderAt(x, z) > 0.35 && L.firmAt(x, z) < 0.5 && p.speed > 0.5 && p.speed < 6.5 ? (this.deep || 0) + 0.2 : 0; /* she is on her way into it */ if (this.deep < 0.3 || W.phase === 'storm' || W.amount > 0.5 || flat(R, p.pos) > 4 || R.flies) return null; this.deep = 0; return { pos: p.pos.clone() };
  },
  *play(s, at, v) {
    const { robot: R, p } = s, f = R.f, G = s.game, L = v.level, firm = L.firm, rake = new Rake(L.trail, 0.11, [0.036, 0.05, 1], 0.045), T = new V(); let dir = Math.atan2(p.vel.x, p.vel.z), v1 = Math.max(1, p.speed), down = 0, run = 0, still = 0, bare = 0, lost = 0, fast = 0, hiss = 0, asked = false; f.say('yes', 0.7);
    for (let t = 0; t < 90; t += s.dt) {
      const P = f.pos, dt = s.dt, go = p.speed > 0.35 && p.grounded; at.pos.copy(p.pos); if (go) { dir = dampAngle(dir, Math.atan2(p.vel.x, p.vel.z), 5, dt); still = 0; asked = false; } else still += dt; fast = p.speed > 7.5 || (p.surface && p.grounded) ? fast + dt : 0; if (fast > 0.5 || lost > 0.7 || p.host) break;
      // In front of her, and a little further ahead the faster she goes. From behind it comes past at her side
      const lead = 0.95 + 0.2 * p.speed, x = P.x - p.pos.x, z = P.z - p.pos.z, on = x * Math.sin(dir) + z * Math.cos(dir), by = x * Math.cos(dir) - z * Math.sin(dir), ahead = on > 0.42; off(p.pos, dir, lead + 0.6, T); if (!ahead && Math.abs(by) < 0.75) { const k = by < 0 ? -1 : 1; off(p.pos, dir, Math.min(on + 1.1, 0.8), T); T.x += Math.cos(dir) * k * 0.72; T.z -= Math.sin(dir) * k * 0.72; }
      const want = still > 0.25 && ahead ? 0 : clamp(p.speed + (lead - on) * 2.4, ahead ? 0 : 1.6, 8.5); v1 = damp(v1, want, want > v1 ? 7 : 5, dt); if (v1 > 0.05) { lost = f.walk(T, v1, dt) ? 0 : v1 > 0.5 ? lost + dt : 0; } else v1 = 0;
      const powder = powderAt(P.x, P.z); down = damp(down, ahead && powder > 0.04 ? 1 : 0, 9, dt); const d = rake.pull(P, f.yaw, down); if (d) { run += d; firm.press(rake.last.x, rake.last.z, smooth(0, 0.5, run) * down); } else if (down < 0.05) run = 0;
      bare = powder < 0.04 && powderAt(p.pos.x, p.pos.z) < 0.1 ? bare + dt : 0; if (bare > 0.5) break;
      const work = down * smooth(0.15, 1.2, v1) * smooth(0, 0.35, powder); if (work > 0.1) { spray(G, P, f.yaw, v1, work); if ((hiss -= dt) < 0) { hiss = 0.16; s.A.hiss({ f0: 1500, f1: 1100, t: 0.24, g: 0.03 * work * smooth(12, 1, flat(G.camera.position, P)), q: 0.6 }); } }
      if (still > 1.4 && !asked && ahead) { asked = true; f.say('ask', 0.6); } if (still > 9) break;
      f.step = 1; /* no single prints: what it leaves is the lane */ R.is({ speed: v1, sweep: -34 * down, look: still > 0.5 ? s.herEye : off(P, f.yaw, 1.5, past).setY(P.y + 0.12), mood: still > 0.5 ? { high: 0.02, tilt: asked ? 0.25 : 0 } : { high: -0.012, cap: 0.8, fx: 0.1 } }); yield;
    }
    // It blows the snow off itself, and falls in behind her again
    if (lost > 0.7 || fast > 0.5) return; s.good = true; yield* s.wait(0.9, (t) => { v1 = damp(v1, 0, 8, s.dt); if (v1 > 0.05) f.walk(off(f.pos, f.yaw, 1, T), v1, s.dt); R.is({ speed: v1, look: s.herEye, mood: { high: 0.03, cap: 1.05, tilt: Math.sin(t * 16) * 0.14 * smooth(0.9, 0.5, t), wide: 1 } }); if (t < s.dt) s.A.hiss({ f0: 2600, f1: 900, t: 0.3, g: 0.05, q: 0.7 }); if (t < 0.35) for (let i = 0; i < 2; i++) flake(G, f.pos, rnd(-PI, PI), rnd(0.6, 1.3), rnd(0.8, 1.5), 0.1, 0.14); }); f.say('hello', 0.6);
  },
};
/** A bit of snow in the air: from `up` above q, along `a` */
const flake = (G, q, a, v, rise, out, up) => G.particles.emit({ x: q.x + Math.sin(a) * out, y: q.y + up, z: q.z + Math.cos(a) * out, vx: Math.sin(a) * v, vy: rise, vz: Math.cos(a) * v, g: -5.5, drag: 1.2, life: rnd(0.5, 0.9), size: rnd(0.02, 0.07), grow: 0.14, r: 1.1, gr: 1.14, b: 1.22, a: rnd(0.35, 0.8) });
/** To both sides, out of the brush */
function spray(G, P, yaw, v, k) { const q = tmp.copy(P); q.x += Math.sin(yaw) * 0.2; q.z += Math.cos(yaw) * 0.2; q.y = G.level.surfaceAt?.(q.x, q.z) ?? P.y; for (let i = 0; i < 8; i++) if (Math.random() < k) { const s = i % 2 ? 1 : -1; flake(G, q, yaw + s * rnd(0.6, 1.25), 0.4 + v * rnd(0.2, 0.55), rnd(1.1, 2.6), 0.1, 0.03); } }

// ---------------------------------------------------------------- Salt Cay: rings in the sand

/** She rests on open sand. It draws rings around her, one outside the other, like the ones round a stone that has fallen into water, and stands beside it to see what has become of it */
const RINGS = [0.66, 0.96, 1.26], AWAY = 1.85;
const rings = {
  id: 'v_rings', who: 'robot', far: 5, leash: 8, rest: 150,
  ready(v, p, R) {
    const L = v.level; if (p.idle < 2.4 || !p.grounded || p.surface || p.speed > 0.05 || flat(R, p.pos) > 3 || L.indoors?.(p.pos) > 0.1 || R.flies) return null; const c = p.pos.clone(), sand = (x, z) => L.firm({ x, z }) && L.terrain.slopeAt(x, z) < 0.3 && L.terrain.coverAt(x, z, 2) < 0.12 && L.terrain.coverAt(x, z, 1) < 0.2 && L.terrain.coverAt(x, z, 1) > -0.3;
    for (let i = 0; i < 12; i++) for (const r of [...RINGS, AWAY - 0.25]) { const q = off(c, i * PI / 6, r), y = R.footing(q.x, q.z, c.y, 0.45); if (y === null || Math.abs(y - L.heightAt(q.x, q.z)) > 0.03 || (i % 3 === 0 && !sand(q.x, q.z))) return null; } const o = other(v.game); return o && !idle(o) ? null : { pos: c, c };
  },
  *play(s, { c }, v) {
    const { robot: R, p } = s, f = R.f, G = s.game, L = v.level, rake = new Rake(L.prints, 0.075, [0.021, 0.034, 0.95], 0.026), dir = Math.random() < 0.5 ? 1 : -1, stays = () => flat(p.pos, c) < 0.3 && p.speed < 0.6, q = new V(); let v1 = 0, a = to(c, f.pos);
    /** Along a circle: where it is on it, and on it goes */
    const round = function* (r0, r1, turn, down) { for (let u = 0, lost = 0; u < turn && lost < 0.5; ) { if (!stays()) return false; const r = r0 + (r1 - r0) * smooth(0, 1, u / turn), end = down ? smooth(-0.1, 0.5, turn - u) : 1; v1 = damp(v1, (down ? 1.35 : 0.9) * Math.max(0.35, end), 5, s.dt); const lead = 0.16 / r; off(c, a + dir * lead, r, q); q.y = f.pos.y; const was = to(c, f.pos); lost = f.walk(q, v1, s.dt, true) ? 0 : lost + s.dt; f.yaw = dampAngle(f.yaw, was + dir * (PI / 2 + 0.05), 14, s.dt); const now = to(c, f.pos), d = Math.max(0, dir * wrapAngle(now - a)); a = now; u += d; const got = rake.pull(f.pos, f.yaw, down ? 1 : 0); if (got && Math.random() < 0.35) dust(G, f.pos, f.yaw); R.is({ speed: v1, sweep: down ? -20 : 0, look: u % 2.6 < 1.5 ? off(f.pos, f.yaw, 0.6, past) : s.herEye, mood: { high: down ? -0.012 : 0.015, cap: 0.95, fx: down ? 0.08 : 0 } }); yield; } return true; };
    const o = other(G), w = o ? to(c, o.pos) : 0, going = watches(s, [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, PI].map((k) => off(c, w + k, AWAY + 0.3))); f.say('ask', 0.5); for (let t = 0; t < 4 && going(); t += s.dt) { if (!stays()) return; f.yaw = dampAngle(f.yaw, to(f.pos, c), 5, s.dt); R.is({ look: s.herEye, mood: { high: 0.02, tilt: 0.2 } }); yield; } if (!(yield* s.go(R, off(c, a, RINGS[0]), 1.2, { near: 0.1, look: s.herEye }))) return; a = to(c, f.pos); yield* s.wait(0.5, () => { f.yaw = dampAngle(f.yaw, a + dir * PI / 2, 8, s.dt); R.is({ look: past.copy(c).setY(c.y + 0.1), mood: { high: 0.02 } }); });
    for (const [i, r] of RINGS.entries()) { if (i && !(yield* round(RINGS[i - 1], r, 0.55, false))) break; s.A.hiss({ f0: 900, f1: 700, t: 0.5, g: 0.02, q: 0.5 }); if (!(yield* round(r, r, 2 * PI + 0.08, true))) break; if (i === RINGS.length - 1) s.good = true; }
    if (!s.good) { yield* s.wait(0.5, () => { f.yaw = dampAngle(f.yaw, to(f.pos, p.pos), 6, s.dt); R.is({ look: s.herEye }); }); return; }
    // Out of the picture, and then it looks at it: this way, and that way
    const edge = [0.35, 0.8, 1.3, 1.9].map((k) => off(c, a + dir * k, AWAY)).find((q) => f.free(q.x, q.z)) || off(c, a + dir * 0.35, AWAY); yield* s.go(R, edge, 1, { near: 0.08, look: s.herEye, secs: 4 }); yield* s.wait(0.6, () => { f.yaw = dampAngle(f.yaw, to(f.pos, c), 7, s.dt); R.is({ look: c }); }); if (!stays()) return; f.say('yes', 0.8);
    yield* s.wait(3.4, (t) => { const w = to(f.pos, c); past.set(c.x + Math.cos(w) * Math.sin(t * 1.9) * 0.9, c.y, c.z - Math.sin(w) * Math.sin(t * 1.9) * 0.9); R.is({ look: past, mood: { high: 0.03, cap: 1.05, wide: 1, tilt: 0.3 * Math.sin(t * 1.4) } }); }); f.say('glad', 0.7); yield* s.wait(0.34, (t, u) => R.is({ pose: 'hop', free: true, up: Math.sin(u * PI) * 0.08, look: s.herEye, mood: { high: 0.03, wide: 1, lamp: 1.3 } }));
    for (let t = 0; t < 25 && stays(); t += s.dt) { R.is({ look: s.herEye, mood: { high: 0.01, cap: 0.95 } }); yield; }
  },
};
const dust = (G, P, yaw) => G.particles.emit({ x: P.x - Math.sin(yaw) * 0.15 + rnd(-0.08, 0.08), y: P.y + 0.03, z: P.z - Math.cos(yaw) * 0.15 + rnd(-0.08, 0.08), vx: rnd(-0.2, 0.2), vy: rnd(0.1, 0.3), vz: rnd(-0.2, 0.2), g: -0.8, drag: 2, life: 0.6, size: 0.04, grow: 0.12, r: 0.93, gr: 0.88, b: 0.78, a: 0.28 });

// ---------------------------------------------------------------- the farm: a yard with hens in it

/** Behind a brush there is always something to eat. They come one after the other and walk along behind it in a line, and it does not know what to make of that. When it stops they stop, when it looks round nobody has done anything, and it can't drive away from them either. In the end one of them finds out how warm its back is */
const SLOT = [0.66, 0.4], WARM = [0, 0.108, -0.045];
const train = {
  id: 'v_train', who: 'robot', far: 13, leash: 15, rest: 120,
  ready(v, p, R) {
    const L = v.level, D = L.dog; if (!p.grounded || p.host || p.speed > 3 || L.indoors(p.pos) > 0.1 || R.flies || flat(R, p.pos) > 5) return null; const all = L.hens.filter((h) => !h.drive && h.state !== 'flee' && !h.call && flat(h.pos, p.pos) < 11 && flat(h.pos, p.pos) > 0.9 && Math.abs(h.pos.y - p.pos.y) < 0.6).sort((a, b) => flat(a.pos, R) - flat(b.pos, R)); if (all.length < 4 || flat(all[0].pos, p.pos) > 6.5) return null;
    // In front of her, as the camera sees it. If there's no room for it, round her. It ends on the side where nobody else sits
    const e = v.game.camera.position, w0 = to(e, p.pos), o = other(v.game), side = o && Math.sin(to(p.pos, o.pos) - w0) < 0 ? -1 : 1; for (const w of [0, 0.35, -0.35, 0.7, -0.7, null]) for (const r of [2.6, 2.2, 1.9]) { const c = w === null ? p.pos.clone() : off(p.pos, w0 + w, r + 1.1); c.y = p.pos.y; let ok = Math.abs(flat(D.pos, c) - r) > 1 && Math.abs(flat(p.pos, c) - r) > 0.8; for (let i = 0; i < 20 && ok; i++) { const q = off(c, i * PI / 10, r); ok = R.footing(q.x, q.z, c.y, 0.5) !== null; } if (ok) return { pos: p.pos.clone(), c, r, all, end: w === null ? w0 + 0.6 : to(c, p.pos) + 0.35 * side }; } return null;
  },
  *play(s, { c, r, all, end }, v) {
    const { robot: R, p } = s, f = R.f, G = s.game, L = v.level, A = s.A, way = [], list = all.sort((a, b) => a.brood - b.brood).map((h, i) => ({ h, d: { v: 0, yaw: h.yaw, tip: 0, puff: 0, up: 0 }, wait: 0.5 + i * 0.3 + Math.random() * 0.2, ph: Math.random() * 6, i })), T = new V(); let total = 0, v1 = 0, a = 0, crumbs = 0, cluck = 1, hurry = 0, rider = null, frozen = 0; const dir = Math.abs(wrapAngle(to(c, f.pos) + PI / 2 - f.yaw)) < PI / 2 ? 1 : -1;
    const kids = L.toys.find((t) => t.id === 'babies'); s.ends.push(() => { for (const { h, d } of list) if (h.drive === d) { h.drive = null; h.t = rnd(0.2, 2); h.state = 'peck'; } });
    /** A place on the way it has come, so far behind it */
    const back = (d) => { let u = total - d; for (let i = way.length - 1; i > 0; i--) if (way[i - 1].s <= u) { const m = way[i - 1], n = way[i], k = clamp((u - m.s) / (n.s - m.s || 1)); return T.set(m.x + (n.x - m.x) * k, 0, m.z + (n.z - m.z) * k); } return way.length ? T.set(way[0].x, 0, way[0].z) : T.copy(f.pos); };
    s.each = (dt) => {
      const P = f.pos, l = way.at(-1); if (!l || flat(l, P) > 0.06) { if (l) total += flat(l, P); way.push({ x: P.x, z: P.z, s: total }); if (way.length > 220) way.shift(); } if (kids) kids.shy = Math.max(kids.shy, 0.4); if (frozen > 0) frozen -= dt; if (!rider && p.speed > 4.5 && list.some(({ h }) => flat(h.pos, p.pos) < 1.5)) s.quit = true; // she runs right through them
      for (const k of list) {
        const { h, d } = k; if ((k.wait -= dt) > 0 || k === rider) continue; if (h.drive !== d) { h.drive = d; if (k.i < 3) A.cluck(); } let q = k.goal ? k.goal() : back(SLOT[0] + SLOT[1] * k.i); const w = flat(h.pos, q); d.yaw = w > 0.12 ? to(h.pos, q) : to(h.pos, P); for (const o of [p, s.mate]) if (o && w > 0.12) { const n = flat(h.pos, o.pos), e = wrapAngle(to(h.pos, o.pos) - d.yaw), room = o === p ? 0.55 : 0.75; if (n < room && n < w + 0.2 && Math.abs(e) < 1.5) d.yaw += (e > 0 ? -1 : 1) * (1.6 - Math.abs(e)) * smooth(room, room - 0.25, n); } /* round her, and round whoever sits with her */ const pre = list[k.i - 1], tight = pre && !k.goal && flat(h.pos, pre.h.pos) < 0.3 && Math.abs(wrapAngle(to(h.pos, pre.h.pos) - h.yaw)) < 1;
        d.v = frozen > 0 || w < 0.1 || tight ? 0 : clamp(w * 2.4, 0.3, hurry ? 3.4 : 2.3); d.puff = hurry && d.v > 1.4 ? 0.7 : 0; k.ph += dt; const eats = frozen <= 0 && d.v < 0.3 && Math.sin(k.ph * 0.9 + k.i) > -0.2; d.tip = eats ? Math.max(0, Math.sin(k.ph * 7)) : 0;
      }
      if ((cluck -= dt) < 0) { cluck = hurry ? 0.35 : rnd(0.9, 2.2); if (frozen <= 0) A.cluck(); }
    };
    /** On along the circle for so many radians, and `on` until it is where she sees it best */
    const drive = function* (turn, speed, look, on) { let u = 0, lost = 0; a = to(c, f.pos); while ((u < turn || (on && Math.abs(wrapAngle(a - end)) > 0.2 && u < turn + 6.4)) && lost < 0.6) { const w = a + dir * (0.3 / r); off(c, w, r + (flat(f.pos, c) - r) * 0.7, T); T.y = f.pos.y; const past_ = f.round(T, 0.7, past); v1 = damp(v1, speed, 3.5, s.dt); lost = f.walk(past_, v1, s.dt, true) ? 0 : lost + s.dt; const now = to(c, f.pos); u += Math.max(0, dir * wrapAngle(now - a)); a = now; if ((crumbs -= s.dt * v1) < 0) { crumbs = 0.09; crumb(G, f.pos, f.yaw); } R.is({ speed: v1, sweep: -26, look: look?.() ?? off(f.pos, f.yaw, 0.8, past), mood: { high: -0.005, cap: 0.95, fx: 0.06 } }); yield; } return lost < 0.6; };
    const halt = function* (secs, o) { yield* s.wait(secs, (t) => { v1 = damp(v1, 0, 12, s.dt); if (v1 > 0.04) f.walk(off(f.pos, f.yaw, 1, T), v1, s.dt, true); R.is({ speed: v1 > 0.04 ? v1 : 0, ...(typeof o === 'function' ? o(t) : o) }); }); }, first = () => past.copy(list[0].h.pos).setY(list[0].h.pos.y + 0.3).clone();
    // It sweeps a little, and that is all it takes
    { const w = to(G.camera.position, p.pos), o = other(G), k = o && Math.sin(to(p.pos, o.pos) - w) < 0 ? -1 : 1; watches(s, [1.45, 1.8, -1.45, -1.8, 2.3, -2.3].map((m) => off(p.pos, w + m * k, 0.85))); } // at her side, not in front of the picture
    const start = off(c, to(c, f.pos), r); if (!(yield* s.go(R, start, 1.3, { near: 0.14, look: list[0].h.pos, secs: 7 }))) return; yield* s.wait(1.5, (t) => { f.yaw = dampAngle(f.yaw, to(c, f.pos) + dir * PI / 2 + Math.sin(t * 5) * 0.35, 7, s.dt); if ((crumbs -= s.dt) < 0) { crumbs = 0.05; crumb(G, f.pos, f.yaw); } R.is({ sweep: -28, look: off(f.pos, f.yaw, 0.4, past), mood: { high: -0.012, cap: 0.86, fx: 0.08 } }); });
    if (!(yield* drive(s.first ? 1.9 : 1.2, 0.8))) return;
    // Is there anybody? Nobody
    for (const go of s.first ? [0.55, 0.3, 0] : [0]) { f.say('ask', 0.5); frozen = 1.7; yield* halt(1.7, (t) => ({ look: t > 0.25 ? first() : null, mood: { high: 0.03, wide: 1, tilt: 0.3 * smooth(0.6, 0.9, t) } })); if (go && !(yield* drive(go, go > 0.4 ? 0.8 : 1.1))) return; }
    // Then faster
    f.say('low', 0.6); hurry = 1; if (!(yield* drive(s.first ? 3.4 : 2, 2.1, () => (Math.sin(total * 2.2) > 0.3 ? first() : null), true))) return; hurry = 0;
    // They are still there. It gives up, and they have a look at the ground all round it
    const seat = new V(), top = () => f.body.b.body.localToWorld(seat.set(...WARM)); for (const k of list) { const w = to(f.pos, G.camera.position) + 1 + (k.i * (2 * PI - 2)) / Math.max(1, list.length - 1); k.goal = () => off(f.pos, w, k.h.brood ? 0.8 : 0.5, T); } /* the side toward her stays free */ yield* halt(1.6, (t) => ({ look: t < 0.8 ? first() : s.herEye, mood: { cap: 0.55, high: -0.012, tilt: -0.15 } }));
    const k = list.filter((o) => !o.h.brood && o.h.drive === o.d).sort((m, n) => flat(m.h.pos, f.pos) - flat(n.h.pos, f.pos))[0]; if (!k) { s.good = true; return; } rider = k; const { h, d } = k, from = h.pos.clone(), sit = () => { top(); h.pos.x = seat.x; h.pos.z = seat.z; d.up = seat.y - 0.135 - L.heightAt(seat.x, seat.z); d.yaw = f.yaw; d.v = 0; }; yield* s.wait(0.5, () => { d.v = 0; d.tip = 0; d.yaw = to(h.pos, f.pos); R.is({ look: past.copy(h.pos).setY(h.pos.y + 0.3), mood: { wide: 1 } }); }); A.cluck(); from.copy(h.pos);
    yield* s.wait(0.45, (t, u) => { top(); h.pos.x = from.x + (seat.x - from.x) * u; h.pos.z = from.z + (seat.z - from.z) * u; d.up = (seat.y - 0.135 - L.heightAt(seat.x, seat.z)) * u + Math.sin(u * PI) * 0.2; d.puff = 1; d.v = 0; h.v = 0; R.is({ look: past.copy(h.pos).setY(h.pos.y + d.up + 0.3) }); }); f.say('no', 0.35); G.note(s.id); s.good = true;
    yield* s.wait(s.first ? 8 : 6, (t) => { sit(); h.yaw = dampAngle(h.yaw, f.yaw, 5, s.dt); d.puff = t < 0.4 ? 0.8 : 0.35 * smooth(0.8, 1.6, t); d.tip = 0; s.see(past.copy(h.pos).setY(h.pos.y + d.up + 0.3)); R.is({ look: t % 4 < 1.6 ? past.clone() : s.herEye, mood: { cap: t < 1.2 ? 0.4 : 0.8, high: -0.02, tilt: 0.12 * Math.sin(t * 1.1), lamp: 0.9 } }); });
    const down = off(f.pos, f.yaw + PI * 0.6, 0.55).clone(), y = d.up; A.cluck(); yield* s.wait(0.4, (t, u) => { h.pos.x = seat.x + (down.x - seat.x) * u; h.pos.z = seat.z + (down.z - seat.z) * u; d.up = y * (1 - u) + Math.sin(u * PI) * 0.1; d.yaw = to(f.pos, down); d.puff = 0.8; R.is({ look: s.herEye }); }); d.up = 0; d.puff = 0; f.say('hello', 0.5); yield* s.wait(0.7, () => R.is({ look: s.herEye, mood: { high: 0.02, cap: 1 } }));
  },
};
/** Grain and dust, out of the brush */
function crumb(G, P, yaw) { const x = P.x + Math.sin(yaw) * 0.2, z = P.z + Math.cos(yaw) * 0.2; for (let i = 0; i < 3; i++) { const g = i < 2, a = yaw + rnd(-1.3, 1.3); G.particles.emit({ x, y: P.y + 0.03, z, vx: Math.sin(a) * rnd(0.2, 0.7), vy: g ? rnd(0.5, 1.1) : 0.2, vz: Math.cos(a) * rnd(0.2, 0.7), g: g ? -5 : -0.3, drag: g ? 0.6 : 2.4, life: g ? 0.45 : 0.9, size: g ? 0.016 : 0.05, grow: g ? 0 : 0.14, ...(g ? { r: 0.95, gr: 0.74, b: 0.3, a: 1 } : { r: 0.62, gr: 0.52, b: 0.4, a: 0.2 }) }); } }

const LISTS = { alps: [lane], beach: [rings], farm: [train] };
/** Puts them on the list of this level, as soon as there is one. Called once for every level, see robot.js */
export async function ashore(level) {
  const L = LISTS[level.id], T = L && level.toys?.find((t) => t.id === 'visits'); if (!T) return; if (level.id === 'alps') { level.firm = new Firm(level); level.weather.when('storm', () => { for (let i = 1; i < 21; i++) level.later(i * 1.8, () => level.firm.melt(0.055)); }); }
  while (!T.Scene) await new Promise((f) => setTimeout(f, 300)); if (!T.list.some((o) => o.who === 'robot')) T.list.push(...L.map((o) => ({ ...o, cool: 0, ready(v, p, b) { return v.list.some((k) => { const all = k.rest || 90; return k !== this && k.cool > all - 20 && k.cool <= all; }) ? null : o.ready.call(this, v, p, b); } }))); // never right after something else has happened
}
