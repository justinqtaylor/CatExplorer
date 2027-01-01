import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU, wrapAngle } from '../core/util.js';
import { scatter } from '../world/plants.js';
import { Toy } from './toy.js';

// Comfortable places to curl up in. Every level has some, and one quest that keeps track of them: which have been tried out, and roughly where the others are.
//
// A place is { id, name, hint, at, yaw, ... }
//   id      short, it is part of what is remembered (`nz_<id>`)          name   what it is called once she has been there: 'The hay loft'
//   hint    where to look, by what stands next to it: 'In the barn'      at     where she lies, in the world, or a function that says so
//   yaw     which way she looks when she lies, or a function that says so ask    what the button says: 'Curl up in the hay'
//   ball    only on the small world: the same place as `at`, on the ball (planet/ball.js)
//   reach   how near she has to be for it (1.3 m), up how high she can hop onto it (1.3 m)
//   soft    how it sounds when she treads on it: 'straw', 'cloth' (as usual) or 'none'
//   own     true: somebody else looks after it already, a lap or a cushion with a toy of its own. Then it is only counted, as soon as she lies there purring.
//   inside  own places where she does not purr: (player) => true while she is settled there
//   behind  what has to be found first, as with an activity              when   () => false while it cannot be used
//   steep   without a view of its own: from how high up the camera has to look at least, over grass for instance (0.5)
//   secret  what it says instead of the hint as long as that has not been found      view   where the camera looks from, if there is no room for the usual one

const V = THREE.Vector3, tmp = new V(), va = new V(), vb = new V(), rnd = (a, b) => a + Math.random() * (b - a);
/** From 0 to 1 at an even pace, with a soft start and a soft end. */
const even = (x, a = 0.2) => (x < a ? (x * x) / (2 * a * (1 - a)) : x > 1 - a ? 1 - ((1 - x) * (1 - x)) / (2 * a * (1 - a)) : (x - a / 2) / (1 - a));
export const NAPS = { id: 'naps', name: 'Places to curl up', hint: 'Somewhere soft, or warm, or just the right size' };
/** The activity for `n` places: two points for each, and four for the last one. */
export const napActivity = (n) => ({ ...NAPS, cap: n * 2 + 4 });

