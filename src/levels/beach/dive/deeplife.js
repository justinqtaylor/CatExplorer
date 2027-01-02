import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU } from '../../../core/util.js';
import { Beast, Rover, SWIM } from './beasts.js';
import { edge } from './ground.js';
import { Silver } from './more.js';
import { GLSL, U } from './water.js';
import { floorAt, ISO } from './deep.js';

// Who lives in the dark below the reef. All of them are real and live in the deep Caribbean: the dumbo octopus, the giant isopod, the tripod fish, the sixgill shark, lanternfish, crown jellies, and a siphonophore, which is a chain of many small animals. Made by tools/dive/deep.py, or here.

const V3 = THREE.Vector3, a = new V3(), b = new V3();
export const LIVE = ['angler', 'dumbo', 'isopod', 'tripod', 'sixgill'];
Object.assign(SWIM, {
  dumbo: '{ float ax = abs(position.x), s = sign(position.x), f = smoothstep(.10, .24, ax)*smoothstep(.05, .11, position.y), w = f*uB.y*(.80*sin(uB.x) + .12); vec2 q = vec2(ax - .10, position.y - .15); transformed.x += s*(q.x*(cos(w) - 1.) - q.y*sin(w)*.3); transformed.y += q.x*sin(w); float t = smoothstep(.02, -.24, position.y); transformed.xz *= 1. + t*uB.y*.17*sin(uB.x - 1.1 - t*1.3); transformed.y += t*.022*sin(uB.x - 1.1); }',
  // uB.z: how far it has rolled itself up
  isopod: '{ float ax = abs(position.x), l = smoothstep(.055, .12, ax)*step(position.y, .0)*smoothstep(-.20, -.16, position.z)*smoothstep(.19, .15, position.z), w = uB.x + position.z*48. + step(0., position.x)*3.14; transformed.z += l*uB.y*.024*sin(w); transformed.y += l*uB.y*.012*max(0., cos(w)); transformed.x *= 1. - .55*uB.z*smoothstep(.08, .14, ax); transformed.y = mix(transformed.y, max(transformed.y, -.02), uB.z); float c = uB.z*9.5; if (c > .05) { float R = 1./c, t = transformed.z*c, r = R + transformed.y; transformed.z = r*sin(t); transformed.y = r*cos(t) - R + uB.z*.02; } }',
  // uB.z: its stilts are folded back, because it swims
  tripod: '{ float d = max(-position.y - .035, 0.); transformed.z -= d*uB.z*.95; transformed.y += d*uB.z*.72; float f = smoothstep(.07, .24, position.y)*step(0., position.z); transformed.y += f*.028*sin(uB.x + abs(position.x)*9.); transformed.x += sign(position.x)*f*.022*sin(uB.x*.7 + position.z*8.); float k = clamp(.1 - position.z, 0., .6); transformed.x += uB.y*k*k*.55*sin(uB.x*1.6 - k*5.); }',
});

/** A light in the dark water, seen from anywhere: a small ball and the glow around it. */
export class Glow {
  constructor(scene, color, size = 0.5, ball = 0.05, core = 0.8) { const m = (this.m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uS: { value: size }, uR: { value: ball / size }, uC: { value: new THREE.Color(...color) }, uA: { value: 0 }, uW: { value: core } }, vertexShader: 'uniform float uS; varying vec2 vP; varying vec3 vUW; void main(){ vP = position.xy; vec4 c = modelMatrix*vec4(0., 0., 0., 1.); vUW = c.xyz; vec4 m = viewMatrix*c; m.xy += position.xy*uS; vec4 q = projectionMatrix*m, n = projectionMatrix*(m + vec4(0., 0., min(.16, -m.z*.4), 0.)); gl_Position = vec4(q.xy, n.z/n.w*q.w, q.w); }', fragmentShader: `varying vec2 vP; varying vec3 vUW; uniform float uR, uA, uW; uniform vec3 uC; ${GLSL} void main(){ float d = length(vP); if (d > 1.) discard; float e = 1. - d, o = max(d - uR, 0.)/uR, l = length(vUW - cameraPosition); vec3 c = uC*(uW > 0. ? exp(-o*1.5)*.9 + e*e*exp(-o*.35)*.30 : e*e*e) + vec3(1.)*smoothstep(uR, uR*.5, d)*uW; gl_FragColor = vec4(c*uA*exp(-vec3(.108,.040,.0265)*l*.9), 1.); }` }))); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); this.p = m.position; }
  set a(v) { this.m.visible = v > 0.004; this.m.material.uniforms.uA.value = v; }
}

