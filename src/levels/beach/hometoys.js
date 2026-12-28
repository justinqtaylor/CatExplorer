import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU } from '../../core/util.js';
import { makeHermit } from '../../entities/shore.js';
import { canvasTexture, softDot } from '../../world/textures.js';
import { Toy } from '../toy.js';
import { kitchenToys } from './kitchentoys.js';
import { sewToys } from './sewtoys.js';
import * as fisher from './town/open/fisher.js';

// What there is to do in the houses whose door stands ajar, see town/open/. In the first one, where somebody lives who goes fishing: the radio, the glass in the bedroom window, and a hermit crab whose house is too small.
// All places are in the frame of the house: x to the right seen from the road, z toward the road, y from the floor.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), HALF = Math.PI / 2, rnd = (a, b) => a + Math.random() * (b - a), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const HOME_ACTIVITIES = [{ id: 'ajar', name: 'Open doors', hint: 'Most doors on the island are shut. In Balfour Town one stands ajar: the white house with teal shutters, across the road from the Coral Reef Bar & Grill. Another is in the South District, white with lilac shutters, not far from the hat maker. The third is north of the airport, where the road ends in a loop', cap: 38, again: true }];
export const give = (toy, n, label, pos) => { const a = toy.activity, G = toy.game, k = Math.min(n, a.cap - a.got), at = pos || G.player.pos; if (k > 0) return G.fulfill('ajar', k, label, at); G.hud.pop(0, label, at); return 0; };

// ---------------------------------------------------------------- the radio

