import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { HUE } from '../beach/corn/gate.js';

// What the donkeycorn leaves on the water: a wake like any other, two low waves that run apart and foam between them, only that it has all the colors. The band in the air behind it is in beach/corn/trail.js.
// Foam lies still in the water and the donkeycorn runs on. So its pattern belongs to the place where it was made, and nothing slides along. The colors begin as clean stripes, and then the water stirs them together.

const ACROSS = { fine: [-1.05, -0.93, -0.80, -0.62, -0.40, -0.18, 0, 0.18, 0.40, 0.62, 0.80, 0.93, 1.05], low: [-1.05, -0.88, -0.66, -0.34, 0, 0.34, 0.66, 0.88, 1.05] };
/** How long it is seen, in seconds, and where beside the track the depth is measured, in metres. */
const LIFE = 6, SIDE = [-5.6, -2.8, 0, 2.8, 5.6];
/** How far to the side the two waves have run after `age` seconds. k: how fast it went, 0 to 1. */
const half = (age, k) => 0.16 + k * (1.45 * (1 - Math.exp(-1.9 * age)) + 0.72 * age);

const FOAM = /* glsl */`
  vec2 rnd2(vec2 p){ p = mod(p, 289.); return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))))*4375.85); }
  float cells(vec2 p){ vec2 n = floor(p), f = p - n; float a = 9., b = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + rnd2(n + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
  // First it is thick, then holes open in it, then only a net of lines is left. c: how much of the water is covered
  float foam(vec2 p, float c, vec4 n, vec4 m){ float w = length(fwidth(p)); vec2 q = p + (n.rg - .5)*1.1 + (m.rg - .5)*.22; float t = c*.95 + (n.b - .5)*.55*smoothstep(0., .3, c), a = cells(q*1.7) + (m.g - .5)*.30, thick = smoothstep(t + .05, t - .16 - w, a), fine = smoothstep(.62, .30, m.b + (1. - t)*.35); return mix(clamp(thick*(.45 + .55*fine) + fine*smoothstep(.25, .8, t)*.3, 0., 1.), clamp(c*.75, 0., 1.), smoothstep(.25, 1.1, w))*smoothstep(.015, .08, c); }`;
const PLAIN = /* glsl */`float foam(vec2 p, float c, vec4 n, vec4 m){ float t = m.b*.55 + n.r*.45; return smoothstep(1. - c*.9, 1.08 - c*.55, t + .18)*smoothstep(.015, .08, c); }`;