/** A dumbo octopus. It rows about with its ears just above the mud, and comes to have a look at whoever goes slowly. */
class Dumbo extends Beast {
  constructor(scene, T, home, size) { super(scene, T, 'dumbo', { size, range: 6, cast: false }); this.home = new V3(...home); this.p.copy(this.home); this.to = this.home.clone(); this.t = Math.random() * 20; this.B.value.y = 0.7; }
  update(dt, F) {
    const c = F.c, l = this.p.distanceTo(c), slow = F.speed < 2; this.t += dt; this.shy = Math.max(0, (this.shy || 0) - dt); if (l < 2.4 && F.speed > 3) this.shy = 3; const near = l < 6.5 && slow && !this.shy && this.home.distanceTo(c) < 15; this.met = near && l < 3 ? (this.met || 0) + dt : 0;
    if (this.shy) { a.copy(this.p).sub(c).setY(0.6).normalize(); this.to.copy(this.p).addScaledVector(a, 4); } else if (near) { a.copy(this.p).sub(c); a.y *= 0.4; a.normalize(); const w = Math.sin(this.t * 0.31) * dt * 0.6; b.set(a.x * Math.cos(w) - a.z * Math.sin(w), a.y, a.x * Math.sin(w) + a.z * Math.cos(w)); this.to.copy(c).addScaledVector(b, 1.65); } else if (this.p.distanceTo(this.to) < 0.5 || this.t > 24) { this.t = 0; this.to.set(this.home.x + (Math.random() - 0.5) * 9, 0, this.home.z + (Math.random() - 0.5) * 9); this.to.y = floorAt(this.to.x, this.to.z) + 0.9 + Math.random() * 1.6; }
    const g = floorAt(this.to.x, this.to.z) + 0.55; if (this.to.y < g) this.to.y = g; const d = this.p.distanceTo(this.to), yaw = this.yaw; if (d > 0.25) this.swim(dt, this.to, this.shy ? 1.6 : Math.min(0.55, d * 0.7), 1.1); else this.speed = damp(this.speed, 0, 2, dt); if (near) this.yaw = dampAngle(yaw, Math.atan2(c.x - this.p.x, c.z - this.p.z), 2.2, dt); this.pitch = damp(this.pitch, clamp(this.pitch, -0.2, 0.25), 6, dt); this.roll = damp(this.roll, 0.06 * Math.sin(this.t * 0.8), 2, dt); this.p.y += Math.sin(this.B.value.x) * dt * 0.05; this.beat = this.shy ? 6.5 : 2.5 + this.speed * 2; this.B.value.y = damp(this.B.value.y, this.shy ? 1 : 0.62, 2, dt);
  }
}

