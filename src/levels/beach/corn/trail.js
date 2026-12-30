import * as THREE from 'three';
import { smooth } from '../../../core/util.js';
import { HUE } from './gate.js';

// What it leaves behind when it is really fast: a flat, very faint band of colored light that is gone again in a second.

const N = 44, STEP = 0.55;
export class Trail {
  constructor(parent, lum) {
    this.list = []; this.t = 0; this.from = 27; this.full = 52; /* how fast it has to be for it, and for all of it, in metres a second */ this.most = 0.15; this.life = 0.95; this.soft = 0; /* so many seconds behind it before all of it is there */ this.round = 0; /* on a ball: what is so many metres behind lies lower by this times the square of them */ const g = (this.geo = new THREE.BufferGeometry()), ix = []; this.p = new Float32Array(N * 6); this.k = new Float32Array(N * 4); for (let i = 1; i < N; i++) { const q = i * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('at', new THREE.BufferAttribute(this.k, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: (this.u = { uLum: { value: lum }, uOver: { value: 0.35 } }), vertexShader: 'attribute vec2 at; varying vec2 vA; varying float vD; void main(){ vA = at; vec4 m = modelViewMatrix*vec4(position, 1.); vD = -m.z; gl_Position = projectionMatrix*m; }',
      fragmentShader: `varying vec2 vA; varying float vD; uniform float uLum, uOver; ${HUE} void main(){ float s = vA.x*.5 + .5, a = vA.y*pow(max(0., 1. - vA.x*vA.x), .7)*smoothstep(.8, 3.5, vD); if (a < .002) discard; gl_FragColor = vec4(bow(s)*a*uLum, a*uOver); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; parent.add(this.mesh); this.mesh.visible = false;
  }
  /** Everything a bit further over there: for the white, where the ground goes along. */
  shift(d) { for (const q of this.list) { q.x += d.x; q.z += d.z; } }
  clear() { this.list.length = 0; this.mesh.visible = false; }
  /** x, y, z: its back end. yaw: which way it runs. v: how fast. */
  update(dt, x, y, z, yaw, v) {
    this.t += dt; const L = this.list, on = smooth(this.from, this.full, v) * this.most; while (L.length && this.t - L[L.length - 1].t > this.life) L.pop(); const l = L[0]; if (on > 0.002 && (!l || Math.hypot(x - l.x, z - l.z) > STEP * Math.max(1, (v * this.life) / (N - 4) / STEP))) { L.unshift({ x, y, z, s: Math.sin(yaw), c: Math.cos(yaw), t: this.t, on }); if (L.length > N - 1) L.pop(); }
    if (L.length < 2) { this.mesh.visible = false; return; } this.mesh.visible = true; const P = this.p, K = this.k, put = (i, q, age) => { const w = 0.30 + age * 0.42, up = age * 0.14 - this.round * ((q.x - x) ** 2 + (q.z - z) ** 2), a = q.on * (1 - age) ** 1.6 * (this.soft ? smooth(0, this.soft, age * this.life) : 1); for (const m of [0, 1]) { const o = m ? 1 : -1, n = i * 6 + m * 3; P[n] = q.x + q.c * w * o; P[n + 1] = q.y + up; P[n + 2] = q.z - q.s * w * o; K[i * 4 + m * 2] = o; K[i * 4 + m * 2 + 1] = a; } };
    put(0, { x, y, z, s: Math.sin(yaw), c: Math.cos(yaw), on: Math.max(on, 0) }, 0); for (let i = 1; i < N; i++) { const q = L[Math.min(i - 1, L.length - 1)]; put(i, q, i > L.length ? 1 : Math.min(1, (this.t - q.t) / this.life)); } for (const n of ['position', 'at']) this.geo.attributes[n].needsUpdate = true;
  }
}
