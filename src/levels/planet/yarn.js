import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth } from '../../core/util.js';
import { makeBall, makeGlow } from '../../entities/thread.js';
import { Toy } from '../toy.js';
import { R, apart, heightTo, lean } from './ball.js';

// What the old woman's thread does on a world that one can go around (T, see entities/thread.js). The ball rolls straight ahead, over the horizon and all the way around, and comes back from behind. Then a thread of light lies around the whole world for some minutes, and it is taut like a string:
// where she touches it, it sounds, and the light runs away on both sides, meets on the other side of the world and comes back. The first time, a moment later, there is a second note that she did not play. Where it came from somebody has lain in the moss, and that is there only as long as the thread is.
// Nobody says who it was. No mark, no quest and no word about it anywhere.

const V = THREE.Vector3, ONCE = Math.PI * 2 * R, HALF = ONCE / 2, N = 1400, HIGH = 0.13, STAY = 480, RUN = 240 /* how fast the light runs */, WAVES = 4, GOLD = [1.0, 0.56, 0.13], a = new V(), b = new V(), c = new V(), M = new THREE.Matrix4();
/** The notes that lie along the thread, one after the other, in half tones over the lowest */
const NOTES = [0, 4, 7, 9, 12, 16, 12, 9, 7, 4], LOW = 146.8;
const over = (d) => R + Math.max(0, heightTo(d.x, d.y, d.z)) + HIGH, wrap = (s) => ((s % ONCE) + ONCE) % ONCE;