/** A giant isopod, a cousin of the woodlouse. When something comes close it rolls itself up, and then one can push it about. */
class Isopod extends Beast {
  constructor(scene, T, x, z, size) { super(scene, T, 'isopod', { size, range: 5, cast: false }); this.mesh.material.color.setRGB(0.66, 0.56, 0.60); this.home = [x, z]; this.p.set(x, floorAt(x, z), z); this.to = [x, z]; this.yaw = Math.random() * TAU; this.v = new V3(); this.curl = this.wait = this.spin = 0; this.size = size; }
  update(dt, F) {
    const P = this.p, c = F.c, dx = P.x - c.x, dz = P.z - c.z, h = Math.hypot(dx, dz), l = P.distanceTo(c), g = floorAt(P.x, P.z); if (l < 1.45) { if (!this.wait) this.up = true; this.wait = 3.2; } this.wait = Math.max(0, this.wait - dt); this.curl = damp(this.curl, this.wait ? 1 : 0, this.wait ? 7 : 2, dt); const r = 0.115 * this.size;
    if (this.wait && l < F.size + r + 0.14 && h > 0.02) { const k = 0.5 + Math.max(0, (F.v.x * dx + F.v.z * dz) / h); this.v.x += (dx / h) * k * 7 * dt; this.v.z += (dz / h) * k * 7 * dt; }
    if (this.curl > 0.5) { const s = Math.hypot(this.v.x, this.v.z); if (s > 2.4) this.v.multiplyScalar(2.4 / s); P.x += this.v.x * dt; P.z += this.v.z * dt; this.v.multiplyScalar(Math.exp(-0.9 * dt)); if (s > 0.06) { this.yaw = dampAngle(this.yaw, Math.atan2(this.v.x, this.v.z), 5, dt); this.spin += (s * dt) / r; this.rolled = (this.rolled || 0) + s * dt; } } else { this.v.set(0, 0, 0); this.spin = damp(this.spin, Math.round(this.spin / TAU) * TAU, 6, dt); }
    // Otherwise it walks about, looking for something to eat
    const go = !this.wait && this.curl < 0.1; if (go) { const u = this.to[0] - P.x, w = this.to[1] - P.z, d = Math.hypot(u, w); if (d < 0.3) { this.pause = (this.pause ?? 3) - dt; if (this.pause < 0) { this.pause = 2 + Math.random() * 7; const k = Math.random() * TAU, m = 1.5 + Math.random() * 3; this.to = [this.home[0] + Math.sin(k) * m, this.home[1] + Math.cos(k) * m]; } this.speed = damp(this.speed, 0, 5, dt); } else { this.yaw = dampAngle(this.yaw, Math.atan2(u, w), 1.4, dt); this.speed = damp(this.speed, 0.17, 3, dt); P.x += Math.sin(this.yaw) * this.speed * dt; P.z += Math.cos(this.yaw) * this.speed * dt; } } else this.speed = 0;
    this.beat = 3 + this.speed * 60; const B = this.B.value; B.y = damp(B.y, this.speed > 0.03 ? 1 : 0.06, 6, dt); B.z = this.curl; P.y = damp(P.y, g + 0.068 * this.size + this.curl * (r - 0.05 * this.size), 12, dt); const s = Math.sin(this.yaw) * 0.25, e = Math.cos(this.yaw) * 0.25; this.pitch = this.curl > 0.3 ? this.spin : this.spin + Math.atan2(floorAt(P.x - s, P.z - e) - floorAt(P.x + s, P.z + e), 0.5);
  }
}

/** A tripod fish stands on its three stilts and waits for its food to drift by. Whoever comes close makes it fold them up and swim to another place. */
class Tripod extends Beast {
  constructor(scene, T, spots, size) { super(scene, T, 'tripod', { size, range: 6, cast: false }); this.spots = spots; this.n = 0; this.stand = 1; this.size = size; this.place(); this.yaw = this.look = 2.4 + Math.random() * 0.8; this.to = new V3(); this.B.value.y = 0; }
  place() { const [x, z] = this.spots[this.n]; this.p.set(x, floorAt(x, z) + 0.555 * this.size, z); }
  update(dt, F) {
    const B = this.B.value, l = this.p.distanceTo(F.c), [x, z] = this.spots[this.n], y = floorAt(x, z) + 0.555 * this.size; if (this.stand) { this.stand += dt; this.beat = 1.3; B.y = damp(B.y, 0, 2, dt); B.z = damp(B.z, 0, 2, dt); this.p.y = damp(this.p.y, y, 3, dt); this.pitch = damp(this.pitch, 0, 3, dt); this.roll = damp(this.roll, 0, 3, dt); this.yaw = dampAngle(this.yaw, this.look, 0.8, dt); if (l < 1.5 && this.stand > 3) { this.stand = 0; this.n = (this.n + 1) % this.spots.length; } return; }
    const h = Math.hypot(x - this.p.x, z - this.p.z); this.to.set(x, y + (h > 1.5 ? 0.5 : h * 0.3), z); this.swim(dt, this.to, h > 1.5 ? 1.25 : 0.5, 1.8); this.pitch = clamp(this.pitch, -0.3, 0.3); this.beat = 5; B.y = damp(B.y, 1, 4, dt); B.z = damp(B.z, h > 1.2 ? 1 : 0, 3, dt); if (h < 0.35) { this.stand = 1; this.speed = 0; }
  }
}

