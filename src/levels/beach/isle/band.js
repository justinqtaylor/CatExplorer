import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU } from '../../../core/util.js';
import { QUAVER } from '../music.js';
import { BEARD, BEARD_PIC, Chat, live, person } from '../reeftoys.js';
import { site } from '../sites.js';
import { TownKit, boxGeo } from '../town/parts.js';
import { domino } from './dominoes.js';
import { Spot, V, piece, plain, shed } from './base.js';

// The bandstand by the pond in Balfour Town. Two people play ripsaw there, one with a concertina and one with a carpenter's saw and a screwdriver, and the goatskin drum between them is free. She keeps the time and they play a real tune to it. What she hits beside the beat does no harm. Something rattles inside the drum.

const HALF = Math.PI / 2, DECK = 0.14, HIGH = 0.5, R = 0.185, SEAT = DECK + 0.44, DX = 0, DZ = 0.3, WHO = 'The saw player';
/** With the glasses and the concertina: the same clothes as in carts.js, because the real model wears them. */
const CREAM = { who: 'cart1', tone: 'deep', old: 0.25, stout: 1, hair: { tint: [0.03, 0.024, 0.02], cut: 0.09, side: 0.03 }, glasses: true, top: { color: '#e9e3d3', print: '' }, bottom: { color: '#3f5170', print: '' }, cut: 0.42, size: 1.12 };
/** What they play for her, one after the other. */
const TUNES = ['kerb', 'ponds', 'lateShade'];
/** Beats before the tune begins, beats in one part of it, how many in time bring the second part. */
const COUNT = 4, PART = 32, ENOUGH = 8;
const SAY = {
  call: 'Come up here, little one, because nobody is playing the drum.', start: ['You keep the time, and we’ll follow.', 'This one’s slower, so take your time.', 'This is an old one that my mother used to sing.'], more: ['That’s it, once more around!', 'Good, and again!', 'That sounds good, keep going!'],
  good: ['Thank you. You kept good time all the way through.', 'We could sit here and play until dark.', 'You’ve done this before, haven’t you?'], poor: ['Listen to the saw, it’s right on the beat. We can try that again.', 'Almost, you’ll have it next time.'], six: 'So that’s what was rattling in there all year.', bye: 'Any time, little one.',
};
/** The saw, in the space of whoever plays it: the lower end of the teeth, along the blade, and across it from the teeth to the back. */
const HEEL = new V(-0.07, 0.715, 0.2), ALONG = new V(0.683, 0.6, 0.4).normalize(), ACROSS = new V(0.62, -0.78, 0), BLADE = 0.62; ACROSS.addScaledVector(ALONG, -ACROSS.dot(ALONG)).normalize(); const FACE = ALONG.clone().cross(ACROSS);
const tmp = new V(), tmp2 = new V(), mat = new THREE.Matrix4();

