import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { photo } from '../../../photo/state.js';
import { SEA } from '../layout.js';
import { V, Wild, flat, rnd, toward } from './base.js';

// The rocky bay in the far south, on the windward side. When the sea is in, a spotted eagle ray glides along under the rocks. It hears her, and goes along beside her: slowly, fast, and slowly again. Whoever is still beside it at the other end of the bay sees it jump.
// When the tide is low there is not enough water for it, and the bay is empty.

const tmp = new V(), tmp2 = new V(), HALF = 0.95, NU = 53, NV = 17, TAIL = 26;
/** The middle of the bay. The rocks go round it from the south over the west to the north, a: the angle, 0 is north and minus a quarter turn is west. */
const BAY = [-3160, 384], FROM = -3.02, TO = -0.36, STEPS = 90, OFF = 3.5; // far enough out that she can see it over the edge while she runs
/** So much water it needs (the height of the tide), and how far down it glides */
const DEEP = -0.40, DOWN = 0.24, AHEAD = 6.4, AGAIN = 45;
export const RAY_ACTIVITY = { id: 'ray', name: 'Side by side', hint: 'In the rocky bay in the far south, on the windward side, past the old wells. It comes in with the tide', cap: 16, again: true };

/** Its skin: above nearly black with white dots, which are rings toward the back, below white with a grey rim. The left half of the picture is above, the right half below. */
function skinMap() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'), R = rng(41), g = x.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#2c3a45'); g.addColorStop(0.45, '#1c2730'); g.addColorStop(1, '#222e36'); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '70,92,104' : '8,14,20'},${0.03 + R() * 0.05})`; x.beginPath(); x.ellipse(R() * 1024, R() * 1024, 10 + R() * 50, 6 + R() * 22, R() * 3, 0, TAU); x.fill(); }
  const dots = []; for (let i = 0; i < 2600 && dots.length < 330; i++) { const u = R() * 1024, v = 330 + R() * 670, back = (v - 330) / 670, r = (4 + 6.5 * back) * (0.7 + R() * 0.6); if (dots.some((d) => Math.hypot(d[0] - u, d[1] - v) < (d[2] + r) * 1.9 + 4)) continue; dots.push([u, v, r]); x.globalAlpha = 0.55 + 0.4 * back; if (back > 0.45 && R() < 0.55) { x.strokeStyle = '#e6ebe6'; x.lineWidth = r * 0.52; x.beginPath(); x.ellipse(u, v, r * 1.25, r * 1.15, 0, 0, TAU); x.stroke(); } else { x.fillStyle = '#e9eee8'; x.beginPath(); x.ellipse(u, v, r, r * 0.92, 0, 0, TAU); x.fill(); } } x.globalAlpha = 1;
  const b = x.createLinearGradient(1024, 0, 2048, 0); b.addColorStop(0, '#7d8a90'); b.addColorStop(0.16, '#dfe4e2'); b.addColorStop(0.5, '#f3f4ef'); b.addColorStop(0.84, '#dfe4e2'); b.addColorStop(1, '#7d8a90'); x.fillStyle = b; x.fillRect(1024, 0, 1024, 1024); x.strokeStyle = 'rgba(96,104,108,0.75)'; x.lineWidth = 5; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { x.beginPath(); const u = 1536 + s * (62 - i * 4), v = 440 + i * 32; x.moveTo(u - s * 20, v - 5); x.quadraticCurveTo(u, v + 5, u + s * 18, v - 6); x.stroke(); } /* the gills */
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/**
 * The water is painted by how deep the ground lies and not by what swims in it. With the photo look it knows of the things on a layer of their own (photo/under.js). Without it the ray is drawn after the water, thinner, and as if it were a little nearer: uUp is how far, in metres.
 */
const uUp = { value: 1.6 };
function swims(m, key) {
  m.customProgramCacheKey = () => 'ray flock ' + key; /* it moves, so photo/under.js must not look for it by itself */ if (photo.on) return m; m.transparent = true;
  m.onBeforeCompile = (s) => { s.uniforms.uUp = uUp; s.vertexShader = 'uniform float uUp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 nearer = projectionMatrix*vec4(mvPosition.xyz*max(.2, 1. - uUp/length(mvPosition.xyz)), 1.); gl_Position.z = nearer.z/nearer.w*gl_Position.w;'); }; return m;
}
/** The animal. s: how far out on the wing, 0 to 1; the head looks to +z. beat() moves the wings. */
function makeRay() {
  const group = new THREE.Group(), base = [], uv = [], ix = [], front = (s) => 0.33 - 0.43 * s ** 1.75 + 0.25 * Math.exp(-((s / 0.125) ** 4)), rear = (s) => -0.42 + 0.31 * s ** 0.62, out = [];
  for (const side of [0, 1]) for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const q = (i / (NU - 1)) * 2 - 1, u = Math.sign(q) * Math.abs(q) ** 1.3, s = Math.abs(u), k = j / (NV - 1), c = k * k * (3 - 2 * k) * 0.35 + k * 0.65, z = lerp(front(s), rear(s), c), full = Math.sqrt(c) * (1 - c) ** 0.9 * 2.45, T = (0.112 * Math.exp(-((s / 0.17) ** 2)) + 0.05 * (1 - s) ** 1.25 + 0.004) * full, y = side ? -T * 0.55 : T;
    base.push(u * HALF, y, z); out.push(s); uv.push((side ? 0.5 : 0) + (0.5 + u * 0.49) * 0.5, clamp(1 - (0.60 - z) / 1.08)); if (i < NU - 1 && j < NV - 1) { const a = side * NU * NV + i * NV + j, b = a + NV; if (side) ix.push(a, b, a + 1, a + 1, b, b + 1); else ix.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(), P = new THREE.Float32BufferAttribute(base.slice(), 3); P.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(new V(), 1.6);
  const mat = swims(new THREE.MeshStandardMaterial({ map: skinMap(), roughness: 0.34, side: THREE.DoubleSide }), 1), body = new THREE.Mesh(g, mat); body.castShadow = true; group.add(body);
  // The tail, thin as a whip and longer than the animal, and what sticks out at its root
  const tg = new THREE.CylinderGeometry(1, 1, 1, 8, TAIL, true), Q = tg.attributes.position, rest = []; for (let i = 0; i < Q.count; i++) { const t = 0.5 - Q.getY(i), r = lerp(0.021, 0.0035, t ** 0.7); rest.push(Q.getX(i) * r, Q.getZ(i) * r, -0.36 - t * 1.75, t); } const dark = swims(new THREE.MeshStandardMaterial({ color: 0x141c22, roughness: 0.45, side: THREE.DoubleSide }), 2); const tail = new THREE.Mesh(tg, dark); tail.castShadow = true; tail.frustumCulled = false; group.add(tail);
  const fin = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [0.10, 0.075], [0.135, 0.07], [0.12, 0]].map((p) => new THREE.Vector2(...p)))).rotateY(Math.PI / 2), dark); fin.position.set(0, 0.012, -0.37); group.add(fin);
  const eye = new THREE.SphereGeometry(0.017, 14, 10), wet = swims(new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.08 }), 3); for (const s of [-1, 1]) { const e = new THREE.Mesh(eye, wet); e.position.set(s * 0.108, 0.035, 0.40); group.add(e); }
  for (const m of group.children) { if (photo.on) m.layers.enable(7); else m.renderOrder = 2; }
  let ph = 0; return {
    group, /** under: 1 in the water, 0 in the air */ depth(under) { if (photo.on) return; uUp.value = 1.6 * under; for (const m of [mat, dark, wet]) m.opacity = 1 - 0.34 * under; },
    /** v: how hard it beats, 0 to 1. wide: how far up and down */
    beat(dt, v, wide = 1) {
      ph += dt * lerp(2.1, 7.2, v); const A = lerp(0.20, 0.36, v) * wide, a = P.array; for (let i = 0; i < out.length; i++) { const s = out[i], k = s ** 1.35, h = A * k * Math.sin(ph - s * 1.15 - (base[i * 3 + 2] - 0.1) * -0.9) + 0.05 * k; a[i * 3] = base[i * 3] * (1 - 0.34 * h * h * s); a[i * 3 + 1] = base[i * 3 + 1] + h; } P.needsUpdate = true; g.computeVertexNormals();
      const heave = -A * 0.13 * Math.sin(ph - 0.3); body.position.y = heave; for (const m of group.children) if (m !== body && m !== tail) m.position.y = (m === fin ? 0.012 : 0.035) + heave; for (let i = 0; i < Q.count; i++) { const t = rest[i * 4 + 3]; Q.setXYZ(i, rest[i * 4] + Math.sin(ph * 0.5 - t * 4.2) * 0.13 * t * t + (this.bend || 0) * t * t, rest[i * 4 + 1] + heave * (1 - t) + Math.sin(ph - t * 5) * 0.05 * t, rest[i * 4 + 2]); } Q.needsUpdate = true; return Math.sin(ph - 1.15);
    },
  };
}

export class EagleRay extends Wild {
  constructor(level) {
    super(level, 'ray', BAY[0], BAY[1], 190); const H = level.heightAt, r = []; this.state = 'away'; this.wait = 0; this.s = 0; this.v = 0; this.n = 0; this.pos = new V(); this.yaw = 0; this.deep = DOWN; this.dir = 1;
    // How far it is to the rocks on every side, then a smooth line a little way out from them
    for (let i = 0; i <= STEPS; i++) { const a = lerp(FROM, TO, i / STEPS); let d = 12; while (d < 92 && H(BAY[0] + Math.cos(a) * d, BAY[1] + Math.sin(a) * d) < SEA - 0.25) d += 0.5; r.push(d); }
    const near = r.map((_, i) => Math.min(...r.slice(Math.max(0, i - 2), i + 3))), even = near.map((_, i) => { const l = near.slice(Math.max(0, i - 3), i + 4); return l.reduce((p, q) => p + q, 0) / l.length; });
    this.way = new THREE.CatmullRomCurve3(even.map((d, i) => { const a = lerp(FROM, TO, i / STEPS), k = Math.min(d, near[i] + 0.6) - OFF; return new V(BAY[0] + Math.cos(a) * k, 0, BAY[1] + Math.sin(a) * k); }), false, 'centripetal'); this.way.arcLengthDivisions = 400; this.long = this.way.getLength(); this.pts = this.way.getSpacedPoints(160);
    this.mark = this.pts[24].clone().setY(SEA + 1); this.marks = [{ pos: this.mark, label: 'Something large in the water' }]; this.low = [{ pos: this.mark, label: 'A quiet bay' }];
  }
  get wet() { return this.level.tide.y > DEEP; }
  get top() { return SEA + this.level.tide.y; }
  markers() { if (this.state === 'away' || !this.on) return this.low; this.mark.set(this.pos.x, SEA + 1, this.pos.z); return this.marks; }
  make() { this.ray = makeRay(); this.level.scene.add(this.ray.group); this.ray.group.visible = false; }
  sleep() { this.ray.group.visible = false; this.state = 'away'; this.wait = 0; this.hud(false); }
  /** The ring at the top, and a mark on the ray, so that she knows which way to run when it is out of the picture */
  hud(on) { const L = this.level; if (on) { this.told = true; if (L.beacon !== this.flag) { this.flag ||= { pos: this.mark, label: 'The ray' }; L.beacon = this.flag; } return; } if (this.told) { this.told = false; this.game.hud.timer(null); if (L.beacon === this.flag) L.beacon = null; } }
  /** Where the line is, s metres along it */
  #at(s, o = tmp) { return this.way.getPointAt(clamp(s / this.long), o); }
  /** How far along the line she is, and how far from it */
  #beside(p) { let b = 0, bd = 1e9; this.pts.forEach((q, i) => { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; b = i; } }); return { s: (b / 160) * this.long, d: Math.sqrt(bd) }; }
  target(p) { return this.state !== 'glide' || p.host || !p.grounded || flat(p.pos, this.pos) > 9 ? null : { pos: this.mark.set(this.pos.x, this.top + 0.3, this.pos.z), label: 'Chirp at it', range: 9, act: () => this.#call(p) }; }
  #call(p) {
    p.yaw = toward(p.pos, this.pos); this.game.audio.trill(); this.state = 'heard'; this.t = 0; this.dir = this.s < this.long / 2 ? 1 : -1; this.from = this.s; this.beside = this.total = 0; this.part = 0; this.lost = 0;
  }
  live(dt, d) {
    const p = this.cat, G = this.game, R = this.ray, live = G.state === 'play'; this.t = (this.t || 0) + dt;
    if (live && ['heard', 'go', 'off'].includes(this.state) && !this.level.tide.held) this.level.tide.t += dt; /* the sea waits until the two of them are through */
    if (live && !this.greeted && !p.host && this.#beside(p.pos).d < 16) { this.greeted = true; G.hud.hint(this.wet ? 'Something large is gliding along under the rocks' : 'The bay is nearly empty now. When the sea comes in, something comes with it', 5.5); }
    if (this.state === 'away') {
      if ((this.wait -= dt) > 0 || !this.wet) return; const b = this.#beside(p.pos), a = b.s < this.long / 2 ? 14 : this.long - 14; this.#at(a, this.pos); if (!this.unseen(this.pos, 18) && this.shown) { /* it does not appear before her eyes: it comes up from below */ } this.shown = true; this.s = a; this.home = a; this.state = 'glide'; this.t = 0; this.a = 0; this.deep = 1.1; this.yaw = rnd(0, TAU); R.group.visible = true; return;
    }
    if (this.state === 'glide') { // round and round, near one end
      if (!this.wet) { this.#leave(); return; } const b = this.#beside(p.pos), near = b.d < 13 ? clamp(b.s, this.home - 9, this.home + 9) : this.home; this.s = damp(this.s, clamp(near, 8, this.long - 8), 0.25, dt); this.a += dt * 0.42; this.#at(this.s, tmp2); const out = tmp.set(BAY[0] - tmp2.x, 0, BAY[1] - tmp2.z).normalize(), k = 1 - Math.cos(this.a), l = Math.sin(this.a) * 3.4; tmp2.set(tmp2.x + out.x * k * 1.6 - out.z * l, 0, tmp2.z + out.z * k * 1.6 + out.x * l); this.#swim(dt, tmp2, 1.6, 0.12); return;
    }
    if (this.state === 'heard') { // it turns round to her, and off it goes
      this.#at(this.s + this.dir * 2.5, tmp2); this.#swim(dt, tmp2, 1.4, 0.35); this.mark.set(this.pos.x, this.top + 0.4, this.pos.z); this.hud(true); if (this.t < 0.9) return; this.state = 'go'; this.t = 0; this.v = 1.6; if (!this.said) { this.said = true; G.hud.hint('A spotted eagle ray. Run along the rocks beside it, as fast as it swims', 5.5); } return;
    }
    if (this.state === 'go') { this.#go(dt, p, G); return; }
    if (this.state === 'off') { this.#jump(dt, p, G); return; }
    if (this.state === 'down') { this.deep = damp(this.deep, 1.7, 1.1, dt); const y = toward(this.pos, tmp2.set(BAY[0], 0, BAY[1] + 30)); this.yaw = dampAngle(this.yaw, y, 1.5, dt); this.pos.x += Math.sin(this.yaw) * 3 * dt; this.pos.z += Math.cos(this.yaw) * 3 * dt; this.#show(dt, 0.4); if (this.t > 4) { this.state = 'away'; R.group.visible = false; } }
  }
  #go(dt, p, G) {
    const b = this.#beside(p.pos), lead = (this.s - b.s) * this.dir, run = Math.abs(this.s - this.from), all = this.dir > 0 ? this.long - this.from : this.from, u = run / all, with_ = b.d < 12 && lead > -4 && lead < 14; if (G.state !== 'play') return;
    // Its own mind, and a little of hers: it does not swim away from her at once, and it does not let her pass
    const own = 4.4 + 2.3 * Math.sin(this.t * 0.62 - 0.9) + (u > 0.72 ? 1.4 : 0), want = lead > 15 ? 0.9 : clamp(own + clamp((AHEAD - lead) * 0.75, -2.6, 2.4), 1.4, 8.4); this.v = damp(this.v, want, 1.8, dt); this.s += this.dir * this.v * dt; this.#at(this.s + this.dir * 1.6, tmp2); this.#swim(dt, tmp2, this.v, clamp(this.v / 8));
    // From behind her the edge of the rocks hides the water: while the mouse rests, the view rises a little and turns toward the ray
    const g = G.rig, side = Math.sign(wrapAngle(toward(p.pos, this.pos) - p.yaw)); if (g.idle > 0.8 && lead > 1 && b.d < 12) { g.pitch = damp(g.pitch, 0.46, 1.1, dt); g.yaw += side * 0.24 * dt * smooth(0.8, 2, g.idle); }
    this.total += dt; if (with_) { this.beside += dt; this.lost = 0; } else this.lost += dt; this.mark.set(this.pos.x, this.top + 0.4, this.pos.z); this.hud(true); G.hud.timer(1 - u, Math.ceil(all - run), 'meters to go. ' + (with_ ? 'Side by side' : lead > 0 ? 'It is ahead of you' : 'You are ahead of it'));
    if (u > (this.part + 1) / 3 && this.part < 2) { this.part++; if (with_) this.earn(2, ['It has slowed down for you', 'Still beside it'][this.part - 1], tmp.copy(p.pos).setY(p.pos.y + 0.5)); }
    if (this.lost > 7 || p.host) { this.hud(false); this.state = 'glide'; this.home = clamp(this.s, 14, this.long - 14); this.a = 0; if (this.lost > 7 && !p.host && flat(p.pos, this.pos) < 40) G.hud.hint('It waits for you, a little further on', 4); return; }
    if (run < all - 6) return; this.hud(false); this.good = this.beside / this.total; this.state = 'off'; this.t = 0; this.leaps = 0; this.air = null; { const a = this.#at(this.s - this.dir * 5, new V()), b = this.#at(this.s, new V()), w = Math.atan2(b.x - a.x, b.z - a.z), in_ = Math.sign(wrapAngle(toward(b, { x: BAY[0], z: BAY[1] }) - w)), o = w + in_ * 0.42; this.out = new V(Math.sin(o), 0, Math.cos(o)); } /* on past the end of the rocks, a little toward the open water */ if (this.good > 0.5) G.hud.hint('Watch the water', 3);
  }
  /** Out into the bay, faster and faster, and then into the air: twice. */
  #jump(dt, p, G) {
    const J = this.air, P = this.pos, W = this.top; p.gazeAt?.(P); if (J) {
      J.t += dt; J.vy -= 9.8 * dt; J.y += J.vy * dt; P.x += this.out.x * 4.6 * dt; P.z += this.out.z * 4.6 * dt; const g = this.ray.group; g.position.set(P.x, W + J.y, P.z); this.ray.depth(0); g.rotation.set(clamp(-J.vy * 0.17, -0.9, 0.9), this.yaw, Math.sin(J.t * 2.6) * 0.35 * (this.leaps % 2 ? 1 : -1)); this.ray.beat(dt, 1, 1.15); if (Math.random() < dt * 60) G.particles.splash(tmp.set(P.x + rnd(-0.6, 0.6), W + J.y, P.z + rnd(-0.6, 0.6)), 1);
      if (J.y < -0.1 && J.vy < 0) { this.#splash(P, 46); this.air = null; this.deep = 0.5; this.leaps++; this.t = 0; if (this.leaps === 1 && this.good > 0.5) { this.earn(6, 'Right out of the water', tmp.copy(p.pos).setY(p.pos.y + 0.6)); this.cat.happy = 2; G.audio.gain(6); } if (this.leaps > 1) { this.n++; this.#leave(); this.wait = AGAIN; if (this.good <= 0.5) this.level.later(1.2, () => G.hud.hint('It was a little too fast for you. It comes back', 4.5)); } } return;
    }
    const first = !this.leaps; tmp2.copy(P).addScaledVector(this.out, 6); this.deep = damp(this.deep, this.t < (first ? 0.7 : 0.6) ? 0.7 : 0.1, 3, dt); this.#swim(dt, tmp2, 3 + this.t * 2.4, 1, true); if (this.t > (first ? 1.35 : 1.1)) { this.air = { t: 0, y: 0, vy: first ? 6.4 : 5.4 }; this.#splash(P, 34); }
  }
  #splash(P, n) { const G = this.game, k = clamp(1.15 - this.cat.pos.distanceTo(P) / 60); G.particles.splash(tmp.set(P.x, this.top, P.z), n); this.level.water?.ripple?.(P.x, P.z, 2); if (k > 0.05) { G.audio.hiss({ f0: 900, f1: 3200, t: 0.2, g: 0.26 * k, q: 0.6 }); G.audio.hiss({ f0: 2600, f1: 600, t: 0.6, g: 0.16 * k, q: 0.6, delay: 0.08, wet: 1 }); G.audio.tone({ f: 105, f1: 50, t: 0.16, g: 0.16 * k }); } }
  #leave() { this.state = 'down'; this.t = 0; this.hud(false); this.wait = 0; }
  #swim(dt, to, v, k, free) {
    const P = this.pos, y = toward(P, to), was = this.yaw; if (flat(P, to) > 0.05) this.yaw = dampAngle(this.yaw, y, free ? 2.2 : 3.2, dt); const turn = clamp(wrapAngle(this.yaw - was) / Math.max(dt, 1e-3), -1.6, 1.6); this.bank = damp(this.bank || 0, -turn * 0.32, 3, dt); this.ray.bend = damp(this.ray.bend || 0, turn * 0.35, 2, dt); const m = Math.min(v, flat(P, to) * 2.2); P.x += Math.sin(this.yaw) * m * dt; P.z += Math.cos(this.yaw) * m * dt; if (!free) this.deep = damp(this.deep, DOWN + 0.07 * Math.sin(this.level.time * 0.7), 1.2, dt); this.#show(dt, k);
  }
  #show(dt, k) {
    const g = this.ray.group, P = this.pos, G = this.game, bed = this.level.heightAt(P.x, P.z), W = this.top, up = this.ray.beat(dt, k); g.position.set(P.x, Math.max(W - this.deep, bed + 0.24), P.z); g.rotation.set(0, this.yaw, this.bank || 0); g.rotation.order = 'YXZ'; this.ray.depth(1);
    // Where a wing comes up through the water there is a ring
    this.ring = (this.ring || 0) - dt; if (up > 0.9 && this.deep < 0.4 && this.ring < 0) { this.ring = lerp(0.9, 0.4, k); const s = Math.random() < 0.5 ? 1 : -1; tmp.set(P.x + Math.cos(this.yaw) * s * 0.85, W + 0.02, P.z - Math.sin(this.yaw) * s * 0.85); this.level.water?.ripple?.(tmp.x, tmp.z, 0.35); if (k > 0.3) G.particles.splash(tmp, 2); const e = this.ear(P, 18); if (e > 0.1) G.audio.hiss({ f0: 1300, f1: 2100, t: 0.16, g: 0.03 * e, q: 0.7 }); }
  }
}
