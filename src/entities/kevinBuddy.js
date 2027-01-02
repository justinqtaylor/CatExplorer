import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../core/util.js';
import { Follower, flat } from './follower.js';
import { Horn } from './kevinHorn.js';
import { KEVIN_SCALE as S, Dog, flap, grumble, huff, sigh, sniffs, whimper, woof } from './kevinMoves.js';

// Kevin, once he goes with the cat. How he follows her everywhere is in follower.js, his body in kevin.js, and how it moves in kevinMoves.js. This is what goes on in his head: he is a very boisterous dog.
// On the way he runs ahead, looks round and waits for her. When she stands still he finds a place near her, and before long he has another idea: running round her in circles, a bow, digging, rolling, sniffing about.
// Loud noises still frighten him, and then he presses himself against her until it is over.

const V = THREE.Vector3, tmp = new V(), q = new V(), rnd = (a, b) => a + (b - a) * Math.random(), PI = Math.PI;
/** What flies up when he digs or rolls */
const BITS = { snow: [0.9, 0.93, 1], sand: [0.83, 0.74, 0.56], grass: [0.27, 0.2, 0.12] };

export class Kevin extends Follower {
  constructor(game) {
    const dog = new Dog({ quality: game.settings.quality, env: game.level.env }); super(game, dog.group, [0.14 * S, 0.186 * S, 0.059 * S], { size: S, r: 0.19, high: 0.4, gap: [1.15, 0.82, 1, 2.25], girth: 0.58, paw: [0.071, 0.03, 0.036, 0.18], air: 'leap' });
    this.dog = dog; this.horn = new Horn(this); this.shares = true; this.heat = 0; this.fear = 0; this.soaked = 0; this.joy = 0; this.lead = 4; this.next = 1.5; this.breath = 0; this.rests = {}; this.how = {}; this.nose = new V(); this.see = new V(); this.time = 0;
  }
  hello(g) { if (this.fear > 0) return; woof(this.game.audio, 0.7 * g); this.dog.bark(); }
  startle(loud = 1) {
    if (!this.on || !this.group.visible || this.held) return; /* the noise that kept him under the table does not frighten him any more: he is glad of it, and now and then he answers */ this.joy = Math.max(this.joy, 1.5 + loud * 2); if (this.time < (this.rests.bang || 0)) return; this.rests.bang = this.time + 7; woof(this.game.audio, 0.6 * smooth(20, 3, flat(this.pos, this.game.player.pos))); this.dog.bark();
  }
  /** Everything he does by himself is a job for roam(), and each has its own short program: act(dt) says how he looks, or nothing when it is over. */
  #go(kind, act, more = {}) { this.act = Object.assign(act, { kind, pace: 0.7, ...more }); this.out = 0; if (this.loose !== true) this.roam((dt) => this.#hub(dt), 9.5); }
  /** Somebody else has an idea for him, as the orb does (orb.js): a program like his own. False if he is busy or afraid. */
  plays(kind, act, more) { if (this.held || this.fear > 0 || this.gone > 0 || !this.group.visible || (this.job && (this.loose !== true || this.act))) return false; this.#go(kind, act, more); return true; }
  /** Has this been long enough ago? If so it counts from now. */
  #due(kind, secs) { if (this.time < (this.rests[kind] || 0)) return false; this.rests[kind] = this.time + secs * rnd(0.8, 1.3); return true; }

  update(dt) {
    const G = this.game, p = G.player, on = this.on && this.group.visible; this.time += dt; if (this.fear > 0) this.fear -= dt * (p.speed < 0.3 ? 1.25 : 1); this.joy = Math.max(0, this.joy - dt);
    // Something nice has happened to her: he cannot keep that to himself
    if (G.fulfillment > (this.had ?? G.fulfillment) || (p.happy > 2.5 && !(this.was > 2.5))) this.joy = 5; this.had = G.fulfillment; this.was = p.happy;
    const mate = G.buddies.pack.some((o) => o !== this && o.size); this.gap[0] = mate ? 1.85 : 1.15; this.gap[2] = mate ? 1.45 : 1; if (on) { const deep = this.wet(this.x, this.pos.y, this.z); if (deep) this.soaked = Math.min(4, this.soaked + dt * 3); }
    if (!this.on && !this.bye) this.act = null; super.update(dt); if (p.gaze === this.see && (this.act?.kind !== 'laps' || !this.job)) p.gaze = null;
  }

  show(dt, h) {
    const v = h.speed || 0, G = this.game, scared = this.fear > 0; this.heat = clamp(this.heat + (v > 3.4 ? dt / 16 : -dt / 26)); let pose = h.pose || 'stand'; if (scared && pose === 'stand' && v < 2.2) pose = 'creep';
    const pant = h.pant ?? (scared || h.nose ? 0 : smooth(0.3, 0.7, this.heat) * (v > 3 ? 0.7 : 1)), wag = scared ? 0 : h.wag ?? (pose === 'sleep' ? 0 : v > 0.5 ? 0.45 : 0.3) + (this.joy > 0 ? 0.6 : 0);
    this.dog.airy = pose === 'leap'; this.dog.update(dt, { speed: v, pose, look: h.look, soles: h.soles, nose: h.nose, paw: h.paw, pant, wag, shiver: h.shiver ?? (scared ? smooth(0, 1.2, this.fear) : 0), tilt: h.cock ?? null, eyes: h.eyes ?? 1, jaw: h.jaw || 0, cross: h.cross || 0, still: h.quiet }); this.horn.update(dt);
    const c = G.camera.position, x = this.group.position.x - c.x, z = this.group.position.z - c.z, near = Math.hypot(x, this.group.position.y + 0.4 - c.y, z); if (near < 0.5 && G.state === 'play') this.group.visible = false; // nobody wants to see a dog from the inside
    if (pant > 0.4 && near < 6 && (this.breath -= dt) < 0) { this.breath = 0.21; this.puff = !this.puff; huff(G.audio, pant * smooth(6, 1.5, near), this.puff); }
  }

  // ---- With her, on her trail
  idle(dt, d, nap, how, play) {
    const p = this.game.player; if (this.held) return; if (this.still > 0.3 && play && !p.host && p.grounded && d < 4 && p.speed < 0.6) { this.act = null; this.spot = null; this.settled = 0; this.out = 0; this.roam((dt) => this.#hub(dt), 9.5); return; }
    if (this.still > 1.2) { how.pose = this.fear > 0 ? 'cower' : this.still > 14 || this.heat > 0.6 ? 'down' : 'sit'; how.lying = how.pose === 'down'; return; } if (this.still > 0 || !play || p.host || !p.grounded || p.speed < 1.4 || this.fear > 0) return;
    if (this.#bird()) return; this.lead -= dt * (p.speed > 6 ? 1.5 : 1); if (this.lead < 0 && d < 4) this.lead = this.#ahead(p) ? rnd(5, 11) : 1.2;
  }
  /** The best moment of his evening: a good shake, and then round and round her */
  cheer() { this.fear = 0; this.heat = 0.15; this.joy = 40; const a = this.#shake(); this.#go('cheer', (dt) => { const r = a(dt); if (r) return r; if (!this.#laps()) this.#go('bow', this.#bow(1.8)); return this.act(dt); }, { pace: 99, hold: 3 }); }
  answer(d) {
    const G = this.game; if (this.held) return; if (this.fear > 0) { whimper(G.audio, smooth(20, 3, d)); return; } woof(G.audio, smooth(30, 3, d)); this.dog.bark(); if (this.job && !this.loose) return; if (d > 2.4) { this.act = null; this.next = 0; return; } if (this.still > 0.3 || this.loose) this.#go('bow', this.#bow(1.5));
  }

  // ---- Beside her, while she stands, sits or strolls
  #hub(dt) {
    const G = this.game, p = G.player, A = this.act, nap = p.pose === 'sleep' || p.pose === 'loaf'; if (G.state === 'play' && G.input.hit('meow') && flat(this.pos, p.pos) < 30) this.call = 0.5; if (this.call > 0 && (this.call -= dt) <= 0) { this.answer(flat(this.pos, p.pos)); }
    this.out = p.speed > (this.act?.pace ?? 0.7) || !p.grounded ? this.out + dt : 0; if (this.out > (this.act?.hold ?? 0.12)) { this.act = null; return null; }
    if (this.act) { const r = this.act(dt); if (r) return r; if (this.act === A) this.act = null; this.next = rnd(2.5, 7) + this.settled * 0.12; this.spot = null; if (this.act) return this.act(dt) || {}; }
    this.settled += dt; if (this.fear > 0) { this.#go('press', this.#press()); return this.act(dt); }
    if (this.soaked > 0.6 && !this.wet(this.pos.x, this.pos.y, this.pos.z)) { this.#go('shake', this.#shake()); return this.act(dt); }
    if (!nap && G.state === 'play') { if (this.joy > 0 && this.#due('laps', 22) && this.#laps()) return this.act(dt); if (this.#bird()) return this.act(dt); if ((this.next -= dt) < 0) { this.next = 1.5; if (this.#idea()) return this.act(dt); } }
    return this.#near(dt, p, nap);
  }
  /** What next? */
  #idea() {
    const soft = this.#soft(this.pos.x, this.pos.z), tired = this.heat > 0.55 || this.settled > 45, L = [[tired ? 0 : 1.3, 'laps', 30], [tired ? 0.2 : 0.7, 'bow', 14], [1, 'sniff', 12], [soft ? 0.7 : 0, 'dig', 38], [soft ? 0.6 : 0, 'roll', 50]].filter(([k, n]) => k && this.time >= (this.rests[n] || 0)); let r = Math.random() * (L.reduce((s, [k]) => s + k, 0) + 0.5); const got = L.find(([k]) => (r -= k) < 0); if (!got) return false; const [, n, secs] = got; this.#due(n, secs);
    if (n === 'laps') return this.#laps(); if (n === 'bow') this.#go('bow', this.#bow()); else if (n === 'sniff') this.#go('sniff', this.#sniff()); else if (n === 'dig') this.#go('dig', this.#dig()); else this.#go('roll', this.#roll()); return true;
  }
  /** A place close to her where he is not in the way: not between her and the camera, and where nobody else is. */
  #place(p, nap) {
    const c = this.game.camera.position, cam = Math.atan2(c.x - p.pos.x, c.z - p.pos.z), side = Math.sign(wrapAngle(Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z) - p.yaw)) || 1, found = [];
    for (const r of nap ? [0.5, 0.75] : [0.9, 1.1, 0.75]) for (const a of nap ? [1.57, -1.57] : [1.0, -1.0, 1.5, -1.5, 0.6, -0.6, 2.1, -2.1]) { const w = p.yaw + a, x = p.pos.x + Math.sin(w) * r, z = p.pos.z + Math.cos(w) * r; if (Math.abs(wrapAngle(w - cam)) < (nap ? 0.3 : 0.75)) continue; const y = this.footing(x, z, p.pos.y); if (y === null || !this.free(x, z)) continue; const s = Math.hypot(x - this.pos.x, z - this.pos.z) + (Math.sign(a) === side ? 0 : 0.8) + Math.abs(r - 0.9) * 0.6; found.push([s, new V(x, y, z)]); } return found.sort((a, b) => a[0] - b[0]).find(([, q]) => this.open(this.pos, q))?.[1] || null;
  }
  /** Nothing special: he goes to his place and stays there, for as long as a dog like him can. */
  #near(dt, p, nap) {
    const h = this.how, P = this.pos; const at = this.lost < 0.4 ? this.spot : P; this.crowd = this.spot && !this.free(at.x, at.z, -0.12) ? (this.crowd || 0) + dt : 0; if (!this.spot || flat(this.from, p.pos) > 0.45 || this.nap !== nap || this.crowd > 0.7) { this.nap = nap; this.from = p.pos.clone(); this.spot = this.#place(p, nap) || P.clone(); this.crowd = -4; this.lost = 0; this.sat = 0; } const d = flat(P, this.spot), to = Math.atan2(p.pos.x - P.x, p.pos.z - P.z), H = Object.assign(h, { pose: 'stand', speed: 0, look: this.see.set(p.pos.x, p.pos.y + 0.42, p.pos.z), nose: null, paw: null, wag: undefined, pant: undefined, cock: undefined, eyes: undefined, up: 0, tilt: 0, lean: 0, lying: false, quiet: false, then: null });
    if (d > 0.09 && this.lost < 0.4) { H.speed = clamp(d * 2.6, 0.5, 3); this.lost = this.walk(this.spot, H.speed, dt, true) ? 0 : this.lost + dt; this.sat = 0; return H; } this.sat += dt; const t = this.sat; this.yaw = dampAngle(this.yaw, nap ? p.yaw : to, nap ? 3 : 4, dt);
    if (nap) { H.pose = t < 1 ? 'stand' : t < 9 ? 'chin' : 'sleep'; H.lying = t > 1; H.eyes = clamp(1 - (t - 4) / 4); if (t > 4) H.look = null; if (t > 1 && t - dt <= 1) sigh(this.game.audio); } else { H.pose = t < 1 ? 'stand' : this.heat > 0.5 || t > 16 ? 'down' : 'sit'; H.lying = H.pose === 'down'; H.wag = t < 4 ? 0.7 : 0.35; const k = Math.sin(this.time * 0.37) * Math.sin(this.time * 0.23 + 1); H.cock = H.pose === 'sit' && k > 0.55 ? 0.42 : H.pose === 'sit' && k < -0.6 ? -0.42 : 0; } return H;
  }
  #h(more) { return Object.assign(this.how, { pose: 'stand', speed: 0, look: null, nose: null, paw: null, wag: undefined, pant: undefined, cock: undefined, eyes: undefined, jaw: 0, cross: 0, shiver: undefined, up: 0, tilt: 0, lean: 0, lying: false, quiet: false, then: null }, more); }
  #eyes() { const p = this.game.player; return this.see.set(p.pos.x, p.pos.y + 0.42, p.pos.z); }
  /** Snow, sand or grass under him, or nothing that gives way. */
  #soft(x, z) { const L = this.game.level, g = L.physics.ground(x, z, this.pos.y + 0.3); if (g.col) return null; const f = L.footing ? L.footing({ x, y: g.y, z }) : 'grass'; return BITS[f] ? f : null; }
  #bits(kind, n, at, back, up = 1) { const c = BITS[kind], k = this.game.level.dim || 1; for (let i = 0; i < n; i++) { const a = back + rnd(-0.45, 0.45), v = rnd(0.8, 2.2) * up; this.game.particles.emit({ x: at.x + rnd(-0.05, 0.05), y: at.y + 0.04, z: at.z + rnd(-0.05, 0.05), vx: Math.sin(a) * v, vy: rnd(0.8, 2) * up, vz: Math.cos(a) * v, g: -7, drag: 0.6, life: rnd(0.35, 0.7), size: rnd(0.02, 0.055), r: c[0] * k, gr: c[1] * k, b: c[2] * k, a: 0.9 }); } }

  /** Round and round her. Then he stops with a skid, and bows. */
  #laps() {
    const p = this.game.player, P = this.pos, n = rnd(2, 3.4); let R = 0; for (const r of [1.45, 1.2]) { let ok = true; for (let i = 0; i < 16 && ok; i++) { const a = i * PI / 8; ok = this.footing(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r, p.pos.y) !== null && this.free(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r, -0.12); } if (ok) { R = r; break; } } if (!R) return false;
    const mid = p.pos.clone(); let a = Math.atan2(P.x - mid.x, P.z - mid.z), v = 1.5, turned = 0, lost = 0, end = 0; const dir = Math.sign(wrapAngle(this.yaw - a)) || 1, at = new V();
    this.#go('laps', (dt) => {
      if (end) { if ((end -= dt) <= 0) { this.#go('bow', this.#bow(1.6)); return this.act(dt); } v = damp(v, 0, 7, dt); this.walk(at, v, dt, true); return this.#h({ speed: v, look: this.#eyes(), wag: 1, tilt: 0.05 }); }
      mid.x = damp(mid.x, p.pos.x, 3, dt); mid.z = damp(mid.z, p.pos.z, 3, dt); const was = a; a = Math.atan2(P.x - mid.x, P.z - mid.z); turned += Math.abs(wrapAngle(a - was)); const w = a + dir * 0.62, c = this.game.camera.position, cx = c.x - mid.x, cz = c.z - mid.z, cd = Math.hypot(cx, cz) || 1, side = smooth(0.1, 0.8, (Math.sin(w) * cx + Math.cos(w) * cz) / cd), r = R + (clamp(cd - 1.65, 0.8, R) - R) * side; /* closer to her where the camera is, so that he does not fill the picture */ at.set(mid.x + Math.sin(w) * r, P.y, mid.z + Math.cos(w) * r); v = damp(v, 5.4, 2.6, dt); lost = this.walk(at, v, dt, true) ? Math.max(0, lost - dt) : lost + dt; if (lost > 0.25) return null; if (!p.gaze || p.gaze === this.see) p.gaze = this.see; this.see.set(P.x, P.y + 0.45, P.z);
      if (turned > n * 2 * PI) end = 0.35; return this.#h({ speed: v, look: turned > 1 ? tmp.set(p.pos.x, p.pos.y + 0.4, p.pos.z) : null, wag: 0.2, lean: -dir * 0.16 * smooth(2, 5, v) });
    }, { pace: 2.6, hold: 0.7 }); return true;
  }
  /** Front end down, back end up: come and play. */
  #bow(secs = rnd(1.4, 2.4)) {
    const P = this.pos, G = this.game; let t = 0, said = Math.random() < 0.35; return (dt) => { t += dt; const p = G.player; this.yaw = dampAngle(this.yaw, Math.atan2(p.pos.x - P.x, p.pos.z - P.z), 9, dt); if (t < 0.25) return this.#h({ look: this.#eyes(), wag: 1 }); if (t < secs) { if (!said && t > secs * 0.5) { said = true; woof(G.audio, 0.55); this.dog.bark(); } return this.#h({ pose: 'bow', look: this.#eyes(), wag: 1 }); }
      const u = (t - secs) / 0.34; if (u >= 1) return null; return this.#h({ pose: 'leap', free: true, up: Math.sin(u * PI) * 0.16, look: this.#eyes(), wag: 1 }); };
  }
  /** Nose to the ground, here and there. */
  #sniff() {
    const p = this.game.player, P = this.pos, at = new V(); let left = 1 + Math.floor(rnd(0, 2.6)), t = 9, long = 0, lost = 0, v = 0; const pick = () => { for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), r = rnd(1, 2.6), x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r, y = this.footing(x, z, P.y); if (y === null || Math.hypot(x - P.x, z - P.z) < 0.7 || !this.free(x, z)) continue; at.set(x, y, z); if (!this.#round(P, at, p.pos) || !this.open(P, at)) continue; lost = 0; t = 0; long = rnd(1, 2.2); return true; } return false; };
    return (dt) => { if (t > long) { if (left-- <= 0 || !pick()) return null; } const d = flat(P, at); if (d > 0.1 && lost < 0.4) { v = damp(v, clamp(d * 2.2, 0.35, 1.25), 6, dt); lost = this.walk(at, v, dt, true) ? 0 : lost + dt; return this.#h({ pose: d < 0.9 ? 'sniff' : 'stand', speed: v, wag: 0.35 }); } v = 0; if (t === 0) sniffs(this.game.audio, 1, 3 + Math.floor(rnd(0, 3))); t += dt; return this.#h({ pose: 'sniff', wag: 0.5 }); };
  }
  /** Does the straight line from a to b keep clear of her? */
  #round(a, b, c, r = 0.62) { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, u = clamp(((c.x - a.x) * dx + (c.z - a.z) * dz) / l); return Math.hypot(a.x + dx * u - c.x, a.z + dz * u - c.z) > Math.min(r, flat(a, c) - 0.02); }
  /** Digs with both front paws, and looks what is in the hole. Nothing, as a rule. */
  #dig() {
    const P = this.pos, G = this.game, kind = this.#soft(P.x, P.z) || 'grass', long = rnd(1.8, 3); let t = 0, n = 0; const p = G.player, away = Math.atan2(P.x - p.pos.x, P.z - p.pos.z) + rnd(-0.6, 0.6); return (dt) => {
      t += dt; if (t < 0.6) { this.yaw = dampAngle(this.yaw, away, 7, dt); return this.#h({ pose: 'sniff', wag: 0.4 }); } if (t < 0.6 + long) { if ((n -= dt) < 0) { n = 0.13; const at = tmp.set(P.x + Math.sin(this.yaw) * 0.36, P.y, P.z + Math.cos(this.yaw) * 0.36); this.#bits(kind, 5, at, this.yaw + PI); G.audio.hiss({ f0: rnd(700, 1100), f1: 500, t: 0.08, g: 0.045, q: 1.1 }); G.level.trail?.dent(at.x, at.z, 0.05, 0.06, this.yaw, 1); } return this.#h({ pose: 'dig', wag: 0.7 }); }
      if (t < 1.9 + long) { if (t - dt < 0.7 + long) sniffs(G.audio, 1, 3); return this.#h({ pose: 'sniff', wag: 0.4 }); } return t < 2.7 + long ? this.#h({ look: this.#eyes(), wag: 0.6, cock: 0.35 }) : null;
    };
  }
  /** On his back with all four legs in the air. After that he has to shake. */
  #roll() {
    const P = this.pos, G = this.game, kind = this.#soft(P.x, P.z) || 'grass', long = rnd(2.4, 3.8); let t = 0, n = 0; return (dt) => { t += dt; if (t < 0.7) return this.#h({ pose: 'down', lying: true, wag: 0.4 }); if (t < 0.7 + long) { if (t - dt < 1) t > 1 && grumble(G.audio, 0.8); if ((n -= dt) < 0) { n = 0.3; this.#bits(kind, 3, tmp.set(P.x + rnd(-0.2, 0.2), P.y, P.z + rnd(-0.2, 0.2)), rnd(0, 6), 0.5); } return this.#h({ pose: 'back', lying: true, pant: 0.4 }); } if (t < 1.4 + long) return this.#h({ pose: 'down', lying: true }); this.#go('shake', this.#shake(kind)); return this.act(dt); };
  }
  /** From the nose to the tip of the tail. `kind`: what is in his coat, water if nothing else. */
  #shake(kind) {
    const P = this.pos, G = this.game, wet = this.soaked > 0.6; let t = 0; return (dt) => { if (t === 0) { this.dog.shake(); flap(G.audio, 0.8); } t += dt; this.soaked = 0; if (t < 1.05 && Math.random() < dt * 40) { const a = rnd(0, 6.28), at = tmp.set(P.x + Math.sin(a) * 0.15, P.y + 0.35, P.z + Math.cos(a) * 0.15); if (wet) G.particles.splash(at, 1); else if (kind) this.#bits(kind, 1, at, a, 0.7); } return t < 1.5 ? this.#h({ quiet: true, wag: 0.1 }) : null; };
  }
  /** Too loud: he comes close, makes himself small and presses against her side until it has been quiet for a while. */
  #press() {
    const p = this.game.player, P = this.pos, at = new V(), side = Math.sign(wrapAngle(Math.atan2(P.x - p.pos.x, P.z - p.pos.z) - p.yaw)) || 1; let k = side, tried = false, lost = 0, there = false; const place = () => at.set(p.pos.x + Math.sin(p.yaw + k * 1.7) * 0.4, p.pos.y, p.pos.z + Math.cos(p.yaw + k * 1.7) * 0.4);
    return (dt) => {
      if (this.fear <= 0) { this.#go('shake', this.#shake()); return this.act(dt); } place(); if (!tried && this.footing(at.x, at.z, p.pos.y) === null) { tried = true; k = -k; place(); } const d = flat(P, at); if (d > (there ? 0.14 : 0.05) && lost < 0.5) { const v = there ? clamp(d * 4, 0.3, 1.6) : clamp(d * 4, 0.8, 5.5); lost = this.walk(at, v, dt) ? 0 : lost + dt; if (d < 0.16) there = true; return this.#h({ pose: d < 1 ? 'creep' : 'stand', speed: v, wag: 0 }); }
      there = true; this.yaw = dampAngle(this.yaw, p.yaw - k * 0.35, 6, dt); return this.#h({ pose: 'cower', look: tmp.set(p.pos.x, p.pos.y + 0.25, p.pos.z), wag: 0 });
    };
  }
  /** Runs ahead of her, turns round, and waits until she has caught up. */
  #ahead(p) {
    const P = this.pos, dx = Math.sin(p.yaw), dz = Math.cos(p.yaw), far = 3.4 + p.speed * 0.42, s0 = Math.sign((P.x - p.pos.x) * dz - (P.z - p.pos.z) * dx) || (Math.random() < 0.5 ? 1 : -1); let way = null; for (const s of [s0, -s0]) { const by = q.set(p.pos.x + dz * s * 0.95 + dx * (0.6 + p.speed * 0.25), p.pos.y, p.pos.z - dx * s * 0.95 + dz * (0.6 + p.speed * 0.25)).clone(), to = new V(p.pos.x + dx * far + dz * s * 0.6, p.pos.y, p.pos.z + dz * far - dx * s * 0.6), a = this.footing(by.x, by.z, p.pos.y, 0.5), b = this.footing(to.x, to.z, p.pos.y, 0.9); if (a === null || b === null) continue; by.y = a; to.y = b; if (this.open(P, by) && this.open(by, to)) { way = [by, to]; break; } } if (!way) return false;
    const past = new V(); let i = 0, t = 0, lost = 0, bow = Math.random() < 0.45, wait = rnd(2.4, 4.2); this.#go('ahead', (dt) => {
      const d = flat(P, way[i] || P); if (i < 2) { const v = Math.max(6.2, p.speed * 1.42) * (i ? clamp(d * 0.9 + 0.25, 0.4, 1) : 1); lost = this.walk(this.round(way[i], 0.7, past), v, dt, true) ? 0 : lost + dt; if (d < (i ? 0.2 : 0.7)) i++; return lost > 0.3 ? null : this.#h({ speed: v, wag: 0.2 }); }
      t += dt; this.yaw = dampAngle(this.yaw, Math.atan2(p.pos.x - P.x, p.pos.z - P.z), 9, dt); const near = flat(P, p.pos); if (near < 1.35 || t > wait || near > 9) return null; return this.#h({ pose: bow && t > 0.35 ? 'bow' : 'stand', look: this.#eyes(), wag: 1 });
    }, { pace: 99, hold: 1.2 }); return true;
  }
  /** A bird on the ground. He says something about it, once, and then he has to run after it. He has never caught one. */
  #bird() {
    const L = this.game.level, P = this.pos, p = this.game.player; if (this.fear > 0 || this.time < (this.rests.bird || 0) || (this.peep = (this.peep || 0) + 1) % 20) return false; let b = null, near = 9; for (const t of L.toys || []) for (const o of t.groundBirds?.() || []) { const d = flat(o.pos, P); if (d < near) { near = d; b = o; } } if (!b || flat(b.pos, p.pos) > 9 || Math.abs(b.pos.y - P.y) > 0.8) return false; this.rests.bird = this.time + rnd(18, 34);
    const to = b.pos.clone(), l = flat(P, to) || 1, stop = new V(to.x - ((to.x - P.x) / l) * 1.1, to.y, to.z - ((to.z - P.z) / l) * 1.1), clear = l > 1.4 && this.open(P, stop); let t = 0, said = false, lost = 0, gone = false, v = 0; const close = Math.min(l * 0.6, 3); this.#go('bird', (dt) => {
      t += dt; const c = this.see.copy(b.pos); if (t < 0.7) { this.yaw = dampAngle(this.yaw, Math.atan2(c.x - P.x, c.z - P.z), 9, dt); if (!said && t > 0.35) { said = true; woof(this.game.audio, 0.9); this.dog.bark(); } return this.#h({ look: c, wag: 0.8 }); }
      const d = flat(P, stop); if (clear && d > 0.25 && lost < 0.3) { v = damp(v, clamp(d * 2.6, 1.5, 6.8), 6, dt); lost = this.walk(stop, v, dt, true) ? 0 : lost + dt; if (!gone && flat(P, c) < close + 0.9) { gone = true; b.shoo(P); } t = Math.min(t, 0.75); return this.#h({ speed: v, look: c, wag: 0.3 }); }
      if (!gone && clear) { gone = true; b.shoo(P); } this.yaw = dampAngle(this.yaw, Math.atan2(c.x - P.x, c.z - P.z), 6, dt); return t < 2.2 ? this.#h({ look: c, wag: 0.9, pant: 0.7 }) : null;
    }, { pace: 99, hold: 3 }); return true;
  }
}
