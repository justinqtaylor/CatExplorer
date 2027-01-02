import * as THREE from 'three';
import { clamp, damp, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { recall, store } from '../../../core/pockets.js';
import { photo } from '../../../photo/state.js';
import { Toy } from '../../toy.js';
import { SEA, POND, inLand } from '../layout.js';
import { SPOT } from './place.js';
import { Gate } from './gate.js';
import { Sounds } from './sound.js';
import { makeCorn } from './model.js';
import { BACK, EASY, FULL, Runner, SINK, rnd } from './run.js';
import { Shine } from './shine.js';
import { Trail } from './trail.js';
import { Wash } from '../../corn/wash.js';
import { GLSL_SURF, sea } from '../sea.js';
import { HIGH, ROOM, White } from './white.js';

// The ring in the brush, what is behind it, and who lives there. Nothing in the game says a word about it before she has been there: no label, no mark, no quest. All there is is a low thrum that is heard from 300 m away and gets louder on the way there.
// The donkeycorn is shy at first. Once it trusts her it goes with her, also through the ring. On the island it stays where she leaves it, and whenever she comes back to the island it waits beside her.

const V = THREE.Vector3, tmp = new V(), D = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** What is kept: `in` if it trusts her and is still in there, else where it stands: x_z_yaw_height. */
export const KEEP = 'catexplorer_corn'; const UP = 0.42, AWAKE = new Set(['play', 'dialog', 'cutscene']);

export class Corn extends Toy {
  /** How to get off. Out at sea there is no getting off, so nothing is said there */
  get exit() { const a = this.rider; return a && !a.inside && a.over > 0.35 && this.runner.water(a.pos.x, a.pos.z) !== SEA + POND ? false : ['Click', 'Get off']; }
  constructor(level) {
    super(level, 'corn'); level.corn = this; const G = this.game, s = level.scene, low = G.settings.quality === 'low'; this.free = true; this.rest = 0; this.feet = new V(); this.t = 0; this.saveT = 0; this.group = new THREE.Group(); s.add(this.group);
    this.runner = new Runner(level); this.sounds = new Sounds(G); this.gate = new Gate(s, SPOT, level.heightAt, { lum: photo.on ? 1.0 : 1.1, over: true }); this.shine = new Shine(level, this.gate, photo.on ? 1.6 : 1.1); this.trail = new Trail(this.group, photo.on ? 1.0 : 1.2); this.wash = new Wash(level, this.runner, { waves: { head: GLSL_SURF, uniforms: sea, code: `if (aQ.z > .5) { vec2 r1, r2; p.y = ${SEA.toFixed(1)} + (loaded(p.xz) ? surf(p.xz, bedAt(p.xz), uTime, r1, r2) : uTide.x); }` } });
    const a = (this.a = makeCorn(low)); Object.assign(a, { pos: new V(SPOT.x, HIGH, SPOT.z), back: new V(), yaw: 0, v: 0, vy: 0, up: false, bend: 0, lean: 0, roll: 0, h: HIGH, held: 0, tried: 0, hops: 0, block: 0, deep: -9, spin: 0, look: 0, ears: 0, sniff: 0, state: 'wild', t: 3, wait: 0, skip: 0, inside: true, bulk: [0.44, [0.44, -0.07, -0.56]], vel: new V(), chased: 0, calm: 0 }); this.group.add(a.group);
    this.white = new White(this); this.#recall(); this.meet = this.has; /* hers since an earlier visit: it waits where she arrives */ level.town?.folk?.foals?.others.push(a); addEventListener('pagehide', () => { if (!G.leaving) this.#save(); });
  }
  /** Is it hers, out on the island? */
  get has() { return !!this.out; }
  /** For the maps: where it is, or nothing: before it is hers, and while she sits on it. If it has gone back into the white it is where the ring is. */
  get mark() { return this.out && !this.rider ? (this.a.inside ? this.gate : this.a.pos) : null; }
  /** For the camera and those who go along: this one runs where the cat steers it. */
  get chase() { return !!this.rider && this.t > UP; }
  get air() { return !!this.rider?.up; }
  /** The view gets a little wider when it is fast. */
  get wide() { return this.chase ? 13 * smooth(20, 62, this.a.v) : 0; }

  // ---- Kept from one visit to the next ----
  #recall() {
    const a = this.a, [text] = recall(KEEP).filter(Boolean); if (!text || !this.game.awards.has('corn')) return; if (text === 'in') { a.knows = true; a.state = 'friend'; return; }
    const [x, z, yaw, y] = text.split('_').map(Number); if (![x, z, yaw, y].every(Number.isFinite)) return; a.knows = this.out = true; a.inside = false; a.state = 'stay'; a.yaw = yaw; this.#stand(x, z, y);
  }
  /** Puts it there, or if that is no place to stand, on the nearest one that is. */
  #stand(x, z, y) {
    const a = this.a, ph = this.level.physics, R = this.runner, fine = () => { if (!inLand(x, z, 8)) return false; const g = ph.ground(x, z, y + 0.6).y; if (Math.abs(g - y) > 1.2 || R.water(x, z) - g > 0.35 || g < this.level.heightAt(x, z) - 0.3 || this.level.town?.indoors?.({ x, y: g, z }) > 0.02 || R.roofed(x, z, g)) return false; tmp.set(x, g, z); ph.resolve(tmp, 0.26, 1.4, 0.45); return Math.hypot(tmp.x - x, tmp.z - z) < 0.3; };
    if (!fine()) { const [X, Z] = this.#front(1, 3.2), q = R.spot(x, z, { far: 160, stay: true }) || R.spot(X, Z, { stay: true }) || { x: X, z: Z }; x = q.x; z = q.z; y = this.level.heightAt(x, z); } a.pos.set(x, ph.ground(x, z, y + 0.6).y, z); a.h = a.pos.y; a.v = a.vy = 0; a.up = false;
  }
  #save() { const a = this.a, q = a.pos; if (!a.knows) return; if (!this.out) { store(KEEP, 'in'); return; } if (a.inside) { const [x, z] = this.#front(1, 3); store(KEEP, `${x.toFixed(2)}_${z.toFixed(2)}_${SPOT.yaw}_${this.level.heightAt(x, z).toFixed(2)}`); return; } if (a.up) return; store(KEEP, `${q.x.toFixed(2)}_${q.z.toFixed(2)}_${wrapAngle(a.yaw).toFixed(2)}_${q.y.toFixed(2)}`); }

  // ---- Through the ring ----
  /** A place `d` metres in front of the ring (side 1) or behind it (-1). */
  #front(side, d) { const g = this.gate; return [g.x + g.s * side * d, g.z + g.c * side * d]; }
  #fade(on, secs) { const f = document.getElementById('fade'); if (f) f.style.transitionDuration = secs + 's'; this.game.hud.fade(on, '#fff'); }
  #pass(dt) {
    const p = this.cat, G = this.game, W = this.white, g = W.on ? W.gate : this.gate, ride = !!this.rider, w = this.going;
    if (!w) {
      const k = G.state === 'play' && !G.going && (!p.host || (ride && this.t > UP)) ? g.through(ride ? this.a.pos : p.pos, ride ? 0.5 : 0.05) : (g.last = null); if (!k) return;
      this.going = { t: 0, side: k, into: !W.on, ride }; g.flash = 1; this.#fade(true, 0.15); G.audio.tone({ f: 220, f1: 440, t: 0.9, g: 0.05, wet: 1, a: 0.12 }); G.audio.tone({ f: 330, f1: 660, t: 0.9, g: 0.03, wet: 1, a: 0.16, delay: 0.05 }); G.audio.hiss({ f0: 500, f1: 2400, t: 0.7, g: 0.05, q: 1.2, wet: 1 }); return;
    }
    w.t += dt; if (!w.done && w.t > 0.17) { w.done = true; this.#swap(w); } if (w.done && !w.open && w.t > 0.24) { w.open = true; this.#fade(false, 0.6); } if (w.t > 1) { const f = document.getElementById('fade'); if (f) f.style.transitionDuration = ''; this.going = null; }
  }
  /** Behind the white picture she changes places: she comes out on the side she was walking to. */
  #swap(w) {
    const G = this.game, L = this.level, p = this.cat, a = this.a, W = this.white, old = D.copy(p.pos).clone(), ride = w.ride && this.rider, [x0, z0] = this.#front(w.side, ride ? 2.4 : w.into ? 1.5 : 0.9); let x = x0, z = z0;
    if (w.into) { W.enter(); W.gate.flash = 1; } else { W.leave(); this.gate.flash = 1; if (ride) { const q = this.runner.spot(x0, z0, { far: 14, yaw: SPOT.yaw + (w.side > 0 ? 0 : Math.PI) }); if (q) ({ x, z } = q); } }
    const y = w.into ? HIGH : L.physics.ground(x, z, L.heightAt(x, z) + 0.5).y; if (ride) { a.inside = w.into; a.pos.set(x, y, z); a.h = y; a.up = a.small = false; a.vy = 0; a.v = Math.min(a.v, 9); a.here = a.out = null; this.#seat(a, p.pos); if (!w.into) this.#hers(); this.gate.wide = W.gate.wide = 1; } else { p.pos.set(x, y, z); p.vel.y = 0; p.grounded = true; }
    p.peak = p.pos.y; p.safe.copy(p.pos); p.model.group.position.copy(p.pos); this.trail.clear(); this.wash.clear(); this.room = ROOM; for (const g of [this.gate, W.gate]) g.last = null; D.copy(p.pos).sub(old); G.rig.focus.add(D); G.camera.position.add(D);
    if (w.into) { if (!ride && a.inside && (a.state === 'wild' || a.state === 'friend')) { const [X, Z] = this.#front(w.side, 13.5), k = 2.5 * (Math.random() < 0.5 ? 1 : -1); a.pos.set(X + this.gate.c * k, HIGH, Z - this.gate.s * k); a.h = HIGH; a.v = a.vy = 0; a.up = false; a.yaw = toward(a.pos, p.pos) + 0.9 * Math.sign(k); a.t = 2.5; a.calm = 0; } }
    if (!w.into) this.#kevin(w.side); if (w.into) return; if (!ride && a.inside && a.knows) this.after = { t: clamp(flat(old, a.pos) / 7, 0.7, 2.4), side: w.side }; // it comes after her
  }
  /** If Kevin is along he has been in there as well, and comes out a moment after her, with something on his head. The first time he can hardly believe it himself. */
  #kevin(side) {
    const K = this.game.kevin; if (!K?.on || K.held) return; K.group.visible = false; K.gone = 9; this.pal = { K, side, t: 1.1 };
  }
  #leaps(dt) {
    const o = this.pal; if (!o || this.white.on) return; const { K, side } = o; if (!K.on) { this.pal = null; return; } if ((o.t -= dt) > 0) return; this.pal = null; const g = this.gate, L = this.level, [u] = g.local(this.cat.pos), s = u > 0 ? -1 : 1, [x0, z0] = this.#front(side, 0.1), [x1, z1] = this.#front(side, 1.75), from = new V(x0, 0, z0), to = new V(x1 + g.c * s * 0.75, 0, z1 - g.s * s * 0.75); for (const q of [from, to]) q.y = L.physics.ground(q.x, q.z, L.heightAt(q.x, q.z) + 0.5).y;
    K.gone = 0; K.far = false; K.pos.copy(from); K.yaw = toward(from, to); K.restart(from); K.group.visible = true; g.flash = 0.8; const fresh = K.horn.give(), see = new V(), hers = new V(), how = {}; let t = 0, shook = false; this.game.audio.tone({ f: 330, f1: 495, t: 0.6, g: 0.035, wet: 1, a: 0.08 });
    K.send((d) => {
      t += d; const c = this.cat, k = Math.min(1, t / 0.5), q = K.pos; hers.set(c.pos.x, c.pos.y + 0.4, c.pos.z); if (k < 1) { q.lerpVectors(from, to, k); return Object.assign(how, { pose: 'leap', free: true, speed: 3, up: Math.sin(k * Math.PI) * 0.34, look: null }); } q.copy(to);
      if (!fresh || flat(c.pos, q) > 9) return null; if (t > 0.9 && !shook) { shook = true; K.dog.shake(); } if (t < 2.3) return Object.assign(how, { pose: 'stand', free: false, speed: 0, up: 0, look: null, wag: 0.3 });
      // What is that up there?
      const s = Math.sin(K.yaw), e = Math.cos(K.yaw), up = t < 4.6; if (!up) K.yaw += Math.atan2(Math.sin(toward(q, c.pos) - K.yaw), Math.cos(toward(q, c.pos) - K.yaw)) * Math.min(1, 5 * d); see.set(q.x + s * 0.55, q.y + 1.15, q.z + e * 0.55); return t > 6.4 ? null : Object.assign(how, { pose: 'sit', look: up ? see : hers, cross: up ? 1 : 0, cock: up ? 0.3 * Math.sin(t * 2.4) : 0.4, wag: up ? 0.1 : 1 });
    });
  }
  /** It has come out with her. From now on it lives here. */
  #hers() { if (!this.out) this.out = true; this.saveT = 1; }
  /** Out of the ring, which opens wide for it, and a few steps on. */
  #emerge(dt) {
    const e = this.after, a = this.a; if (!e || this.white.on) return; if ((e.t -= dt) > 0) { if (e.t < 0.6) this.gate.want = 1; return; } this.gate.want = 1; if (this.gate.wide < 0.92) return;
    const [x, z] = this.#front(e.side, -1.15), yaw = SPOT.yaw + (e.side > 0 ? 0 : Math.PI), c = this.cat.pos; this.after = null; a.inside = false; a.pos.set(x, this.level.physics.ground(x, z, this.level.heightAt(x, z) + 0.4).y, z); a.h = a.pos.y; a.yaw = yaw; a.v = 2.6; a.vy = 0; a.up = false; a.here = a.out = null; this.gate.flash = 0.8; a.state = 'emerge'; a.t = 5; this.#hers();
    // Not onto her: a little to the side where she is not
    const [u] = this.gate.local(c), s = u > 0 ? -1 : 1, [X, Z] = this.#front(e.side, 3.3); const q = this.runner.spot(X + this.gate.c * s * 1.1, Z - this.gate.s * s * 1.1, { far: 9, yaw }) || { x: X, z: Z }; a.to = new V(q.x, 0, q.z); this.game.audio.tone({ f: 260, f1: 390, t: 0.7, g: 0.04, wet: 1, a: 0.1 });
  }

  // ---- Riding ----
  target(p) { const a = this.a; if (!a.knows || p.host || this.rest > 0 || this.going || a.up || a.inside !== this.white.on || a.state === 'emerge') return null; return p.pos.distanceTo(tmp.copy(a.pos).setY(a.pos.y + 0.55)) < 2.4 ? { pos: a.back.clone(), track: a, label: 'Ride the donkeycorn', range: 2.4, weight: 0.2, act: () => this.ride() } : null; }
  ride() {
    const p = this.cat, G = this.game, a = this.a; this.rider = a; this.t = this.still = this.leave = 0; this.from = p.pos.clone(); this.jump = 0; a.state = 'ride'; a.sniff = 0; a.dry = null; p.attach(this); G.audio.jump(); if (!this.told) { this.told = true; G.hud.hint('Steer as you like. Shift: faster. Space: jump. Click: get off', 7); }
  }
  control(dt, p, input, mv) {
    const a = this.rider, R = this.runner; this.t += dt; const u = smooth(0, UP, this.t); if (u < 1) R.go(a, dt, 0, null); else {
      this.jump = input.hit('jump') ? 0.16 : this.jump - dt; const go = mv.mag > 0.1; { R.go(a, dt, go ? (input.is('stalk') ? 1.6 : input.is('sprint') ? FULL : EASY) * mv.mag : 0, go ? Math.atan2(mv.x, mv.z) : null, { jump: this.jump > 0 }); if (a.up) this.jump = 0; }
      this.still = a.v < 0.2 ? this.still + dt : 0; this.leave = input.hit('act') ? 0.6 : (this.leave || 0) - dt; if (this.t > UP + 0.25 && this.leave > 0 && !a.up && !this.going) { this.leave = 0; if (this.#off(a, p)) return false; }
    }
    this.#out(a, p, dt, mv.mag > 0.1); this.#sync(p, a, dt, u);
    // The camera follows a little closer than it would, or it would be left far behind
    const f = this.game.rig.focus, k = 0.6 * smooth(8, 24, Math.hypot(a.v, a.up ? a.vy : 0)) * dt; f.x += p.vel.x * k; f.z += p.vel.z * k; if (a.up) f.y += a.vy * k * 0.8; return true;
  }
  /** Out over the sea. Where the bottom falls away it stops, and says so. While it stands still there the view goes down to what swims below. */
  #out(a, p, dt, go) {
    const G = this.game, sea = !a.inside && !a.up && a.over > 0.35 && this.runner.water(a.pos.x, a.pos.z) !== SEA + POND, rig = G.rig; if (sea && !this.fish && !this.asked) { this.asked = true; import('./shoal.js').then(async (m) => { this.fish = await m.makeShoals(this.level); }, () => {}); }
    a.brinkT = a.brink > 0 && go ? (a.brinkT || 0) + dt : 0; if (a.brinkT > 0.25 && !(a.snort > 0)) { a.snort = 5; G.audio.hiss({ f0: 900, f1: 420, t: 0.26, g: 0.08, q: 0.9 }); if (sea && !this.warned) { this.warned = true; G.hud.hint('It won’t go any further, because the water gets deep there', 4); } } a.snort = (a.snort || 0) - dt;
    if (sea && this.still > 1.4 && rig.idle > 1.4) { this.stoop = damp(this.stoop || 0, 1, 1.2, dt); rig.pitch += (0.82 - rig.pitch) * (1 - Math.exp(-0.9 * this.stoop * dt)); } else this.stoop = 0; p.gaze = sea && this.still > 0.8 ? this.fish?.near(p.pos) || null : null;
  }
  /** For the camera: it stays over the water. */
  brim = (x, z) => Math.max(this.level.heightAt(x, z), this.a.inside ? -99 : this.runner.water(x, z) + 0.15);
  #sync(p, a, dt, u) { this.#seat(a, this.feet); p.pos.copy(this.feet); if (u < 1) { p.pos.lerpVectors(this.from, this.feet, u); p.pos.y += Math.sin(u * Math.PI) * 0.36; } this.feet.y -= BACK; p.yaw += wrapAngle(a.yaw - p.yaw) * (1 - Math.exp(-13 * dt)); p.speed = u < 1 ? 0 : a.v; p.hostSpeed = 0; p.happy = Math.max(p.happy, 0.4); p.vel.set(Math.sin(a.yaw) * a.v, 0, Math.cos(a.yaw) * a.v); p.pose = u < 1 ? 'rise' : a.up || a.v > 5 ? 'cling' : a.v > 0.6 || this.still < 1.2 ? 'loaf' : 'sit'; }
  /** The middle of its back, without the bounce. */
  #seat(a, out) { return out.set(a.pos.x - Math.sin(a.yaw) * 0.06, a.h + BACK, a.pos.z - Math.cos(a.yaw) * 0.06); }
  /** Down again, on whichever side there is room, and rather on dry land. Not where there is only water: a cat does not get off there. */
  #off(a, p) {
    const ph = this.level.physics; let best = 1, bs = 1e9; for (const s of [1, -1]) { const x = a.pos.x + Math.cos(a.yaw) * 1.0 * s, z = a.pos.z - Math.sin(a.yaw) * 1.0 * s, g = ph.ground(x, z, a.pos.y + 0.9).y, bad = (ph.resolve(tmp.set(x, g, z), 0.2, 0.5, 0.3) ? 4 : 0) + Math.abs(g - a.pos.y) + (a.inside ? 0 : Math.max(0, this.runner.water(x, z) - g) * 5); if (bad < bs) { bs = bad; best = s; } }
    if (!a.inside) { const x = a.pos.x + Math.cos(a.yaw) * best, z = a.pos.z - Math.sin(a.yaw) * best; if (this.runner.water(x, z) !== SEA + POND && this.runner.water(x, z) - ph.ground(x, z, a.pos.y + 0.9).y > 0.16) { this.game.hud.hint('Not out here, so go back to the beach first', 3); return false; } }
    const v = Math.min(a.v, 6) * 0.6; p.vel.set(Math.sin(a.yaw) * v + Math.cos(a.yaw) * 2.8 * best, 3.1, Math.cos(a.yaw) * v - Math.sin(a.yaw) * 2.8 * best); this.game.audio.jump(); return true;
  }
  /** It stands beside her when the level begins. Fast travel takes it along, from wherever it stands, and if she was riding she still is. `s`: where the cat has arrived. */
  along(s, riding) {
    const a = this.a, p = this.cat; if (!this.out || this.white.on || this.going) return; const y = s.yaw || 0, f = Math.sin(y), c = Math.cos(y), F = this.level.town?.folk, herd = [F?.donkeys, F?.cattle, F?.foals].flatMap((k) => k?.list || []), room = (k) => Math.hypot(k.x - p.pos.x, k.z - p.pos.z) > 1.1 && herd.every((o) => Math.hypot(k.x - o.pos.x, k.z - o.pos.z) > 2); let q = null; for (const [u, w] of [[-1.6, 0.6], [1.6, 0.6], [-1.6, -0.8], [1.6, -0.8], [0, 2.6], [3.2, 0], [-3.2, 0], [0, -3.4], [3, 3.4], [-3, 3.4]]) { const x = p.pos.x + c * u + f * w, z = p.pos.z - f * u + c * w, k = this.runner.spot(x, z, { far: 7, yaw: y, stay: true }); if (k && room(k) && (!q || Math.hypot(k.x - x, k.z - z) < q.d)) q = { x: k.x, z: k.z, d: Math.hypot(k.x - x, k.z - z) }; if (q?.d < 0.3) break; } if (!q) return;
    a.inside = false; a.yaw = y; a.bend = a.look = 0; a.dry = a.here = a.out = a.to = null; this.after = null; this.#stand(q.x, q.z, this.level.heightAt(q.x, q.z)); a.state = 'stay'; a.t = 20; this.trail.clear(); this.saveT = 0.1; if (riding === this) { this.ride(); this.t = UP; this.from.copy(p.pos); }
  }
  released(p) { const a = this.rider; for (const k of [p.model, ...Object.values(this.game.cats || {})]) k.group.rotation.x = k.group.rotation.z = 0; this.rider = null; this.rest = 0.7; this.trail.clear(); if (a) { a.state = a.inside ? 'friend' : 'stay'; a.t = 5; a.ears = 1; this.saveT = 0.4; } }
  /** On its way to dry land: has it hardly come any nearer for a while, because there is a wall of rock in between? Then it leaps. */
  #stuck(a, dt) { const l = flat(a.pos, a.dry); if (a.near == null || a.up) { a.near = l; a.nearT = 0; return false; } if ((a.nearT += dt) < 2.5) return false; const s = l > a.near - 1.2; a.near = l; a.nearT = 0; return s; }

  // ---- By itself ----
  /** In the white, before it knows her: it looks at her from a distance. If she comes at it fast it keeps out of her way. If she is slow, or sits down, it comes to see who she is. */
  #wild(a, dt) {
    const c = this.cat, d = flat(a.pos, c.pos), g = this.white.gate, R = this.runner; let want = 0, goal = null; a.ears = 1; a.look = wrapAngle(toward(a.pos, c.pos) - a.yaw); a.sniff = 0; a.eat = false; a.t -= dt; a.calm = c.speed < 2.2 && c.grounded ? a.calm + dt : 0; if (c.lunging) a.calm = 0; const shy = a.chased < 14, reach = c.speed > 6 || c.lunging ? 7.5 : 5;
    if (shy && a.calm === 0 && d < reach) { a.away = 0.8; a.chased += dt; } if ((a.away = (a.away || 0) - dt) > 0) {
      // Away from her, but in a curve round the ring, so that it never gets far from there
      let w = toward(c.pos, a.pos); const out = Math.hypot(a.pos.x - g.x, a.pos.z - g.z), home = toward(a.pos, g), k = smooth(9, 19, out) * 0.9, t = wrapAngle(home - w); w += clamp(t, -1.5, 1.5) * k; goal = w; want = d < 3.5 || c.speed > 6 ? 7.5 : 4.2;
    } else if (a.calm > 0.5 && d < 60) { goal = toward(a.pos, c.pos); if (d > 1.62) want = d > 6 ? 2.6 : d > 3 ? 1.5 : 0.8; else { a.sniff = 1; a.met = (a.met || 0) + dt; if (a.met > 1.7) { this.#trust(a); return; } if (Math.abs(wrapAngle(goal - a.yaw)) < 0.15) goal = null; } }
    else if (a.t < 0) { if (!a.to) { const w = Math.random() * 7, r = rnd(6, 15); a.to = new V(g.x + Math.sin(w) * r, 0, g.z + Math.cos(w) * r); } goal = toward(a.pos, a.to); want = 1.1; if (flat(a.pos, a.to) < 0.5 || a.t < -9) { a.to = null; a.t = rnd(4, 8); } } else if (d < 14 && Math.abs(a.look) > 0.9) goal = toward(a.pos, c.pos);
    R.go(a, dt, want, goal);
  }
  #trust(a) { a.knows = true; a.state = 'friend'; a.met = 0; a.cool = 6; this.cat.happy = 2.5; this.#nicker(); this.game.particles.hearts(tmp.copy(a.pos).setY(a.pos.y + 1.75), 3); this.#save(); }
  #nicker() { const A = this.game.audio, k = 1.25; for (let i = 0; i < 6; i++) A.voice({ pitch: [215 * k, 255 * k, 225 * k], form1: [420, 520, 430], form2: [1500, 1600, 1450], t: 0.085, g: 0.045 * (1 - i * 0.08), delay: i * 0.092, type: 'triangle' }); }
  /** In the white, when it knows her: it goes where she goes, and stands beside her. */
  #follow(a, dt) {
    const c = this.cat, d = flat(a.pos, c.pos), G = this.white.gate, calm = c.speed < 0.4 && c.grounded; let want = 0, goal = null; a.ears = 1; a.eat = false; a.cool = (a.cool || 0) - dt; a.look = clamp(wrapAngle(toward(a.pos, c.pos) - a.yaw), -1.1, 1.1); a.sniff = calm && d < 1.9 && a.cool < 0 ? 1 : 0; if (a.cool < -2.2) a.cool = rnd(9, 18);
    if (d > (a.v > 0.3 ? 2.5 : 3.4)) { goal = toward(a.pos, c.pos); want = clamp((d - 2.2) * 1.7, 0.9, 13); } else if (d < 1.15 && !calm) { goal = toward(c.pos, a.pos); want = 1.2; } else if (Math.abs(a.look) > 1.0) goal = toward(a.pos, c.pos); if (G.far(a.pos) < 1.3 && want < 0.1) { goal = toward(G, a.pos); want = 1; } this.runner.go(a, dt, want, goal);
  }
  /** On the island. It stands where she has left it, eats a little and looks about. */
  #stay(a, dt, d) {
    const c = this.cat, near = d < 9 && Math.abs(c.pos.y - a.pos.y) < 3; a.v = 0; a.bend = 0; a.t -= dt; a.ears = near ? 1 : 0.3; a.look = near ? clamp(wrapAngle(toward(a.pos, c.pos) - a.yaw), -1.1, 1.1) : 0; a.sniff = near && d < 1.9 && c.speed < 0.4 && c.grounded && !c.host && Math.abs(a.look) < 0.9 ? 1 : 0; if (a.t < 0) a.t = rnd(14, 24); a.eat = !near && a.t < 9 && !a.on;
    const y = this.level.physics.ground(a.pos.x, a.pos.z, a.pos.y + 0.6, 0.04), deep = this.runner.water(a.pos.x, a.pos.z) - y.y; const top = this.runner.top(a.pos.x, a.pos.z) - SINK, to = Math.max(y.y, top); a.on = top > y.y ? null : y.col; a.pos.y = Math.abs(to - a.pos.y) > 0.4 ? to : damp(a.pos.y, to, 12, dt); a.h = a.pos.y; a.over = deep; a.deep = Math.min(deep, SINK); if (deep > 0.5) { if (d > 90) { this.#stand(a.pos.x, a.pos.z, a.pos.y); this.saveT = 0.1; } else a.state = 'wade'; }
  }
  #alone(a, dt) {
    const d = flat(a.pos, this.cat.pos); if (a.state === 'wild') this.#wild(a, dt); else if (a.state === 'friend') this.#follow(a, dt); else if (a.state === 'emerge') { a.ears = 1; a.look = 0; a.eat = false; a.sniff = 0; a.t -= dt; const l = flat(a.pos, a.to); this.runner.go(a, dt, l > 0.35 ? clamp(l * 1.8, 0.9, 2.8) : 0, l > 0.35 ? toward(a.pos, a.to) : null); if ((l < 0.35 && a.v < 0.1) || a.t < 0) { a.to = null; a.state = 'stay'; a.t = 20; this.saveT = 0.1; } }
    else if (a.state === 'wade') { a.eat = false; a.dry ||= this.runner.spot(a.pos.x, a.pos.z, { far: 160, stay: true }); a.dryT = (a.dryT || 0) + dt; if (a.dryT <= dt) a.near = null; if (a.dry && this.#stuck(a, dt)) { this.runner.leave(a); a.dry = a.out || a.dry; } if (!a.dry || a.dryT > 20) { this.#stand(a.pos.x, a.pos.z, a.pos.y); a.state = 'stay'; a.dry = null; a.dryT = 0; this.saveT = 0.1; } else { const l = flat(a.pos, a.dry); this.runner.go(a, dt, l > 0.6 ? 3.2 : 0, l > 0.6 ? toward(a.pos, a.dry) : null, { swim: true }); if (l < 0.6 && a.v < 0.2) { a.state = 'stay'; a.dry = null; a.dryT = 0; this.saveT = 0.1; } } }
    else this.#stay(a, dt, d);
  }

  update(dt) {
    if (this.meet) { this.meet = false; this.along({ yaw: this.cat.yaw }); }
    const p = this.cat, G = this.game, a = this.a, W = this.white, live = AWAKE.has(G.state); this.rest = Math.max(0, this.rest - dt); if (this.rider && p.host !== this) this.released(p); // taken off by something else
    if (live || this.going) this.#pass(dt); this.#emerge(dt); this.#leaps(dt); const inside = W.on, ride = !!this.rider;
    if (inside) { this.room = ride ? Math.max(this.room, 46) : Math.max(ROOM, Math.min(this.room || ROOM, W.gate.far(p.pos))); if (ride) { if (W.hold(a.pos, D, 46).lengthSq() > 0) p.pos.add(D); } else W.hold(p.pos, D, this.room); if (D.lengthSq() > 0) { p.model.group.position.add(D); G.rig.focus.add(D); G.camera.position.add(D); this.trail.shift(D); this.feet.add(D); for (const o of G.particles.list) if (o) { o.x += D.x; o.z += D.z; } } if (!this.seen && !G.awards.has('corn') && W.t > 0.8 && a.inside && flat(a.pos, p.pos) < 10.5) { this.seen = true; G.award('corn'); } }
    // Nothing to do where nobody is
    const here = a.inside === inside, d = flat(a.pos, p.pos); a.group.visible = here && d < 420; if (a.group.visible) {
      if (ride) { a.eat = false; a.sniff = 0; a.look = clamp(a.bend * 0.16, -0.5, 0.5); a.ears = a.v > 9 ? -0.35 : 0.5; } else this.#alone(a, dt); const F = this.level.town?.folk?.foals?.folk;
      if (!ride) { F?.block(a, p, 0.42, 0.78, [0.30, -0.02, -0.34]); if (a.knows && !p.host && !p.grounded && p.vel.y < 0 && !this.rest && G.state === 'play' && !this.going) { const dx = p.pos.x - a.pos.x, dz = p.pos.z - a.pos.z, s = Math.sin(a.yaw), c = Math.cos(a.yaw); if (Math.abs(dx * c - dz * s) < 0.4 && Math.abs(dx * s + dz * c + 0.05) < 0.55 && p.pos.y > a.pos.y + 0.7 && p.pos.y < a.pos.y + 1.55) this.ride(); } }
      this.#show(a, dt, d); if (!a.inside) this.#berth(a, dt);
    }
    this.wash.update(dt, a); this.fish?.update(dt, a, ride && a.over > 0.35 && this.runner.water(a.pos.x, a.pos.z) !== SEA + POND, this.still || 0);
    if (this.out && (this.saveT -= dt) < 0) { this.saveT = ride ? 3 : 1e9; this.#save(); }
    // The rings. They open for whoever is big and comes near
    const big = ride && a.inside === inside, px = G.renderer.domElement.height, g = this.gate, far = g.far(p.pos); if (!this.after || this.after.t > 0.6) g.want = (big && g.far(a.pos) < 16) || (a.state === 'emerge' && !a.inside && g.far(a.pos) < 2.2) ? 1 : 0; const seen = !inside && far < 150; g.group.visible = seen; g.update(dt, px, G.camera.position, p.pos); this.shine.update(G.camera, seen); if (inside) { const w = W.gate; w.want = big ? 1 : 0; w.update(dt, px, G.camera.position, p.pos); }
    // What is heard of it. Until she has been there the music goes as the sound comes, and afterwards only close to it
    if (live && !inside && far < 300 && p.host !== this) G.audio.hark(G.awards.has('corn') ? smooth(20, 60, far) : smooth(110, 290, far)); const c = G.camera; tmp.set(1, 0, 0).applyQuaternion(c.quaternion); const dx = g.x - c.position.x, dz = g.z - c.position.z, l = Math.hypot(dx, dz) || 1; this.sounds.near(live && !inside ? Math.hypot(far, Math.max(0, Math.abs(p.pos.y - g.y) - 2)) : 1e9, ((dx * tmp.x + dz * tmp.z) / l) * smooth(0, 5, l) * 0.8); this.sounds.white.set(inside ? 0.030 : 0); this.sounds.wind(ride ? smooth(16, 64, Math.hypot(a.v, a.vy)) : 0);
  }
  /** Donkeys and cows do not walk into it: they stop in front of it, and if two of them stand too close they shift a little. When it comes at a run they look up, and whoever stands in its way steps aside. */
  #berth(a, dt) {
    const F = this.level.town?.folk, K = F?.donkeys?.folk; if (!K) return; const s = Math.sin(a.yaw), c = Math.cos(a.yaw), P = a.pos, now = this.level.time; for (const o of [...F.donkeys.list, ...F.cattle.all]) {
      const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz); if (d > 60 || d < 1e-3 || Math.abs(o.pos.y - P.y) > 3) continue; const w = o.calf ? 1.35 : o.hark == null ? 1.95 : 1.5;
      if (d < w) { const k = Math.min(w - d, 0.6 * dt) / d, x = o.pos.x + dx * k, z = o.pos.z + dz * k; if (K.open(x, z, o.r) || !K.open(o.pos.x, o.pos.z, o.r)) { o.pos.x = x; o.pos.z = z; } } if (a.v < 5) { if (o.state === 'walk' && d < w + 0.8 && Math.abs(wrapAngle(toward(o.pos, P) - o.yaw)) < 0.8) o.t = -1; continue; }
      if (a.up) continue; if (o.hark != null && d < 30) { o.hark = Math.max(o.hark, 0.5); o.harkAt = P; } const f = dx * s + dz * c, u = dx * c - dz * s; if (f < 0 || f > 3 + a.v * 0.8 || Math.abs(u) > 1.7 || o.state === 'visit' || o.shy > now) continue; o.shy = now + 4; const k = u < 0 ? -3 : 3, x = o.pos.x + c * k, z = o.pos.z - s * k; if (K.line(o.pos, x, z, o.r)) { o.to = new V(x, 0, z); o.state = 'walk'; o.t = 4; }
    }
  }
  /** Puts the model where it is, and the cat on it. */
  #show(a, dt, d) {
    const c = this.cat, G = this.game, mine = !!this.rider, L = this.level; a.group.position.set(a.pos.x, a.h, a.pos.z); a.group.rotation.set(a.lean, a.yaw, a.roll, 'YXZ'); this.#seat(a, a.back); a.wait += dt; a.skip = mine ? 0 : (a.skip + 1) % (d > 90 ? 4 : d > 45 ? 2 : 1); if (a.skip) return;
    if (a.began) { a.began = false; G.audio.hiss({ f0: 300, f1: 1100, t: 0.35, g: 0.09 }); G.audio.tone({ f: 90, f1: 60, t: 0.14, g: 0.10 }); if (!a.inside && !a.on) { if (a.deep > 0) G.particles.splash(a.pos, 12); else G.particles.dust(a.pos, 8, L.dust); } } if (a.landed != null) { const k = clamp(0.35 + a.landed * 0.05); a.landed = null; a.squat = k; G.audio.land(k * 0.9); if (this.runner.water(a.pos.x, a.pos.z) > L.heightAt(a.pos.x, a.pos.z) && !a.on && !a.inside) { G.particles.splash(a.pos, 26); if (a.over !== undefined) L.water.ripple(a.pos.x, a.pos.z, 1.5); } else if (!a.on && !a.inside) G.particles.dust(a.pos, 6 + k * 10, L.dust); }
    const v = Math.max(a.v, Math.abs(a.bend) > 0.8 && !a.up ? 0.5 : 0), was = a.feetDown || 0; let high = 0; if (a.up && !a.small) { const g = a.inside ? HIGH : L.physics.ground(a.pos.x, a.pos.z, a.pos.y + 0.2).y; high = smooth(1.2, 4, a.pos.y - g); } a.high = damp(a.high || 0, high, 9, a.wait); a.vel.set(Math.sin(a.yaw) * a.v, a.up ? a.vy : 0, Math.cos(a.yaw) * a.v);
    a.move(a.wait, v, { down: a.eat, reach: a.sniff, ears: a.ears, yaw: a.look, raise: 0, air: a.up, vy: a.vy, high: a.high }, a.vel); a.wait = 0; a.detail(Math.max(d, G.camera.position.distanceTo(a.group.position) - 3));
    const down = a.up || a.v < 0.35 ? 15 : a.down, fresh = down & ~was; a.feetDown = down; if (fresh && d < 20 && a.v > 0.35) for (let j = 0; j < 4; j++) if (fresh & (1 << j)) this.#hoof(a, j, mine ? 1 : clamp(1.2 - d / 16));
    if (!mine) { this.trail.update(dt, 0, 0, 0, 0, 0); return; } const s = Math.sin(a.yaw), k = Math.cos(a.yaw); this.trail.update(dt, a.pos.x - s * 0.55, a.h + 0.80, a.pos.z - k * 0.55, a.yaw, a.v);
    const m = c.model.group; m.rotation.order = 'YXZ'; a.group.updateMatrixWorld(); if (this.t < UP) return; m.position.copy(a.b.body.localToWorld(tmp.set(0, 0.145, -0.05))); m.rotation.x = a.lean + a.b.body.rotation.x; m.rotation.z = a.roll; // on the back itself, which goes up and down and tilts at a gallop
    if (a.inside || a.up) return; if (a.deep > 0 && a.v > 1) this.#spray(a, dt, s, k);
    // Blades of dry grass fly up behind it
    if (a.v > 26 && !a.on && a.deep < 0 && a.pos.y > SEA + 1.4 && Math.random() < dt * a.v * 0.35) G.particles.emit({ x: a.pos.x + rnd(-0.5, 0.5), y: a.h + 0.1, z: a.pos.z + rnd(-0.5, 0.5), vx: s * a.v * 0.35 + rnd(-1.5, 1.5), vy: rnd(1.5, 4), vz: k * a.v * 0.35 + rnd(-1.5, 1.5), g: -6, drag: 1.8, life: rnd(0.6, 1.2), size: rnd(0.07, 0.13), r: 0.50, gr: 0.50, b: 0.26, shape: 1, spin: rnd(-9, 9) });
  }
  /** What flies up from the water: drops from its hooves, and at a run a fine spray that has a little of every color in it. */
  #spray(a, dt, s, c) {
    const G = this.game, f = smooth(6, 40, a.v); if (Math.random() < dt * (12 + a.v)) G.particles.splash(tmp.set(a.pos.x + rnd(-0.3, 0.3), a.h, a.pos.z + rnd(-0.3, 0.3)), 2); if (f <= 0) return;
    for (let n = dt * 260 * f + Math.random(); n >= 1; n--) { const w = Math.random() < 0.5 ? -1 : 1, h = Math.random(), hue = (i) => 0.62 + 0.55 * Math.cos(TAU * (h + i / 3)), u = rnd(1.2, 3.4) * (0.5 + f); G.particles.emit({ x: a.pos.x + c * w * 0.14 - s * rnd(0, 0.5), y: a.h + 0.03, z: a.pos.z - s * w * 0.14 - c * rnd(0, 0.5), vx: c * w * u + s * a.v * 0.22, vy: rnd(1.6, 4.2) * (0.5 + f * 0.7), vz: -s * w * u + c * a.v * 0.22, g: -8, drag: 0.9, life: rnd(0.45, 0.95), size: rnd(0.035, 0.085), grow: 0.05, r: hue(0), gr: hue(1), b: hue(2), a: 0.75 }); }
  }
  #hoof(a, j, k) {
    const A = this.game.audio, L = this.level, back = j % 2 === 0, side = j < 2 ? 0.10 : -0.10, f = (back ? -0.33 : 0.29) + Math.min(0.5, a.v * 0.05), s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = a.pos.x + s * f + c * side, z = a.pos.z + c * f - s * side, g = Math.min(1, 0.45 + a.v * 0.03) * k * (0.8 + Math.random() * 0.4);
    if (a.inside) { A.tone({ f: 300 + Math.random() * 40, f1: 170, t: 0.09, g: 0.028 * g, wet: 1 }); return; } if (a.deep > 0) { if (j % 2) A.hiss({ f0: 1500, f1: 2800, t: 0.10, g: 0.06 * g, q: 0.7 }); if (a.v < 30 || back) A.tone({ f: 392 * [1, 1.125, 1.25, 1.5][j] * (0.99 + Math.random() * 0.02), f1: 380, t: 0.16, g: 0.016 * g, wet: 0.7 }); /* it rings a little, as in the white */ if (this.runner.water(a.pos.x, a.pos.z) === SEA + POND) { if (back) L.salina?.drop(x, z, 0.8); } else if (j === 0 || a.v < 3) L.water.ripple(x, z, 0.7); return; }
    if (a.on) { A.tone({ f: 330 + Math.random() * 60, f1: 150, t: 0.045, g: 0.05 * g, type: 'triangle' }); A.hiss({ f0: 1700, t: 0.02, g: 0.03 * g, q: 2 }); return; }
    A.tone({ f: 118 + Math.random() * 22, f1: 54, t: 0.08, g: 0.09 * g }); A.hiss({ f0: 620 + Math.random() * 200, f1: 260, t: 0.06, g: 0.045 * g, q: 0.8 }); L.prints?.dent(x, z, 0.036, 0.044, a.yaw, 0.95); if (a.v > 6 && !back) this.game.particles.dust(tmp.set(x, a.pos.y, z), a.v > 30 ? 1 : 2, L.dust);
  }
}