/** Crown jellies. When something touches one, a ring of blue light runs round its rim: that calls for somebody who is larger than whoever has touched it. */
class Jellies {
  constructor(scene, list, Q) {
    const P = [], A = [], X = [], n = Q ? 40 : 24, m = Q ? 12 : 8; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const u = i / m, w = (j / n) * TAU, lap = u > 0.8 ? 1 + 0.06 * Math.cos(w * 16) * ((u - 0.8) / 0.2) : 1, r = Math.sin(Math.min(1, u * 0.86) * 1.57) * (u > 0.72 ? 1 - 0.10 * Math.sin((u - 0.72) * 11) : 1) * lap, y = 0.42 * Math.cos(u * 1.75) - 0.07 * smooth(0.7, 1, u); P.push(Math.cos(w) * r, y, Math.sin(w) * r); A.push(u, w, 0); if (i < m && j < n) { const o = i * (n + 1) + j; X.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); } }
    const arms = Q ? 20 : 12; for (let k = 0; k < arms; k++) { const w = (k / arms) * TAU, o = P.length / 3, long = k === 3 ? 4.2 : 1.9 + 0.3 * Math.sin(k * 5), N = 12; for (let i = 0; i <= N; i++) { const t = i / N, e = 0.020 * (1 - t * 0.75); for (const s of [-1, 1]) { P.push(Math.cos(w) * 0.9 - Math.sin(w) * e * s, -0.02 - t * long, Math.sin(w) * 0.9 + Math.cos(w) * e * s); A.push(1 + t, w, k === 3 ? 2 : 1); } if (i < N) { const q = o + i * 2; X.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(X); g.instanceCount = list.length; this.I = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); this.F = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); g.setAttribute('aI', this.I); g.setAttribute('aF', this.F);
    this.list = list.map(([x, y, z, s], i) => ({ p: new V3(x, y, z), h: new V3(x, y, z), s, t: i * 2.3, f: 9 })); const V = `attribute vec3 aK; attribute vec4 aI; attribute vec2 aF; varying vec3 vUW, vN; varying vec3 vK; varying vec2 vF; uniform float uwT;
      void main(){ vK = aK; vF = aF; float ph = aF.x, beat = sin(ph), u = min(aK.x, 1.); vec3 p = position; float sq = 1. - .17*beat*u*u; p.xz *= sq; p.y += .07*beat*(1. - u) ; if (aK.x > 1.) { float t = aK.x - 1.; float w = ph*.9 - t*3.4 + aK.y*2.; p.xz += vec2(cos(aK.y), sin(aK.y))*(.22*t*sin(w) + .30*t*(1. - t)); p.xz += vec2(sin(aK.y*3. + uwT*.3), cos(aK.y*2. - uwT*.25))*t*t*.30; p.y += .05*beat; } p.x += p.y*.16; vec4 m = modelMatrix*vec4(p*aI.w + aI.xyz, 1.); vUW = m.xyz; vec3 n = aK.x > 1. ? vec3(cos(aK.y), 0., sin(aK.y)) : normalize(vec3(position.x, .9*(1.02 - u*.8), position.z)); vN = n; gl_Position = projectionMatrix*viewMatrix*m; }`;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: U, vertexShader: V, fragmentShader: `varying vec3 vUW, vN, vK; varying vec2 vF; ${GLSL}
      void main(){ vec3 v = normalize(vUW - cameraPosition), n = normalize(vN); if (dot(n, v) > 0.) n = -n; float e = 1. - abs(dot(n, v)), u = vK.x, bell = step(u, 1.); vec3 L = uwNear(vUW, n) + uwAround(n, -vUW.y); float rib = .5 + .5*cos(vK.y*16.); vec3 al = mix(vec3(.50,.045,.055), vec3(.82,.28,.22), e*.6 + .25*rib*smoothstep(.6, .9, u)*bell); al = mix(al, vec3(.85,.40,.34), 1. - bell);
        float age = vF.y, run = smoothstep(2.6, .2, age)*step(0., age); float ring = pow(.5 + .5*cos(vK.y - age*8.), 10.) + .6*pow(.5 + .5*cos(vK.y*2. + age*5.), 14.); float rim = bell*smoothstep(.55, .86, u)*(.35 + .65*rib) + (1. - bell)*smoothstep(1.5, 1., u)*.5; vec3 c = al*L*(.45 + .9*e) + vec3(.10,.48,1.)*(rim*ring*run*2.6 + .030*rim*(1. + rib));
        gl_FragColor = vec4(uwHaze(c, vUW), clamp(mix(.60 + .35*e, .8, 1. - bell) + run*ring*rim, 0., 1.)); }` })); this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m);
  }
  update(dt, F, flash) {
    this.near = 99; this.list.forEach((k, i) => { k.t += dt * (1.25 + 0.2 * Math.sin(i * 3)); const beat = Math.max(0, Math.sin(k.t)); k.p.y += (beat * 0.26 - 0.083) * dt * 1.2 + (k.h.y - k.p.y) * 0.03 * dt; k.p.x += (k.h.x + Math.sin(k.t * 0.05 + i) * 1.5 - k.p.x) * 0.06 * dt; k.p.z += (k.h.z + Math.cos(k.t * 0.04 + i) * 1.5 - k.p.z) * 0.06 * dt; const l = k.p.distanceTo(F.c); this.near = Math.min(this.near, l); if (l < F.size + k.s * 1.15) { a.copy(k.p).sub(F.c).normalize(); k.p.addScaledVector(a, dt * 1.1); if (k.f > 3.2) { k.f = 0; flash?.(k.p); } } k.f += dt; this.I.array.set([k.p.x, k.p.y, k.p.z, k.s], i * 4); this.F.array.set([k.t, k.f], i * 2); }); this.I.needsUpdate = this.F.needsUpdate = true;
  }
}

