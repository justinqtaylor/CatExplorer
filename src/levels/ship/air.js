import * as THREE from 'three';
import PLAN from './garden.json';
import { DECK, P as SHIP } from './plan.js';
import { RAIL } from './light.js';
import { ROOM } from './matter.js';
import { DAWN, misty } from './haze.js';

// The air in the garden: the light of the lamps where it comes through the leaves, pollen that drifts in it, and now and then a petal that falls from the arches. While the engines rest the petals rise again, and drops of water that were on the leaves float between them. Where the lamps hang and where they point is in garden.json ("suns").

const Y = DECK.garden.y, V = THREE.Vector3, WARM = 'vec3(1., .86, .60)';
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const COMMON = 'uniform float uT, uPix, uUp;', W = PLAN.window, n2 = (n) => n.toFixed(2);
/** Light in the air shows in front of the leaves. In front of the tall window it would be a gray veil on the stars: there it is gone */
const CLEAR = /* glsl */`float clear(vec3 p){ vec3 d = p - cameraPosition; if (d.z < .01) return 1.; vec2 q = abs(cameraPosition.xy + d.xy*((${n2(SHIP.hull + 0.2)} - cameraPosition.z)/d.z) - vec2(0., ${n2(Y + (W.y0 + W.y1) / 2)})) - vec2(${n2(W.w / 2 - W.r)}, ${n2((W.y1 - W.y0) / 2 - W.r)}); return smoothstep(.02, .55, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - ${n2(W.r)}); }
`;

