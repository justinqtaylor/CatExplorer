import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { R, apart, at, heightTo, lean } from './ball.js';

// What the old woman's thread needs to know on a world that turns under her (T, see entities/thread.js): how far it is along the ground, and which way around is the shorter one.
// And the two secrets that it leads to when she is near: the way into the mountain, and a place where somebody has lain in the moss. Nobody says who that was. No mark, no quest and no word about it anywhere.

const V = THREE.Vector3, a = new V(), b = new V(), c = new V(), M = new THREE.Matrix4(), NEAR = 45;

/** The thread's idea of the ground. B is always a place on the ball, from its middle */
export class Round {
  constructor(level) { this.level = level; this.f = level.frame; }
  /** Why it can't be cast here, if it can't */
  no() { return this.level.cavern.k ? 'There isn\u2019t enough room for the thread in here' : null; }
  ball(x, y, z) { return this.f.ball(x, y, z, new V()); }
  here(B, out) { this.f.here(a.copy(B), b); out.x = b.x; out.y = b.y; out.z = b.z; return out; }
  /** Where something is, without what the compass does with a place behind the curve */
  mark(get) { const C = this.level.compass; C.plain = true; let m; try { m = get(); } finally { C.plain = false; } return m ? { x: m.x, y: m.y, z: m.z, label: m.label, B: this.ball(m.x, m.y, m.z) } : null; }
  /** Along the ground */
  far(B, x, z) { const f = this.f, X = x - f.x, Z = z - f.z; f.ball(x, Math.sqrt(Math.max(1, R * R - X * X - Z * Z)) - R, z, a); return a.angleTo(B) * R; }
  /** Where the ball has to head for: the place itself, or if that is far away a point in the direction in which she gets there soonest */
  aim(B, out) { const f = this.f, L = this.level, s = this.far(B, f.x, f.z); this.here(B, out); if (s < NEAR) return out; const x = out.x - f.x, z = out.z - f.z, h = Math.hypot(x, z); if (h > 1 || !this.way) this.way = [x / (h || 1), z / (h || 1)]; out.x = f.x + this.way[0] * NEAR; out.z = f.z + this.way[1] * NEAR; out.y = L.heightAt(out.x, out.z); return out; }
  /** How high the water is there, seen from here */
  sea(x, z) { const f = this.f, s = (x - f.x) ** 2 + (z - f.z) ** 2; return Math.sqrt(Math.max(1, R * R - s)) - R; }
  wet(x, z) { return this.level.heightAt(x, z) < this.sea(x, z) - 0.12; }
}

/** What only the thread knows */
export function hidden(level) {
  const G = level.game, bed = level.toys.find((t) => t.id === 'hollow'), B = new V(), here = (d) => level.frame.here(B.copy(d).setLength(R + heightTo(d.x, d.y, d.z) + 0.2), new V());
  return [{ id: 'mountain', far: 160, stop: 7, when: () => !G.noted('caverns'), at: () => level.frame.here(level.cavern.out, new V()) }, ...(bed?.at ? [{ id: 'hollow', far: 130, stop: 5, when: () => !G.pockets.has('tuft'), at: () => here(bed.at) }] : [])];
}

