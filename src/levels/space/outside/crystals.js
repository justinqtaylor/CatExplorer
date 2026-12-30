import * as THREE from 'three';

// Ice that flies: chips where a paw has hit, and the long clouds that come out of the outlets. Every crystal flies straight on, because there is no air that could slow it down or whirl it around. They turn, and now and then one of them throws the light of the sun into her eyes. In the shadow of the ship they are dark.

const V = THREE.Vector3;
/** Whether the sun reaches a place: the same picture of the shadows that the ship uses */
const SHADE = /* glsl */`#include <packing>
uniform sampler2D tSun; uniform mat4 mSun; uniform float uShade;
float sunny(vec3 p){ vec4 q = mSun*vec4(p, 1.); q.xyz /= q.w; if (uShade < .5 || q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.; return step(q.z - .0015, unpackRGBAToDepth(textureLod(tSun, q.xy, 0.))); }`;
const DOT = /* glsl */`varying vec4 vC; void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC.rgb*exp(-r*2.2), 1.); }`;
const base = (uniforms, vertexShader, fragmentShader = DOT) => new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader, fragmentShader });
const lit = () => ({ tSun: { value: null }, mSun: { value: new THREE.Matrix4() }, uShade: { value: 0 }, uPix: { value: 9 }, uT: { value: 0 } });
/** Before every picture: where the sun gets to, and how large a dot is */
function follow(u, level) { const s = level.sun.shadow; u.tSun.value = s.map?.texture || null; u.uShade.value = s.map ? 1 : 0; u.mSun.value.copy(s.matrix); u.uPix.value = (level.game.renderer.domElement.height || 900) / (level.game.settings.quality === 'low' ? 55 : 100); /* Low draws fewer dots and larger ones */ }