export class Wash {
  /** `lum`: how bright it is beside what is round it. `waves`: how the water there goes up and down, for the graphics card: { head, uniforms, code }, where `p` is the place and `aQ.z` is 1 on open water. */
  constructor(level, runner, { lum = 1, waves = null, order = 2 } = {}) {
    const low = level.game.settings.quality === 'low', A = (this.across = low ? ACROSS.low : ACROSS.fine), M = A.length, N = (this.n = low ? 64 : 104), g = (this.geo = new THREE.BufferGeometry()), ix = []; this.runner = runner; this.list = []; this.now = null;
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; ix.push(a, a + 1, b, a + 1, b + 1, b); } // seen from above only: a mirror looks up from below
    const put = (name, size) => { const b = new THREE.BufferAttribute(new Float32Array(N * M * size), size).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); return b.array; }; this.P = put('position', 3); this.W = put('aW', 4); this.Q = put('aQ', 3); this.D = put('aD', 2); g.setIndex(ix);
    this.u = { uNoise: shared.uNoise, uTime: shared.uTime, uLum: { value: lum }, ...waves?.uniforms };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, uniforms: this.u,
      // aW: how far across (-1 to 1), half the width in metres, age, how strong. aQ: the place the pattern belongs to, and is it open water. aD: how deep the water is, and what part of its time is over
      vertexShader: `attribute vec4 aW; attribute vec3 aQ; attribute vec2 aD; varying vec4 vW; varying vec2 vQ; varying vec2 vD; varying float vN; uniform float uTime; ${waves?.head || ''}
        void main(){ vW = aW; vQ = aQ.xy; vD = aD; vec3 p = position; ${waves?.code || ''}
          float s = abs(aW.x), age = aW.z; p.y += .02 + aW.w*(.11*exp(-age*.8)*smoothstep(.45, .86, s)*smoothstep(1.06, .90, s)*smoothstep(0., .12, age) + .07*exp(-pow((age - .18)/.16, 2.))*(1. - s));
          vec3 e = cameraPosition - p; vN = e.y/length(e); vec4 m = viewMatrix*vec4(p, 1.), c = projectionMatrix*m, n = projectionMatrix*vec4(m.xyz*(1. - mix(.03, ${low ? '.60' : '.35'}, smoothstep(.0, .4, age))/max(length(m.xyz), 1.)), 1.); gl_Position = vec4(c.xy, n.z/n.w*c.w, c.w); }`, // a little nearer than it is, or the waves cover it
      fragmentShader: `varying vec4 vW; varying vec2 vQ; varying vec2 vD; varying float vN; uniform sampler2D uNoise; uniform float uLum; ${HUE} ${low ? PLAIN : FOAM}
        void main(){
          float s = abs(vW.x), x = s*vW.y, age = vW.z, k = vW.w, wet = smoothstep(.03, .22, vD.x); if (k*wet < .004) discard; vec4 n = texture2D(uNoise, vQ*.23 + .1), m = texture2D(uNoise, vQ*1.1 + .4), o = texture2D(uNoise, vQ*.071); float rag = (n.g - .5)*.9 + (m.r - .5)*.35;
          // The track of the hooves in the middle, and the two waves on their way out
          float wide = .16 + .16*age, mid = smoothstep(wide + .30, wide - .25, x + rag*.6), band = .16 + .17*age, arm = smoothstep(band, band*.10, abs(x - vW.y + band*.85 + rag*.34)), in1 = smoothstep(1.02, .80, s + rag*.14), low = mix(.45, 1., smoothstep(.02, .30, vN)); // from low down the water mirrors the sky, and one sees less of what is in it
          float c = max(mid*(.80*exp(-age*.9) + .20*exp(-age*.2)), arm*(.72*exp(-age*.5) + .16)), f = foam(vQ*1.5, max(c, in1*.20*exp(-age*.3)), n, m);
          // The colors: stripes from side to side, and the older they are, the more the water has stirred them
          float stir = smoothstep(.1, 3.5, age), h = .5 + .47*vW.x + ((n.g - .5)*.50 + (o.r - .5)*.42 + (m.g - .5)*.14)*(.18 + stir*.95); vec3 b = bow(h), dye = b*(.84 + .45*m.b + .25*n.r); float warm = 1. + .45*smoothstep(.42, .05, h);
          float milk = (in1*(.34*exp(-age*.25) + .10)*(.45 + 1.1*smoothstep(.35, .65, n.b*.55 + m.r*.45)) + arm*.26*exp(-age*.3))*low*warm; vec3 lace = mix(vec3(1.05), b*1.14 + .12, .54 + .34*stir);
          float gone = (1. - smoothstep(.45, 1., vD.y))*smoothstep(0., .05, age)*k*wet, a = max(f*.94, milk*(1. - f*.3)); gl_FragColor = vec4(mix(dye, lace, clamp(f/max(a, .001), 0., 1.))*uLum, clamp(a*gone, 0., .96)); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; /* after the water itself */ this.mesh.visible = false; this.mesh.userData.noWall = true; level.scene.add(this.mesh);
  }
  clear() { this.list.length = 0; this.mesh.visible = false; }
  #row(a, k) {
    const R = this.runner, s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = a.pos.x - s * 0.24, z = a.pos.z - c * 0.24, o = { x, z, y: R.water(x, z), s, c, qx: x, qz: z, qs: s, qc: c, age: 0, k, v: clamp(a.v / 26), open: R.open(x, z) ? 1 : 0, deep: null }; R.fix(o); return o;
  }
  /** What it is running over, across: only for the rows that stay. */
  #sound(o) { const H = this.runner.level.heightAt; o.deep = SIDE.map((u) => { const x = o.x + o.c * u, z = o.z - o.s * u, w = this.runner.water(x, z); return w < -90 ? -1 : w - H(x, z); }); }
  update(dt, a) {
    const L = this.list, N = this.n, on = !a.inside && !a.up && a.deep > 0 && a.v > 0.9, k = on ? 0.35 * smooth(0.9, 4, a.v) + 0.65 * smooth(3, 15, a.v) : 0; for (const o of L) o.age += dt; while (L.length && L.at(-1).age > LIFE) L.pop(); if (!on && !L.length) { this.mesh.visible = false; this.was = false; return; }
    if (!on && this.was && L.length) L[0].k = 0; let head = null; if (on) {
      head = this.#row(a, k); const l = L[0], step = Math.max(0.45, (a.v * LIFE) / (N - 12)), far = l && this.was ? Math.hypot(l.qx - head.qx, l.qz - head.qz) : 1e9; if (far > step) { const o = head; this.#sound(o); if (!this.was) o.k = 0; /* where it comes onto the water it begins softly, and nothing joins it to where it left it before */ L.unshift(o); while (L.length > N - 1) L.pop(); } head.deep ||= l.deep;
    } this.was = on; this.mesh.visible = L.length > 1; if (!this.mesh.visible) return;
    const A = this.across, M = A.length, { P, W, Q, D } = this, rows = Math.min(N, L.length + (head ? 1 : 0)); for (const o of L) this.runner.now(o);
    for (let i = 0; i < rows; i++) {
      const o = head ? (i ? L[i - 1] : head) : L[i], w = half(o.age, o.v), t = o.age / LIFE; for (let j = 0; j < M; j++) { const q = i * M + j, u = A[j] * w; P[q * 3] = o.x + o.c * u; P[q * 3 + 1] = o.y; P[q * 3 + 2] = o.z - o.s * u; W[q * 4] = A[j]; W[q * 4 + 1] = w; W[q * 4 + 2] = o.age; W[q * 4 + 3] = o.k; Q[q * 3] = o.qx + o.qc * u; Q[q * 3 + 1] = o.qz - o.qs * u; Q[q * 3 + 2] = o.open; const g = clamp(u / 2.8 + 2, 0, 3.999), e = g | 0; D[q * 2] = o.deep[e] + (o.deep[e + 1] - o.deep[e]) * (g - e); D[q * 2 + 1] = t; }
    }
    this.geo.setDrawRange(0, (rows - 1) * (M - 1) * 6); for (const n in this.geo.attributes) this.geo.attributes[n].needsUpdate = true;
  }
}