export class Band extends Spot {
  exit = 'Stop';
  constructor(level) {
    const S = site('band'); super(level, 'evening', S.x, S.z); const y = this.at.y, k = (this.k = new TownKit(level.physics, { x: S.x, y, z: S.z, yaw: S.yaw })), { c, wood } = level.town.mats, Q = rng(53);
    // A floor of planks on sleepers, a roof, boards at the back against the wind, and one board along the front
    for (const z of [-1.15, 0, 1.15]) k.box(c.dark, 4.36, 0.1, 0.12, 0, -0.03, z, { solid: false }); for (let i = 0; i < 28; i++) k.add(i % 5 === 2 ? c.grey : c.weathered, boxGeo(0.148, 0.035, 3 + Q.range(-0.04, 0.03), 1, true), -2.133 + i * 0.158, DECK - 0.0175, 0, 0, Q.range(-0.004, 0.004), 0); this.deck = k.solid(4.42, 3, 0, 0, DECK, -0.1);
    const { px, pz, at } = shed(k, level.town.mats, Q, { px: 2.32, pz: 1.62, h0: 2.72, h1: 2.4, rust: 1 }); for (let i = 0; i < 8; i++) k.add([c.lilac, c.lilac, c.weathered, c.lilac][(i * 3) % 4], boxGeo(2 * px + 0.1, 0.17, 0.02, 1, true), 0, 0.32 + i * 0.188, -pz - 0.058, 0, 0, Q.range(-0.006, 0.006)); k.solid(2 * px + 0.1, 0.06, 0, -pz - 0.06, 1.74, 0.1); k.add(c.lilac, boxGeo(2 * px + 0.16, 0.19, 0.022, 1, true), 0, at(pz) - 0.06, pz + 0.062, 0, 0, 0.004);
    // A step at the front, and two benches for whoever comes to listen
    k.add(c.weathered, boxGeo(1.8, 0.04, 0.3, 1, true), 0, 0.075, 1.68); for (const s of [-1, 1]) k.box(c.dark, 0.1, 0.08, 0.26, s * 0.7, -0.02, 1.68, { solid: false }); k.solid(1.8, 0.3, 0, 1.68, 0.095, -0.1);
    for (const [x, z, a] of [[-1.35, 4.15, 0.12], [1.5, 4.3, -0.16]]) { const p = k.world(x, 0, z), h = level.heightAt(p.x, p.z) - y, s = Math.sin(a), q = Math.cos(a); k.add(c.weathered, boxGeo(1.7, 0.045, 0.3, 1, true), x, h + 0.42, z, 0, a, 0); for (const e of [-1, 1]) k.box(c.grey, 0.07, 0.48, 0.26, x + e * 0.62 * q, h - 0.08, z - e * 0.62 * s, { solid: false, ry: a }); k.solid(1.7, 0.3, x, z, h + 0.443, h - 0.1, a, 'nocam'); }
    // They sit on two crates
    const seats = [[-1.02, -0.62, 0.3], [1.02, -0.66, -0.34]]; for (const [x, z, a] of seats) { const s = Math.sin(a), q = Math.cos(a), put = (m, g, u, v, w) => k.add(m, g, x + u * q + w * s, DECK + v, z - u * s + w * q, 0, a, 0); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { put(i % 2 ? c.weathered : c.grey, boxGeo(0.5, 0.094, 0.014, 1, true), 0, 0.055 + i * 0.104, e * 0.17); put(c.weathered, boxGeo(0.014, 0.094, 0.33, 1, true), e * 0.243, 0.055 + i * 0.104, 0); } for (let i = 0; i < 4; i++) put(i % 2 ? c.grey : c.weathered, boxGeo(0.51, 0.016, 0.084, 1, true), 0, 0.43, (i - 1.5) * 0.09); k.solid(0.51, 0.36, x, z, SEAT, 0, a, 'nocam'); k.cylinder(x, z, 0.24, DECK + 1.3, 0.3, 'nocam'); }
    k.finish(level.scene); level.fade(k.group, 0, 170); const g = k.group, F = { k, at: { y, yaw: S.yaw } }; this.saws = person(level, F, BEARD, ...seats[0], SEAT); this.reeds = person(level, F, CREAM, ...seats[1], SEAT); for (const w of [this.saws, this.reeds]) w.hands = [new V(), new V()]; this.saws.mood = 'saw'; this.reeds.mood = 'squeeze'; this.chat = new Chat(this.game, WHO, 104, BEARD_PIC, this.saws);
    const steel = plain(0x9aa0a2, 0.38, { metalness: 0.85, envMap: level.env, envMapIntensity: 0.7, side: THREE.DoubleSide }), grip = plain(0x6e3f22, 0.5, { envMap: level.env, envMapIntensity: 0.3 }), brass = plain(0xb08a3e, 0.4, { metalness: 0.8, envMap: level.env, envMapIntensity: 0.6 });
    // The saw: a blade that can be bent, and its handle. The screwdriver goes with the hand
    { const s = (this.saw = new THREE.Group()), n = 60, P = [], I = []; for (let i = 0; i <= n; i++) { const u = i / n; P.push(BLADE * u, 0.075 * u - (i % 2 ? 0.006 : 0), 0, BLADE * u, 0.16 - 0.055 * u, 0); if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setIndex(I); b.computeVertexNormals(); this.blade = piece(b, steel, s); this.blade.frustumCulled = false;
      const h = new THREE.Shape(); h.absellipse(-0.055, 0.075, 0.075, 0.095, 0, TAU); const o = new THREE.Path(); o.absellipse(-0.058, 0.078, 0.034, 0.055, 0, TAU, true); h.holes.push(o); piece(new THREE.ExtrudeGeometry(h, { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 26 }), grip, s, 0, 0, -0.0085); for (const e of [0.045, 0.115]) piece(new THREE.CylinderGeometry(0.007, 0.007, 0.03, 12).rotateX(HALF), brass, s, 0, e, 0.0006);
      s.scale.setScalar(1 / BEARD.size); s.position.copy(HEEL); s.quaternion.setFromRotationMatrix(mat.makeBasis(ALONG, ACROSS, FACE)); const d = (this.driver = new THREE.Group()); piece(new THREE.CylinderGeometry(0.013, 0.011, 0.1, 12), plain(0xc4972c, 0.45), d, 0, -0.05, 0); piece(new THREE.CylinderGeometry(0.0034, 0.0034, 0.17, 8), steel, d, 0, 0.08, 0); d.scale.setScalar(1 / BEARD.size); }
    // Concertina: two six-sided ends of dark wood with fretwork, a strap for each hand, and bellows between them
    { const q = (this.box = new THREE.Group()), dark = plain(0x3b1d12, 0.35, { envMap: level.env, envMapIntensity: 0.5 }), fold = plain(0x5c1a17, 0.75), edge = plain(0xd9c08a, 0.6), hex = (r, h) => new THREE.CylinderGeometry(r, r, h, 6).rotateZ(HALF); this.ends = [-1, 1].map((s) => { const e = new THREE.Group(); piece(hex(0.088, 0.034), dark, e); piece(hex(0.078, 0.003), brass, e, s * 0.0185, 0, 0); piece(hex(0.052, 0.0035), dark, e, s * 0.0186, 0, 0); for (let i = 0; i < 10; i++) piece(new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 8).rotateZ(HALF), edge, e, s * 0.022, -0.03 + (i % 5) * 0.015, i < 5 ? -0.012 : 0.012); q.add(e); return e; }); this.folds = Array.from({ length: 13 }, (_, i) => piece(hex(i % 2 ? 0.084 : 0.070, 0.008), i % 2 ? fold : i % 4 ? edge : fold, q)); q.scale.setScalar(1 / CREAM.size); this.open = 0.06; }
    // The drum: staves, two hoops, rope up and down, and a goat's skin on top. It stands on two battens
    const D = (this.drum = new THREE.Group()); D.position.set(DX, DECK, DZ); g.add(D); this.kd = new TownKit(null); const q = this.kd, H0 = 0.055; for (const s of [-1, 1]) q.add(c.dark, boxGeo(0.42, H0, 0.05, 1, true), 0, H0 / 2, s * 0.12); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, m = i % 4 === 1 ? wood(0x7a5232, 1) : i % 3 ? c.brown : wood(0x94683f, 1), s = boxGeo(0.066, HIGH - H0 - 0.03, 0.014, 1, true), P = s.attributes.position; for (let j = 0; j < P.count; j++) { const v = P.getY(j) / (HIGH - H0); P.setX(j, P.getX(j) * (0.965 - 0.12 * v * v * 4 * 0.25)); } q.add(m, s, Math.sin(a) * R * 0.985, H0 + (HIGH - H0 - 0.03) / 2, Math.cos(a) * R * 0.985, 0, a); } for (const v of [0.115, HIGH - 0.13]) q.add(c.rust, new THREE.CylinderGeometry(R + 0.009, R + 0.009, 0.022, 36, 1, true), 0, v, 0); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 0.5) / 12) * TAU, e = ((i + 1) / 12) * TAU, r = R + 0.014; q.beam(c.rope, [Math.sin(a) * r, HIGH - 0.05, Math.cos(a) * r], [Math.sin(b) * r, 0.14, Math.cos(b) * r], 0.008); q.beam(c.rope, [Math.sin(b) * r, 0.14, Math.cos(b) * r], [Math.sin(e) * r, HIGH - 0.05, Math.cos(e) * r], 0.008); } q.add(c.rope, new THREE.TorusGeometry(R + 0.012, 0.0095, 8, 40).rotateX(HALF), 0, HIGH - 0.05, 0); q.finish(D);
    { const n = 48, P = [], C = [], I = [], hide = (x, z, r) => { const s = 0.5 + 0.5 * Math.sin(x * 19 + 2) * Math.cos(z * 23 + 1), d = smooth(0.62, 0.38, r) * 0.10 + s * 0.05; return [0.62 - d - 0.1 * s, 0.50 - d - 0.12 * s, 0.35 - d * 0.8 - 0.12 * s]; }, rings = [[0, 0], [0.35, 0], [0.7, 0], [0.94, 0], [1.0, -0.004], [1.035, -0.018], [1.05, -0.055], [1.07, -0.085]]; for (const [r, y0] of rings) for (let j = 0; j <= n; j++) { const a = (j / n) * TAU, w = r > 1.04 ? 1 + 0.02 * Math.sin(a * 24) : 1, x = Math.sin(a) * R * r * w, z = Math.cos(a) * R * r * w, h = y0 + (r > 1.06 ? 0.012 * Math.sin(a * 7) + 0.008 * Math.sin(a * 13 + 1) : 0); P.push(x, h, z); const q2 = hide(x, z, r); C.push(...(r > 1.02 ? [q2[0] * 0.72, q2[1] * 0.62, q2[2] * 0.52] : q2)); } for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); s.setIndex(I); s.computeVertexNormals(); this.skin = piece(s, plain(0xffffff, 0.62, { vertexColors: true, side: THREE.DoubleSide, envMap: level.env, envMapIntensity: 0.35 }), D, 0, HIGH, 0); this.flatY = P.slice(); }
    k.cylinder(DX, DZ, R + 0.02, DECK + HIGH, 0, 'nocam'); level.fade(D, 0, 90);
    // The ring that closes on the drum with every beat, and the one that lights up when she was right on it
    const ring = (r) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.014, r + 0.004, 72).rotateX(-HALF), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.position.y = HIGH + 0.014; m.visible = false; m.renderOrder = 3; D.add(m); return m; }; this.near = ring(R * 1.12); this.hoop = ring(R * 1.12);
    this.head = k.world(DX, DECK + HIGH, DZ); this.seat = k.world(DX, DECK, DZ + 0.55); this.six = piece(domino([6, 6]), plain(0xffffff, 0.32, { vertexColors: true, envMap: level.env, envMapIntensity: 0.45 }), g); this.six.visible = false; this.marks = [{ pos: this.head, label: 'A goatskin drum' }]; this.beat = 0; this.hits = 0; this.told = 0; this.n = 0; this.sum = 0; this.T = 0; this.flash = 0; this.flex = 0; this.stroke = 0.3; this.play = 0; this.#bellows();
  }
  /** It is still in there. */
  get rattles() { const G = this.game; return !G.noted('row') && !G.pockets.has('six') && !this.out; }
  markers() { return this.marks; }
  target(p) { return this.rest > 0 || !p.grounded || p.pos.y > this.at.y + 1.2 || p.pos.distanceTo(this.head) > 2 ? null : { pos: this.head, label: this.n ? 'Play another tune' : 'Beat the drum', range: 2, act: () => this.#sit(p) }; }
  #sit(p) {
    const q = QUAVER[TUNES[this.n % TUNES.length]], A = this.game.audio; this.from = p.pos.clone(); this.t = 0; this.leave = 0; p.attach(this); const y = this.k.yaw; this.yaw = y + Math.PI; this.view = { yaw: y - 0.52, pitch: 0.3, dist: 3, look: this.k.world(0.04, DECK + 0.44, 0.1) }; A.stage(true);
    // They begin when the bar that is on its way is over
    const quiet = A.score?.hold(this.T + 3) || 0; this.gig = { t: TUNES[this.n % TUNES.length], q, beat: 2 * q, zero: Math.max(this.T + 1.9, quiet + 0.4), bar: -1, total: COUNT + PART, good: 0, done: new Set(), fast: 0, last: -9 }; this.bars = []; this.chat.call(SAY.start[this.n % SAY.start.length]); this.n++;
    if (this.told < 2) { this.told++; this.game.hud.hint('Click each time the ring closes on the drum', 7); }
  }
  /** Time on the band's own clock: that of the sound, if there is any, because that is what she hears. A pause in the game moves everything along. */
  #clock(dt) { const c = this.game.audio.ctx, t = c?.state === 'running' ? c.currentTime : this.T + dt, off = t - this.T - dt, g = this.gig; if (g && Math.abs(off) > 0.5) { g.zero += off; g.last += off; for (const b of this.bars) b.t0 += off; } this.T = t; this.late = c ? Math.min(0.25, c.outputLatency || c.baseLatency || 0) : 0; }
  /** Bars are handed to the music a little ahead of time. */
  #tune() {
    const g = this.gig, M = this.game.audio.ctx ? this.game.audio.score : null; if (!g) return; M?.hold(this.T + 3); while (g.bar * 4 + COUNT < g.total && g.zero + (COUNT + g.bar * 4) * g.beat < this.T + 0.4) {
      const b = g.bar++, t0 = g.zero + (COUNT + b * 4) * g.beat; if (b < 0) { this.bars.push({ S: { saw: 1 }, b, q: g.q, t0 }); if (M) for (let i = 0; i < 4; i++) M.rasp(i % 2, t0 + i * g.beat, 0.34); continue; }
      if (b === 7) { g.more = g.good >= ENOUGH; if (g.more) g.total += PART; } const S = { t: g.t, p: b < 8 ? 'A' : 'B', lead: 'reed', two: b > 3 ? 1 : 0, saw: b < 8 ? 0.85 : 1, box: 0.6, end: (b === 7 && !g.more) || b === 15 }; this.bars.push({ S, b, q: g.q, t0 }); M?.one(S, b % 8, t0);
    }
    const now = this.T - this.late; while (this.bars.length > 1 && this.bars[1].t0 <= now) this.bars.shift(); if (g.more && !g.cheer && now > g.zero + (COUNT + PART - 1) * g.beat) { g.cheer = true; this.chat.call(SAY.more[(this.n - 1) % SAY.more.length]); } if (now > g.zero + g.total * g.beat + 0.3) this.#end();
  }
  /** The tune is over: thanks, and if something was inside the drum it falls out now. */
  #end() {
    const g = this.gig, p = this.cat; this.gig = null; this.game.hud.timer(null); this.game.audio.score?.hold(this.T + 3); if (g.more) { this.#pay(4, 'The whole band'); this.game.particles.sparkle(this.head, 20); p.happy = 3; this.saws.wave = this.reeds.wave = 1; } this.after = { t: 0, six: this.rattles && (g.more || this.hits > 40), good: !!g.more };
    if (!this.after.six) this.chat.call(g.more ? SAY.good[(this.n - 1) % SAY.good.length] : SAY.poor[(this.n - 1) % SAY.poor.length]);
  }
  #pay(n, label) { const k = Math.min(n, 12 - this.sum); if (k > 0) { this.sum += k; this.earn(k, label, this.head); } else this.game.audio.gain(2); }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.4, t), G = this.game, g = this.gig, a = this.after; p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.14; p.yaw = dampAngle(p.yaw, this.yaw, 11, dt); p.pose = u < 1 ? 'rise' : 'stand'; p.hostSpeed = 0; p.gaze = g ? this.head : this.saws.head; if (t > 0.4 && input.hit('act')) this.#hit(p);
    if (g) { const i = (this.T - this.late - g.zero) / g.beat; if (i > 0) G.hud.timer(clamp(i / g.total, 0.02, 0.98), g.good, 'Beats in time'); }
    if (a) {
      a.t += dt; if (a.six && a.t > 0.5 && !this.out) { this.out = 1; this.fall = 0; this.six.visible = true; for (let i = 0; i < 4; i++) G.audio.tone({ f: 1900 - i * 120, f1: 1400, t: 0.04, g: 0.12 - i * 0.02, type: 'triangle', delay: 0.12 + i * 0.09 }); } if (this.out === 1 && a.t > 1.5 && !a.said) { a.said = true; this.chat.call(SAY.six); }
      if (this.out === 1 && a.t > 4.2) { this.out = 2; G.found({ icon: 'six', title: 'The double six', text: 'It was inside the drum, and that is where the rattle came from.', then: () => { G.keep('six'); this.six.visible = false; this.game.hud.hint('It belongs to a set of dominoes', 5); } }); return false; } if (!a.six && a.t > 1.6) return false;
    }
    if (t > 0.5 && (input.hit('jump') || mv.mag > 0.5)) { if (g && g.good) this.chat.call(SAY.bye); return false; } return true;
  }
  released(p) { const G = this.game; this.rest = 0.8; p.gaze = null; G.hud.timer(null); if (this.gig) G.audio.score?.hold(this.T + 2); this.gig = null; this.after = null; if (this.out === 1) { this.out = 0; this.six.visible = false; } G.audio.stage(false); }
  #hit(p) {
    const G = this.game, A = G.audio, g = this.gig; this.hits++; p.swat(); this.beat = 1; const now = this.T - this.late, i = g ? Math.round((now - g.zero) / g.beat) : 0, rim = i % 2 !== 0; A.tone({ f: rim ? 150 : 112, f1: rim ? 104 : 74, t: 0.3, g: 0.34, type: 'triangle' }); A.tone({ f: rim ? 270 : 196, f1: 150, t: 0.12, g: 0.1 }); A.hiss({ f0: 900, f1: 300, t: 0.05, g: 0.13, q: 0.7 }); if (this.rattles) for (let n = 0; n < 3; n++) A.tone({ f: 2300 + Math.random() * 500, f1: 1800, t: 0.03, g: 0.05 - n * 0.012, type: 'triangle', delay: 0.05 + n * 0.045 });
    if (!g) return; const gap = now - g.last; g.last = now; if (gap < 0.22) { if (++g.fast === 5) G.hud.hint('Slower, with one beat each time the ring closes', 4); return; } g.fast = 0; if (i < 0 || i >= g.total || g.done.has(i) || Math.abs(now - g.zero - i * g.beat) > Math.min(0.19, g.beat * 0.28)) return;
    g.done.add(i); g.good++; this.flash = 1; if (g.good % 4 === 0) G.particles.sparkle(this.head, 5); if (g.good === ENOUGH) this.#pay(4, 'Right on the beat');
  }
  #bellows() { const o = this.open, w = (this.wide = 0.035 + 0.19 * o); this.ends.forEach((e, i) => { e.position.set((i ? 1 : -1) * (w / 2 + 0.017), 0, 0); e.rotation.z = (i ? -1 : 1) * 0.16 * o; }); const n = this.folds.length; this.folds.forEach((f, i) => { const u = (i + 0.5) / n; f.position.set((u - 0.5) * w, 0.02 * Math.sin(u * Math.PI) * o, 0); f.rotation.z = (0.5 - u) * 0.32 * o; f.scale.x = clamp((w / n) / 0.0085, 0.3, 2.2); }); }
  /** What the two do at this moment: the bar they are in, and how far. The music of the level counts as well, they are the ones who play it. */
  #now() { const A = this.game.audio, now = this.T - this.late, l = this.gig || this.bars?.length ? this.bars : A.music && A.score?.bars; if (!l) return null; for (const b of l) { const x = (now - b.t0) / b.q; if (x >= 0 && x < 8) return { ...b, x }; } if (!this.gig) this.bars = null; return null; }
  #play(dt, d) {
    const n = this.#now(), { saws: s, reeds: r } = this, sawing = !!n?.S.saw, reeding = n?.S.lead === 'reed', at = n ? n.b * 8 + n.x : 0, own = this.level.time, nod = n ? 0.045 * Math.cos(at * Math.PI) : 0, cat = d < 8 ? tmp2.copy(this.cat.pos).setY(this.cat.pos.y + 0.35) : null;
    // The eyes go from her to each other and back
    const who = Math.floor(own / 5) % 3; s.see = who === 1 && n ? r.head : cat; r.see = who === 2 && n ? s.head : cat; s.nod = damp(s.nod || 0, sawing ? nod : 0, 14, dt); r.nod = damp(r.nod || 0, reeding ? nod : 0, 14, dt); s.sway = damp(s.sway || 0, sawing ? 0.03 * Math.sin(at * HALF) : 0, 6, dt); r.sway = damp(r.sway || 0, reeding ? 0.05 * Math.sin((at * Math.PI) / 4) : 0, 4, dt);
    // Bellows: out for half a bar, in for the other half
    this.open = damp(this.open, reeding ? 0.55 + 0.45 * Math.sin((at * Math.PI) / 4) : 0.06, reeding ? 9 : 3, dt); this.#bellows(); const w = this.wide / 2 / CREAM.size + 0.03, lift = reeding ? 0 : -0.045; r.hands[0].set(-(w + 0.045) + 0.1 - 0.02, lift, 0); r.hands[1].set(w + 0.045 - 0.1 + 0.02, lift, 0); this.box.position.set(0, 0.715 + lift, 0.285);
    // The screwdriver goes up and down the teeth, and with some strokes the blade is bent
    const long = n && n.b % 2 ? Math.max(0, Math.sin((n.x % 4) * HALF - HALF)) : 0; this.stroke = damp(this.stroke, sawing ? 0.42 - 0.2 * Math.cos(at * Math.PI) : 0.2, sawing ? 18 : 4, dt); this.flex = damp(this.flex, sawing ? 0.25 + 0.75 * long : 0, 10, dt); const P = this.blade.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) / BLADE; P.setZ(i, 0.11 * this.flex * u * u); } P.needsUpdate = true;
    const e = this.stroke * BLADE / BEARD.size, touch = tmp.copy(HEEL).addScaledVector(ALONG, e).addScaledVector(ACROSS, (0.075 * this.stroke) / BEARD.size - (sawing ? 0 : 0.05)).addScaledVector(FACE, 0.1 * this.flex * this.stroke * this.stroke); this.driver.position.copy(touch).addScaledVector(POINT, -0.13); this.driver.quaternion.setFromUnitVectors(UP, POINT); s.hands[0].copy(touch).sub(TOUCH); s.hands[1].copy(FACE).multiplyScalar((0.11 * this.flex) / BEARD.size);
    for (const [o, w2] of [[this.saw, s], [this.driver, s], [this.box, r]]) { if (o.parent !== w2.g.man) w2.g.man.add(o); o.visible = d < 60; } live(s, dt, d); live(r, dt, d);
  }
  update(dt) {
    this.rest -= dt; this.#clock(dt); this.#tune(); const d = this.far; this.chat.gone(dt, d); if (d > 95) { this.saws.g.group.visible = this.reeds.g.group.visible = false; return; } this.#play(dt, d);
    if (d < 6.5 && !this.said && !this.cat.host && this.game.state === 'play' && !this.game.hud.open) { this.said = true; this.chat.call(SAY.call); } if (d > 40) this.said = this.n > 0;
    // The skin gives where she hits it
    this.beat = damp(this.beat, 0, 7, dt); if (this.beat > 0.004 || this.moved) { this.moved = this.beat > 0.004; const P = this.skin.geometry.attributes.position, y = -0.016 * this.beat * Math.cos(this.level.time * 70); for (let i = 0; i < P.count; i++) { const x = this.flatY[i * 3], z = this.flatY[i * 3 + 2], r = Math.hypot(x, z) / R; if (r < 1) P.setY(i, this.flatY[i * 3 + 1] + y * (1 - r * r)); } P.needsUpdate = true; this.skin.geometry.computeVertexNormals(); }
    if (this.six.visible) { this.fall += dt; const f = this.fall, a = smooth(0, 0.5, f); this.six.position.set(DX + 0.02 + 0.24 * a, DECK + 0.012 + 0.09 * (1 - smooth(0, 0.16, f)), DZ + 0.2 * a + 0.12 * smooth(0.1, 0.5, f)); this.six.rotation.set(-HALF, 0, 1.4 * a + 0.5, 'YXZ'); }
    // Two rings: one that closes, one that shines when she was right
    const g = this.gig, i = g ? (this.T - this.late - g.zero) / g.beat : -9, on = g && this.cat.host === this && i > -1.2 && i < g.total - 0.9; this.flash = damp(this.flash, 0, 5, dt); this.near.visible = !!on; if (on) { const left = Math.ceil(i) - i; this.near.scale.setScalar(1 + 1.25 * left); this.near.material.opacity = 0.9 - 0.75 * left; } this.hoop.visible = !!on || this.flash > 0.02; this.hoop.material.opacity = 0.28 + 0.72 * this.flash; this.hoop.scale.setScalar(1 + 0.12 * this.flash);
  }
}
/** Which way the screwdriver points, in the space of the player, and where its tip is when the hand is where the pose has it. */
const UP = new V(0, 1, 0), POINT = new V(0.75, -0.1, 0.65).normalize(), TOUCH = new V(-0.05, 0.87, 0.19).addScaledVector(POINT, 0.215);