/** Chips: a handful at a time, up to 360 in the air. They only need to be told where they start and which way they fly */
export class Chips {
  constructor(level, n = 360) {
    this.level = level; this.n = n; this.i = 0; const g = (this.g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('go', new THREE.BufferAttribute(new Float32Array(n * 4).fill(-99), 4)); this.u = lit();
    this.m = new THREE.Points(g, base(this.u, `${SHADE} attribute vec4 go; uniform float uT, uPix; varying vec4 vC; void main(){ float t = uT - go.w, h = fract(go.w*7.13 + go.x*3.1 + go.y*5.7), life = 3. + h*5.; vec3 p = position + go.xyz*t; vec4 m = viewMatrix*vec4(p, 1.); float s = uPix*(.9 + 2.2*h)/max(-m.z, .3); float g = pow(abs(sin(h*40. + t*(3. + h*7.))), 10.), a = step(0., t)*(1. - smoothstep(life*.5, life, t)); vC = vec4(vec3(.86, .95, 1.)*a*min(s, 1.)*(.20 + (.35 + 2.2*g)*sunny(p)), 1.); gl_PointSize = a > 0. ? clamp(s, 1., 6.*uPix/9.) : 0.; gl_Position = projectionMatrix*m; }`)); this.m.frustumCulled = false; this.m.userData.noWall = true; this.m.visible = false; level.scene.add(this.m);
  }
  /** `way`: where most of them go, `wide`: how much they scatter, in meters a second */
  burst(at, way, n = 30, wide = 1, r = 0.12) { const P = this.g.attributes.position, G = this.g.attributes.go, d = (this.d ||= new V()); for (let k = 0; k < n; k++) { const i = (this.i = (this.i + 1) % this.n); d.randomDirection(); P.setXYZ(i, at.x + d.x * r, at.y + d.y * r, at.z + d.z * r); d.multiplyScalar(wide * (0.25 + Math.random())).addScaledVector(way, 0.3 + Math.random() * 0.9); G.setXYZW(i, d.x, d.y, d.z, this.u.uT.value + Math.random() * 0.05); } P.needsUpdate = G.needsUpdate = true; this.left = 9; this.m.visible = true; }
  update(dt) { if (!this.m.visible) return; this.u.uT.value += dt; follow(this.u, this.level); if ((this.left -= dt) < 0) this.m.visible = false; }
}

/** One cloud. It starts at `at` and goes along `axis`; after `free` meters it has left the gap between the tanks, spreads out and leans over to `lean` */
const PATH = /* glsl */`uniform vec3 uAt, uAxis, uLean; uniform float uFree;
float wide(float z){ return .07 + .085*min(z, uFree) + .36*max(z - uFree, 0.); }
vec3 along(float z){ return uAt + uAxis*z + uLean*max(z - uFree, 0.)*.50; }`;
const JET = /* glsl */`${SHADE} ${PATH} attribute vec4 one; uniform float uT, uPix, uFrom, uTo, uFlow; uniform vec3 uU, uV; uniform vec4 uBall; varying vec4 vC;
void main(){
  float life = 10., t = mod(uT - one.x*life, life), born = uT - t, speed = 3.2 + 3.4*one.w, z = speed*t, a = one.y*6.2832;
  float on = step(uFrom, born)*step(born, uTo)*step(fract(one.w*91.7 + one.y*13.), uFlow);
  vec3 p = along(z) + (uU*cos(a) + uV*sin(a))*sqrt(one.z)*wide(z);
  vec3 b = p - uBall.xyz; float l = length(b); if (l < uBall.w) p = uBall.xyz + b/max(l, 1e-3)*uBall.w; // they slide along her bubble
  vec4 m = viewMatrix*vec4(p, 1.); float d = max(-m.z, .3), s = uPix*(1.8 + 3.8*one.w)/d, g = pow(abs(sin(one.x*63. + uT*(2. + one.y*6.))), 26.), fade = smoothstep(0., .25, t)*(1. - smoothstep(life*.45, life, t));
  vec3 c = mix(vec3(1., .93, .84), .55 + .45*cos(6.2832*(one.y + vec3(0., .33, .67))), .28*g); vC = vec4(c*on*fade*min(s, 1.)*(.055 + (.34 + 6.5*g)*sunny(p)), 1.);
  gl_PointSize = on*fade > .001 ? clamp(s, 1., 5.*uPix/9.) : 0.; gl_Position = projectionMatrix*m;
}`;
/** The fine dust of ice between the crystals: soft round pictures one behind the other along its way, each as wide as the cloud is there. What is in them belongs to the place in the world, so they grow together to one cloud */
const DUST_V = /* glsl */`${PATH} attribute float far; varying vec3 vP; varying vec2 vQ; varying float vK;
void main(){ vec3 c = along(far); float r = wide(far)*2.3 + .12, d = distance(c, cameraPosition); vQ = position.xy; vP = c + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])*position.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1])*position.y)*r; vK = smoothstep(.15, 1., d/(r + .8)); gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const DUST_F = /* glsl */`${SHADE} ${PATH} uniform float uT, uFrom, uTo, uFlow; uniform vec3 uSun; varying vec3 vP; varying vec2 vQ; varying float vK;
float h3(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
void main(){
  float q = dot(vQ, vQ); if (q > 1.) discard; float z = max(dot(vP - uAt, uAxis), 0.), R = wide(z), age = z/5.; vec3 s = (vP - along(z))/R; float r = dot(s, s), born = uT - age;
  float on = smoothstep(uFrom, uFrom + .5, born)*(1. - smoothstep(uTo - 1.2, uTo, born)); if (on < .002) discard;
  float ray = n3(normalize(s + .001)*5. + 3.)*.6 + n3(normalize(s + .001)*13. + 9.)*.4, puff = n3(s*2.2 + uAxis*(z*.5/R - uT*1.6)); // straight rays, because there is nothing out here to whirl it around
  float a = exp(-r*1.9)*(1. - q)*(.35 + 1.1*ray*ray + .5*puff)/pow(R + .35, .85)*(1. - smoothstep(16., 46., z)), k = pow(max(dot(normalize(vP - cameraPosition), uSun), 0.), 5.);
  gl_FragColor = vec4(vec3(1., .94, .87)*a*on*vK*uFlow*(.012 + sunny(vP)*(.21 + .34*k)), 1.);
}`;
export class Jet {
  constructor(level, o) {
    this.level = level; const low = level.game.settings.quality === 'low', u = (this.u = { ...lit(), uFrom: { value: 1e6 }, uTo: { value: 2e6 }, uFlow: { value: 1 }, uFree: { value: o.free }, uAt: { value: o.at }, uAxis: { value: o.axis }, uLean: { value: o.lean }, uU: { value: new V() }, uV: { value: new V() }, uBall: { value: new THREE.Vector4(0, 0, 0, 0) }, uSun: { value: level.sunDir } }); u.uT.value = 50; u.uU.value.crossVectors(o.axis, new V(0.3, 0.1, 0.9)).normalize(); u.uV.value.crossVectors(o.axis, u.uU.value);
    const n = low ? 2400 : level.photo ? 11000 : 6000, g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('one', new THREE.BufferAttribute(a, 4));
    const far = []; for (let z = 0.1, k = low ? 0.75 : 0.42; z < 44; z += Math.max(0.12, (0.07 + 0.085 * Math.min(z, o.free) + 0.36 * Math.max(z - o.free, 0)) * k)) far.push(z); const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('far', new THREE.InstancedBufferAttribute(new Float32Array(far), 1)); q.instanceCount = far.length;
    this.parts = [new THREE.Points(g, base(u, JET)), new THREE.Mesh(q, base({ ...u, uFlow: { value: 1 } }, DUST_V, DUST_F))]; this.thick = this.parts[1].material.uniforms.uFlow; this.thick.value = (low ? 1.7 : 1); this.full = this.thick.value; this.parts.forEach((m, i) => { m.frustumCulled = false; m.userData.noWall = true; m.visible = false; m.renderOrder = 4 - i; level.scene.add(m); });
  }
  /** `flow`: 1 is everything it has got. `secs`: how long, or for good */
  start(flow = 1, secs = 1e6) { const u = this.u; u.uFlow.value = flow; this.thick.value = this.full * flow; u.uFrom.value = u.uT.value; u.uTo.value = u.uT.value + secs; this.on = true; this.left = secs + 11; for (const p of this.parts) p.visible = true; }
  /** One that has been running for a long time already */
  always(flow) { this.start(flow); this.u.uFrom.value -= 20; }
  update(dt, ball) { if (!this.on) return; const u = this.u; u.uT.value += dt; follow(u, this.level); if (ball) u.uBall.value.set(ball.c.x, ball.c.y, ball.c.z, ball.size * 1.02); else u.uBall.value.w = 0; if ((this.left -= dt) < 0) { this.on = false; for (const p of this.parts) p.visible = false; } }
}