/** What there is on each notch of the dial: how much of the music, how much noise, and somebody talking. */
const NOTCH = [[0, 1, 0], [0, 0.7, 0.5], [0, 0.45, 1], [0, 0.9, 0], [0.3, 0.55, 0], [1, 0.03, 0]], BEAT = 0.27;
/** Jingle Bells: [note, beats], and the chord of every bar. */
const A8 = [[71, 1], [71, 1], [71, 2], [71, 1], [71, 1], [71, 2], [71, 1], [74, 1], [67, 1.5], [69, 0.5], [71, 4], [72, 1], [72, 1], [72, 1.5], [72, 0.5], [72, 1], [71, 1], [71, 1], [71, 0.5], [71, 0.5]], TUNE = [...A8, [71, 1], [69, 1], [69, 1], [71, 1], [69, 2], [74, 2], ...A8, [74, 1], [74, 1], [72, 1], [69, 1], [67, 4]], BARS = 'GGGGCGDDGGGGCGDG', CHORD = { G: [55, 59, 62], C: [55, 60, 64], D: [57, 60, 66] }, hz = (m) => 440 * 2 ** ((m - 69) / 12);
class Radio extends Toy {
  constructor(level, H) {
    super(level, 'ajar'); this.H = H; const { x, y, z } = fisher.RADIO; this.pos = H.world(x, y + 0.1, z); this.at = -1; this.t = 0;
    H.inside.then(() => { const { dial, w, geo, ry } = H.radio, k = H.inside.bright(dial.x, dial.y, dial.z, 1, 0, 0), g = new THREE.Group(); g.position.copy(dial); g.rotation.y = ry; this.glow = new THREE.MeshStandardMaterial({ map: H.sheet, emissiveMap: H.sheet, emissive: 0xffb45a, emissiveIntensity: 0, roughness: 0.35 }); this.glow.color.setScalar(k * 0.8); const face = new THREE.Mesh(geo, this.glow); this.needle = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.04, 0.002), new THREE.MeshStandardMaterial({ color: 0xc02a1c, roughness: 0.5 })); this.needle.position.set(-w * 0.44, 0.002, 0.003); this.w = w; g.add(face, this.needle); H.inside.group.add(g); });
  }
  markers() { return this.H.inside.ready ? [{ pos: this.pos, label: 'A radio' }] : []; }
  target(p) { if (p.host || !this.H.inside.ready || this.at === NOTCH.length - 1) return null; const d = flat(p.pos, this.pos); return d < 1.25 && Math.abs(p.pos.y - this.pos.y) < 0.8 ? { pos: this.pos, label: this.at < 0 ? 'Turn the radio on' : 'Turn the dial', range: 1.6, weight: -0.2, act: () => this.#turn(p) } : null; }
  #turn(p) {
    const A = this.game.audio; if (p.grounded) p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.at++; this.t = 0; this.i = this.b = this.next = 0; A.tick(); A.tone({ f: 900, f1: 500, t: 0.02, g: 0.07, type: 'triangle' }); if (this.at === 0) this.#on(); this.#mix(); if (this.at === NOTCH.length - 1) { give(this, this.got ? 0 : 4, 'Jingle Bells', this.pos); this.got = true; A.gain(3); p.happy = 3; }
  }
  /** Everything it plays goes through a small loudspeaker. The music of the island steps back meanwhile. */
  #on() {
    const A = this.game.audio, c = A.ctx; if (!c) return; const lp = c.createBiquadFilter(), hp = c.createBiquadFilter(), n = c.createBufferSource(), bp = c.createBiquadFilter(); this.bus = c.createGain(); this.bus.gain.value = 0; hp.type = 'highpass'; hp.frequency.value = 260; lp.type = 'lowpass'; lp.frequency.value = 3600; this.bus.connect(hp).connect(lp).connect(A.master); this.song = c.createGain(); this.song.gain.value = 0; this.song.connect(this.bus); n.buffer = A.noise; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.4; this.hum = c.createGain(); this.hum.gain.value = 0; n.connect(bp).connect(this.hum).connect(this.bus); n.start(); this.src = n; this.#hush(true);
  }
  #hush(on) { const A = this.game.audio; if (A.ctx && A.music) for (const b of [A.musicBus, A.musicWet]) b.gain.setTargetAtTime(on ? 0.08 : 0.76, A.ctx.currentTime, 0.4); }
  #mix() { if (!this.bus) return; const [m, n] = NOTCH[this.at], T = this.game.audio.ctx.currentTime; this.song.gain.setTargetAtTime(m, T, 0.05); this.hum.gain.setTargetAtTime(n * 0.1, T, 0.03); }
  #off() { this.at = -1; if (this.glow) this.glow.emissiveIntensity = 0; if (this.bus) { const { bus, src } = this, A = this.game.audio; bus.gain.setTargetAtTime(0, A.ctx.currentTime, 0.03); setTimeout(() => { src.stop(); bus.disconnect(); }, 400); this.bus = null; this.#hush(false); } }
  /** One scrape of the saw, `when` seconds from now. */
  #scrape(when, g, t = 0.06) { const c = this.game.audio.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain(), n = c.currentTime + when; s.buffer = this.game.audio.noise; f.type = 'bandpass'; f.frequency.value = 3000; f.Q.value = 1.2; e.gain.setValueAtTime(0.0001, n); e.gain.linearRampToValueAtTime(g, n + 0.008); e.gain.exponentialRampToValueAtTime(0.0001, n + t); s.connect(f).connect(e).connect(this.song); s.start(n, Math.random()); s.stop(n + t + 0.05); }
  /** What has to sound within the next moment. Counted in game time, so that it stops when the game does. */
  #play() {
    const A = this.game.audio, now = this.t / BEAT, soon = now + 0.12 / BEAT, wait = (b) => Math.max(0, (b - now) * BEAT); if (!this.bus) return; for (; this.i < TUNE.length && this.next < soon; this.i++) { const [m, l] = TUNE[this.i], d = wait(this.next), t = l * BEAT * 0.96; for (const [k, g, type] of [[1, 0.075, 'sawtooth'], [1.004, 0.05, 'sawtooth'], [2.003, 0.02, 'square']]) A.tone({ f: hz(m) * k, t, g, type, a: 0.025, delay: d, bus: this.song }); this.next += l; }
    for (; this.b < soon && this.b < 64; this.b += 0.5) { const b = this.b, d = wait(b), off = b % 1 > 0; this.#scrape(d, off ? 0.16 : 0.07, off ? 0.075 : 0.05); if (b % 2 === 0) A.tone({ f: 190, f1: 120, t: 0.14, g: 0.2, type: 'triangle', delay: d, bus: this.song }); if (b % 2 === 1) for (const m of CHORD[BARS[Math.floor(b / 4)]]) A.tone({ f: hz(m), t: BEAT * 0.7, g: 0.026, type: 'sawtooth', a: 0.02, delay: d, bus: this.song }); }
  }
  update(dt) {
    if (this.at < 0) return; const p = this.cat, d = p.pos.distanceTo(this.pos); this.t += dt; if (d > 13) { this.#off(); return; } const [m, , talk] = NOTCH[this.at], A = this.game.audio; if (this.glow) { this.glow.emissiveIntensity = damp(this.glow.emissiveIntensity, 1.1, 6, dt); const to = this.w * lerp(-0.44, 0.38, this.at / (NOTCH.length - 1)); this.needle.position.x = damp(this.needle.position.x, to, 14, dt); }
    if (this.bus) this.bus.gain.setTargetAtTime(clamp(1.25 - d / 9) * (this.H.indoors(p.pos) > 0.3 ? 1 : 0.4), A.ctx.currentTime, 0.1); if (talk && (this.say = (this.say || 0) - dt) < 0) { const f = rnd(105, 150), t = rnd(0.1, 0.24); this.say = t + (Math.random() < 0.2 ? 0.4 : 0.02); if (this.bus) A.voice({ pitch: [f, f * rnd(0.9, 1.2), f * 0.9], form1: [rnd(350, 750), rnd(350, 750)], form2: [rnd(900, 2000), rnd(900, 2000)], t, g: 0.16 * talk, bus: this.bus }); }
    if (m) { this.#play(); if (this.at < NOTCH.length - 1) { if (this.t > 64 * BEAT) { this.t = this.i = this.b = this.next = 0; } } else if (this.t > 64 * BEAT + 0.6) { A.tone({ f: 700, f1: 350, t: 0.03, g: 0.08, type: 'triangle' }); this.#off(); } }
  }
}

// ---------------------------------------------------------------- the glass in the window

const COLORS = [[0.06, 0.95, 0.75], [0.16, 0.95, 0.12], [1.0, 0.42, 0.03], [0.08, 0.3, 1.0], [1.0, 0.12, 0.3]], MANY = COLORS.length;
/** A patch of light that has gone through old glass: brighter lines in it, a soft edge. */
const patch = () => canvasTexture(128, 128, (g) => { const I = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = x / 64 - 1, v = y / 64 - 1, a = Math.atan2(v, u), r = Math.hypot(u, v) / (0.72 + 0.12 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5)), n = noise2(u * 3.2 + 7, v * 3.2 + 3), l = Math.pow(1 - Math.abs(2 * n - 1), 5), k = smooth(1, 0.72, r) * (0.5 + 0.5 * l) * 255, i = (y * 128 + x) * 4; I.data[i] = I.data[i + 1] = I.data[i + 2] = k; I.data[i + 3] = 255; } g.putImageData(I, 0, 0); });
class Lights extends Toy {
  constructor(level, H) {
    super(level, 'ajar'); this.H = H; const { x, y, z } = fisher.GLASS, R = rng(31), g = (this.g = new THREE.Group()); this.pos = H.world(x, y - 0.62, z); g.position.copy(H.world(x, y, z)); g.rotation.y = H.h.yaw; const wood = new THREE.MeshStandardMaterial({ color: 0xa8967c, roughness: 0.95 }), cord = new THREE.MeshStandardMaterial({ color: 0xded6c2, roughness: 1 }), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.56, 8, 6).rotateX(HALF), wood); { const P = stick.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + 0.012 * Math.sin(P.getZ(i) * 9)); stick.geometry.computeVertexNormals(); } g.add(stick); for (const e of [-1, 1]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.2, 5), cord); s.position.set(0, 0.095, e * 0.17); s.rotation.x = e * 0.35; g.add(s); }
    this.threads = COLORS.map((c, i) => { const t = new THREE.Group(), l = [0.52, 0.7, 0.44, 0.66, 0.56][i], m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...c).lerp(new THREE.Color(1, 1, 1), 0.15), emissive: new THREE.Color(...c), emissiveIntensity: 0.3, roughness: 0.3, transparent: true, opacity: 0.86, envMap: level.env, envMapIntensity: 0.5 }), s = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, l, 4).translate(0, -l / 2, 0), cord); t.position.set(0, -0.012, -0.22 + i * 0.11); t.add(s); for (const [q, r] of [[1, 0.044], [0.62, 0.032], [0.3, 0.026]]) { const o = new THREE.IcosahedronGeometry(1, 2), P = o.attributes.position; for (let j = 0; j < P.count; j++) { const n = 0.8 + 0.4 * noise2(P.getX(j) * 1.3 + i * 5 + q * 9, P.getY(j) * 1.3 + P.getZ(j)); P.setXYZ(j, P.getX(j) * r * 0.28, P.getY(j) * r * n * 1.2, P.getZ(j) * r * n); } o.computeVertexNormals(); const e = new THREE.Mesh(o, m); e.position.y = -l * q; e.rotation.set(R.range(-0.4, 0.4), R.range(-0.6, 0.6), 0); t.add(e); } g.add(t); return { t, a: 0, w: 0, turn: R() * TAU, spin: 0 }; }); g.traverse((m) => { m.castShadow = false; m.userData.noWall = true; }); level.scene.add(g); level.fades.push({ m: g, x: H.mid.x, z: H.mid.z, r: 0, from: 0, to: 40 });
    // The patches of light on the floor
    this.spots = COLORS.map((c, i) => ({ c: new THREE.Color(...c), home: H.world([3.72, 3.42, 3.9, 3.55, 3.25][i], 0.022, [0.72, 1.12, 1.22, 1.5, 0.78][i]), pos: new V(), goal: new V(), on: false, k: 0.35, t: 0, turn: i * 1.3 })); for (const s of this.spots) s.pos.copy(s.home); this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-HALF), new THREE.MeshBasicMaterial({ map: patch(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), MANY); this.m.setColorAt(0, new THREE.Color()); this.m.renderOrder = 2; this.m.frustumCulled = false; this.m.userData.noWall = true; level.scene.add(this.m); level.fades.push({ m: this.m, x: H.mid.x, z: H.mid.z, r: 0, from: 0, to: 26 }); this.o = new THREE.Object3D(); this.col = new THREE.Color(); this.n = 0; this.run = 0; this.rest = 0;
  }
  markers() { return this.H.inside.ready ? [{ pos: this.pos, label: 'Glass in the window' }] : []; }
  target(p) {
    if (p.host || !this.H.inside.ready) return null; const c = this.H.local(p.pos, tmp); if (c.y < -0.3 || c.y > 1.4 || c.x < fisher.MID + 0.1 || c.x > 5 || Math.abs(c.z) > 3) return null;
    if (this.run > 0) { let best = null, bd = 2.6; for (const s of this.spots) { if (!s.on) continue; const d = flat(s.pos, p.pos); if (d < bd) { bd = d; best = s; } } return best && { pos: best.pos, label: 'Catch the light', range: 2.8, pounce: true, weight: -0.5 }; }
    if (this.rest > 0) return null; const d = flat(p.pos, this.pos); return d > 1.5 ? null : c.y > 0.3 ? { pos: this.pos, label: 'Bat the glass', range: 1.6, weight: -0.2, act: () => { p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.wait = 0.1; } } : { pos: this.pos, label: 'Bat the glass', range: 1.9, pounce: true, weight: -0.2 };
  }
  #clink(k = 1) { const A = this.game.audio; for (let i = 0; i < 6; i++) { const f = rnd(2300, 4300); A.tone({ f, f1: f * 0.995, t: rnd(0.15, 0.4), g: 0.03 * k, delay: i * rnd(0.03, 0.09), wet: 0.5 }); } }
  #start(p) { this.run = 26; this.n = 0; this.busy = true; this.#clink(); const s = Math.cos(p.yaw - this.H.h.yaw) > 0 ? 1 : -1; this.threads.forEach((t, i) => { t.w = s * rnd(3, 5) * (i % 2 ? 1 : 0.8); t.spin = rnd(5, 9) * (i % 2 ? 1 : -1); }); for (const q of this.spots) { q.on = true; q.t = rnd(0, 0.3); } if (!this.told) { this.told = true; this.game.hud.hint('The colors are all over the floor. Catch the five of them', 4.5); } }
  /** A new place on the floor, not too near and not too far. */
  #dart(s) { const { x0, x1, z0, z1 } = fisher.FREE, c = this.H.local(s.pos, tmp2); for (let i = 0; i < 8; i++) { const a = rnd(0, TAU), d = rnd(0.5, 1.2), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (x > x0 && x < x1 && z > z0 && z < z1) { this.H.world(x, 0.022, z, s.goal); return; } } this.H.world((x0 + x1) / 2, 0.022, (z0 + z1) / 2, s.goal); }
  #still() { this.run = 0; for (const s of this.spots) s.on = false; }
  update(dt) {
    const p = this.cat, d = flat(p.pos, this.pos); if (d > 26 || !this.H.inside.ready) { if (this.run) this.#still(); return; } this.rest -= dt; if (this.wait && (this.wait -= dt) <= 0) { this.wait = 0; this.#start(p); } const swing = p.lunging || p.swatT > 0 || !p.grounded; if (!swing) this.busy = false;
    if (!this.run && !this.wait && this.rest <= 0 && !p.host && p.lunging && p.front(tmp, 0.25).distanceTo(this.pos) < 0.62) this.#start(p);
    if (this.run > 0) {
      this.run -= dt; if (d > 5.5) this.run = 0; if (swing && !this.busy && !p.host) for (const s of this.spots) { if (!s.on || p.pos.y - s.pos.y > 0.32 || flat(p.front(tmp, 0.25), s.pos) > 0.4) continue; this.busy = true; s.on = false; s.flash = 1; this.n++; this.run = Math.max(this.run, 14); const A = this.game.audio, i = this.spots.indexOf(s); this.threads[i].spin = 0; A.tone({ f: hz([67, 71, 74, 76, 79][this.n - 1]), t: 0.35, g: 0.08, type: 'triangle', wet: 0.5 }); this.game.particles.sparkle(tmp.copy(s.pos), 6, COLORS[i].map((v) => v * 2), 0.3); if (this.n === MANY) { give(this, this.got ? 0 : 5, 'All five colors', s.pos); this.got = true; A.gain(4); p.happy = 3; this.rest = 5; this.#still(); } else this.game.hud.pop(0, `${this.n} of ${MANY}`, s.pos); break; }
      if (this.run <= 0) this.#still();
    }
    // They dart about while the glass swings, and stop where it turns round
    this.spots.forEach((s, i) => { if (s.on) { if ((s.t -= dt) < 0) { s.t = rnd(0.75, 1.35); this.#dart(s); } } else s.goal.copy(s.home); const e = this.level.time; s.pos.x = damp(s.pos.x, s.goal.x, s.on ? 3.4 : 1.4, dt); s.pos.z = damp(s.pos.z, s.goal.z, s.on ? 3.4 : 1.4, dt); s.pos.y = s.home.y; s.flash = damp(s.flash || 0, 0, 5, dt); s.k = damp(s.k, s.on ? 1 : 0.4, 4, dt); s.turn += dt * (s.on ? 1.6 : 0.05); const w = 0.4 + 0.05 * Math.sin(e * 1.3 + i * 2) + s.flash * 0.3; this.o.position.copy(s.pos); this.o.position.x += (s.on ? 0.02 : 0.012) * Math.sin(e * 0.9 + i); this.o.position.y += i * 0.0006; this.o.rotation.y = s.turn; this.o.scale.set(w, 1, w * 0.8); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, this.col.copy(s.c).multiplyScalar((s.k + s.flash) * 1.5)); }); this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
    for (const t of this.threads) { t.w += (-t.a * 26 - t.w * 0.7) * dt; if (this.run > 0 && t.spin && Math.abs(t.a) < 0.02 && Math.abs(t.w) < 0.6) t.w += rnd(-1.6, 1.6); t.a = clamp(t.a + t.w * dt, -0.8, 0.8); t.turn += (this.run > 0 ? t.spin : 0) * dt * 0.6; t.t.rotation.set(t.a * 0.35, 0, -Math.abs(t.a) * 0.5); t.t.rotation.y = t.turn + 0.12 * Math.sin(this.level.time * 0.8 + t.turn); }
  }
}

// ---------------------------------------------------------------- a house for a hermit crab

const SIZE = 1.9, AREA = { x0: -2.6, x1: -0.75, z0: 0.72, z1: 2.15 }, OUT = [[-0.2, 1.55], [-0.2, 2.7], [-0.2, 4.6], [-0.35, 5.55], [-2.4, 5.6], [-4.3, 5.45]];
/** The screw cap of a big bottle. */
const cap = () => new THREE.Mesh(new THREE.LatheGeometry([[0, 0.030], [0.021, 0.030], [0.0245, 0.0275], [0.025, 0], [0.0225, 0], [0.022, 0.026], [0, 0.0265]].map((p) => new THREE.Vector2(...p)), 32), new THREE.MeshStandardMaterial({ color: 0x2f74b8, roughness: 0.42, side: THREE.DoubleSide }));
class Crab extends Toy {
  constructor(level, H) {
    super(level, 'ajar'); this.H = H; const root = (this.root = new THREE.Group()); level.scene.add(root); level.fades.push({ m: root, x: H.mid.x, z: H.mid.z, r: 0, from: 0, to: 34 }); this.c = makeHermit(0); this.shell = makeHermit(0); this.shell.group.children[0].visible = false; this.own = this.c.group.children[1]; this.cap = cap(); this.left = cap(); this.cap.position.set(0, 0.004, -0.02); this.cap.rotation.x = -0.45; this.cap.scale.setScalar(1.15); this.c.group.add(this.cap); for (const g of [this.c.group, this.shell.group, this.left]) { g.scale.setScalar(SIZE); g.rotation.order = 'YXZ'; root.add(g); } root.traverse((m) => { m.castShadow = m.receiveShadow = true; m.userData.noWall = true; }); { const g = new THREE.PlaneGeometry(1, 1).rotateX(-HALF), m = new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); this.dots = [0.3, 0.2].map((s) => { const d = new THREE.Mesh(g, m); d.scale.set(s, 1, s); d.renderOrder = 1; d.userData.noWall = true; root.add(d); return d; }); } this.pos = new V(); this.at = new V(); this.v = new V(); this.#reset();
  }
  #reset() { this.state = 'here'; this.t = 0; this.H.world(-1.7, 0.004, 1.35, this.pos); this.yaw = this.H.h.yaw + 2; this.goal = null; this.hide = 0; this.step = 0; const { x, z } = fisher.SHELL; this.H.world(x, fisher.SHELF.y, z, this.at); this.up = 'shelf'; this.turn = this.H.h.yaw + 2.4; this.roll = 0; this.own.visible = false; this.cap.visible = this.shell.group.visible = this.c.group.visible = true; this.left.visible = false; this.#lay(0); }
  #lay(dt) { const g = this.shell.group; g.position.copy(this.at); g.rotation.set(this.roll, this.turn, 0); this.shell.pose(dt, 0, 0); }
  markers() { return !this.H.inside.ready || !['here', 'go'].includes(this.state) ? [] : [{ pos: this.pos, label: 'A hermit crab' }, ...(this.up === 'shelf' ? [{ pos: this.at, label: 'An empty shell' }] : [])]; }
  target(p) { if (p.host || !this.H.inside.ready || this.state !== 'here' || this.up !== 'shelf') return null; const d = flat(p.pos, this.at), y = this.at.y - p.pos.y; return d < 1.3 && y < 0.8 && y > -0.4 ? { pos: this.at, label: 'Nudge the shell', range: 1.6, weight: -0.25, act: () => { p.yaw = Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z); p.swat(); this.wait = 0.12; } } : null; }
  #tick(f = 1700, g = 1) { const k = clamp(1.3 - flat(this.cat.pos, this.pos) / 9) * g; if (k > 0.02) this.game.audio.tone({ f: f * rnd(0.9, 1.15), f1: f * 0.7, t: 0.03, g: 0.05 * k, type: 'triangle' }); }
  /** One step of the shell on its way down to the floor. */
  #fall(dt) {
    this.v.y -= 9.8 * dt; this.at.addScaledVector(this.v, dt); const y = this.H.world(0, 0.006, 0, tmp).y, s = Math.hypot(this.v.x, this.v.z); this.roll += s * dt * 9; if (this.at.y < y) { this.at.y = y; if (this.v.y < -0.8) { this.#tick(1300, 2); this.game.audio.tone({ f: 420, f1: 300, t: 0.06, g: 0.1, type: 'triangle' }); } this.v.y = this.v.y < -0.8 ? -this.v.y * 0.3 : 0; const k = Math.exp(-2.6 * dt); this.v.x *= k; this.v.z *= k; } { const c = this.H.local(this.at, tmp), x = clamp(c.x, AREA.x0, AREA.x1), z = this.up === 'fall' && this.at.y > y + 0.05 ? c.z : clamp(c.z, AREA.z0 + 0.1, AREA.z1 + 0.05); if (x !== c.x || z !== c.z) this.H.world(x, c.y, z, this.at); }
    if (this.at.y <= y + 0.001 && s < 0.12) { this.up = 'floor'; this.v.set(0, 0, 0); }
  }
  /** Walks to a place in the house or outside. True when it is there. */
  #walk(dt, x, z, v) {
    const to = this.H.world(x, 0, z, tmp), dx = to.x - this.pos.x, dz = to.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.05) { this.speed = 0; return true; } const a = Math.atan2(dx, dz); this.yaw = dampAngle(this.yaw, a, 6, dt); this.speed = v * clamp(Math.cos(a - this.yaw), 0.1); this.pos.x += (dx / d) * Math.min(d, this.speed * dt); this.pos.z += (dz / d) * Math.min(d, this.speed * dt); const y = this.level.physics.ground(this.pos.x, this.pos.z, this.pos.y + 0.12).y; this.pos.y = damp(this.pos.y, y + 0.004, 14, dt); return false;
  }
  update(dt) {
    const p = this.cat, G = this.game, H = this.H, d = flat(p.pos, H.mid); if (d > 34) { if (this.state !== 'here' || this.up !== 'shelf') this.#reset(); return; } if (!H.inside.ready) return; const near = flat(p.pos, this.pos), c = this.c; this.t += dt; this.speed = 0;
    if (this.wait && (this.wait -= dt) <= 0) { this.wait = 0; this.up = 'fall'; const a = H.h.yaw; this.v.set(-Math.sin(a) * 1.15 - Math.cos(a) * 0.12, 1.0, -Math.cos(a) * 1.15 + Math.sin(a) * 0.12); G.audio.hiss({ f0: 1500, f1: 700, t: 0.12, g: 0.06 }); } if (this.up === 'fall') this.#fall(dt); else if (this.up === 'floor') { this.roll = dampAngle(this.roll, 0, 7, dt); if (this.state === 'here') { this.state = 'go'; this.t = 0; } } if (this.shell.group.visible) this.#lay(dt);
    if (this.state === 'here' && !this.told && near < 2.6 && H.indoors(p.pos) > 0.3 && G.state === 'play') { this.told = true; G.hud.hint('That bottle cap is much too small for a hermit crab', 4.5); }
    // Whoever is touched, or run at, is only a cap or a shell for a moment
    if (this.hide > 0) this.hide -= dt; else if (this.state !== 'in' && this.state !== 'gone' && ((near < 0.7 && p.speed > 2.2) || (p.swatT > 0 && p.front(tmp, 0.25).distanceTo(this.pos) < 0.34))) { this.hide = rnd(1.1, 1.7); this.#tick(); } let want = this.hide > 0 ? 0 : 1; const ok = this.hide <= 0;
    if (this.state === 'here') { if (ok) { if (!this.goal && (this.pause = (this.pause ?? 1) - dt) < 0) this.goal = [rnd(AREA.x0, AREA.x1), rnd(AREA.z0, AREA.z1)]; if (this.goal && this.#walk(dt, ...this.goal, 0.22)) { this.goal = null; this.pause = rnd(0.8, 2.6); } } }
    else if (this.state === 'go') { if (ok) { const a = H.local(this.at, tmp2), b = H.local(this.pos, tmp), l = Math.hypot(a.x - b.x, a.z - b.z) || 1, x = a.x - ((a.x - b.x) / l) * 0.17, z = a.z - ((a.z - b.z) / l) * 0.17; if (l < 0.2 || this.#walk(dt, x, z, 0.42)) { this.state = 'feel'; this.t = 0; } } }
    else if (this.state === 'feel') { if (ok) { this.yaw = dampAngle(this.yaw, Math.atan2(this.at.x - this.pos.x, this.at.z - this.pos.z) + 0.25 * Math.sin(this.t * 5), 8, dt); if ((this.tk = (this.tk || 0) - dt) < 0) { this.tk = 0.28; this.#tick(2100, 0.7); } if (this.t > 2.1) { this.state = 'in'; this.t = 0; } } else this.t = Math.min(this.t, 1.4); }
    else if (this.state === 'in') { want = this.t < 0.5 ? 0.25 : 1; if (this.t > 0.42 && !this.own.visible) { this.left.position.copy(this.pos); this.left.rotation.set(0, this.yaw, 0); this.left.visible = true; this.own.visible = true; this.cap.visible = false; this.shell.group.visible = false; this.pos.copy(this.at); this.yaw = this.turn; this.c.pose(0.2, 0, 0); this.#tick(1200, 2); } if (this.t > 1.25 && !this.paid) { this.paid = true; give(this, this.got ? 0 : 5, 'A shell that fits', this.pos); this.got = true; G.audio.gain(4); G.particles.sparkle(tmp.copy(this.pos).setY(this.pos.y + 0.12), 12); p.happy = 3; } if (this.t > 2.6) { this.paid = false; this.state = 'leave'; this.step = 0; } }
    else if (this.state === 'leave') { if (ok) { const q = OUT[this.step]; if (this.#walk(dt, ...q, 0.62) && ++this.step === OUT.length) { this.state = 'gone'; this.t = 0; } } }
    else if (this.state === 'gone' && c.group.visible) { want = 0; this.pos.y -= dt * 0.06; if ((this.tk = (this.tk || 0) - dt) < 0) { this.tk = 0.14; G.particles.dust(this.pos, 3); } if (this.t > 2.2) { c.group.visible = false; if (near < 9) G.hud.pop(0, 'Gone to dig itself in', this.pos); } }
    const [q, r] = this.dots; q.visible = c.group.visible; q.position.copy(this.pos).y += 0.003; r.visible = this.shell.group.visible && this.up !== 'fall'; r.position.copy(this.at).y += 0.002; c.pose(dt, this.speed, want); c.group.position.copy(this.pos); if (this.state === 'in' && this.t < 0.42) c.group.position.y += 0.05 * Math.sin((this.t / 0.42) * Math.PI); c.group.rotation.set(0, this.yaw, 0);
  }
}

export const homeToys = (level, open) => { const f = open?.of('fisher'); return f ? [new Radio(level, f), new Lights(level, f), new Crab(level, f), ...sewToys(level, open), ...kitchenToys(level, open)] : []; };