/** A siphonophore, longer than a whale: a chain of bells and small stomachs that drifts in the dark and glows when something comes near it. */
class Chain {
  constructor(scene, at, Q) {
    const n = (this.n = Q ? 230 : 110), bead = new THREE.SphereGeometry(1, 8, 6), P = [], A = [], X = [...bead.index.array]; for (let i = 0; i < bead.attributes.position.count; i++) { P.push(bead.attributes.position.getX(i), bead.attributes.position.getY(i), bead.attributes.position.getZ(i)); A.push(0); } { const o = P.length / 3, N = 8; for (let i = 0; i <= N; i++) { const t = i / N; P.push(-1, t, 0, 1, t, 0); A.push(1 + t, 1 + t); if (i < N) { const q = o + i * 2; X.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(X); const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = i / (n - 1); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 1)); g.instanceCount = n; this.at = new V3(...at); const u = (this.u = { uAt: { value: this.at }, uCat: { value: new V3(0, 99, 0) }, uWake: { value: 0 } });
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, ...u }, vertexShader: `attribute float aT, aS; uniform vec3 uAt, uCat; uniform float uWake; varying vec3 vUW; varying float vG, vT, vE; ${GLSL}
      vec3 way(float s){ float q = s*17., t = uwT*.07; return uAt + vec3((s - .5)*15., 1.5*sin(q*.42 + t*2.) + .5*sin(q*.95 - t*3.), 2.2*sin(q*.31 - t*1.5 + 1.) + .6*cos(q*.8 + t*2.)); }
      vec3 room(vec3 p){ vec3 d = p - uCat; float l = max(length(d), .01); return uCat + d/l*pow(l*l*l + 1.1, 1./3.); }
      void main(){ vec3 c = way(aS), d = normalize(way(aS + .004) - c); float i = floor(aS*${(n - 1).toFixed(1)} + .5), head = smoothstep(.12, .0, aS); c = room(c); float r = mix(.020, .034, step(.5, fract(i*.5))) + .045*head, l = length(c - uCat); vec3 x = normalize(cross(d, vec3(0.,1.,.1))), y = cross(x, d), p; vT = aT; if (aT < .5) { p = c + (x*position.x + y*position.y)*r + d*position.z*r*1.25 + (x*sin(i*2.4) + y*cos(i*2.4))*(.022 + .05*head); vec3 n = normalize(x*position.x + y*position.y + d*position.z); vE = 1. - abs(dot(n, normalize(p - cameraPosition))); } else { float t = position.y, hang = step(.5, fract(i/3.))*(.35 + .35*fract(i*.37)); vec3 side = normalize(cross(vec3(0.,1.,0.), cameraPosition - c)); p = c + vec3(.05*sin(t*6. + uwT*.6 + i), -t*hang, .05*cos(t*5. - uwT*.5 + i)) + side*position.x*.0035; vE = 1. - t; }
        float w = uwT*1.4 - aS*22.; vG = .16 + .5*pow(.5 + .5*sin(w), 6.)*(.25 + uWake) + 1.5*uWake*smoothstep(3.2, .8, l); vUW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`, fragmentShader: `varying vec3 vUW; varying float vG, vT, vE; ${GLSL} void main(){ float l = length(vUW - cameraPosition); vec3 c = vT < .5 ? mix(vec3(.10,.45,1.), vec3(.55,.95,1.), vE)*vG*(.30 + vE*vE*1.1) + vec3(.9,.45,.25)*uwNear(vUW, vec3(0.,1.,0.))*.10*vE : vec3(.12,.45,.9)*vG*vE*.40; gl_FragColor = vec4(c*exp(-vec3(.108,.040,.0265)*l), 1.); }` })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
  }
  /** How far she is from the chain: about right, in its middle line */
  dist(c) { const s = clamp((c.x - this.at.x) / 15 + 0.5), t = U.uwT.value * 0.07, k = s * 17; return Math.hypot(c.x - (this.at.x + (s - 0.5) * 15), c.y - this.at.y - 1.5 * Math.sin(k * 0.42 + t * 2) - 0.5 * Math.sin(k * 0.95 - t * 3), c.z - this.at.z - 2.2 * Math.sin(k * 0.31 - t * 1.5 + 1) - 0.6 * Math.cos(k * 0.8 + t * 2)); }
  update(dt, c) { const l = (this.l = this.dist(c)); this.u.uCat.value.copy(c); this.u.uWake.value = damp(this.u.uWake.value, l < 3.2 ? 1 : 0, l < 3.2 ? 3 : 0.5, dt); }
}

