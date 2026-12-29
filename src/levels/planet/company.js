import * as THREE from 'three';
import { clamp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { sniffs, woof } from '../../entities/kevinMoves.js';
import { Visits } from '../visits.js';
import { aside } from './aside.js';
import { R, apart, at, heightTo } from './ball.js';
import { HOLE, Hollow, Shine } from './hollow.js';
import { onSalt } from './salt.js';

// Things for company on the small world: what only happens with the right friends along. Nobody needs any of it, and nobody is told. It begins by itself, as in levels/visits.js.
// co_bark: Kevin has heard his own bark come around the world. co_hollow: the pup and the lizard have opened the hollow among the tall trees. It stays open, and from then on she can put her nose in by herself.
// Two kinds of places here: on the ball, where they never change, and in her own world, which rolls as she goes (ball.js). What a scene needs for longer than a moment is kept on the ball.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), v = new V(), w = new V(), rnd = (p, q) => p + (q - p) * Math.random(), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), to = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
/** Has this moment of a scene just come? */
const now = (s, t, when) => t >= when && t - s.dt < when;
/** So long does a bark take all the way around: 1570 meters at 343 meters a second */
const LAP = (2 * PI * R) / 343;
/** Where the hollow is: between the two trees in the middle */
const HOLLOW = (() => { const c = at(806, 26), z = new V(0.31, 0.2, 0.93).cross(c).normalize(), x = new V().crossVectors(c, z), k = 3.9; return c.addScaledVector(x, (Math.sin(k) * 2.7) / R).addScaledVector(z, (Math.cos(k) * 2.7) / R).normalize(); })();

/** He tells the whole world that he is here. The world is small */
const bark = {
  id: 'co_bark', who: 'kevin', far: 13, leash: 15, rest: 300,
  ready(C, p, K) {
    if (!C.calm() || C.slow < 1.6 || C.since < 20 || flat(K.pos, p.pos) > 5 || onSalt(C.level.top)) return null; const cam = C.game.camera.position, c = to(cam, p.pos);
    for (const a of [0.45, -0.45, 0.8, -0.8, 0.15]) { const x = p.pos.x + Math.sin(c + a) * 1.9, z = p.pos.z + Math.cos(c + a) * 1.9, y = K.footing(x, z, p.pos.y); if (y === null) continue; const pos = new V(x, y, z), out = c + a * 0.7; if (K.open(K.pos, pos) && !K.unseen(pos) && C.wide(pos, out)) return { pos, out }; } this.cool = 2; return null;
  },
  *play(s, { pos, out }, C) {
    const { kevin, p } = s, A = s.A, far = new V(), way = (a, up = 0.75) => far.set(kevin.pos.x + Math.sin(a) * 30, kevin.pos.y + up, kevin.pos.z + Math.cos(a) * 30), back = out + PI, side = Math.sign(wrapAngle(to(kevin.pos, p.pos) - out)) || 1; let t0 = -1, clock = 0, her = null, come = null;
    s.each = (dt) => { clock += dt; C.guard(s); if (!come) C.level.herd.sat = 0; /* nobody comes to look at her before they have heard him */ s.see(her || w.copy(kevin.pos).setY(kevin.pos.y + 0.45)); }; const says = (g) => { woof(A, g); kevin.f.dog.bark(); }, until = function* (t, f) { while (clock - t0 < t) { f(clock - t0); yield; } };
    if (!(yield* s.go(kevin, pos, 2.4, { look: way(out), wag: 0.5, secs: 5 }))) return; yield* s.wait(0.9, (t) => { kevin.yaw = dampAngle(kevin.yaw, out, 7, s.dt); kevin.is({ look: way(out), wag: 0.4 }); });
    // Two barks, straight out into the open
    t0 = clock; for (const g of s.first ? [1, 1] : [1]) { says(g); yield* s.wait(0.2, (t, u) => kevin.is({ look: way(out, 1.3), free: true, up: Math.sin(u * PI) * 0.035, wag: 0.8 })); yield* s.wait(0.22, () => kevin.is({ look: way(out), wag: 0.8 })); }
    if (s.first) {
      // That is that. He tells her so, and finds something to smell at
      yield* until(1.5, () => kevin.is({ look: way(out), wag: 0.5 })); yield* until(2.7, () => kevin.is({ look: s.herEye, wag: 1 })); const spot = kevin.ahead(0.42, 0.1); let n = 0; yield* until(LAP, (t) => { kevin.is({ pose: 'sniff', nose: spot, wag: 0.4 }); if ((n -= s.dt) < 0) { n = 0.75; sniffs(A, 0.7, 3); } });
      // And then somebody barks behind him
      C.heard(1); const second = t0 + 0.42; yield* s.wait(0.22, () => kevin.is({ look: null, wag: 0 })); her = way(back).clone(); let hop = 0; yield* s.wait(1.0, (t) => { kevin.yaw = dampAngle(kevin.yaw, back, t < 0.12 ? 2 : 9, s.dt); hop = t < 0.24 ? Math.sin((t / 0.24) * PI) * 0.07 : 0; kevin.is({ look: way(back), wag: 0, up: hop, free: hop > 0 }); if (now(s, clock - second, LAP)) C.heard(0.8); });
      // Nobody. He opens his mouth, and nothing comes out
      yield* s.wait(1.5, (t) => { kevin.yaw = dampAngle(kevin.yaw, back, 9, s.dt); kevin.is({ look: way(back), wag: 0, cock: t > 0.6 ? 0.42 * side : 0 }); }); yield* s.wait(0.9, (t) => kevin.is({ look: way(back, 1.1), wag: 0, jaw: 0.55 * smooth(0, 0.2, t) * smooth(0.8, 0.5, t) })); yield* s.wait(1.2, () => kevin.is({ look: s.herEye, wag: 0, cock: -0.42 * side })); yield* s.wait(0.9, () => kevin.is({ look: way(back), wag: 0.1 }));
      C.won(2, 'Once around the world', kevin.pos); C.game.hud.hint('That was his own bark. It\u2019s been all the way around the world', 6);
    } else { // By now he knows what will come, and waits for it
      yield* until(LAP, (t) => kevin.is({ pose: t > 1 ? 'sit' : 'stand', look: way(out), cock: t > 2.4 ? 0.42 * side : 0, wag: 0.3 })); C.heard(0.9); yield* s.wait(0.9, (t) => { kevin.yaw = dampAngle(kevin.yaw, back, 7, s.dt); kevin.is({ look: way(back), wag: 1 }); }); yield* s.hop(kevin, 0.12, 0.3, s.herEye); C.won(0, '', kevin.pos);
    }
    // All who have feet to come with have heard it as well
    come = C.call(kevin.pos); if (!come.length) { yield* s.wait(1, () => { kevin.turn(p.pos, 5); kevin.is({ look: s.herEye, wag: 0.6 }); }); return; }
    her = new V(); yield* s.wait(9, (t) => { const a = come[0], F = C.level.frame; F.here(C.level.herd.spot(a, 1.3), her); kevin.turn(her, 4); kevin.is({ pose: t > 1.4 ? 'sit' : 'stand', look: her, wag: smooth(1, 4, t) * 0.8, cock: t > 1.6 && t < 3.4 ? 0.42 * side : 0 }); });
  },
};

/** Something smells good under the moss, and the lizard is the only one who fits */
const hollow = {
  id: 'co_hollow', who: 'pup', far: 7, leash: 8, rest: 60,
  ready(C, p, pup) {
    if (C.game.noted('co_hollow') || !C.calm() || p.speed > 5 || apart(C.level.top, HOLLOW) > 5 || !C.free('anole')) return null; const pos = C.place(new V()); if (flat(pos, p.pos) < 0.5 || flat(pup.pos, pos) > 6 || pup.unseen(pos)) return null;
    // He stands beside the hole as seen from the camera, not in front of it, and not where she is
    const c = to(pos, C.game.camera.position), H = C.hollow; let best = null, bd = 1e9; const list = C.dug ? [C.dug] : [1.5, -1.5, 1.9, -1.9, 1.1, -1.1, 2.4, -2.4].map((a) => c + a); for (const a of list) { const q = C.beside(pos, a, 0.40); q.y = pup.footing(q.x, q.z, pos.y); if (q.y === null || flat(q, p.pos) < 0.5) continue; const d = flat(q, pup.pos) + Math.abs(Math.abs(wrapAngle(a - c)) - 1.5) * 2; if (d < bd && pup.open(pup.pos, q)) { bd = d; best = { pos, dig: q, a }; } } return best;
  },
  *play(s, { pos, dig, a }, C) {
    const { pup, p } = s, A = s.A, G = C.game, Z = C.lizard(s), H = C.hollow, L = C.level, low = pos.clone().setY(pos.y + 0.02), face = () => { pup.yaw = dampAngle(pup.yaw, to(dig, pos), 9, s.dt); }; let gaze = low; s.each = () => { C.guard(s); s.see(gaze); Z.each(); }; s.ends.push(() => Z.over());
    // What is that?
    yield* s.wait(0.9, (t) => { pup.turn(pos, 5); pup.is({ look: t < 0.45 ? w.copy(pos).setY(pos.y + 0.5) : low }); if (now(s, t, 0.2)) sniffs(A, 0.9, 3); }); if (!(yield* s.go(pup, dig, 1.8, { look: low, near: 0.05, secs: 7 }))) return;
    if (H.open < 1) {
      yield* s.wait(1.0, (t) => { face(); pup.is({ pose: 'crouch', look: low }); if (now(s, t, 0.25) || now(s, t, 0.7)) sniffs(A, 1, 3); }); pup.f.yip(0.5); C.turned(a); let n = 0; const from = H.open;
      for (const [k0, k1] of [[from, 0.45], [0.45, 0.8], [0.8, 1]]) { yield* s.wait(1.35, (t, u) => { face(); pup.yaw += Math.sin(t * 21) * 0.035; pup.is({ pose: 'crouch', look: low, tilt: 0.1 + 0.05 * Math.sin(t * 27), lean: Math.sin(t * 21) * 0.05 }); H.set(Math.max(H.open, k0 + (k1 - k0) * u), 0.5 * smooth(0.5, 1, H.open)); if ((n -= s.dt) < 0) { n = 0.13; A.hiss({ f0: rnd(700, 1100), f1: 500, t: 0.08, g: 0.05, q: 1.1 }); C.earth(pos, 5, to(pos, dig)); } }); yield* s.wait(0.45, () => { face(); pup.is({ pose: 'crouch', look: low }); }); sniffs(A, 0.8, 2); }
    } H.set(1, H.glow); C.dug = a;
    // There is light in it. He jumps back a step, and then he has to look again
    const off = C.beside(pos, a, 0.62); off.y = pup.f.footing(off.x, off.z, pos.y) ?? dig.y; A.tone({ f: 587, t: 1.6, g: 0.03, wet: 1, a: 0.2 }); yield* s.leap(pup, off, 0.28, 0.12, 'pounce', { back: true, look: low }); yield* s.wait(0.9, () => { face(); H.set(1, Math.min(1, H.glow + s.dt * 0.5)); pup.is({ look: low }); });
    if (!(yield* s.go(pup, dig, 1, { look: low, near: 0.05 }))) return; yield* s.wait(1.3, (t) => { face(); H.set(1, Math.min(1, H.glow + s.dt * 0.5)); pup.is({ pose: 'crouch', look: low, tilt: 0.12 * Math.sin(Math.min(1, t) * PI) }); if (now(s, t, 0.3)) sniffs(A, 1, 4); }); pup.f.whine(0.7); yield* s.wait(1, () => { pup.turn(p.pos, 6); pup.is({ pose: 'sit', look: Z.at() }); });
    // But somebody else is small enough
    yield* s.all(Z.nods(), s.wait(1.4, () => { pup.turn(pos, 3); pup.is({ pose: 'sit', look: Z.at() }); })); if (!(yield* s.with(Z.down(pos), () => pup.is({ pose: 'sit', look: Z.at() })))) return; gaze = Z.at(); yield* s.with(Z.into(pos), () => { gaze = Z.at(); pup.is({ pose: 'sit', look: Z.at() }); }); gaze = low;
    yield* s.wait(1.5, (t) => { face(); H.set(1, 1 + 0.5 * smooth(0, 1.4, t) + 0.12 * Math.sin(t * 13)); pup.is({ pose: 'crouch', look: low }); if (now(s, t, 0.3) || now(s, t, 0.9)) A.rustle(0.07); });
    // And everything that has been lying there comes up into the air
    const up = pos.clone().setY(pos.y + 0.03); C.shine.rise(up, C.near(true)); [0, 1, 2, 3].forEach((i) => A.tone({ f: [294, 440, 587, 740][i], t: 2.4, g: 0.03, delay: i * 0.28, wet: 1, a: 0.3 })); const high = pos.clone().setY(pos.y + 0.55), look = high.clone(); gaze = high;
    yield* s.all(Z.out(pos), s.wait(3.6, (t) => { look.set(pos.x + Math.sin(t * 1.3) * 0.25, pos.y + 0.25 + 0.4 * smooth(0, 2, t), pos.z + Math.cos(t * 1.1) * 0.25); H.set(1, 1.5 - 0.5 * smooth(0, 3, t)); pup.is({ pose: t < 0.4 ? 'crouch' : 'sit', look }); })); C.won(2, 'A hollow full of light', pos); yield* s.hop(pup, 0.2, 0.34, high); pup.f.yip(0.6);
    yield* s.all(Z.home(), s.wait(1.7, (t) => { pup.turn(p.pos, 4); pup.is({ pose: 'sit', look: t < 0.9 ? pup.ahead(-0.2, 0.3) : s.herEye }); })); G.hud.hint('Seeds that glow. Some of the light stays on your coat for a while', 6);
  },
};
const VISITS = [bark, hollow];

export class Company extends Visits {
  constructor(level) { super(level, async () => ({ VISITS })); this.id = 'company'; this.slow = this.since = this.nose = this.look = 0; this.lit = new Map(); this.dug = null; this.hollow = new Hollow(level, HOLLOW); this.shine = new Shine(level); if (this.game.noted('co_hollow')) this.hollow.set(1, 1);
    // The log knows of them only when they are over
    for (const [id, note, title, from, about] of [['planet:echo', 'co_bark', 'Once around the world', 'Open ground', 'Kevin barked into the open, and almost five seconds later his own bark came from behind.'], ['planet:hollow', 'co_hollow', 'A hollow full of light', 'Among the tall trees', 'The seeds in it glow. If you put your nose in, some of the light stays on your coat for a while.']]) { const over = () => this.game.noted(note); level.log.add({ id, title, from, about, quiet: true, begun: over, done: over, next: () => '' }); }
  }
  /** Nothing else is going on: nobody talks, she is on her own feet, and has nothing in her mouth */
  calm() { const L = this.level, G = this.game, S = L.story, p = this.cat; return L.landing.mode === 'still' && !p.host && p.grounded && !p.model.held && !S.grave && !S.tell.on && !S.radio.busy && !(G.pending > 0) && !G.hud.open; }
  /** As soon as something else begins, the scene is over */
  guard(s) { const S = this.level.story, p = this.cat; if (p.host || S.grave || S.tell.on || this.game.pending > 0 || this.level.landing.mode !== 'still') s.quit = true; }
  /** Open ground: nothing large within a few steps, and far more room than that in the direction in which he looks */
  wide(p, out) { const L = this.level, F = L.frame, T = L.things, big = (x, z, m) => (T.near(F.ball(x, p.y, z, v)) || []).some((t) => t.r > 0.7 && !t.kind.hidden && F.here(t.p, w).distanceTo(v.set(x, p.y, z)) < m + Math.min(t.r, 2)); if (big(p.x, p.z, 4.5)) return false; for (const m of [7, 12, 18]) if (big(p.x + Math.sin(out) * m, p.z + Math.cos(out) * m, 1.8)) return false; return true; }
  /** The hollow, as she has it now */
  place(out) { return this.level.frame.here(out.copy(this.hollow.at), out); }
  beside(q, a, m) { return new V(q.x + Math.sin(a) * m, q.y, q.z + Math.cos(a) * m); }
  /** The loose earth lies where he throws it */
  turned(a) { const H = this.hollow, F = this.level.frame, d = F.ballWay(Math.sin(a), 0, Math.cos(a), v); H.earth.rotation.y = Math.atan2(d.dot(H.x), d.dot(H.z)); }
  earth(q, n, a) { const l = lerp(0.16, 1, this.level.air.day ?? 1); for (let i = 0; i < n; i++) { const k = a + rnd(-0.5, 0.5), f = rnd(0.7, 1.9); this.game.particles.emit({ x: q.x + rnd(-0.05, 0.05), y: q.y + 0.03, z: q.z + rnd(-0.05, 0.05), vx: Math.sin(k) * f, vy: rnd(0.7, 1.7), vz: Math.cos(k) * f, g: -7, drag: 0.6, life: rnd(0.35, 0.7), size: rnd(0.015, 0.045), r: 0.30 * l, gr: 0.21 * l, b: 0.14 * l, a: 0.95 }); } }
  /** Who gets something of the light. [the body, how many seeds, how long the hair is there] */
  near(all) { const G = this.game, q = this.place(new V()), L = [[this.cat.model.group, 44, 0.012]], P = G.pup, A = G.anole, K = G.kevin; if (P?.on && P.group.visible && flat(P.pos, q) < 3) L.push([P.group, 26, 0.014]); if (A?.on && (all || A.group.visible) && flat(A.pos, q) < 4) L.push([A.group, 9, 0.001]); if (K?.on && K.group.visible && flat(K.pos, q) < 3) L.push([K.group, 26, 0.02]); return L; }
  /** The herd hears a bark: heads up, and some of them come to see who that was */
  call(p) { const L = this.level; return L.herd.call(L.frame.ball(p.x, p.y, p.z, new V())); }
  /** His bark again, after all that way. What was sharp in it has stayed behind, and it does not come from anywhere in particular */
  heard(g) { const A = this.game.audio, c = A.ctx; if (!c) return; const low = c.createBiquadFilter(), dry = c.createGain(), wet = c.createGain(); low.type = 'lowpass'; low.frequency.value = 780; dry.gain.value = 0.5 * g; wet.gain.value = 1.5 * g; low.connect(dry).connect(A.master); if (A.reverb) low.connect(wet).connect(A.reverb); woof({ voice: (o) => A.voice({ ...o, bus: low }), hiss: () => {} }, 1); }

  /** The part of the lizard in it: from her back to the hollow, in, out again, and home */
  lizard(s) {
    const C = this, A = this.game.anole, p = this.cat, G = this.game, eye = new V(), L = this.level; let gone = false, lost = 0; A.lend(); s.anole = A; const how = (o = {}) => Object.assign({ v: 0, cling: 0, flat: 0, bend: 0, curl: 0, gape: 0, nod: 0, fan: 0, doze: false, look: 0, tilt: 0, dark: 0 }, o), stay = (o) => s.stay(() => s.her(), 1.3, o);
    /** Runs to q. Gives back whether it has got there */
    const runs = function* (q, v0, near, secs = 4) { for (let t = 0; t < secs; t += s.dt) { if (flat(A.pos, q) < near) return true; lost = A.walk(q, v0, s.dt) ? 0 : lost + s.dt; if (lost > 0.6) return false; A.stand(s.dt, how({ v: A.v })); yield; } return false; };
    let there = null; return {
      at: () => eye.copy(A.group.position).setY(A.group.position.y + 0.03), each() { if (!there && A.mode === 'lent') { if (this.rides) s.put(s.her(), this.pose || {}); } }, rides: true, pose: null,
      *nods() { this.rides = false; yield* stay((t) => ({ nod: Math.max(0, Math.sin(t * 9)) * smooth(1.2, 0.6, t), look: 0.5, tilt: 0.2 })); this.rides = true; },
      *down(pos) {
        const a = to(p.pos, pos); let q = null; for (const [k, m] of [[0, 0.42], [0.6, 0.45], [-0.6, 0.45], [1.1, 0.42], [-1.1, 0.42]]) { const x = p.pos.x + Math.sin(a + k) * m, z = p.pos.z + Math.cos(a + k) * m, y = L.physics.ground(x, z, p.pos.y + 0.2).y; if (Math.abs(y - p.pos.y) < 0.2) { q = new V(x, y, z); break; } } if (!q) return false; this.rides = false;
        const f = { p: q, q: new Q().setFromAxisAngle(UP, a) }; yield* s.fly(() => f, 0.42, 0.06); A.pos.copy(q); A.yaw = a; A.v = 0; A.n.copy(UP); there = pos; const rim = pos.clone().lerp(v.copy(A.pos).setY(pos.y), clamp((HOLE + 0.10) / Math.max(0.2, flat(A.pos, pos)))); if (!(yield* runs(rim, 1.7, 0.03))) return false;
        for (let t = 0; t < 1; t += s.dt) { A.yaw = dampAngle(A.yaw, to(A.pos, pos), 9, s.dt); A.v = 0; A.stand(s.dt, how({ tilt: t < 0.5 ? -0.6 : 0.3, look: t < 0.5 ? 0 : 0.5 })); yield; } return true;
      },
      /** Head first, down the wall */
      *into(pos) { const from = A.pos.clone(), yaw = to(from, pos), end = pos.clone().addScaledVector(v.set(Math.sin(yaw), 0, Math.cos(yaw)), 0.0), q = new Q(), f = { p: new V(), q }; G.audio.hiss({ f0: 1500, f1: 900, t: 0.18, g: 0.03, q: 0.8 }); yield* s.wait(0.55, (t, u) => { f.p.lerpVectors(from, end, u); f.p.y = from.y + 0.02 * Math.sin(u * PI) - 0.17 * smooth(0.35, 1, u); q.setFromEuler(new THREE.Euler(1.15 * smooth(0.1, 0.7, u), yaw, 0, 'YXZ')); s.put(f, { cling: 0.3, v: 1.1 }); }); gone = true; A.group.visible = false; },
      *out(pos) {
        yield* s.wait(1.5); const yaw = to(pos, p.pos), rim = C.beside(pos, yaw, HOLE + 0.11), q = new Q(), f = { p: new V(), q }; rim.y = L.physics.ground(rim.x, rim.z, pos.y + 0.2).y; gone = false; yield* s.wait(0.7, (t, u) => { f.p.lerpVectors(pos, rim, u); f.p.y = pos.y - 0.15 * smooth(0.75, 0, u) + (rim.y - pos.y) * u; q.setFromEuler(new THREE.Euler(-1.0 * smooth(1, 0.3, u), yaw, 0, 'YXZ')); s.put(f, { cling: 0.3, v: 0.9 }); }); A.pos.copy(rim); A.yaw = yaw; A.v = 0; A.n.copy(UP);
        for (let t = 0; t < 1.6; t += s.dt) { A.stand(s.dt, how({ tilt: 0.5, look: Math.sin(t * 2) * 0.6, nod: t > 0.9 ? Math.max(0, Math.sin((t - 0.9) * 10)) : 0 })); yield; }
      },
      /** Back up on her. If she has walked away he runs after her by himself */
      *home() { const side = Math.sign(wrapAngle(to(p.pos, A.pos) - p.yaw)) || 1, foot = () => v.set(p.pos.x + Math.sin(p.yaw + side * 1.5) * 0.34, p.pos.y, p.pos.z + Math.cos(p.yaw + side * 1.5) * 0.34); if (!(yield* runs(foot().clone(), 2, 0.10, 2.5))) return; yield* s.fly(() => s.her(), 0.34, 0.08); A.ride(); there = null; this.rides = false; },
      over() { if (A.mode !== 'lent') return; if (gone) { C.place(A.pos); A.group.visible = true; } if (!there || !A.on || p.host || flat(A.pos, p.pos) < 0.2) A.ride(); else A.down(); },
    };
  }

  /** The sky shines on her friends as much as on her (air.js), or they would stand there as if by day in the middle of the night */
  coats(dt) {
    const G = this.game, env = this.level.env, k = lerp(0.06, 0.85, this.level.air.day ?? 1); if ((this.look -= dt) < 0) { this.look = 1; for (const f of [G.pup, G.kevin, G.anole, G.robot]) if (f?.on) f.group.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.envMap === env && !this.lit.has(m)) this.lit.set(m, m.envMapIntensity); }); }
    for (const [m, g] of this.lit) m.envMapIntensity = g * k;
  }

  /** Once it is open, she can have some of the light again whenever she comes by */
  target(p) { if (!this.game.noted('co_hollow') || this.now || this.nose > 0 || !this.shine.calm || p.host || !p.grounded || apart(this.level.top, HOLLOW) > 1.1) return null; const pos = this.place(new V()); return flat(pos, p.pos) > 0.75 ? null : { pos: pos.setY(pos.y + 0.1), label: 'Put your nose in', range: 1, act: () => this.dip() }; }
  dip() { const q = this.place(new V()), p = this.cat, A = this.game.audio; this.nose = 5; p.yaw = to(p.pos, q); sniffs(A, 0.8, 3); A.tone({ f: 587, t: 1.6, g: 0.03, wet: 1, a: 0.2 }); this.shine.rise(q.setY(q.y + 0.03), this.near()); }

  update(dt) {
    const L = this.level, p = this.cat, H = this.hollow, m = apart(L.top, HOLLOW); this.slow = p.speed < 1 && p.grounded && !p.host ? this.slow + dt : 0; this.since = L.landing.mode === 'still' ? this.since + dt : 0; this.nose = Math.max(0, this.nose - dt); H.group.visible = H.open > 0 && m < 90;
    // Nothing grows in the hole. The list of bare places belongs to the warm stones, this one is only ever the last in it
    { const B = L.meadow.bare, F = L.meadow.flat.value, last = F[B.value - 1], mine = !!last && last.x === H.spot.x && last.y === H.spot.y; if (H.open > 0 && m < 60) { if (mine) last.w = H.spot.w; else if (B.value < F.length) F[B.value++].copy(H.spot); } else if (mine) B.value--; }
    this.shine.update(dt); this.coats(dt); aside(L, dt); super.update(dt);
  }
}
