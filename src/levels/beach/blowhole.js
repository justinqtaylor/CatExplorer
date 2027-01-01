import * as THREE from 'three';
import { clamp, noise2, rng, smooth, TAU, wrapAngle } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import { photo } from '../../photo/state.js';
import { SEA, outAt } from './layout.js';
import { site } from './sites.js';
import { SPRAY } from './wall.js';

// The blowhole at North East Point. The sea has dug a passage under the rock, and when a wave runs into it, it comes out up here. First it breathes in.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + Math.random() * (b - a), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), NUT = 0.115;

export const HOLE_ACTIVITY = { id: 'blowhole', name: 'The blowhole', hint: 'In the rocks at North East Point, at the end of the track. It breathes in before it blows', cap: 24, again: true };

/** The water that comes out: small pictures that fly by themselves, like the spray at the sea wall. uB: where, and how long ago. */
class Jet {
  constructor(scene, quality, at) {
    const n = quality === 'high' ? 1500 : quality === 'medium' ? 800 : 320, R = rng(41), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), s = new Float32Array(n * 4), k = new Float32Array(n * 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (let i = 0; i < n; i++) { const a = R(); s.set([R(), R(), R(), R()], i * 4); k.set([a < 0.40 ? 0 : a < 0.84 ? 1 : a < 0.87 ? 2 : 3, R()], i * 2); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 2)); g.instanceCount = n;
    this.b = new THREE.Vector4(at.x, at.y + 0.3, at.z, 99); this.h = { value: 5 }; this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uB: { value: this.b }, uH: this.h, uNoise: shared.uNoise }, fragmentShader: SPRAY, vertexShader: /* glsl */`
      attribute vec4 aS; attribute vec2 aK; uniform vec4 uB; uniform float uH; varying vec2 vQ; varying vec4 vD; varying float vA;
      void main(){
        float kind = aK.x, a = aS.x*6.2832, r = sqrt(aS.z); bool mist = kind > 1.5 && kind < 2.5, drop = kind > .5 && kind < 1.5; vec2 way = vec2(cos(a), sin(a));
        float t = uB.w - aS.w*.62, tall = uH*(1. - .45*aS.w*aS.w)*(drop ? .16 + .92*sqrt(aS.y) : kind > 2.5 ? .12 + .72*aS.y : .10 + .86*pow(aS.y, .75))*(1. - .30*r), v0 = sqrt(19.6*max(tall, .01)), whole = 2.*v0/9.8 + (mist ? 1.6 : .1), f = t/whole, out1 = r*(.22 + .75*aK.y)*(drop ? 1.25 : .8);
        vec3 v = vec3(way.x*out1 - .18, v0 - 9.8*t, way.y*out1 - .24), p = uB.xyz + vec3(way.x*r*.13 + v.x*t - .10*t*t, v0*t - 4.9*t*t, way.y*r*.13 + v.z*t - .14*t*t); if (mist) { p.y = uB.y + tall*(1. - exp(-t*2.4)) - .12*t*t; p.xz += vec2(-.5, -.65)*t; v = vec3(0., .4, 0.); }
        float over = p.y - uB.y + .25, size = kind < .5 ? mix(.08, .26, aS.x*aS.x)*(.7 + t*.8) : drop ? mix(.007, .026, pow(aK.y, 4.)) : mist ? mix(.7, 1.4, aS.z)*(.5 + t*.6) : mix(.3, .7, aK.y)*(.6 + t*.7);
        vec4 e = viewMatrix*vec4(p, 1.); vec3 d = mat3(viewMatrix)*v; vec2 along = normalize(d.xy + vec2(1e-4, 1e-3)), c = position.xy; float sp = length(v), pull = kind < .5 ? 1. + sp*.20 : drop ? 1. + sp*.36 : mist ? 1. : 1. + sp*.10; if (mist) along = way;
        e.xy += (along*c.y*pull + vec2(along.y, -along.x)*c.x)*size; gl_Position = projectionMatrix*e; if (t <= 0. || f >= 1. || over < 0.) gl_Position = vec4(2., 2., 2., 1.);
        vQ = uv; vD = vec4(kind, clamp(f, 0., 1.), aS.y*7. + aS.x*3., clamp((p.y - uB.y)/max(uH, .1) + .2, 0., 1.)); vA = (kind < .5 ? .88*(1. - smoothstep(.5, 1., f)) : drop ? .85*(1. - smoothstep(.85, 1., f)) : mist ? .20*smoothstep(0., .18, f)*(1. - smoothstep(.30, 1., f)) : .60*(1. - smoothstep(.3, .9, f)))*smoothstep(0., .04, t)*(kind > 1.5 ? smoothstep(0., size*.6, over) : 1.); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh);
  }
  burst(high) { this.b.w = 0; this.h.value = high; }
  update(dt) { this.b.w += dt; this.mesh.visible = this.b.w < 5; }
}

export class Blowhole extends Toy {
  constructor(level) {
    super(level, 'blowhole'); const s = site('blowhole'), H = level.heightAt, y = H(s.x, s.z); this.at = new V(s.x, y, s.z); this.t = 5; this.blow = 0; this.power = 1; this.wait = 0; this.said = 0; this.group = new THREE.Group();
    // A low rim of the same rock round a dark hole
    const N = 56, R = [[0.25, -0.10], [0.27, 0.08], [0.29, 0.22], [0.36, 0.31], [0.50, 0.34], [0.70, 0.30], [0.95, 0.22], [1.3, 0.10], [1.7, -0.06], [2.1, -0.30]], P = [], I = []; for (let i = 0; i <= N; i++) for (const [j, [r, h]] of R.entries()) { const a = (i % N) / N * TAU, c = Math.cos(a), k = Math.sin(a), w = r * (1 + (j < 3 ? 0.22 : 0.34) * (noise2(c * 1.7 + 9, k * 1.7 + 4) - 0.5) + 0.10 * (noise2(c * 5 + j * 0.3, k * 5 + 7) - 0.5)), x = c * w, z = k * w; P.push(x, h + (j > 2 ? 0.17 * (noise2(x * 3.1 + 3, z * 3.1) - 0.5) : 0) + Math.max(-0.12, Math.min(0.12, H(s.x + x, s.z + z) - y)) * smooth(0.5, 1.6, r), z); }
    for (let i = 0; i < N; i++) for (let j = 0; j < R.length - 1; j++) { const a = i * R.length + j, b = a + R.length; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const rim = new THREE.Mesh(g, level.stone); rim.castShadow = rim.receiveShadow = true;
    // The rock round it never dries
    const dark = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2).translate(0, 0.04, 0), new THREE.MeshBasicMaterial({ color: 0x04090a })); this.group.add(rim, dark); for (const [j0, j1, k] of [[0, 3, 0.62], [3, 5, 0.42], [5, 7, 0.2]]) { const J = []; for (let i = 0; i < N; i++) for (let j = j0; j < j1; j++) { const a = i * R.length + j, b = a + R.length; J.push(a, b, a + 1, a + 1, b, b + 1); } const w = g.clone(); w.setIndex(J); const wet = new THREE.Mesh(w, new THREE.MeshBasicMaterial({ color: 0x15130f, transparent: true, opacity: k, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); wet.renderOrder = 1; this.group.add(wet); } this.group.position.copy(this.at); level.scene.add(this.group); level.fade(this.group, 0, 260); level.physics.addCylinder({ x: s.x, z: s.z, r: 0.72, top: y + 0.30, bottom: y - 0.5, tag: 'nocam' }); level.physics.addCylinder({ x: s.x, z: s.z, r: 1.2, top: y + 0.14, bottom: y - 0.5, tag: 'nocam' }); this.jet = new Jet(level.scene, this.game.settings.quality, this.at);
    // A coconut in its husk, which the sea has washed in underneath
    const n = new THREE.IcosahedronGeometry(NUT, 4), q = n.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) / NUT, v = q.getY(i) / NUT, z = q.getZ(i) / NUT, a = Math.atan2(z, x), k = 1 + 0.05 * Math.cos(a * 3) * (1 - v * v) + 0.03 * noise2(x * 4 + 5, z * 4 + v * 3); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * 1.22, q.getZ(i) * k); } n.computeVertexNormals(); this.nut = new THREE.Mesh(n, new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 0.95, envMap: level.env, envMapIntensity: 0.4 })); this.nut.castShadow = true; this.nut.visible = false; level.scene.add(this.nut); photo.things?.wear(level, 'coconut', this.nut, NUT * 2.44); this.state = 'in'; this.batted = false; this.vel = new V(); this.pos = this.nut.position; this.turn = new THREE.Quaternion();
  }
  markers() { return [{ pos: this.at, label: 'The blowhole' }, ...(this.state === 'in' ? [] : [{ pos: this.pos, label: 'A coconut' }])]; }
  target(p) { return this.state === 'out' && p.pos.distanceTo(this.pos) < 1.25 ? { pos: this.pos, label: 'Bat the coconut', range: 1.25, weight: 0.1, act: () => this.#bat(p) } : null; }
  /** Away from her, and a little towards the hole if that is roughly where she is sending it. */
  #bat(p) { let a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); const d = flat(this.pos, this.at), h = Math.atan2(this.at.x - this.pos.x, this.at.z - this.pos.z), off = wrapAngle(h - a), v = clamp(1.6 + d * 0.75, 2.4, 5); if (Math.abs(off) < 0.75) a += off * 0.85; this.vel.set(Math.sin(a) * v, 0.9, Math.cos(a) * v); this.batted = true; p.yaw = a; p.swat?.(); this.game.audio.tone({ f: 210, f1: 120, t: 0.09, g: 0.10, type: 'triangle' }); }
  update(dt) {
    const p = this.cat, G = this.game, A = G.audio, d = flat(p.pos, this.at); if (d > 260) return; dt = Math.min(dt, 0.05); const t0 = this.t; this.t -= dt; const loud = smooth(75, 3, d);
    if (t0 > 1.5 && this.t <= 1.5 && loud > 0.02) { A.hiss({ f0: 240, f1: 620, t: 1.35, g: 0.16 * loud, q: 3.5 }); A.tone({ f: 74, f1: 96, t: 1.3, g: 0.07 * loud, type: 'sine' }); if (d < 14 && this.said < 1) { this.said = 1; G.hud.hint('It breathes in', 2.5); } }
    if (this.t <= 0) { this.t = rnd(6.5, 9.5); this.blow = 0.75; this.n = (this.n || 0) + 1; this.power = this.n % 4 === 0 ? 1.45 : rnd(0.85, 1.1); this.jet.burst(4.6 * this.power); this.#up(p, d); if (loud > 0.02) { A.hiss({ f0: 700, f1: 2900, t: 1.1, g: 0.34 * loud, q: 0.6 }); A.tone({ f: 66, f1: 36, t: 0.55, g: 0.20 * loud }); A.hiss({ f0: 3200, f1: 1200, t: 1.6, g: 0.10 * loud, q: 0.5, delay: 0.9 }); } }
    this.blow -= dt; this.jet.update(dt); this.#roll(dt, p);
  }
  /** The water comes. It takes along what lies in the hole, and whoever stands on it. */
  #up(p, d) {
    const G = this.game; if (this.state === 'in') { this.state = 'out'; this.nut.visible = true; this.pos.copy(this.at).setY(this.at.y + 0.5); const a = rnd(0, TAU), v = rnd(0.35, 0.9); this.vel.set(Math.sin(a) * v, 8.6 * Math.sqrt(this.power), Math.cos(a) * v); this.high = true; if (this.batted) { this.earn(4, ['Up it goes', 'And again', 'Higher'][(this.ups = (this.ups || 0) + 1) % 3], this.pos); G.audio.gain(3); } this.batted = false; }
    if (d < 0.75 && p.grounded && !p.host && p.pos.y < this.at.y + 0.8) { const a = p.yaw; p.vel.set(Math.sin(a) * 1.6, 11.4 * Math.sqrt(this.power), Math.cos(a) * 1.6); p.grounded = false; p.flung = p.lunging = true; p.lungeAim = null; G.audio.meow?.(); this.level.later(0.5, () => this.earn(this.flew ? 2 : 6, this.flew ? 'Up again' : 'A cat goes up', p.pos)); this.level.later(0.6, () => { this.flew = true; }); }
  }
  /** The coconut flies, bounces, rolls, and stops. What the sea takes, it brings back through the hole. */
  #roll(dt, p) {
    if (this.state === 'in') { if ((this.wait -= dt) > 0) this.t = Math.max(this.t, 1.6); return; } const P = this.pos, v = this.vel, ph = this.level.physics, was = tmp.copy(P), G = this.game;
    v.y -= 9.8 * dt; P.addScaledVector(v, dt); const g = ph.ground(P.x, P.z, P.y + 0.12).y + NUT, d = flat(P, this.at); if (ph.resolve(P, NUT, 0.2, 0.16)) { v.x *= 0.5; v.z *= 0.5; }
    if (P.y <= g) { P.y = g; if (v.y < -1.2) { const k = Math.min(1, -v.y / 7), near = smooth(26, 2, flat(p.pos, P)); if (near > 0.02) { G.audio.tone({ f: 190, f1: 95, t: 0.10, g: 0.16 * k * near, type: 'triangle' }); G.audio.hiss({ f0: 800, f1: 300, t: 0.05, g: 0.06 * k * near, q: 1 }); } v.y *= -0.42; v.x = v.x * 0.8 + rnd(-0.5, 0.5) * k; v.z = v.z * 0.8 + rnd(-0.5, 0.5) * k; } else v.y = 0; this.high = false; const f = Math.exp(-dt * 0.85), s = Math.hypot(v.x, v.z), slow = Math.max(0, s * f - 0.35 * dt) / (s || 1); v.x *= slow; v.z *= slow; }
    // The rim leans in towards the hole
    const low = P.y < this.at.y + 0.5; if (low && d < 0.66) { v.x += ((this.at.x - P.x) / d) * 3.2 * dt; v.z += ((this.at.z - P.z) / d) * 3.2 * dt; } if (low && d < 0.29 && v.y <= 0 && Math.hypot(v.x, v.z) < 6) { this.#in(0); if (flat(p.pos, P) < 40) { G.audio.tone({ f: 150, f1: 60, t: 0.18, g: 0.14, type: 'triangle' }); G.audio.hiss({ f0: 1400, f1: 500, t: 0.25, g: 0.07, delay: 0.2 }); if (this.batted && this.said < 2) { this.said = 2; G.hud.hint('It is in, so now you wait', 3); } } return; }
    if (outAt(P.x, P.z) > -1.5 || P.y < SEA + 0.25) { G.particles.splash(tmp.copy(P).setY(SEA + 0.1), 10); this.batted = false; this.#in(5); return; } if (d > 45 || (d > 12 && flat(p.pos, P) > 60)) { this.batted = false; this.#in(3); return; }
    // She runs into it, or gets it in the air
    const near = p.pos.distanceTo(P), run = Math.hypot(p.vel.x, p.vel.z); if (this.high && !p.grounded && !p.host && near < 0.62 && P.y > this.at.y + 0.6) { this.high = false; v.set(p.vel.x * 0.6, 1.5, p.vel.z * 0.6); this.earn(5, 'Caught in the air', P); G.audio.gain(3); G.particles.sparkle(P, 8); } else if (!p.host && flat(p.pos, P) < 0.30 && Math.abs(p.pos.y - P.y) < 0.4) { const a = Math.atan2(P.x - p.pos.x, P.z - p.pos.z), k = Math.max(0.5, run * 1.05); v.x = Math.sin(a) * k; v.z = Math.cos(a) * k; if (run > 1) this.batted = true; }
    const l = Math.hypot(P.x - was.x, P.z - was.z); if (l > 1e-5) { this.turn.setFromAxisAngle(tmp.set((P.z - was.z) / l, 0, -(P.x - was.x) / l), l / NUT); this.nut.quaternion.premultiply(this.turn); } else if (this.high) this.nut.rotateX(dt * 5);
  }
  #in(wait) { this.state = 'in'; this.wait = wait; this.nut.visible = false; this.high = false; this.vel.set(0, 0, 0); }
}
