import * as THREE from 'three';
import { clamp, damp, smooth, TAU, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { makeCorn } from '../beach/corn/model.js';
import { Sounds } from '../beach/corn/sound.js';
import { Trail } from '../beach/corn/trail.js';
import { STOMP } from '../beach/songs.js';
import { BACK, SINK, rnd } from './run.js';
import { Glow } from './glow.js';
import { Wash } from './wash.js';

// The donkeycorn in the other levels. It stands beside her when she arrives, she can ride it as on Salt Cay, and it stays where she leaves it until she goes. Nothing is kept: next time it stands beside her again, and where it is on Salt Cay stays as it was.
// How it gets about is in run.js. Each level has a `corn.js` with a runner that knows the ground there, and what else is different.

const V = THREE.Vector3, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export { rnd };
/** How long she needs to get up on it. */
export const UP = 0.42;
/** Beside her, as she looks: to the side, and ahead. The first that has room. */
const BESIDE = [[-1.6, 0.6], [1.6, 0.6], [-1.6, -0.8], [1.6, -0.8], [0, 2.6], [3.2, 0], [-3.2, 0], [0, -3.4], [3, 3.4], [-3, 3.4]];

/** Which ways she can hop down: to the sides if possible. The second number is how much she would rather not. */
const SIDES = [[1.57, 0], [-1.57, 0], [2.4, 0.4], [-2.4, 0.4], [0.8, 0.5], [-0.8, 0.5]];

export class Guest extends Toy {
  exit = ['Click', 'Get off']; white = { on: false };
  /** `lum`: how bright its colors are beside what is round it. `over`: how much of the ground the trail behind it covers, more where that is bright, and `strong` how bright the trail is itself. */
  constructor(level, runner, { lum = 1, over = 0.7, strong = lum } = {}) {
    super(level, 'corn'); level.corn = this; const G = this.game, s = level.scene; this.free = true; this.runner = runner; this.rest = this.t = this.still = 0; this.feet = new V(); this.from = new V(); this.group = new THREE.Group(); s.add(this.group);
    this.a = Object.assign(makeCorn(G.settings.quality === 'low'), { pos: new V(), back: new V(), vel: new V(), yaw: 0, v: 0, vy: 0, up: false, bend: 0, lean: 0, roll: 0, h: 0, held: 0, tried: 0, hops: 0, block: 0, deep: -9, spin: 0, look: 0, ears: 0, sniff: 0, t: 20, wait: 0, skip: 0 }); this.group.add(this.a.group);
    this.trail = new Trail(s, lum); this.trail.from = runner.easy * 0.5; this.trail.full = runner.easy * 1.1; this.trail.most = 0.46; this.trail.life = 1.5; this.trail.soft = 0.16; this.trail.u.uOver.value = over; this.trail.u.uLum.value = strong; /* it is slower here than on the island, and the colors have to come all the same */ this.wash = new Wash(level, runner, { lum: lum * 0.86 }); this.glow = new Glow(s, lum); this.sounds = new Sounds(G); this.meet = true; this.#tune();
    // What she and the others bump into while it stands
    this.solid = this.posts(level);
  }
  posts(level) { return [0.30, -0.02, -0.34].map((k) => Object.assign(level.physics.addCylinder({ x: 0, z: 0, r: 0.26, top: 0, bottom: 0, tag: 'nocam' }), { on: false, along: k })); }
  /** Its own song while she rides, and the songs of the level as before. */
  #tune() { const L = this.level, S = L.songs || {}; L.songs = Object.assign(Object.create(S), { places: { ...S.places, ride: [STOMP] }, at: (p) => (p.host && p.host === this ? 'ride' : S.at ? S.at(p) : null) }); }
  /** For the camera and those who go along: this one runs where the cat steers it. */
  get chase() { return !!this.rider && this.t > UP; }
  get air() { return !!this.rider?.up; }
  /** The view gets a little wider when it is fast. */
  get wide() { return this.chase ? 13 * smooth(20, 62, this.a.v) : 0; }
  /** For the camera: it stays over the water. */
  brim = (x, z) => Math.max(this.level.heightAt(x, z), this.runner.water(x, z) + 0.15);

  // ---- Where it stands
  /** Where it waits for her when the level begins, [x, z, yaw]. Null: beside her, wherever there is room. */
  place() { return null; }
  /** Beside her, with room for both. */
  #join() {
    const own = this.place(); if (own) { this.a.yaw = own[2]; this.stand(own[0], own[1]); return true; } const p = this.cat, R = this.runner, y = p.yaw, s = Math.sin(y), c = Math.cos(y), all = R.beasts(), room = (k) => Math.hypot(k.x - p.pos.x, k.z - p.pos.z) > 1.1 && all.every(([o]) => Math.hypot(k.x - o.pos.x, k.z - o.pos.z) > 2); let q = null;
    for (const [u, w] of BESIDE) { const x = p.pos.x + c * u + s * w, z = p.pos.z - s * u + c * w, k = R.spot(x, z, { far: 9, yaw: y, stay: true }); if (k && room(k) && (!q || Math.hypot(k.x - x, k.z - z) < q.d)) q = { x: k.x, z: k.z, d: Math.hypot(k.x - x, k.z - z) }; if (q?.d < 0.3) break; }
    q ||= R.spot(p.pos.x, p.pos.z, { stay: true }); if (!q) return false; this.a.yaw = y; this.stand(q.x, q.z); return true;
  }
  stand(x, z) { const a = this.a; a.pos.set(x, this.level.physics.ground(x, z, this.level.heightAt(x, z) + 0.6).y, z); a.h = a.pos.y; a.v = a.vy = a.bend = a.look = 0; a.up = false; a.dry = a.here = a.out = null; a.t = 20; this.trail.clear(); this.#fence(true); }
  #fence(on) { const a = this.a, P = a.pos, ph = this.level.physics; for (const c of this.solid) { c.on = on; if (!on) continue; const x = P.x + Math.sin(a.yaw) * c.along, z = P.z + Math.cos(a.yaw) * c.along; if (c.x !== x || c.z !== z) ph.move(c, x, z); c.b0 = P.y - 0.1; c.t0 = P.y + 0.92; } }

  // ---- Riding
  target(p) { const a = this.a; if (this.meet || p.host || this.rest > 0 || a.up || a.dry) return null; return p.pos.distanceTo(tmp.copy(a.pos).setY(a.pos.y + 0.55)) < 2.4 ? { pos: a.back.clone(), track: a, label: 'Ride the donkeycorn', range: 2.4, weight: 0.2, act: () => this.ride() } : null; }
  ride() {
    const p = this.cat, G = this.game, a = this.a; this.rider = a; this.t = this.still = this.leave = this.jump = 0; this.from.copy(p.pos); this.#fence(false); a.sniff = 0; a.dry = null; a.bed = false; p.attach(this); G.audio.jump(); if (!this.told) { this.told = true; G.hud.hint('Steer as you like. Shift: faster. Space: jump. Click: get off', 7); }
  }
  control(dt, p, input, mv) {
    const a = this.rider, R = this.runner; this.t += dt; const u = smooth(0, UP, this.t), go = mv.mag > 0.1; if (u < 1) R.go(a, dt, 0, null); else {
      this.jump = input.hit('jump') ? 0.16 : this.jump - dt; this.leave = input.hit('act') ? 0.6 : a.up ? this.leave : this.leave - dt; /* in the air it is kept until it is down */ if (a.dry && (this.jump > 0 || (go && (this.shore += dt) > 0.5))) a.dry = null; if (!go) this.shore = 0;
      if (this.fell) return this.#fall(p); if (a.dry) { if (this.#ashore(a, dt, 9)) { a.dry = null; this.leave = 0.6; } } else R.go(a, dt, go ? Math.min(R.limit(a.pos), input.is('stalk') ? 1.6 : input.is('sprint') ? R.full : R.easy) * mv.mag : 0, go ? Math.atan2(mv.x, mv.z) : null, { jump: this.jump > 0 && R.leaps(a) }); if (a.up) this.jump = 0;
      this.still = a.v < 0.2 ? this.still + dt : 0; if (this.t > UP + 0.25 && this.leave > 0 && !a.up && !a.dry) { this.leave = 0; if (this.#off(a, p)) return false; }
    }
    this.#edge(a, dt, go); this.#sync(p, a, dt, u); if (!a.up && !a.dry && a.over < 0) p.along(dt);
    // The camera follows a little closer than it would, or it would be left far behind
    const f = this.game.rig.focus, k = 0.6 * smooth(8, 24, Math.hypot(a.v, a.up ? a.vy : 0)) * dt; f.x += p.vel.x * k; f.z += p.vel.z * k; if (a.up) f.y += a.vy * k * 0.8; return true;
  }
  /** Does something happen to her that she cannot go on with? */
  get fell() { return false; }
  #fall(p) { p.vel.set(0, 1.5, 0); return false; }
  /** Where the level ends, or the water gets too deep for it, it stops and snorts. */
  #edge(a, dt, go) { const far = a.edge > 0, G = this.game; a.edgeT = go && (far || a.brink > 0) ? (a.edgeT || 0) + dt : 0; a.snort = (a.snort || 0) - dt; if (a.edgeT < 0.25 || a.snort > 0) return; a.snort = 6; G.audio.hiss({ f0: 900, f1: 420, t: 0.26, g: 0.08, q: 0.9 }); if (far) G.hud.hint(this.level.text.far, 3); }
  #sync(p, a, dt, u) { this.#seat(a, this.feet); p.pos.copy(this.feet); if (u < 1) { p.pos.lerpVectors(this.from, this.feet, u); p.pos.y += Math.sin(u * Math.PI) * 0.36; } this.feet.y -= BACK; p.yaw += wrapAngle(a.yaw - p.yaw) * (1 - Math.exp(-13 * dt)); p.speed = u < 1 ? 0 : a.v; p.hostSpeed = 0; p.happy = Math.max(p.happy, 0.4); p.vel.set(Math.sin(a.yaw) * a.v, 0, Math.cos(a.yaw) * a.v); p.pose = u < 1 ? 'rise' : a.up || a.v > 5 ? 'cling' : a.v > 0.6 || this.still < 1.2 ? 'loaf' : 'sit'; }
  /** The middle of its back, without the bounce. */
  #seat(a, out) { return out.set(a.pos.x - Math.sin(a.yaw) * 0.06, a.h + BACK, a.pos.z - Math.cos(a.yaw) * 0.06); }
  /** Down again, on whichever side there is room and no water. Out on the water it first brings her to the nearest bank. */
  #off(a, p) {
    const ph = this.level.physics, R = this.runner; let best = 0, bs = 1e9, wet = 0, far = 1; const go = Math.min(a.v, 6) * 0.35, gx = a.pos.x + Math.sin(a.yaw) * go, gz = a.pos.z + Math.cos(a.yaw) * go; /* she is carried along a little */ for (const [o, less] of SIDES) {
      const s = Math.sin(a.yaw + o), c = Math.cos(a.yaw + o), at = (k, x = a.pos.x, z = a.pos.z) => ph.ground(x + s * k, z + c * k, a.pos.y + 0.9).y, deep = (k, x = a.pos.x, z = a.pos.z) => R.water(x + s * k, z + c * k) - at(k, x, z), g = at(1), w = Math.max(0, deep(1)), edge = Math.max(deep(1.7), deep(2.4), deep(1.6, gx, gz), deep(2.3, gx, gz)) > 0;
      const bad = less + (ph.resolve(tmp.set(a.pos.x + s, g, a.pos.z + c), 0.2, 0.5, 0.3) ? 4 : 0) + Math.abs(g - a.pos.y) + w * 5 + (edge ? 1 : 0); if (bad < bs) { bs = bad; best = a.yaw + o; wet = w; far = edge ? 0.5 : 1; /* only a small hop where the water is close */ }
    }
    if (wet > 0.05 || a.over > 0.35 || (far < 1 && a.v > 2)) { a.dry = R.spot(a.pos.x, a.pos.z, { far: 160, stay: true }); a.dryT = this.shore = 0; a.near = null; return false; }
    const v = Math.min(a.v, 6) * 0.6 * far, w = 2.8 * far; p.vel.set(Math.sin(a.yaw) * v + Math.sin(best) * w, 3.1, Math.cos(a.yaw) * v + Math.cos(best) * w); this.game.audio.jump(); return true;
  }
  released(p) { const a = this.rider; for (const k of [p.model, ...Object.values(this.game.cats || {})]) k.group.rotation.x = k.group.rotation.z = 0; this.rider = null; this.rest = 0.7; this.trail.clear(); if (a) { a.t = 5; a.dry = null; } }

  // ---- By itself
  /** To dry land, `v`: how fast. True when it is there. If something is in between it leaps, and after a long time it simply stands there. */
  #ashore(a, dt, v) {
    const R = this.runner, q = a.dry, l = flat(a.pos, q); a.dryT = (a.dryT || 0) + dt; if (a.dryT > 25) { this.stand(q.x, q.z); this.#fence(false); return true; }
    if (a.near == null || a.up) { a.near = l; a.nearT = 0; } else if ((a.nearT += dt) > 2.5) { if (l > a.near - 1.2) R.leave(a); a.near = l; a.nearT = 0; } R.go(a, dt, l > 0.6 ? clamp(l * 1.6, 1.2, v) : 0, l > 0.6 ? toward(a.pos, q) : null, { swim: true }); return l < 0.6 && a.v < 0.4 && !a.up;
  }
  /** It stands where she has left it, eats a little and looks about. */
  #alone(a, dt, d) {
    const c = this.cat, R = this.runner, near = d < 9 && Math.abs(c.pos.y - a.pos.y) < 3, go = a.up ? null : this.wants(a, dt, d); if (go) { this.#fence(false); a.eat = a.bed = false; a.sniff = 0; a.look = clamp(a.bend * 0.16, -0.5, 0.5); a.ears = 0.4; R.go(a, dt, go[1], go[0]); return; } if (a.up || a.v > 0.3) { this.#fence(false); R.go(a, dt, 0, null); return; } a.over = R.deep(a);
    if (a.over > 0.35 || a.dry) { this.#fence(false); a.eat = false; a.dry ||= R.spot(a.pos.x, a.pos.z, { far: 160, stay: true }); if (!a.dry || this.#ashore(a, dt, 3.2)) { a.dry = null; a.dryT = 0; } if (a.dry || a.over > 0.35) return; }
    a.v = a.bend = 0; a.t -= dt; a.ears = near ? 1 : 0.3; a.look = near ? clamp(wrapAngle(toward(a.pos, c.pos) - a.yaw), -1.1, 1.1) : 0; a.sniff = near && d < 1.9 && c.speed < 0.4 && c.grounded && !c.host && Math.abs(a.look) < 0.9 ? 1 : 0; if (a.t < 0) a.t = rnd(14, 24); a.eat = !near && a.t < 9 && !a.on && this.grazes; a.bed = this.beds && (!near || this.hidden);
    const g = this.level.physics.ground(a.pos.x, a.pos.z, a.pos.y + 0.6, 0.04), to = Math.max(g.y, R.water(a.pos.x, a.pos.z) - SINK); a.on = to > g.y ? null : g.col; a.pos.y = Math.abs(to - a.pos.y) > 0.4 ? to : damp(a.pos.y, to, 12, dt); a.h = a.pos.y; a.deep = Math.min(a.over, SINK); this.#fence(true);
  }
  /** Does it want to go somewhere by itself? Gives back [which way, how fast], or null. */
  wants(a, dt, d) { return null; }
  grazes = true;
  /** From how far away it can be seen at all, and within how many metres of her it does anything. */
  seen = 420; awake = 1e9;
  /** How far it is from her. */
  apart(a, p) { return flat(a.pos, p.pos); }
  /** Does it lie down now, if she is not near? */
  get beds() { return false; }
  /** Is she out of the weather herself? Then it lies down beside her too. */
  get hidden() { return false; }

  update(dt) {
    if (this.meet) { if (!this.#join()) return; this.meet = false; }
    const p = this.cat, G = this.game, a = this.a; this.rest = Math.max(0, this.rest - dt); if (this.rider && p.host !== this) this.released(p); // taken off by something else
    const ride = !!this.rider, d = this.apart(a, p); a.group.visible = d < this.seen; if (a.group.visible) {
      if (ride) { a.eat = false; a.sniff = 0; a.look = clamp(a.bend * 0.16, -0.5, 0.5); a.ears = a.v > 9 ? -0.35 : 0.5; } else {
        if (d < this.awake) this.#alone(a, dt, d); else a.h = a.pos.y;
        // Landing on its back is one more way to get on
        if (!p.host && !p.grounded && p.vel.y < 0 && !this.rest && !a.dry && G.state === 'play') { const dx = p.pos.x - a.pos.x, dz = p.pos.z - a.pos.z, s = Math.sin(a.yaw), c = Math.cos(a.yaw); if (Math.abs(dx * c - dz * s) < 0.4 && Math.abs(dx * s + dz * c + 0.05) < 0.55 && p.pos.y > a.pos.y + 0.7 && p.pos.y < a.pos.y + 1.55) this.ride(); }
      }
      this.#show(a, dt, d); this.berth(a, dt);
    }
    this.wash.update(dt, a); this.glow.update(a.pos, G.camera.position, ride || G.state === 'title' || G.state === 'choose' ? 0 : d, this.dim); this.sounds.wind(ride ? smooth(16, 64, Math.hypot(a.v, a.vy)) : 0);
  }
  /** How much of the glow is left in bad weather. */
  get dim() { return 1; }
  /** Whoever lives here and gets out of its way. */
  berth(a, dt) {}

  /** Puts the model where it is, and the cat on it. */
  #show(a, dt, d) {
    const c = this.cat, G = this.game, mine = !!this.rider, L = this.level, R = this.runner; a.group.position.set(a.pos.x, a.h, a.pos.z); a.group.rotation.set(a.lean, a.yaw, a.roll, 'YXZ'); this.#seat(a, a.back); a.wait += dt; a.skip = mine ? 0 : (a.skip + 1) % (d > 90 ? 4 : d > 45 ? 2 : 1); if (a.skip) return;
    const wet = R.water(a.pos.x, a.pos.z) > L.heightAt(a.pos.x, a.pos.z) && !a.on; if (a.began) { a.began = false; G.audio.hiss({ f0: 300, f1: 1100, t: 0.35, g: 0.09 }); G.audio.tone({ f: 90, f1: 60, t: 0.14, g: 0.10 }); if (!a.on) { if (wet) G.particles.splash(a.pos, 12); else this.puff(a.pos, 8); } }
    if (a.landed != null) { const k = clamp(0.35 + a.landed * 0.05); a.landed = null; a.squat = k; G.audio.land(k * 0.9); if (wet) { G.particles.splash(a.pos, 26); L.water?.ripple?.(a.pos.x, a.pos.z, 1.5); } else if (!a.on) this.puff(a.pos, 6 + k * 10); }
    const v = Math.max(a.v, Math.abs(a.bend) > 0.8 && !a.up ? 0.5 : 0), was = a.feetDown || 0; let high = 0; if (a.up && !a.small) high = smooth(1.2, 4, a.pos.y - L.physics.ground(a.pos.x, a.pos.z, a.pos.y + 0.2).y); a.high = damp(a.high || 0, high, 9, a.wait); a.vel.set(Math.sin(a.yaw) * a.v, a.up ? a.vy : 0, Math.cos(a.yaw) * a.v);
    a.move(a.wait, v, { down: a.eat, reach: a.sniff, ears: a.ears, yaw: a.look, raise: 0, lie: a.bed, sleep: a.bed && a.t < 8, air: a.up, vy: a.vy, high: a.high }, a.vel); a.wait = 0; a.detail(Math.max(d, G.camera.position.distanceTo(a.group.position) - 3));
    const down = a.up || a.v < 0.35 ? 15 : a.down, fresh = down & ~was; a.feetDown = down; if (fresh && d < 20 && a.v > 0.35) for (let j = 0; j < 4; j++) if (fresh & (1 << j)) this.#hoof(a, j, mine ? 1 : clamp(1.2 - d / 16));
    if (!mine) { this.trail.update(dt, 0, 0, 0, 0, 0); return; } const s = Math.sin(a.yaw), k = Math.cos(a.yaw); this.trail.update(dt, a.pos.x - s * 0.55, a.h + 0.80, a.pos.z - k * 0.55, a.yaw, a.v);
    const m = c.model.group; m.rotation.order = 'YXZ'; a.group.updateMatrixWorld(); if (this.t < UP) return; m.position.copy(a.b.body.localToWorld(tmp.set(0, 0.145, -0.05))); m.rotation.x = a.lean + a.b.body.rotation.x; m.rotation.z = a.roll; // on the back itself, which goes up and down and tilts at a gallop
    if (a.up) return; if (a.deep > 0) { if (a.v > 1) this.spray(a, dt, s, k); } else if (a.v > 14 && !a.on) this.flies(a, dt, s, k);
  }
  /** What flies up when it takes off or lands. */
  puff(at, n) { this.game.particles.dust(at, n, this.level.dust); }
  /** And behind it at a gallop: blades of grass. */
  flies(a, dt, s, c) { if (Math.random() < dt * a.v * 0.35) this.game.particles.emit({ x: a.pos.x + rnd(-0.5, 0.5), y: a.h + 0.1, z: a.pos.z + rnd(-0.5, 0.5), vx: s * a.v * 0.35 + rnd(-1.5, 1.5), vy: rnd(1.5, 4), vz: c * a.v * 0.35 + rnd(-1.5, 1.5), g: -6, drag: 1.8, life: rnd(0.6, 1.2), size: rnd(0.05, 0.10), r: 0.30, gr: 0.42, b: 0.14, shape: 1, spin: rnd(-9, 9) }); }
  /** What flies up from the water: drops from its hooves, and at a run a fine spray that has a little of every color in it. */
  spray(a, dt, s, c) {
    const P = this.game.particles, f = smooth(6, 40, a.v); if (Math.random() < dt * (12 + a.v)) P.splash(tmp.set(a.pos.x + rnd(-0.3, 0.3), a.h, a.pos.z + rnd(-0.3, 0.3)), 2); if (f <= 0) return;
    for (let n = dt * 260 * f + Math.random(); n >= 1; n--) { const w = Math.random() < 0.5 ? -1 : 1, h = Math.random(), hue = (i) => 0.62 + 0.55 * Math.cos(TAU * (h + i / 3)), u = rnd(1.2, 3.4) * (0.5 + f); P.emit({ x: a.pos.x + c * w * 0.14 - s * rnd(0, 0.5), y: a.h + 0.03, z: a.pos.z - s * w * 0.14 - c * rnd(0, 0.5), vx: c * w * u + s * a.v * 0.22, vy: rnd(1.6, 4.2) * (0.5 + f * 0.7), vz: -s * w * u + c * a.v * 0.22, g: -8, drag: 0.9, life: rnd(0.45, 0.95), size: rnd(0.035, 0.085), grow: 0.05, r: hue(0), gr: hue(1), b: hue(2), a: 0.75 }); }
  }
  #hoof(a, j, k) {
    const A = this.game.audio, back = j % 2 === 0, side = j < 2 ? 0.10 : -0.10, f = (back ? -0.33 : 0.29) + Math.min(0.5, a.v * 0.05), s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = a.pos.x + s * f + c * side, z = a.pos.z + c * f - s * side, g = Math.min(1, 0.45 + a.v * 0.03) * k * (0.8 + Math.random() * 0.4);
    if (a.deep > 0) { if (j % 2) A.hiss({ f0: 1500, f1: 2800, t: 0.10, g: 0.06 * g, q: 0.7 }); if (a.v < 30 || back) A.tone({ f: 392 * [1, 1.125, 1.25, 1.5][j] * (0.99 + Math.random() * 0.02), f1: 380, t: 0.16, g: 0.016 * g, wet: 0.7 }); /* it rings a little, as in the white */ if (j === 0 || a.v < 3) this.level.water?.ripple?.(x, z, 0.7); return; }
    if (a.on) { A.tone({ f: 330 + Math.random() * 60, f1: 150, t: 0.045, g: 0.05 * g, type: 'triangle' }); A.hiss({ f0: 1700, t: 0.02, g: 0.03 * g, q: 2 }); return; } this.step(a, x, z, g, back);
  }
  /** One hoof on the ground. */
  step(a, x, z, g, back) { const A = this.game.audio; A.tone({ f: 118 + Math.random() * 22, f1: 54, t: 0.08, g: 0.09 * g }); A.hiss({ f0: 620 + Math.random() * 200, f1: 260, t: 0.06, g: 0.045 * g, q: 0.8 }); if (a.v > 6 && !back) this.puff(tmp.set(x, a.pos.y, z), a.v > 30 ? 1 : 2); }
}
