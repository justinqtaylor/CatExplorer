import * as THREE from 'three';
import { damp, smooth } from '../../core/util.js';
import { apart } from './ball.js';
import { COLD as FROST } from './forms.js';
import { hour, regions } from './hours.js';

// What is in the air, region by region: pollen that rises over the hills, dust and bits of straw on the dry plain, cotton that comes down over the wet land, fog between the spires, small lights at night, and ice needles where it's coldest. All of it is one drawing: a box around the eye, and what leaves it on one side comes back in on the other.

const V = THREE.Vector3, BOX = [20, 8, 20], o = {}, ways = [[1.5, 0.05, 0.5], [0.16, 0.10, 0.08], [0.18, 0.02, 0.10], [0.30, -0.22, 0.18], [0.05, 0.06, 0.04], [0.08, -0.10, 0.05]];
/** The coldest spot, where the sun and the big neighbor are both farthest away. */
export const COLD = new V(...FROST.d);

export class Drift {
  constructor(level, n = 1100) {
    this.level = level; const p = new Float32Array(n * 3), q = new Float32Array(n * 4), k = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }; for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) p[i * 3 + c] = k(i, c); for (let c = 0; c < 4; c++) q[i * 4 + c] = k(i, c + 5); }
    const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(q, 4)); this.n = n; const u = (this.u = { uT: { value: 0 }, uAt: { value: new V() }, uH: { value: 900 }, uDay: { value: 1 }, uWarm: { value: new THREE.Color() }, uGo: { value: ways.map(() => new V()) }, uK: { value: new Float32Array(6) }, uAll: { value: 1 } });
    /* kinds: 0 noon, 1 morning, 2 first light, 3 evening, 4 night, 5 the cold */
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: u, vertexShader: `attribute vec4 aQ; uniform float uT, uH, uDay, uK[6], uAll; uniform vec3 uAt, uGo[6], uWarm; varying vec4 vC; varying vec3 vS;
      void main(){ float pick = aQ.x, sum = 0.; int kind = -1; for (int i = 0; i < 6; i++) { sum += uK[i]; if (kind < 0 && pick < sum) kind = i; } if (kind < 0 || uAll < .01) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
        vec3 box = vec3(${BOX.map((v) => v.toFixed(1)).join()}), go = uGo[kind], w = vec3(sin(uT*(.4 + aQ.y) + aQ.z*20.), cos(uT*(.3 + aQ.z*.7) + aQ.y*20.), sin(uT*(.35 + aQ.w) + aQ.x*30.))*(kind == 0 ? .25 : .45), p = mod(position*box + go*(.6 + .8*aQ.y) + w - uAt, box) - box*.5; if (kind == 2) p.y = p.y*.35 - .6; vec4 v = viewMatrix*vec4(uAt + p, 1.); float d = -v.z, edge = smoothstep(.5, .34, length(p.xz)/box.x), size, a; vec3 c; float light = mix(.10, 1., uDay);
        if (kind == 0) { bool straw = aQ.z > .8; size = straw ? .050 : .014 + .016*aQ.y; a = straw ? .85 : .42; c = (straw ? vec3(.78,.60,.32) : vec3(.86,.72,.54))*light; vS = vec3(straw ? 1. : 0., aQ.y*6.28 + uT*(aQ.w - .5)*5., 0.); }
        else if (kind == 1) { size = .016 + .020*aQ.y; a = .75; c = vec3(1., .93, .62)*light; vS = vec3(0.); }
        else if (kind == 2) { size = 3.0 + 3.4*aQ.y; a = .060*smoothstep(1.5, 6., d); c = mix(vec3(.62,.60,.66), uWarm, .45)*light; vS = vec3(2., aQ.z*6.28, 0.); }
        else if (kind == 3) { size = .034 + .040*aQ.y; a = .9; c = vec3(.94,.90,.86)*light; vS = vec3(3., aQ.z*6.28 + uT*.3*(aQ.w - .5), 0.); }
        else if (kind == 4) { float b = pow(max(0., sin(uT*(.5 + aQ.y*.6) + aQ.z*40.)), 3.); size = .030 + .026*b; a = b; c = mix(vec3(.20,.62,.52), vec3(.42,.52,.85), aQ.w)*.55; vS = vec3(0.); }
        else { float b = pow(max(0., sin(uT*(2. + aQ.y*3.) + aQ.z*60.)), 10.); size = .014 + .024*b; a = .16 + b*.84; c = vec3(.72,.84,1.)*(.16 + b*.75); vS = vec3(b > .3 ? 4. : 0., 0., 0.); }
        vC = vec4(c, a*edge*uAll*(kind == 2 ? 1. : smoothstep(.25, .8, d))); gl_Position = projectionMatrix*v; float px = size*uH/max(d, .2); if (px < 1.6) { vC.a *= px/1.6; px = 1.6; } gl_PointSize = px; }`,
      fragmentShader: `varying vec4 vC; varying vec3 vS; void main(){ vec2 q = gl_PointCoord*2. - 1.; float c = cos(vS.y), s = sin(vS.y), l = dot(q, q), a; q = vec2(q.x*c - q.y*s, q.x*s + q.y*c); if (vS.x < .5) a = smoothstep(1., .2, l); else if (vS.x < 1.5) a = step(abs(q.y + q.x*q.x*.25), .10)*step(abs(q.x), .95); else if (vS.x < 2.5) a = pow(max(0., 1. - l), 2.); else if (vS.x < 3.5) { float w = atan(q.y, q.x); a = smoothstep(1., .0, sqrt(l))*(.45 + .55*pow(abs(sin(w*4.5)), .6)) + smoothstep(.12, .0, l)*.6; } else a = max(0., .10/(abs(q.x*q.y)*20. + .10)*(1. - sqrt(l))); a *= vC.a; if (a < .006) discard; gl_FragColor = vec4(vC.rgb, min(a, 1.)); }` });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5; level.scene.add(this.points);
  }
  update(dt, camera, height, low) {
    const L = this.level, u = this.u, top = L.top, k = u.uK.value, e = regions(hour(top), o), cold = smooth(62, 34, apart(top, COLD)); const want = [e.noon * 0.42, e.morning * 0.42, e.dawn * 0.13, e.evening * 0.26, e.night * 0.24 * (1 - cold), cold * 0.8]; const far = !this.last || apart(top, this.last) > 15; (this.last ||= new V()).copy(top); for (let i = 0; i < 6; i++) k[i] = far ? want[i] : damp(k[i], want[i], 0.8, dt); u.uT.value = L.time; for (let i = 0; i < 6; i++) { const w = u.uGo.value[i], q = ways[i]; for (const [c, n] of [['x', 0], ['y', 1], ['z', 2]]) w[c] = (w[c] + q[n] * dt) % (BOX[n] * 5); }
    u.uAt.value.copy(camera.position); u.uH.value = height / (2 * Math.tan(camera.fov * 0.00873)); const day = L.air.day; u.uDay.value = day; u.uWarm.value.copy(L.air.sky.color); u.uAll.value = smooth(0.6, 0.1, L.cavern.k) * smooth(40, 20, L.high); this.points.visible = u.uAll.value > 0.01; this.geo.setDrawRange(0, low ? Math.round(this.n * 0.4) : this.n);
  }
}
