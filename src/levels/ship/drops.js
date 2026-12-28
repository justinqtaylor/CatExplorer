import * as THREE from 'three';
import { LOOK, ROOM } from './matter.js';
import { LIGHT, RAIL } from './light.js';

// What water looks like in the ship. In the air it is a ball that swings slowly between flat and long, and one sees the room in it upside down: every ray is bent on its way in and on its way out, and then looks up the picture of the room that all shiny things use.

const HEAD = /* glsl */`uniform samplerCube uCube; uniform float uCubeK, uMain, uTime; uniform vec3 uProbe; uniform vec4 uRoom; ${ROOM}`;
const SEEN = /* glsl */`
vec3 water(vec3 p, vec3 n, vec3 c, float r){ vec3 v = normalize(p - cameraPosition), a = refract(v, n, .752); float l = 2.*r*max(dot(a, -n), 0.); vec3 q = p + a*l, m = r > 0. ? normalize(q - c) : -n, b = refract(a, -m, 1.33); if (dot(b, b) < .01) b = reflect(a, -m);
  float nv = clamp(-dot(v, n), 0., 1.), f = .02 + .98*pow(1. - nv, 5.); vec3 in_ = mix(room(q, b, .06), room(q, b, .45), .45)*exp(-l*vec3(1.7, .55, .35)), on = room(p, reflect(v, n), .05); return (mix(in_*mix(.55, 1., smoothstep(.0, .45, nv)), on, f) + pow(1. - nv, 3.)*vec3(.030, .040, .045))*uMain; }`;