export class Yarn extends Toy {
  constructor(level) {
    super(level, 'yarn'); this.group = new THREE.Group(); this.group.visible = false; level.globe.add(this.group); this.ball = makeBall(1.1); this.glow = makeGlow(0.9); this.group.add(this.ball, this.glow); this.mode = null; this.d0 = new V(); this.w0 = new V(); this.side = new V(); this.wave = 0; this.rest = 0; this.notes = []; this.#strand(); this.#hollow();
  }
  #strand() {
    const g = (this.geo = new THREE.BufferGeometry()), ix = [], put = (n, k) => { const o = new THREE.BufferAttribute(new Float32Array((N + 1) * 2 * k), k); g.setAttribute(n, o); return o.array; }; put('position', 3); put('along', 3); const at = put('at', 2); for (let i = 0; i <= N; i++) { at[i * 4] = -1; at[i * 4 + 2] = 1; at[i * 4 + 1] = at[i * 4 + 3] = (i / N) * ONCE; if (i) { const q = i * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } } g.setIndex(new THREE.BufferAttribute(new Uint16Array(ix), 1));
    this.u = { uT: { value: 0 }, uA: { value: 1 }, uHead: { value: 0 }, uPluck: { value: new THREE.Vector2(0, 9) }, uWave: { value: Array.from({ length: WAVES }, () => new V(0, -1, 0)) } /* where it was touched, how far the light is, how strong */ };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: this.u,
      vertexShader: `attribute vec3 along; attribute vec2 at; varying vec2 vA; varying float vD; uniform float uT; uniform vec2 uPluck; const float ONCE = ${ONCE.toFixed(4)};
        void main(){ vA = at; float q = abs(at.y - uPluck.x); q = min(q, ONCE - q); vec3 p = position + normalize(position)*sin(uPluck.y*46. - q*1.1)*.10*exp(-uPluck.y*1.1)*exp(-q*.16)*min(1., q*2. + .4); vec4 m = modelViewMatrix*vec4(p, 1.); vec3 d = mat3(modelViewMatrix)*along, s = cross(d, m.xyz); float l = length(s); vD = -m.z; m.xyz += (l > 1e-5 ? s/l : vec3(0.))*at.x*(.024 + .0014*vD); gl_Position = projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vA; varying float vD; uniform float uT, uA, uHead; uniform vec3 uWave[${WAVES}]; const float ONCE = ${ONCE.toFixed(4)};
        void main(){ if (vA.y > uHead) discard; float x = abs(vA.x), core = 1. - smoothstep(.10, .24, x), halo = pow(max(0., 1. - x), 2.4)*.34, run = .5 + .5*sin(vA.y*2.6 - uT*3.), w = 0.; for (int i = 0; i < ${WAVES}; i++) { vec3 o = uWave[i]; if (o.z <= 0.) continue; float q = abs(vA.y - o.x); q = min(q, ONCE - q); w += o.z*exp(-pow((q - o.y)/7., 2.)); }
          float a = uA*smoothstep(.35, 1.2, vD); if (a < .003) discard; gl_FragColor = vec4(vec3(${GOLD.join(', ')})*a*(core*(1.15 + .7*run*run + 5.*w) + halo*(.8 + .5*run + 6.*w)), a*(core*.95 + halo*.3)); }` })); m.frustumCulled = false; m.renderOrder = 6; this.group.add(m);
  }
  /** Where somebody has lain: the moss pressed down, just as long as a cat, and a little fur that is not hers */
  #hollow() {
    const g = new THREE.CircleGeometry(0.5, 40).rotateX(-Math.PI / 2), H = (this.bed = new THREE.Group()), Q = rng(17), P = [], C = [], I = [];
    const dent = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz*2.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vP; uniform float uA; float deep(vec2 p){ p.x += .22*p.y*p.y; float l = length(p*vec2(1.25, 1.)), n = .06*sin(atan(p.y, p.x)*7.) + .03*sin(atan(p.y, p.x)*17.); return smoothstep(.92 + n, .52, l); } void main(){ float d = deep(vP), e = .06; float lit = deep(vP + vec2(e, e)) - deep(vP - vec2(e, e)); gl_FragColor = vec4(mix(vec3(1.), mix(vec3(1.), vec3(.55,.52,.45), d)*(1. + .45*lit), uA), 1.); }' })); dent.renderOrder = 1; H.add(dent); this.dent = dent.material.uniforms.uA;
    // A pinch of hair, cream and a warm grey, held by the moss
    for (let i = 0; i < 90; i++) { const o = Q() * 6.28, r = 0.03 * Math.sqrt(Q()), x = 0.2 + Math.sin(o) * r, z = 0.13 + Math.cos(o) * r, e = Q() * 6.28, l = Q.range(0.018, 0.05), h = Q.range(0.006, 0.03), k = P.length / 3, t = Q() < 0.45 ? [0.80, 0.74, 0.62] : [0.42, 0.36, 0.33], w = 0.0009; for (let j = 0; j < 4; j++) { const u = j / 3, bend = e + u * Q.range(0.4, 1.4), y = 0.006 + h * Math.sin(u * 2.4), X = x + Math.sin(bend) * l * u, Z = z + Math.cos(bend) * l * u; for (const s of [-1, 1]) { P.push(X + Math.cos(bend) * w * s * (1 - u * 0.7), y, Z - Math.sin(bend) * w * s * (1 - u * 0.7)); C.push(...t.map((v) => v * (0.8 + 0.4 * u))); } if (j) { const q = k + j * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); } } }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); f.setIndex(I); f.computeVertexNormals(); this.tuft = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); H.add(this.tuft); H.visible = false; this.level.globe.add(H);
  }
  /** A place on the thread, `s` metres from where she let it go: which way it lies from the middle of the ball */
  at(s, out) { const k = s / R; return out.copy(this.d0).multiplyScalar(Math.cos(k)).addScaledVector(this.w0, Math.sin(k)); }

  /** T. Once more, and it winds itself up again */
  cast() {
    const L = this.level, G = this.game, p = this.cat, A = G.audio, F = L.frame; if (this.mode) { if (this.mode !== 'gone') { this.mode = 'gone'; this.t = 0; A.tone({ f: 620, f1: 410, t: 0.25, g: 0.05, type: 'triangle', wet: 1 }); } return; } if ((p.host && !p.host.chase) || p.swimming) { G.hud.hint('The thread needs open ground to roll on', 3); return; }
    if (!p.host) p.swat(); [0, 7, 12, 19].forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.7, g: 0.045, delay: i * 0.08, wet: 1, type: 'triangle' })); this.d0.copy(L.top).normalize(); F.ballWay(Math.sin(p.yaw), 0, Math.cos(p.yaw), this.w0); this.w0.addScaledVector(this.d0, -this.w0.dot(this.d0)).normalize(); this.side.crossVectors(this.d0, this.w0);
    // The thread lies on the ground, and over the water
    const P = this.geo.attributes.position, W = this.geo.attributes.along; for (let i = 0; i <= N; i++) { const s = (i / N) * ONCE; this.at(s, a); this.at(s + 0.5, b); a.multiplyScalar(over(a)); b.multiplyScalar(over(b)); c.subVectors(b, a).normalize(); for (const j of [i * 2, i * 2 + 1]) { P.setXYZ(j, a.x, a.y, a.z); W.setXYZ(j, c.x, c.y, c.z); } } P.needsUpdate = W.needsUpdate = true;
    this.mode = 'roll'; this.s = 0.5; this.v = 0; this.t = 0; this.life = 0; this.answer = 0; this.met = false; for (const w of this.u.uWave.value) w.set(0, -1, 0); this.notes.length = 0; this.group.visible = this.ball.visible = this.glow.visible = true; this.#place();
  }
  /** On the other side, beside the thread: where the moss is level and dry and nothing stands */
  #place() {
    const T = this.level.things; this.far = HALF; this.bedAt = null; for (let i = 0; i < 500; i++) { const s = HALF + (i % 4 < 2 ? 1 : -1) * i * 0.35, e = (i % 2 ? 1 : -1) * 0.8; this.at(s, a).addScaledVector(this.side, e / R).normalize(); if (heightTo(a.x, a.y, a.z) < 1 || heightTo(a.x, a.y, a.z) > 14 || lean(a, b).dot(a) < 0.985) continue; b.copy(a).multiplyScalar(R + heightTo(a.x, a.y, a.z)); if (T.near(b)?.some((o) => o.p.distanceTo(b) < o.r + 0.9)) continue; this.far = s; this.bedAt = a.clone(); break; }
    const H = this.bed; H.visible = false; if (!this.bedAt) return; lean(this.bedAt, b); this.at(this.far + 1, c).sub(this.at(this.far, a)); c.addScaledVector(b, -c.dot(b)).normalize(); a.crossVectors(b, c); H.position.copy(this.bedAt).multiplyScalar(R + heightTo(this.bedAt.x, this.bedAt.y, this.bedAt.z) + 0.012); H.quaternion.setFromRotationMatrix(M.makeBasis(a, b, c)); this.tuft.visible = !this.game.pockets.has('tuft');
  }
  /** How far along the thread she is, and how far beside it */
  #near(d = this.level.top) { return { s: wrap(R * Math.atan2(d.dot(this.w0), d.dot(this.d0))), e: R * Math.asin(clamp(d.dot(this.side), -1, 1)) }; }
  target(p) {
    if (this.mode !== 'round' || p.host || !p.grounded || this.rest > 0) return null; const F = this.level.frame; if (this.bed.visible && this.bedAt && apart(this.level.top, this.bedAt) < 1.5) return { pos: F.here(this.bed.position, new V()), label: 'Lie down', range: 1.6, weight: 1.4, act: () => this.#lie(p) };
    const { s, e } = this.#near(); if (Math.abs(e) > 1.1) return null; this.at(s, a); return { pos: F.here(a.multiplyScalar(over(a)), new V()), label: 'Touch the thread', range: 1.3, act: () => { p.swat(); this.rest = 1.1; this.pluck(s); } };
  }
  #tone(s, g = 1, low = 1, delay = 0) { const A = this.game.audio, f = LOW * low * 2 ** (NOTES[Math.floor((s / ONCE) * 40) % NOTES.length] / 12); for (const [k, v, t] of [[1, 0.14, 3.6], [2, 0.06, 2.4], [3, 0.028, 1.5], [5, 0.012, 0.8]]) A.tone({ f: f * k * (k > 1 ? 1.001 : 1), t: t * (0.7 + 0.3 * g), g: v * g, type: k < 3 ? 'triangle' : 'sine', wet: 1, a: 0.008, delay }); }
  pluck(s, mine = true) { const w = this.u.uWave.value[this.wave++ % WAVES]; w.set(s, 0, 1); if (!mine) return; this.u.uPluck.value.set(s, 0); this.#tone(s); if (this.answer === 0 && this.bedAt) { this.answer = 1; this.notes.push({ t: ONCE / RUN + 3, s: this.far }); } }

  update(dt) {
    this.rest -= dt; if (!this.mode) return; const L = this.level, G = this.game, U = this.u, t = (this.t += dt); U.uT.value += dt; U.uPluck.value.y += dt;
    if (this.mode === 'roll') { // slowly at first, so that she sees where it goes, and again when it comes back
      const left = ONCE - this.s; this.v = damp(this.v, Math.min(3 + this.s * 0.5, 29, 3.4 + left * 0.42), 3, dt); const s = Math.min(this.v * dt, left - 0.45); this.s += Math.max(0, s); U.uHead.value = this.s; this.at(this.s, a); const y = over(a) + 0.03; c.subVectors(this.at(this.s + 0.1, b), a).normalize(); this.ball.rotateOnWorldAxis(b.crossVectors(a, c).normalize(), (s / 0.11) / 1.6); this.ball.position.copy(a).multiplyScalar(y + Math.sin(U.uT.value * 3.1) * 0.02); this.ball.scale.setScalar(0.11 * smooth(0, 0.35, t)); this.glow.position.copy(this.ball.position); this.glow.scale.setScalar(0.62 + 0.05 * Math.sin(U.uT.value * 4.3)); this.#sparks();
      if (left < 0.5) { this.mode = 'round'; U.uHead.value = ONCE + 1; this.life = 0; this.ball.visible = this.glow.visible = false; this.bed.visible = !!this.bedAt; L.frame.here(this.ball.position, a); G.particles.sparkle(a, 34, [2.6, 1.6, 0.5], 0.8); [0, 4, 7, 12, 16, 19].forEach((k, i) => G.audio.tone({ f: 392 * 2 ** (k / 12), t: 1.2, g: 0.045, delay: i * 0.09, wet: 1, type: 'triangle' })); this.pluck(0, false); }
    } else if (this.mode === 'round') { this.life += dt; if (this.life > STAY && this.cat.host !== this) { this.mode = 'gone'; this.t = 0; } if (this.bedAt && apart(L.top, this.bedAt) < 14 && Math.random() < dt * 5) { L.frame.here(a.copy(this.bed.position), b); const r = () => Math.random() - 0.5; G.particles.emit({ x: b.x + r() * 0.5, y: b.y + 0.04, z: b.z + r() * 0.5, vx: r() * 0.05, vy: 0.10 + Math.random() * 0.08, vz: r() * 0.05, life: 2.2, size: 0.07, grow: 0.08, r: 0.9, gr: 0.9, b: 0.95, a: 0.05 }); } }
    U.uA.value = this.mode === 'gone' ? 1 - smooth(0, 1.6, t) : 1; this.dent.value = this.mode === 'round' ? smooth(0, 4, this.life) : this.mode === 'gone' ? U.uA.value : 0; if (this.mode === 'gone') { this.ball.scale.multiplyScalar(Math.exp(-6 * dt)); this.glow.scale.multiplyScalar(Math.exp(-6 * dt)); if (t > 1.7) { this.mode = null; this.group.visible = this.bed.visible = false; } }
    // The light runs around, and where she stands it can be heard passing, twice: once from each side
    const me = this.#near(); for (const w of U.uWave.value) if (w.z > 0) { const was = w.y, q = Math.abs(me.s - w.x), d = Math.min(q, ONCE - q); w.y += (w.back ? -1 : 1) * (36 + (RUN - 36) * smooth(0, 110, w.y)) * dt; /* slower close by, where she can see it */ if (w.y > HALF) { w.y = ONCE - w.y; w.back = true; } w.z = Math.max(0, w.back ? 0.75 * smooth(0, 60, w.y) + 0.001 : 1); if (Math.abs(me.e) < 9 && (was - d) * (w.y - d) < 0 && d > 6) this.#tone(me.s, 0.45, w.other ? 0.75 : 1); if (w.back && w.y <= 1) { if (Math.abs(me.e) < 9 && d <= 6) { this.#tone(w.x, 0.4); U.uPluck.value.set(w.x, 0.6); } w.z = 0; w.back = w.other = false; } }
    for (const n of this.notes) if ((n.t -= dt) < 0) { n.done = true; this.pluck(n.s, false); this.u.uWave.value[(this.wave - 1) % WAVES].other = true; } this.notes = this.notes.filter((n) => !n.done);
  }
  #sparks() { if ((this.spark = (this.spark || 0) - 1 / 60) > 0) return; this.spark = 0.09; const p = this.level.frame.here(this.ball.position, b), r = () => Math.random() - 0.5; if (p.distanceTo(this.cat.pos) < 60) this.game.particles.emit({ x: p.x + r() * 0.16, y: p.y + r() * 0.16, z: p.z + r() * 0.16, vx: r() * 0.3, vy: 0.15 + Math.random() * 0.25, vz: r() * 0.3, life: 0.5 + Math.random() * 0.5, size: 0.022, r: 2.4, gr: 1.5, b: 0.5, a: 0.9 }); }

  // ---- Lying where somebody has lain ----
  #lie(p) { const F = this.level.frame; this.lt = 0; this.from = F.ball(p.pos.x, p.pos.y, p.pos.z, new V()); p.attach(this); this.paid = false; }
  exit = 'Get up';
  control(dt, p, input, mv) {
    const F = this.level.frame, G = this.game, t = (this.lt += dt), k = smooth(0, 0.5, t); a.lerpVectors(this.from, this.bed.position, k); F.here(a, p.pos); p.vel.set(0, 0, 0); p.speed = p.hostSpeed = 0; F.hereWay(c.set(0, 0, 1).applyQuaternion(this.bed.quaternion), b); p.yaw = dampAngle(p.yaw, Math.atan2(b.x, b.z), 5, dt); p.pose = t < 0.5 ? 'walk' : t < 0.9 ? 'stand' : t < 3 ? 'loaf' : 'sleep'; p.model.purr = damp(p.model.purr || 0, t > 1.6 ? 1 : 0, 1.6, dt); if (t > 1.6) p.happy = 1;
    if (t > 2.6 && !this.paid) { this.paid = true; if (!G.pockets.has('tuft')) { G.treat(8, 'Just her size', p.pos); this.tuft.visible = false; G.keep('tuft'); } /* and once more from the other side, which is where she has come from */ this.notes.push({ t: 2.2, s: 0 }); } return !(t > 0.6 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')));
  }
  released(p) { p.model.purr = 0; this.rest = 0.9; }
}
