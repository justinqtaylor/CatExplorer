import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../../../core/util.js';
import { shared } from '../../../world/materials.js';
import { SEA } from '../layout.js';
import { Motor } from '../plane.js';

// The dive boat under way: out from the dock round the end of the breakwater to the reef off the town, and back again. It draws its wake behind it.

const V = THREE.Vector3, TOP = 9.5, HARBOR = 4.2, v = new V(), at = new V();
const line = (l) => { const c = new THREE.CatmullRomCurve3(l.map(([x, z]) => new V(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 400; c.long = c.getLength(); return c; };
/** The way out begins where the boat lies (see DiveBoat.moor). The way back ends in open water in front of the dock: there the picture goes dark, and it lies in its place again. */
export const OUT = line([[-52.91, -48.7], [-52.91, -64], [-52.2, -86], [-45, -120], [-25, -153], [11, -180], [54, -197], [92, -203]]), BACK = line([[92, -203], [110, -203], [123, -193], [119, -175], [96, -161], [56, -148], [14, -131], [-20, -113], [-42, -96]]);

export class Ride {
  constructor(level, boat) { this.level = level; this.game = level.game; this.boat = boat; this.v = 0; this.s = 0; this.way = null; this.turn = 0; this.wake = new Wake(level); this.motor = new Motor(this.game, { fire: 72, cyl: 6, body: 58, knock: 0.22 }); }
  start(way) { this.way = way; this.s = 0; this.v = 0; this.wake.clear(); }
  /** How far along it is, 0 to 1. */
  get far() { return this.way ? this.s / this.way.long : 1; }
  /** One step on. True as long as it is under way. */
  step(dt) {
    const B = this.boat, W = this.way; if (!W) return false; const left = W.long - this.s, top = Math.min(W === OUT && this.s < 24 ? HARBOR : TOP, Math.sqrt(2 * 1.5 * Math.max(0, left)) + 0.12); this.v += clamp(top - this.v, -1.9 * dt, 1.5 * dt); this.s = Math.min(W.long, this.s + this.v * dt); const u = this.s / W.long;
    W.getPointAt(u, at); W.getTangentAt(Math.min(1, u + 2 / W.long), v); const want = wrapAngle(Math.atan2(v.x, v.z) - B.yaw), d = want * (1 - Math.exp(-2.2 * dt)); this.turn = damp(this.turn, d / Math.max(dt, 1e-3), 4, dt); B.place(at.x, at.z, B.yaw + d);
    const k = this.v / TOP, t = this.level.time; B.trim = -0.034 * smooth(0.25, 0.8, k) + 0.013 * k * Math.sin(t * 1.9) + 0.006 * k * Math.sin(t * 3.1); B.heel = clamp(-this.turn * k * 0.32, -0.09, 0.09) + 0.008 * k * Math.sin(t * 1.4); this.#spray(dt, k); if (left > 0.3) return true; this.halt(); return false;
  }
  halt() { this.way = null; this.v = 0; this.turn = 0; this.boat.trim = this.boat.heel = 0; }
  /** Water thrown aside at the bow. */
  #spray(dt, k) { if (k < 0.3) return; const B = this.boat, P = this.game.particles, r = () => Math.random() - 0.5, c = Math.cos(B.yaw), s = Math.sin(B.yaw); this.n = (this.n || 0) + dt * 46 * k; for (; this.n > 1; this.n--) { const e = Math.random() < 0.5 ? 1 : -1, z = lerp(2.2, 4.6, Math.random()), x = e * lerp(1.75, 0.75, smooth(2, 5, z)), out = 1.5 + Math.random() * 1.6; B.world(v.set(x, 0.06, z), v); P.emit({ x: v.x, y: v.y, z: v.z, vx: e * c * out * k + s * this.v * 0.45 + r(), vy: (0.7 + Math.random() * 1.5) * k, vz: -e * s * out * k + c * this.v * 0.45 + r(), g: -8, drag: 0.8, life: 0.4 + Math.random() * 0.5, size: 0.05 + Math.random() * 0.13, grow: 0.25, r: 0.9, gr: 0.96, b: 0.98, a: 0.55 }); } }
  /** on: the engine is running */
  update(dt, on) {
    const B = this.boat, G = this.game, d = Math.max(3, Math.hypot(G.camera.position.x - B.x, G.camera.position.z - B.z)), k = this.v / TOP; this.rev = damp(this.rev ?? 0.3, 0.30 + 0.62 * k, 1.6, dt); this.motor.set(dt, this.rev, on ? (0.055 + 0.06 * k) * smooth(90, 8, d) : 0, 260 + 420 * k, 0); this.wake.update(dt, B, this.v);
    if (k > 0.15 && (this.h = (this.h || 0) - dt) < 0) { this.h = 0.11; G.audio.hiss({ f0: 700 + Math.random() * 500, f1: 420, t: 0.3, g: 0.028 * k * (0.7 + Math.random() * 0.6), q: 0.5 }); }
  }
  stop() { this.halt(); this.wake.clear(); this.motor.stop(); }
}

/** What the boat leaves behind: white water from the screw, and a thin line of foam running out to each side. */
const N = 56, ACROSS = [-1, -0.8, -0.55, -0.25, 0, 0.25, 0.55, 0.8, 1], STEP = 1.5, LAST = 11;
class Wake {
  constructor(level) {
    this.level = level; this.list = []; const M = ACROSS.length, g = (this.geo = new THREE.BufferGeometry()), ix = []; this.P = new Float32Array(N * M * 3); this.A = new Float32Array(N * M * 4); for (let i = 0; i < N - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aW', new THREE.BufferAttribute(this.A, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, uniforms: { uNoise: shared.uNoise, uTime: shared.uTime }, vertexShader: 'attribute vec4 aW; varying vec4 vA; varying vec2 vP; void main(){ vA = aW; vP = position.xz; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }',
      // aW: how far to the side in meters, half the width, age, how strong
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec4 vA; varying vec2 vP; void main(){ float x = abs(vA.x), w = vA.y, age = vA.z, k = vA.w; vec4 a = texture2D(uNoise, vP*.23), b = texture2D(uNoise, vP*.83 + .3), c = texture2D(uNoise, vP*2.6 + uTime*.03); float lace = a.g*.45 + b.r*.35 + c.g*.30;
        float mid = smoothstep(1.75 + age*.10, .5, x + (b.g - .5)*.9)*exp(-age*.33), arm = smoothstep(w - .55 - age*.10, w - .16, x)*smoothstep(w, w - .10, x)*exp(-age*.24)*.75; float f = smoothstep(.98 - mid*.75, 1.10 - mid*.50, lace + mid*.42) + smoothstep(.80 - arm*.4, .95 - arm*.3, lace + arm*.35)*arm; float al = clamp(f, 0., 1.)*k*(1. - smoothstep(${LAST - 4}., ${LAST}., age)); gl_FragColor = vec4(vec3(.93, .96, .95)*(.80 + c.r*.28), al*.9); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false; this.mesh.userData.noWall = true; level.scene.add(this.mesh);
  }
  clear() { this.list.length = 0; this.mesh.visible = false; }
  update(dt, B, speed) {
    const L = this.list; for (const o of L) o.age += dt; while (L.length && L.at(-1).age > LAST) L.pop(); const s = Math.sin(B.yaw), c = Math.cos(B.yaw), x = B.x - s * 5.5, z = B.z - c * 5.5; if (speed > 0.5 && (!L.length || Math.hypot(L[0].x - x, L[0].z - z) > STEP)) { L.unshift({ x, z, s, c, age: 0, k: smooth(0.6, 6, speed) }); if (L.length > N - 1) L.pop(); }
    this.mesh.visible = L.length > 1; if (!this.mesh.visible) return; const M = ACROSS.length, T = this.level.tide; for (let i = 0; i < N; i++) { const o = i ? L[Math.min(i - 1, L.length - 1)] : speed > 0.5 ? { x, z, s, c, age: 0, k: smooth(0.6, 6, speed) } : L[0], w = 1.55 + 1.25 * o.age ** 0.85, y = SEA + T.surf(o.x, o.z, -4) + 0.035; for (let j = 0; j < M; j++) { const u = ACROSS[j] * w, q = (i * M + j); this.P[q * 3] = o.x + o.c * u; this.P[q * 3 + 1] = y; this.P[q * 3 + 2] = o.z - o.s * u; this.A[q * 4] = u; this.A[q * 4 + 1] = w; this.A[q * 4 + 2] = o.age; this.A[q * 4 + 3] = o.k; } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.aW.needsUpdate = true;
  }
}