const BALL = /* glsl */`attribute vec4 aBall, aWave; attribute vec3 aAxis; varying vec3 vP, vN, vC; varying float vR;
float high(vec3 d){ float c = dot(d, aAxis); return 1. + aWave.x*(1.5*c*c - .5) + aWave.y*sin(d.x*3.1 + aWave.z)*sin(d.y*2.8 - aWave.z*.7)*sin(d.z*2.9 + 1.); }
void main(){ vec3 d = normalize(position), t = normalize(abs(d.y) < .9 ? cross(d, vec3(0., 1., 0.)) : cross(d, vec3(1., 0., 0.))), s = cross(d, t), p = d*high(d), p1 = normalize(d + t*.06), p2 = normalize(d + s*.06); p1 *= high(p1); p2 *= high(p2); vec3 n = normalize(cross(p1 - p, p2 - p)); vN = dot(n, d) < 0. ? -n : n; vP = aBall.xyz + p*aBall.w; vC = aBall.xyz; vR = aBall.w; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const BALLF = /* glsl */`${HEAD} ${SEEN} varying vec3 vP, vN, vC; varying float vR; void main(){ vec3 n = normalize(vN), v = normalize(vP - cameraPosition), h = normalize(normalize(vec3(.25, 1., .1)) - v); float nv = clamp(-dot(v, n), 0., 1.), hi = smoothstep(.955, .985, dot(n, h)), low = pow(1. - nv, 1.6)*smoothstep(.1, -.75, n.y); gl_FragColor = vec4(water(vP, n, vC, vR) + (vec3(1.05, 1.1, 1.1)*hi + vec3(.30, .40, .44)*low + vec3(.035, .055, .065))*uMain, 1.); }`;
// The light round a drop, so that one finds it in the room: a thin ring close to it, and further off all of it shines
const RING = /* glsl */`attribute vec4 aBall; attribute float aLit; varying vec2 vQ; varying vec3 vI; void main(){ vec4 c = viewMatrix*vec4(aBall.xyz, 1.); float d = length(c.xyz), s = max(aBall.w*2.6, d*.016); vQ = position.xy; vI = vec3(aBall.w/s, aLit, smoothstep(4., 11., d)); c.xy += position.xy*s; gl_Position = projectionMatrix*c; }`;
const RINGF = /* glsl */`uniform float uTime; varying vec2 vQ; varying vec3 vI; void main(){ float r = length(vQ); if (r > 1.) discard; float u = clamp((r - vI.x)/(1. - vI.x), 0., 1.), a = mix(pow(1. - u, 2.2)*smoothstep(vI.x*.8, vI.x, r), pow(1. - r, 1.4)*1.3, vI.z)*(.8 + .2*sin(uTime*2.6 + vI.x*9.)); gl_FragColor = vec4(vec3(.42, .78, 1.)*a*vI.y, 1.); }`;
// The stream from the tap: thinner further down, with ripples that run along it
const RUN = /* glsl */`uniform vec4 uFrom; uniform vec2 uLong; uniform float uTime; varying vec3 vP, vN; void main(){ float y = position.y, u = uLong.x + (uLong.y - uLong.x)*y, k = u*44. - uTime*26., r = uFrom.w*mix(1., .66, sqrt(u))*(1. + .13*u*sin(k) + .05*sin(k*2.3 + atan(position.x, position.z)*2.)); vN = normalize(vec3(position.x, .16*cos(k)*u, position.z)); vP = uFrom.xyz + vec3(position.x*r, -u*.62, position.z*r); gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const RUNF = /* glsl */`${HEAD} ${SEEN} varying vec3 vP, vN; void main(){ gl_FragColor = vec4(water(vP, normalize(vN), vP, 0.) + .02*uMain, 1.); }`;
// Water that has come down: a thin film with a rounded edge. It dries from the rim inward
const POOL = /* glsl */`attribute vec4 aBall; attribute vec2 aHow; varying vec3 vP; varying vec2 vQ, vH; void main(){ vQ = position.xz; vH = aHow; vP = aBall.xyz + position*aBall.w*1.6; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const POOLF = /* glsl */`${HEAD} varying vec3 vP; varying vec2 vQ, vH; void main(){ vec2 q = vQ*1.6; float a = atan(q.y, q.x), e = (.80 + .10*sin(a*3. + vH.y) + .07*sin(a*5. - vH.y*2.))*vH.x, d = e - length(q), k = smoothstep(0., .035, d); if (k < .01) discard; float rim = smoothstep(.16, 0., d); vec3 n = normalize(vec3(normalize(q)*rim*.75, 1.).xzy), v = normalize(vP - cameraPosition); float f = .02 + .98*pow(1. - clamp(-dot(v, n), 0., 1.), 5.); vec3 c = room(vP + vec3(0., .01, 0.), reflect(v, n), .08)*uMain; float A = mix(.24 + .10*rim, 1., f)*k; gl_FragColor = vec4(c*f/max(A, .01), A); }`;

export class Drops {
  constructor(level, probe, most = 14) {
    this.most = most; const u = { ...LIGHT, ...RAIL, ...LOOK, uCube: probe.cube, uCubeK: probe.k, uProbe: { value: probe.at }, uRoom: { value: probe.room }, uTime: level.shared.uTime }, many = (g, n, o) => { const G = new THREE.InstancedBufferGeometry(); G.index = g.index; G.attributes = { ...g.attributes }; for (const k in o) G.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * o[k]), o[k]).setUsage(THREE.DynamicDrawUsage)); G.instanceCount = 0; return G; }, mesh = (g, vertexShader, fragmentShader, o = {}) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...u, ...o.uniforms }, vertexShader, fragmentShader, ...o.how })); m.frustumCulled = false; m.userData.noWall = true; m.visible = false; level.scene.add(m); return m; };
    this.balls = mesh(many(new THREE.IcosahedronGeometry(1, 11), most, { aBall: 4, aWave: 4, aAxis: 3 }), BALL, BALLF);
    this.rings = mesh(many(new THREE.PlaneGeometry(2, 2), most, { aBall: 4, aLit: 1 }), RING, RINGF, { how: { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } }); this.rings.renderOrder = 4;
    this.from = { value: new THREE.Vector4() }; this.long = { value: new THREE.Vector2(0, 0) }; this.stream = mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 40, true).translate(0, 0.5, 0), RUN, RUNF, { uniforms: { uFrom: this.from, uLong: this.long }, how: { side: THREE.DoubleSide } });
    this.pools = mesh(many(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), most, { aBall: 4, aHow: 2 }), POOL, POOLF, { how: { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } }); this.pools.renderOrder = 2;
  }
  /** Each ball: { pos, r, a2, a3, ph, axis }; each pool: { pos, r, k, ph }. `lit`: how strong the light round one of them is */
  draw(balls, pools, lit) {
    const g = this.balls.geometry, A = g.attributes; balls.forEach((b, i) => { A.aBall.setXYZW(i, b.pos.x, b.pos.y, b.pos.z, b.r); A.aWave.setXYZW(i, b.a2, b.a3, b.ph, 0); A.aAxis.setXYZ(i, b.axis.x, b.axis.y, b.axis.z); }); g.instanceCount = balls.length; this.balls.visible = balls.length > 0; if (balls.length) A.aBall.needsUpdate = A.aWave.needsUpdate = A.aAxis.needsUpdate = true;
    const R = this.rings.geometry, C = R.attributes; let n = 0; for (const b of balls) { const k = lit(b); if (k > 0) { C.aBall.setXYZW(n, b.pos.x, b.pos.y, b.pos.z, b.r); C.aLit.setX(n++, k); } } R.instanceCount = n; this.rings.visible = n > 0; if (n) C.aBall.needsUpdate = C.aLit.needsUpdate = true;
    const q = this.pools.geometry, B = q.attributes; pools.forEach((b, i) => { B.aBall.setXYZW(i, b.pos.x, b.pos.y, b.pos.z, b.r); B.aHow.setXY(i, b.k, b.ph); }); q.instanceCount = pools.length; this.pools.visible = pools.length > 0; if (pools.length) B.aBall.needsUpdate = B.aHow.needsUpdate = true;
  }
}