/** One shaft of light is a long thin quad that turns around its own axis toward the eye */
const BEAM_VS = /* glsl */`${COMMON} attribute vec3 aAt, aGo; attribute vec4 aHow; varying vec3 vP; varying vec3 vQ; varying float vK;
void main(){ float t = position.y, w = mix(aHow.x, aHow.y, t); vec3 p = aAt + aGo*t, v = cameraPosition - p, s = normalize(cross(aGo, v)); vP = p + s*position.x*w; vQ = vec3(position.x, t, aHow.z); float d = length(v); vK = aHow.w*smoothstep(.5, 2.2, d)*(.72 + .28*sin(uT*.31 + aHow.z*40.)); gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const BEAM_FS = /* glsl */`uniform float uMain; varying vec3 vP; varying vec3 vQ; varying float vK; ${CLEAR}
void main(){ float x = 1. - vQ.x*vQ.x, a = x*x*smoothstep(0., .16, vQ.y)*smoothstep(1., .62, vQ.y)*vK; gl_FragColor = vec4(${WARM}*a*uMain*clear(vP), 1.); }`;
/** Pollen: a soft dot, as bright as the light it hangs in */
const MOTE_VS = /* glsl */`${COMMON} attribute vec4 aSeed; varying vec3 vP; varying float vK;
void main(){ vec3 p = position; float a = uT*.09 + aSeed.x*6.283, b = uT*.13 + aSeed.y*6.283; p += vec3(sin(a) + .4*sin(b*2.3), .7*sin(b) + .3*sin(a*3.1), cos(a*.8) + .4*cos(b*1.9))*vec3(.26, .20, .26); vec4 e = viewMatrix*vec4(p, 1.); vP = p; float d = -e.z, s = (.011 + .010*aSeed.z)*uPix/max(d, .2); vK = aSeed.w*(.55 + .45*sin(uT*(.7 + aSeed.y) + aSeed.x*30.))*smoothstep(.35, .9, d)*min(1., s*s*.35); gl_PointSize = clamp(s, 1.7, 9.); gl_Position = projectionMatrix*e; }`;
const MOTE_FS = /* glsl */`uniform float uMain; varying vec3 vP; varying float vK; ${CLEAR} void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = dot(q, q); gl_FragColor = vec4(${WARM}*vK*uMain*clear(vP)*exp(-r*3.)*smoothstep(1., .6, r), 1.); }`;
/** A petal: it sways down like a small boat, lies there for a while, and is gone when nobody looks for it any more */
const PETAL_VS = /* glsl */`${COMMON} attribute vec3 aAt; attribute vec4 aSeed; varying vec3 vP, vN; varying vec2 vU; varying float vTone;
void main(){
  float T = 13. + 9.*aSeed.x, t = fract(uT/T + aSeed.y), f = min(t*T/(5.2 + 2.*aSeed.z), 1.), a = f*(17. + 8.*aSeed.w) + aSeed.x*6., lie = smoothstep(.94, 1., f), b = aSeed.w*6.283; vec2 e = vec2(cos(b), sin(b)); float g = ${Y.toFixed(1)} + .046, swing = sin(a)*(1. - lie);
  vec3 p = aAt; p.y = mix(aAt.y, g, f) + .05*abs(cos(a))*(1. - lie); p.xz += e*(.16*swing + .22*f); vec3 y = normalize(mix(vec3(-e.y, .25*cos(a*.5), e.x), vec3(-e.y, .02, e.x), lie)), z = normalize(vec3(e.x*swing*.8, 1., e.y*swing*.8)); /* without weight */ if (uUp > 0.) { float k = smoothstep(aSeed.x*.45, .55 + aSeed.x*.45, uUp), c = uT*(.9 + aSeed.w) + aSeed.y*40.; p = mix(p, vec3(aAt.x*.8 + .5*sin(c*.31), g + .35 + 1.9*aSeed.z + .22*sin(c*.23), max(aAt.z + 2.6*(aSeed.x - .5) + .5*cos(c*.27), 4.6)), k); /* never into the hatch */ y = normalize(mix(y, vec3(sin(c), .5*cos(c*.7), cos(c)), k)); z = normalize(mix(z, vec3(cos(c*.8), sin(c*.6), .4), k)); } z = normalize(z - y*dot(y, z)); vec3 x = cross(y, z);
  float s = .026*max(smoothstep(0., .03, t)*smoothstep(1., .985, t), uUp); vP = p + (x*position.x + y*position.y + z*position.z)*s; vN = z; vU = uv; vTone = aSeed.z; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const PETAL_FS = /* glsl */`uniform float uMain; uniform vec3 uSky; varying vec3 vP, vN; varying vec2 vU; varying float vTone;
void main(){ vec3 c = mix(vec3(.56, .040, .026), vec3(.68, .40, .040), step(.55, vTone))*(.62 + .5*vU.y)*(1. - .12*abs(sin(vU.x*9.))); gl_FragColor = vec4(c*(uMain*(.75 + .45*abs(vN.y)) + uSky*.22*(.3 + abs(vN.z))*smoothstep(4., 11., vP.z)), 1.); }`;
/** A drop of water that floats: a ball that wobbles, with the whole room upside down in it */
const DROP_VS = /* glsl */`${COMMON} attribute vec4 aAt, aSeed; varying vec3 vP, vN, vC; varying float vR;
void main(){ float k = smoothstep(aSeed.x*.5, .5 + aSeed.x*.5, uUp), c = uT*2.2 + aSeed.y*50., r = aAt.w*k, a = .10*sin(c*1.9), b = .07*sin(c*2.7 + 1.); vec3 n = position, C = aAt.xyz + vec3(.20*sin(c*.11), .16*sin(c*.13 + 2.) - (1. - k)*.5, .20*cos(c*.09)); vec3 g = n*(1. + a*(1.5*n.y*n.y - .5) + b*(n.x*n.x - n.z*n.z)); vP = C + g*r; vN = normalize(n - vec3(2.*b*n.x, 3.*a*n.y, -2.*b*n.z)); vC = C; vR = r; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const DROP_FS = /* glsl */`uniform samplerCube uCube; uniform float uCubeK, uMain; uniform vec3 uProbe, uRail, uSky; uniform vec4 uRoom; varying vec3 vP, vN, vC; varying float vR; ${ROOM}
void main(){ vec3 n = normalize(vN), v = normalize(vP - cameraPosition); float nv = clamp(-dot(v, n), 0., 1.), f = .02 + .98*pow(1. - nv, 5.); vec3 a = refract(v, n, .752), q = vP + a*(2.*vR*max(-dot(a, n), 0.)), m = normalize(vC - q), b = refract(a, m, 1.33); if (dot(b, b) < .1) b = reflect(a, m);
  vec3 win = uSky*smoothstep(.90, .985, b.z)*.30, c = mix(room(q, b, .05)*uMain + win + uRail*.0015, room(vP, reflect(v, n), .05)*uMain + uSky*smoothstep(.93, .99, reflect(v, n).z)*.6, f); vec3 h = reflect(v, n); c += uRail*.12*pow(max(-h.y, 0.), 40.); gl_FragColor = vec4(c, 1.); }`;

export class Air {
  constructor(level, group, probe) {
    this.level = level; this.t = 0; const q = seeded(77), U = (this.u = { uT: { value: 0 }, uMain: RAIL.uMain, uPix: { value: 700 }, uUp: { value: 0 } }), S = PLAN.suns.map((s) => { const at = new V(...s.at), go = new V(...s.aim).sub(at).normalize(); return { ...s, at, go, tan: Math.tan((s.spread * Math.PI) / 360) }; }), x = new V(), y = new V(), p = new V(), d = new V(), mesh = (o, name, order) => { o.name = name; o.frustumCulled = false; o.geometry.boundingSphere = new THREE.Sphere(new V(0, Y + 2.5, 8), 9); o.renderOrder = order; o.userData.noWall = true; o.raycast = () => {}; group.add(o); return o; }, inst = (n) => (g, k, w) => { const a = new Float32Array(n * w); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, w)); return a; };
    // The shafts: each goes from below the lamp to the floor, a little apart from the next
    { const list = []; for (const s of S) { if (!s.beam) continue; x.crossVectors(s.go, new V(0, 0, 1)).normalize(); y.crossVectors(s.go, x); const n = Math.round(15 * s.beam); for (let i = 0; i < n; i++) { const r = Math.sqrt((i + 0.5) / n) * Math.min(s.tan * 0.9, 0.22), a = i * 2.39996 + q() * 0.8; d.copy(s.go).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).normalize(); if (d.y > -0.35) continue; const all = s.at.y / -d.y, from = 0.10 + 0.30 * q(), w = 0.05 + 0.15 * q() ** 2; list.push([s.at.x + d.x * all * from, Y + s.at.y * (1 - from), s.at.z + d.z * all * from, d.x * all * (1 - from), -s.at.y * (1 - from), d.z * all * (1 - from), w * 0.55, w * 1.7, q(), (0.015 + 0.025 * q()) * s.beam]); } }
      const g = new THREE.InstancedBufferGeometry(), put = inst(list.length); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]); g.instanceCount = list.length; const A = put(g, 'aAt', 3), B = put(g, 'aGo', 3), C = put(g, 'aHow', 4); list.forEach((l, i) => { A.set(l.slice(0, 3), i * 3); B.set(l.slice(3, 6), i * 3); C.set(l.slice(6), i * 4); });
      this.beams = mesh(new THREE.Mesh(g, this.#glow(BEAM_VS, BEAM_FS, U)), 'light in the air', 6); }
    // Pollen hangs everywhere, but one sees it only in the light
    { const n = 420, P = new Float32Array(n * 3), A = new Float32Array(n * 4); let k = 0; for (let i = 0; i < n * 40 && k < n; i++) { p.set(-4.6 + 9.2 * q(), 0.1 + 4.2 * q() ** 1.4, 4.3 + 7.6 * q()); let l = 0; for (const s of S) { d.subVectors(p, s.at); const h = d.dot(s.go), r = d.addScaledVector(s.go, -h).length(); if (h > 0.6) l += Math.max(0, 1 - (r / (h * s.tan)) ** 2) * (s.beam || 0.3) * 9 / (h * h); } if (l < 0.12 + 0.2 * q()) continue; P.set([p.x, p.y + Y, p.z], k * 3); A.set([q(), q(), q() ** 2, Math.min(l, 1) * (0.6 + 0.9 * q())], k * 4); k++; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(A, 4)); g.setDrawRange(0, (this.many = k)); this.motes = mesh(new THREE.Points(g, this.#glow(MOTE_VS, MOTE_FS, U)), 'pollen', 7); }
    // Petals: from the two arches over the path
    { const n = 14, g = new THREE.InstancedBufferGeometry(), put = inst(n), pos = [], uv = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const u = i - 1, w = j / 3; pos.push(u * 0.5 * Math.sin(Math.PI * Math.min(0.16 + w * 0.72, 1)), w - 0.5, 0.16 * u * u + 0.35 * (w - 0.5) ** 2); uv.push(u, w); } const idx = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const k = j * 3 + i; idx.push(k, k + 1, k + 4, k, k + 4, k + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.instanceCount = n; const A = put(g, 'aAt', 3), B = put(g, 'aSeed', 4);
      for (let i = 0; i < n; i++) { const [z, hw, h] = PLAN.arches[i % 2], w = hw * 0.87 * (q() * 2 - 1); A.set([w, Y + h - 0.17 - 0.5 * w * w, z + 0.25 * (q() * 2 - 1)], i * 3); B.set([q(), i / n + 0.05 * q(), q(), q()], i * 4); }
      this.petals = mesh(new THREE.Mesh(g, misty(new THREE.ShaderMaterial({ uniforms: { ...U, uSky: DAWN.uSky }, vertexShader: PETAL_VS, fragmentShader: PETAL_FS, side: THREE.DoubleSide }))), 'petals', 0); }
    // Drops: they come off the leaves beside the path, so there are more of them low down
    { const n = 34, ball = (k) => { const b = new THREE.IcosahedronGeometry(1, k); b.deleteAttribute('normal'); b.deleteAttribute('uv'); return b; }, g = new THREE.InstancedBufferGeometry(), put = inst(n); this.ball = [ball(3), ball(1)]; g.setAttribute('position', this.ball[0].attributes.position); g.instanceCount = n; const A = put(g, 'aAt', 4), B = put(g, 'aSeed', 4);
      for (let i = 0; i < n; i++) { const z = 4.7 + 6.6 * ((i + q()) / n), s = q() < 0.5 ? -1 : 1; A.set([s * (0.25 + 1.5 * q()), Y + 0.45 + 1.7 * q() ** 1.3, z, 0.007 + 0.026 * q() ** 2.6], i * 4); B.set([q(), q(), q(), q()], i * 4); }
      this.drops = mesh(new THREE.Mesh(g, misty(new THREE.ShaderMaterial({ uniforms: { ...U, uRail: RAIL.uRail, uSky: DAWN.uSky, uCube: probe.cube, uCubeK: probe.k, uProbe: { value: probe.at }, uRoom: { value: probe.room } }, vertexShader: DROP_VS, fragmentShader: DROP_FS }))), 'drops', 0); this.drops.visible = false; }
  }
  /** Light that is added to what is behind it. In the morning it has the color of the morning */
  #glow(vs, fs, U) { return misty(new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); }
  get all() { return [this.beams, this.motes, this.petals, this.drops]; }
  low(on) { this.motes.geometry.setDrawRange(0, on ? Math.round(this.many * 0.4) : this.many); this.petals.geometry.instanceCount = on ? 7 : 14; this.drops.geometry.setAttribute('position', this.ball[+on].attributes.position); this.drops.geometry.instanceCount = on ? 16 : 34; }
  /** Without weight nothing falls any more: then the petals hang in the air and turn */
  update(dt, weight) { const r = this.level.game.renderer; this.u.uT.value += dt * (0.30 + 0.70 * weight); const up = this.u.uUp; up.value = weight < 0.5 ? Math.min(1, up.value + dt * 0.28) : Math.max(0, up.value - dt * 0.8); this.drops.visible = up.value > 0.001; this.u.uPix.value = r.domElement.height / (2 * Math.tan((this.level.game.camera.fov * Math.PI) / 360)); }
}