/** Where somebody has lain: the moss pressed down, just as long as a cat, and a little fur that is not hers */
export class Hollow extends Toy {
  constructor(level) { super(level, 'hollow'); this.rest = 0; this.#make(); this.#place(); }
  #make() {
    const g = new THREE.CircleGeometry(0.5, 40).rotateX(-Math.PI / 2), H = (this.bed = new THREE.Group()), Q = rng(17), P = [], C = [], I = [];
    const dent = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz*2.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vP; uniform float uA; float deep(vec2 p){ p.x += .22*p.y*p.y; float l = length(p*vec2(1.25, 1.)), n = .06*sin(atan(p.y, p.x)*7.) + .03*sin(atan(p.y, p.x)*17.); return smoothstep(.92 + n, .52, l); } void main(){ float d = deep(vP), e = .06; float lit = deep(vP + vec2(e, e)) - deep(vP - vec2(e, e)); gl_FragColor = vec4(mix(vec3(1.), mix(vec3(1.), vec3(.55,.52,.45), d)*(1. + .45*lit), uA), 1.); }' })); dent.renderOrder = 1; H.add(dent); this.dent = dent.material.uniforms.uA;
    // A pinch of hair, cream and a warm grey, held by the moss
    for (let i = 0; i < 90; i++) { const o = Q() * 6.28, r = 0.03 * Math.sqrt(Q()), x = 0.2 + Math.sin(o) * r, z = 0.13 + Math.cos(o) * r, e = Q() * 6.28, l = Q.range(0.018, 0.05), h = Q.range(0.006, 0.03), k = P.length / 3, t = Q() < 0.45 ? [0.80, 0.74, 0.62] : [0.42, 0.36, 0.33], w = 0.0009; for (let j = 0; j < 4; j++) { const u = j / 3, bend = e + u * Q.range(0.4, 1.4), y = 0.006 + h * Math.sin(u * 2.4), X = x + Math.sin(bend) * l * u, Z = z + Math.cos(bend) * l * u; for (const s of [-1, 1]) { P.push(X + Math.cos(bend) * w * s * (1 - u * 0.7), y, Z - Math.sin(bend) * w * s * (1 - u * 0.7)); C.push(...t.map((v) => v * (0.8 + 0.4 * u))); } if (j) { const q = k + j * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); } } }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); f.setIndex(I); f.computeVertexNormals(); this.tuft = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); H.add(this.tuft); H.visible = false; this.level.globe.add(H);
  }
  /** On the side where it's always early in the morning: where the moss is level and dry and nothing stands */
  #place() {
    const T = this.level.things; for (let i = 0; i < 900; i++) { const m = 1.1 * Math.sqrt(i), d = at(-262 + Math.cos(i * 2.4) * m, -34 + Math.sin(i * 2.4) * m), h = heightTo(d.x, d.y, d.z); if (h < 1 || h > 14 || lean(d, b).dot(d) < 0.985) continue; c.copy(d).multiplyScalar(R + h); if (T.near(c)?.some((o) => o.p.distanceTo(c) < o.r + 0.9)) continue; this.at = d; break; }
    const H = this.bed, d = this.at; if (!d) return; lean(d, b); c.set(0, 0, 1).addScaledVector(b, -b.z).normalize(); a.crossVectors(b, c); H.position.copy(d).multiplyScalar(R + heightTo(d.x, d.y, d.z) + 0.012); H.quaternion.setFromRotationMatrix(M.makeBasis(a, b, c)); this.tuft.visible = !this.game.pockets.has('tuft'); this.dent.value = 1;
  }
  target(p) { return this.at && !p.host && p.grounded && this.rest <= 0 && apart(this.level.top, this.at) < 1.5 ? { pos: this.level.frame.here(this.bed.position, new V()), label: 'Lie down', range: 1.6, weight: 1.4, act: () => this.#lie(p) } : null; }
  markers() { return []; }
  update(dt) { this.rest -= dt; if (this.at) this.bed.visible = apart(this.level.top, this.at) < 60; }
  /** A note from far away, and nobody has played it */
  #tone() { const A = this.game.audio; for (const [k, v, t] of [[1, 0.07, 3.6], [2, 0.03, 2.4], [3, 0.014, 1.5]]) A.tone({ f: 110.1 * k * (k > 1 ? 1.001 : 1), t, g: v, type: k < 3 ? 'triangle' : 'sine', wet: 1, a: 0.008 }); }

  // ---- Lying where somebody has lain ----
  #lie(p) { const F = this.level.frame; this.lt = 0; this.from = F.ball(p.pos.x, p.pos.y, p.pos.z, new V()); p.attach(this); this.paid = false; }
  exit = 'Get up';
  control(dt, p, input, mv) {
    const F = this.level.frame, G = this.game, t = (this.lt += dt), k = smooth(0, 0.5, t); a.lerpVectors(this.from, this.bed.position, k); F.here(a, p.pos); p.vel.set(0, 0, 0); p.speed = p.hostSpeed = 0; F.hereWay(c.set(0, 0, 1).applyQuaternion(this.bed.quaternion), b); p.yaw = dampAngle(p.yaw, Math.atan2(b.x, b.z), 5, dt); p.pose = t < 0.5 ? 'walk' : t < 0.9 ? 'stand' : t < 3 ? 'loaf' : 'sleep'; p.model.purr = damp(p.model.purr || 0, t > 1.6 ? 1 : 0, 1.6, dt); if (t > 1.6) p.happy = 1;
    if (t > 2.6 && !this.paid) { this.paid = true; if (!G.pockets.has('tuft')) { G.treat(8, 'Just her size', p.pos); this.tuft.visible = false; G.keep('tuft'); } this.after = 2.2; } if (this.after > 0 && (this.after -= dt) <= 0) this.#tone(); return !(t > 0.6 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')));
  }
  released(p) { p.model.purr = 0; this.rest = 0.9; }
}