export class Naps extends Toy {
  exit = 'Get up';
  /** `points`: for each place, 0 on the ship, where there is nothing to be had for it but the place. `calm`: () => false while nobody has time for that */
  constructor(level, spots, { about, points = 2, calm, id = NAPS.id } = {}) {
    super(level, id); this.spots = spots; this.points = points; this.calm = calm; this.round = level.frame?.ball ? level.frame : null; /* only the small world has one of these (planet/ball.js); elsewhere a frame is something else */ this.near = 0; this.t = 0;
    level.log?.add({
      id, act: points ? id : undefined, title: NAPS.name, from: 'Something for a cat', about: about || 'A cat knows a good place when she sees one. Lie down in each of them until you purr.', quiet: true, first: true, begun: () => true, done: () => this.left.length === 0,
      count: () => [spots.length - this.left.length, spots.length], next: () => { const s = this.#next(); return s ? `There is one ${this.#where(s, true)}` : ''; }, marks: () => { const s = this.#next(); if (!s || this.#shut(s)) return []; const k = this.#lead(s); return k ? [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 2, label: k.label }] : [{ ...this.#flat(s), r: 7, label: 'Somewhere to curl up' }]; },
      list: () => spots.map((s) => (this.has(s) ? { text: s.name, done: true } : { text: `Not tried yet, ${this.#where(s, true)}` })),
    });
  }
  /** How far she curls up there, 0 to 1, where there is not much room */
  get curls() { return this.on?.curl; }
  has(s) { return this.game.noted(`nz_${s.id}`); }
  get left() { return this.spots.filter((s) => !this.has(s)); }
  at(s, out = tmp) { return out.copy(typeof s.at === 'function' ? s.at() : s.at); }
  #yaw(s) { return typeof s.yaw === 'function' ? s.yaw() : s.yaw; }
  /** A mark that knows the way, on levels where one cannot just point at things */
  #lead(s) { return this.level.lead?.(s.ball || this.at(s, new V()), 'Somewhere to curl up', `nap_${s.id}`); }
  #flat(s) { const p = this.at(s); return { x: p.x, z: p.z, y: p.y + 0.9 }; }
  #shut(s) { return !!s.behind && this.game.hides(s); }
  #where(s, small) { const t = this.#shut(s) ? s.secret || 'Behind a closed door' : s.hint; return small ? t[0].toLowerCase() + t.slice(1) : t; }
  /** The nearest one she has not tried, open ones first. */
  #next() { const p = this.cat.pos; let best = null, bd = 1e9; for (const s of this.left) { const q = this.at(s), d = Math.hypot(q.x - p.x, q.z - p.z) + (this.#shut(s) ? 1e5 : 0); if (d < bd) { bd = d; best = s; } } return best; }

  markers() { return this.left.filter((s) => !s.own && !this.#shut(s) && s.when?.() !== false).map((s) => this.#lead(s) || { pos: this.at(s, new V()), label: 'Somewhere to curl up' }); }
  target(p) {
    if (p.host || !p.grounded || p.model.held || this.rest > 0 || this.calm?.() === false) return null; let best = null, bd = 9; for (const s of this.spots) { if (s.own || s.when?.() === false) continue; const q = this.at(s), dy = q.y - p.pos.y, d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < (s.reach || 1.3) && dy < (s.up || 1.3) && dy > -0.7 && d < bd) { bd = d; best = s; } }
    if (!best) return null; const to = this.at(best, new V()); to.y += 0.15;
    return { pos: to, label: best.ask || 'Curl up here', range: 2.2, weight: bd < 0.85 ? -0.8 : 0.2, /* right beside it, it goes before a mouse or a butterfly that happens to be there */ act: () => this.#in(p, best) };
  }
  #in(p, s) { this.on = s; this.view = s.view || this.#look(s); this.t = 0; this.told = false; this.step = 0; this.from = p.pos.clone(); this.to = this.at(s, new V()); this.hop = Math.max(0.12, 0.2 + (this.to.y - p.pos.y) * 0.45); this.far = this.from.distanceTo(this.to) > 0.35 || this.to.y - p.pos.y > 0.12; const F = this.round; if (F) for (const q of [this.from, this.to]) F.ball(q.x, q.y, q.z, q); /* the ground rolls away under her while she moves */ const a = p.yaw - this.#yaw(s); this.spin = Math.sin(a) > 0 ? -1 : 1; p.attach(this); if (this.far) this.game.audio.jump(); }
  /** Where to look at her from, in a place that has no view of its own: as near as possible to where the camera is anyway, but with all of her in the picture and no wall at its back. */
  #look(s) {
    const { rig } = this.game, W = rig.walls, ph = this.level.physics, a = this.at(s, new V()), look = a.clone().setY(a.y + 0.2), yaw = this.#yaw(s), list = []; if (this.round) return undefined;
    for (let i = 0; i < 24; i++) for (const pitch of [0.36, 0.55, 0.8]) for (const dist of [2.5, 2.1, 1.75]) { if (pitch < (s.steep || 0)) continue; const turn = ((i + 1) >> 1) * (i % 2 ? 1 : -1) * (TAU / 24); list.push({ yaw: rig.yaw + turn, pitch, dist, cost: Math.abs(turn) * 0.45 + (pitch - 0.36) * 0.9 + (2.5 - dist) * 0.9 }); }
    /* whether nothing is between two points, and nothing right behind the second */
    const free = (p, q) => { const x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, l = Math.hypot(x, y, z); return !W || W.ray(p.x, p.y, p.z, x / l, y / l, z / l, l + 0.25) >= l + 0.24; }, from = [-0.32, 0, 0.32].map((d) => new V(a.x + Math.sin(yaw) * d, a.y + 0.24, a.z + Math.cos(yaw) * d)), cam = new V(), side = new V();
    for (const v of list.sort((p, q) => p.cost - q.cost)) {
      const c = Math.cos(v.pitch), dx = Math.sin(v.yaw) * c, dy = Math.sin(v.pitch), dz = Math.cos(v.yaw) * c; cam.set(look.x + dx * v.dist, look.y + dy * v.dist, look.z + dz * v.dist); if (ph.solid(cam.x, cam.y, cam.z, 0.25)) continue; let ok = true; for (let d = 0.35; d < v.dist && ok; d += 0.12) ok = !ph.solid(look.x + dx * d, look.y + 0.06 + dy * d, look.z + dz * d, 0.06);
      if (ok && from.every((p) => free(p, cam)) && [-0.3, 0.3].every((k) => free(look, side.set(cam.x + Math.cos(v.yaw) * k, cam.y, cam.z - Math.sin(v.yaw) * k)))) return { yaw: v.yaw, pitch: v.pitch, dist: v.dist, look, loose: true };
    }
    return undefined;
  }
  /** In, once round on the spot with busy paws, down, and after a while her eyes close. */
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), s = this.on, A = this.game.audio, u = smooth(0, 0.5, t), tread = t > 0.75 && t < 4.1, yaw = this.#yaw(s), F = this.round; if (F) p.pos.lerpVectors(F.here(this.from, va), F.here(this.to, vb), u); else p.pos.lerpVectors(this.from, this.to, u); if (this.far) p.pos.y += Math.sin(u * Math.PI) * this.hop;
    if (was < 0.5 && t >= 0.5) this.#sound(s, 0.16); /* a small circle around the middle of the bed, on her own four feet */ const going = clamp((t - 0.8) / 3.2), was_ = p.yaw, r = 0.14 * smooth(0.02, 0.24, going) * (1 - smooth(0.74, 1, going)); p.yaw = t < 0.8 ? dampAngle(p.yaw, yaw, 9, dt) : t < 4 ? yaw + this.spin * TAU * (even(going) - 1) : dampAngle(p.yaw, yaw, 8, dt); this.spinning = tread && dt > 0 && was >= 0.8 ? clamp(wrapAngle(p.yaw - was_) / dt, -4, 4) : 0; p.pos.x -= this.spin * r * Math.cos(p.yaw); p.pos.z += this.spin * r * Math.sin(p.yaw);
    p.pose = t < 0.5 ? (this.far ? 'rise' : 'walk') : t < 4.15 ? 'stand' : t < 5.9 ? 'loaf' : 'sleep'; p.hostSpeed = tread ? Math.max(0.12, Math.abs(this.spinning) * r) : t < 0.5 && !this.far ? 0.8 : 0; p.happy = Math.max(p.happy || 0, t > 0.8 ? 1 : 0); p.model.purr = damp(p.model.purr || 0, t > 3.4 ? 1 : 0, 2, dt);
    if (tread && (this.step -= dt) < 0) { this.step = 0.26; this.#sound(s, 0.022); } if (t > 6.1 && was <= 6.1) this.#count(s, p);
    if ((t > 0.9 && input.hit('jump')) || (t > 1.2 && (mv.mag > 0.5 || input.hit('act')))) { const a = p.yaw; p.vel.set(Math.sin(a) * 1.9, 2.3, Math.cos(a) * 1.9); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.rest = 0.7; this.on = null; }
  #sound(s, g) { const A = this.game.audio; if (s.soft === 'none') return; if (s.soft === 'straw') A.rustle(g * 1.3); else A.hiss({ f0: 900 + rnd(0, 500), f1: 600, t: 0.16, g: g > 0.1 ? 0.045 : 0.022, q: 1.2 }); }

  /** One more. The last one is worth more than the others. */
  #count(s, p) {
    if (this.has(s)) return; const G = this.game; G.note(`nz_${s.id}`); const n = this.spots.length - this.left.length, all = !this.left.length, up = tmp.copy(p.pos).setY(p.pos.y + 0.4); if (this.points) this.earn(this.points, s.name, up); else if (all) G.hud.pop(0, s.name, up); G.particles.sparkle(up, 8, [1.4, 1.5, 2.2], 0.3); G.audio.gain(all ? 5 : 2);
    if (!all) { G.hud.notice({ icon: 'done', small: `${n} of ${this.spots.length} places to curl up`, big: s.name, gain: 2 }); return; }
    this.level.later ? this.level.later(1.4, () => this.#all(p)) : setTimeout(() => this.#all(p), 1400);
  }
  #all(p) { const G = this.game; if (this.points) this.earn(4, 'Every one of them', p.pos); else G.hud.pop(0, 'Every one of them', p.pos); G.particles.sparkle(tmp.copy(p.pos).setY(p.pos.y + 0.5), 22); this.level.log?.ended(this.id); G.award('naps'); }

  /** The places that belong to somebody else: they count when she lies there and purrs. */
  update(dt) {
    if (this.rest > 0) this.rest -= dt; const p = this.cat; if (p.host === this) return; const calm = p.host && (p.model.purr || 0) > 0.6 && (p.pose === 'sleep' || p.pose === 'loaf');
    let here = null; for (const s of this.spots) if (s.own && !this.has(s) && (s.inside ? s.inside(p) : calm && this.at(s).distanceTo(p.pos) < (s.reach || 0.9))) { here = s; break; } if (!here) { this.near = 0; return; } if ((this.near += dt) > (here.inside ? 2.2 : 1.6)) { this.near = 0; this.#count(here, p); }
  }
}

// ---------------------------------------------------------------- things to lie on

/** A ring with a hollow in it, r wide and h high: straw, moss, wool. Where she lies is at 0.3 h. */
export function hollow(r, h, seed = 3, rough = 0.18) {
  const g = new THREE.CircleGeometry(1, 40, 0, TAU), n = 14, P = [0, 0, 0], U = [0, 0], I = [], R = rng(seed), ph = [R() * 9, R() * 9, R() * 9], m = 44; g.dispose();
  const lift = (q, a) => { const k = 1 + rough * (Math.sin(a * 3 + ph[0]) * 0.5 + Math.sin(a * 5 + ph[1]) * 0.35 + Math.sin(a * 9 + ph[2] + q * 4) * 0.3); return h * (0.3 + 0.7 * smooth(0.2, 0.68, q)) * (1 - smooth(0.7, 1, q) ** 1.5) * (q > 0.35 ? k : 1) - (q > 0.98 ? 0.03 : 0); };
  P[1] = lift(0, 0); for (let i = 1; i <= n; i++) for (let j = 0; j < m; j++) { const q = i / n, a = (j / m) * TAU, w = r * q * (1 + rough * 0.35 * Math.sin(a * 4 + ph[1]) * q); P.push(Math.cos(a) * w, lift(q, a), Math.sin(a) * w); U.push(Math.cos(a) * w * 0.8, Math.sin(a) * w * 0.8); }
  for (let j = 0; j < m; j++) I.push(0, 1 + ((j + 1) % m), 1 + j); for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = 1 + i * m + j, b = 1 + i * m + ((j + 1) % m), c = a + m, d = b + m; I.push(a, b, c, b, d, c); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.setIndex(I); o.computeVertexNormals(); return o;
}

/** A blanket, w by d, that has been thrown down: its folds are deeper toward the edges and there is a hollow in the middle. `drop(x, z)`: how far it hangs down there, for the edge of a bed. */
export function blanket(w, d, seed = 5, { high = 0.05, drop } = {}) {
  const g = new THREE.PlaneGeometry(w, d, 46, 46).rotateX(-Math.PI / 2), p = g.attributes.position, R = rng(seed), f = Array.from({ length: 7 }, () => { const a = R() * TAU; return [Math.cos(a) * (5 + R() * 9), Math.sin(a) * (5 + R() * 9), R() * 9, 0.4 + R() * 0.6]; });
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.max(Math.abs(x) / w, Math.abs(z) / d) * 2; let y = 0; for (const [a, b, c, k] of f) y += k * Math.max(0, Math.sin(a * x + b * z + c + Math.sin(x * 4 + c) * 0.7)) ** 2; const e = 1 + 0.035 * Math.sin(z * 11 + f[0][2]) * q; p.setXYZ(i, x * e, 0.006 + high * (y / 4) * smooth(0.25, 0.85, q) * (1 - 0.55 * smooth(0.9, 1, q)) + high * 0.5 * smooth(0.3, 0.7, q) * (1 - smooth(0.75, 1, q)) - (drop ? drop(x, z) : 0), z * (1 + 0.035 * Math.sin(x * 9 + f[1][2]) * q)); }
  g.computeVertexNormals(); return g;
}

/** Blades, or feathers, all over something made with hollow(). `lie` is how far they lean over: 0 stands up */
export function strew(mesh, r, n, geo, mat, cols, seed, { from = 0.25, lie = [1.15, 1.95], size = [0.5, 1], up = 0.01 } = {}) {
  const R = rng(seed), p = mesh.geometry.attributes.position, list = [], top = (x, z) => { let y = 0, bd = 9; for (let i = 0; i < p.count; i += 2) { const d = (p.getX(i) - x) ** 2 + (p.getZ(i) - z) ** 2; if (d < bd) { bd = d; y = p.getY(i); } } return y; };
  for (let i = 0; i < n; i++) { const q = lerp(from, 1.02, Math.sqrt(R())), a = R() * TAU, x = Math.cos(a) * q * r, z = Math.sin(a) * q * r; list.push({ x, z, y: top(x, z) + up, s: R.range(...size), rx: R.range(...lie), ry: R() * TAU, rz: R.range(-0.6, 0.6), color: R.pick(cols) }); } mesh.add(scatter(geo, mat, list, { cast: false }));
}

/** Lets a piece made with hollow() follow the ground under it: `high(x, z)` is how high that lies in the world. */
export function drape(geo, x, z, high) {
  const p = geo.attributes.position, h = high(x, z); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + high(x + p.getX(i), z + p.getZ(i)) - h); geo.computeVertexNormals(); return geo;
}
/** What a bed of loose blades looks like from above, for hollow(): thousands of them, one over the other. `w` and `l` are how wide and how long they are in millimeters, the picture is half a meter wide. */
export function thatch(cols, { w = 5, l = 120, n = 2600, bend = 0.25, seed = 1, rough = 1, clear = false } = {}) {
  const c = document.createElement('canvas'), N = 512, g = c.getContext('2d'), R = rng(seed), C = cols.map((k) => new THREE.Color(k)), t = new THREE.Color(); c.width = c.height = N; g.fillStyle = `#${C[0].clone().multiplyScalar(0.32).getHexString()}`; if (!clear) g.fillRect(0, 0, N, N); g.lineCap = 'round';
  for (let i = 0; i < n; i++) { if (clear) g.globalAlpha = R.range(0.32, 1); const x = R() * N, y = R() * N, a = R() * TAU, k = l * R.range(0.5, 1.1), b = R.range(-bend, bend) * k, u = i / n, dx = Math.cos(a) * k, dy = Math.sin(a) * k; for (const [q, o] of clear ? [[1, 0]] : [[0.25, 1.5], [1, 0]]) { g.strokeStyle = `#${t.copy(R.pick(C)).multiplyScalar(q * lerp(0.42, 1.06, u) * R.range(0.82, 1.12)).getHexString()}`; g.lineWidth = w * R.range(0.7, 1.2) + o; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (x + ox < -l || x + ox > N + l || y + oy < -l || y + oy > N + l) continue; g.beginPath(); g.moveTo(x + ox, y + oy + o); g.quadraticCurveTo(x + ox + dx / 2 - dy / k * b, y + oy + o + dy / 2 + dx / k * b, x + ox + dx, y + oy + o + dy); g.stroke(); } } }
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.wrapS = m.wrapT = THREE.RepeatWrapping; m.repeat.set(2.5, 2.5); m.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: m, bumpMap: m, bumpScale: 2.2, roughness: rough, ...(clear ? { alphaTest: 0.3, side: THREE.DoubleSide, vertexColors: true } : {}) });
}
/** Round such a bed, r wide, the same blades lie on the ground, fewer and fewer of them: a flat ring to put where the bed is. Every blade has a strength of its own, and the farther out, the more of them are too weak to show. `o` as for thatch(). */
export function fringe(r, cols, o, x, z, high) {
  const q = new THREE.RingGeometry(r * 0.55, r * 1.75, 72, 14).rotateX(-Math.PI / 2), p = q.attributes.position, uv = q.attributes.uv, c = new Float32Array(p.count * 4).fill(1); for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), t = Math.atan2(b, a), k = Math.hypot(a, b) / r + 0.10 * Math.sin(t * 3 + o.seed) + 0.07 * Math.sin(t * 7 + o.seed * 2); uv.setXY(i, a * 0.8 + 0.3, b * 0.8); c[i * 4 + 3] = 1 - 0.8 * smooth(0.66, 1.6, k); }
  q.setAttribute('color', new THREE.BufferAttribute(c, 4)); const m = new THREE.Mesh(drape(q, x, z, high), thatch(cols, { ...o, n: Math.round(o.n * 0.2), seed: o.seed + 20, clear: true })); m.position.y = 0.012; m.receiveShadow = true; return m;
}