/** A big shark that goes its round in the dark and never comes close. */
class Sixgill extends Rover { update(dt, cat) { super.update(dt, cat); const g = floorAt(this.p.x, this.p.z) + 1.1; if (this.p.y < g) this.p.y = damp(this.p.y, g, 2, dt); } }

export class Animals {
  constructor(deep, T, Q) {
    const g = deep.group, E = (x, o, h) => { const z = edge(x) - o; return [x, floorAt(x, z) + h, z]; }, S = (x, o) => [x, edge(x) - o], silver = (x, y, o) => new Silver(g, [x, y, edge(x) - o], Q, LANTERN); this.deep = deep; this.game = deep.game;
    this.dumbos = [new Dumbo(g, T.dumbo, E(-8, 20, 1.5), 1.1), new Dumbo(g, T.dumbo, E(24, 38, 1.8), 0.85)]; this.iso = ISO.slice(0, Q ? 5 : 3).map(([x, o, s]) => new Isopod(g, T.isopod, ...S(x, o), s)); this.tri = [[[-2, 26], [3, 33], [-7, 32]], [[17, 17], [22, 23], [15, 24]], [[-38, 24], [-34, 30], [-42, 31]]].map((l, i) => new Tripod(g, T.tripod, l.map(([x, o]) => S(x, o)), [1, 0.85, 1.1][i]));
    this.six = new Sixgill(g, T.sixgill, [E(-44, 20, 3.4), E(-20, 27, 4.4), E(4, 22, 3.2), E(26, 31, 4), E(46, 24, 5), E(38, 46, 3.4), E(6, 48, 4.6), E(-24, 54, 3.6), E(-48, 42, 5)], { pace: 1.0, beat: 2.0, amp: 0.75, shy: 4.6, long: 4.4, range: 11, cast: false }); this.six.n = 4; this.six.p.set(...E(40, 28, 4.5));
    this.jelly = new Jellies(g, [[-3, -50, 15, 0.34], [5, -55, 21, 0.27], [-15, -54, 27, 0.40], [19, -51, 17, 0.30], [30, -57, 34, 0.38], [-30, -52, 20, 0.28], [12, -59, 42, 0.33]].map(([x, y, o, s]) => [x, y, edge(x) - o, s]), Q); this.chain = new Chain(g, [6, -53.5, edge(6) - 30], Q); this.silver = [silver(-10, -47.5, 13), ...(Q ? [silver(33, -58, 22)] : [])];
  }
  /** The first time she sees one of them it is written down. `text`: what it is */
  see(k, text, at) { const G = this.game; if (this.deep.seen[k]) return; this.deep.seen[k] = true; if (!G.noted('ds_' + k)) { G.note('ds_' + k); G.fulfill('ddeep', 2, text, at); } }
  update(dt, F, cam) {
    const c = F.c, A = this.game.audio; for (const k of this.dumbos) { k.update(dt, F); k.draw(dt, cam); if (k.met > 1.2) this.see('dumbo', 'A dumbo octopus', k.p); } for (const k of this.iso) { k.update(dt, F); k.draw(dt, cam); if (k.up) { k.up = false; this.see('iso', 'A giant isopod, and it rolls itself up', k.p); A.tone({ f: 300, f1: 190, t: 0.07, g: 0.03 }); } } for (const k of this.tri) { k.update(dt, F); k.draw(dt, cam); if (k.p.distanceTo(c) < 3.2) this.see('tri', 'A tripod fish', k.p); }
    this.six.update(dt, c); this.six.draw(dt, cam); if (this.six.p.distanceTo(c) < 8.5) this.see('six', 'A sixgill shark', this.six.p); this.jelly.update(dt, F, (p) => { this.see('jelly', 'A crown jelly', p); A.tone({ f: 880, f1: 1320, t: 0.5, g: 0.02, wet: 1, a: 0.02 }); A.tone({ f: 1320, f1: 990, t: 0.7, g: 0.014, wet: 1, a: 0.02, delay: 0.18 }); });
    this.chain.update(dt, c); if (this.chain.l < 2.4) this.see('chain', 'A siphonophore', c); for (const k of this.silver) { k.update(dt, c, FAR, cam); if (k.at.distanceTo(c) < 4.5) this.see('lantern', 'Lanternfish', k.at); }
  }
}
const FAR = new V3(0, 90, 0);
/** Lanternfish are the scad of more.js with another coat: dark backs, large eyes, and rows of small blue lights along the belly */
const LANTERN = { key: 'lantern', few: 0.5, paint: '{ float u = vL.y/.030; diffuseColor.rgb = mix(vec3(.30,.33,.36), vec3(.055,.06,.075), smoothstep(-.1, .5, u)); float e = length(vL.yz - vec2(.004, .090)); if (e < .0105) diffuseColor.rgb = e < .0066 ? vec3(.004) : vec3(.45,.55,.58); }', last: '{ vec2 q = vec2((vL.z + .07)/.016, vL.y/.030); float d = length(vec2(fract(q.x) - .5, (q.y + .62 + .10*sin(floor(q.x)))*1.5)), m = step(-.065, vL.z)*step(vL.z, .085), b = .55 + .45*sin(uwT*1.7 + floor(vUW.x*2.)*1.3 + floor(vUW.z*2.)*2.1); outgoingLight += vec3(.12,.62,1.)*(smoothstep(.34, .10, d)*2.2 + smoothstep(.95, .2, d)*.16)*m*b; }' };
