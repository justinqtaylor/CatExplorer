import * as THREE from 'three';
import { DECK, P, STEP, level } from './plan.js';
import { RAIL } from './light.js';
import { ROOM } from './matter.js';
import STARS from './data/stars.bin?url';

// What there is to see through the round window: the real stars, as they stand from four light years out (tools/ship/stars.py), one planet with a thin ring, and the sun, which is a star like the others. Somebody has drawn a circle on the glass round it.
// The circle fits when one looks from the bench under the window, or from right behind a cat who sits there. From everywhere else the sun has moved out of it.

const W = P.window, Y = DECK.commons.y + W.y, Z = P.hull + 0.38, EYE = new THREE.Vector3(0, DECK.commons.y + 1.55, 9.86), V = THREE.Vector3;
/** A place on the glass, seen from inside: x to the right, y up from its middle, in meters */
const glass = (x, y) => new V(-x, Y + y, Z), toward = (x, y) => glass(x, y).sub(EYE).normalize();
const SUN = [0.22, 0.46], PLANET = [-0.46, 0.12], TILT = 0.55;

const STAR_VS = /* glsl */`attribute vec2 star; uniform vec4 uPlanet; uniform float uPix; varying vec4 vC;
void main(){ vec3 d = position; float m = star.x*10.2 - 2., b = star.y*2.833 - .5, I = 2.6*pow(10., -.235*m); vC.rgb = mix(mix(vec3(.62, .76, 1.), vec3(1., .97, .92), clamp((b + .2)/.8, 0., 1.)), vec3(1., .70, .42), clamp((b - .6)/1.1, 0., 1.)); float s = 2.1 + 1.1*clamp(I - .3, 0., 2.6); vC.a = I; if (dot(d, uPlanet.xyz) > uPlanet.w) vC.a = 0.; gl_PointSize = s*uPix; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*d*30., 1.); }`;
const STAR_FS = /* glsl */`varying vec4 vC; void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = dot(q, q); gl_FragColor = vec4(vC.rgb*vC.a*exp(-r*2.6)*1.15*smoothstep(1., .5, r), 1.); }`;
const VS = /* glsl */`varying vec3 vP, vN; void main(){ vP = (modelMatrix*vec4(position, 1.)).xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const FS = /* glsl */`varying vec3 vP, vN; uniform vec4 uPlanet; uniform vec3 uFrom, uRing, uPole; uniform vec4 uBurst; uniform samplerCube uCube; uniform float uCubeK, uMain; uniform vec3 uProbe; uniform vec4 uRoom; ${ROOM}
float h3(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0., k = .5; for (int i = 0; i < 6; i++) { a += k*n3(p); p = p*2.03 + 7.1; k *= .5; } return a; }
/** How dense the ring is, r radii of the planet away from its middle */
float ring(float r){ return (smoothstep(1.50, 1.52, r)*smoothstep(1.700, 1.690, r)*(.55 + .45*n3(vec3(r*70., 3., 1.))) + .30*smoothstep(1.735, 1.742, r)*smoothstep(1.79, 1.78, r))*.8; }
void main(){
  vec3 d = normalize(vP - cameraPosition), c = vec3(0.); float s = sqrt(1. - uPlanet.w*uPlanet.w), b = dot(d, uPlanet.xyz), off = 1. - b*b, px = fwidth(off) + 1e-7;
  { float g = asin(clamp(dot(d, uPole), -1., 1.)); float w = exp(-g*g*34.); float dust = fbm(d*9. + 3.); c += vec3(.0105, .0098, .0100)*w*smoothstep(.25, .85, dust + .12)*(.6 + .8*fbm(d*31.)); } // the Milky Way, where it is thinnest
  float hit = smoothstep(px, -px, off - s*s), t = b - sqrt(max(s*s - off, 0.));
  if (hit > 0.) {
    vec3 n = normalize(d*t - uPlanet.xyz), q = vec3(dot(n, normalize(cross(uRing, uFrom))), dot(n, uRing), dot(n, normalize(cross(cross(uRing, uFrom), uRing)))); float sun = dot(n, uFrom);
    float y = q.y + .030*(fbm(q*vec3(3., 7., 3.) + 5.) - .5) + .010*sin(atan(q.x, q.z)*9. + q.y*30.), band = fbm(vec3(y*9., 1.7, 4.2)), fine = fbm(vec3(y*46., .7, 9.)), swirl = fbm(q*vec3(7., 26., 7.) + 3.*fbm(q*vec3(4., 9., 4.)));
    vec3 al = mix(vec3(.085, .105, .120), vec3(.235, .255, .245), smoothstep(.30, .66, band)); al = mix(al, vec3(.46, .415, .34), smoothstep(.50, .74, band*.7 + fine*.34)*.8); al *= .74 + .52*swirl; al = mix(al, vec3(.10, .125, .145), smoothstep(.62, .95, abs(q.y))*.7);
    float lit = smoothstep(-.10, .75, sun)*max(sun + .06, 0.); vec3 col = al*lit*2.1*mix(vec3(1., .60, .40), vec3(1., .95, .88), smoothstep(.0, .35, sun));
    { float k = -dot(n, uRing)/(abs(dot(uFrom, uRing)) < 1e-3 ? 1e-3 : dot(uFrom, uRing)); if (k > 0.) col *= 1. - .75*ring(length(n + uFrom*k)); }
    float rim = pow(1. - max(-dot(n, d), 0.), 3.); col += vec3(.26, .32, .36)*rim*smoothstep(-.15, .5, sun)*.5 + vec3(.0011, .0014, .0018);
    if (uBurst.w > 0.) { float w = max(dot(n, normalize(uBurst.xyz - uPlanet.xyz - uPlanet.xyz*.04)), 0.); col += uBurst.w*vec3(1., .97, .92)*(al*w*1.6 + rim*w*1.2); } // the white light, on the side where it was
    c = mix(c, col, hit); }
  else { float e = (sqrt(off) - s)/s; vec3 n = normalize(d*b - uPlanet.xyz); c += vec3(.22, .29, .34)*exp(-e*80.)*(smoothstep(-.1, .6, dot(n, uFrom))*.22 + uBurst.w*smoothstep(-.1, .7, dot(n, normalize(uBurst.xyz - uPlanet.xyz*b)))*1.6); } // its air
  { float k = dot(uPlanet.xyz, uRing)/dot(d, uRing); vec3 q = d*k - uPlanet.xyz; float r = length(q)/s, w = k > 0. && (k < t || hit < .5) ? ring(r) : 0.; if (w > .001) { float l = dot(q, uFrom), sh = l < 0. ? .42 + .58*smoothstep(.70, 1.08, length(q - uFrom*l)/s) : 1.; c = mix(c, vec3(.50, .45, .38)*(.62*sh + .003), w*.85); } }
  // a little of the room in the glass
  vec3 N = normalize(vN); c += room(vP, reflect(d, N), .08)*uMain*(.010 + .30*pow(1. - abs(dot(d, N)), 5.));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The pencil on the glass: a circle, drawn twice because the first one was not round, what it is, and a stroke for every year */
function drawing() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5; x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  const line = (P2, w = 5) => { const p = new THREE.CatmullRomCurve3(P2.map(([a, b]) => new V(a, b, 0))).getPoints(P2.length * 14); for (let i = 1; i < p.length; i++) { x.globalAlpha = 0.72 + rnd() * 0.5; x.lineWidth = w * (0.85 + rnd() * 0.35); x.beginPath(); x.moveTo(p[i - 1].x, p[i - 1].y); x.lineTo(p[i].x, p[i].y); x.stroke(); } };
  const turn = (r, a0, n, e) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / (n - 1)) * 6.6; return [256 + Math.cos(a) * (r + e * Math.sin(a * 2 + 1) + i * 0.15), 170 + Math.sin(a) * (r * 0.96 - e * Math.sin(a + 2))]; }); line(turn(92, -1.9, 22, 4)); line(turn(97, -1.2, 22, -5), 4);
  const at = (X, w) => (list) => list.forEach((q) => line(q.map(([a, b]) => [X + a * w, 372 - b * w]), 5)); at(150, 40)([[[0, 1.9], [-0.05, 0.9], [-0.02, 0]], [[0, 0.55], [0.35, 1], [0.66, 0.8], [0.68, 0]]]); at(204, 40)([[[0.42, 1], [0.02, 0.75], [0.06, 0.12], [0.5, 0], [0.86, 0.4], [0.7, 0.92], [0.42, 1]]]); at(262, 40)([[[0, 1], [0.02, 0.5], [0, 0]], [[0.02, 0.6], [0.32, 1], [0.52, 0.8], [0.54, 0]], [[0.54, 0.6], [0.86, 1], [1.08, 0.8], [1.12, 0.05]]]); at(330, 40)([[[0.06, 0.5], [0.72, 0.6], [0.6, 0.98], [0.2, 0.92], [0.02, 0.45], [0.3, 0.02], [0.8, 0.16]]]);
  let X = 168; for (let i = 0; i < 11; i++) { if (i % 5 === 4) { line([[X - 62, 446 + rnd() * 6], [X - 24, 428], [X + 4, 416 + rnd() * 6]], 4.5); X += 26; continue; } line([[X + rnd() * 4, 410 + rnd() * 5], [X + rnd() * 3, 430], [X + rnd() * 4, 452 + rnd() * 5]], 4.5); X += 15; }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

/** The window of the bridge: one large pane on each of its three sides, leaning in. The bars in front of it belong to the room. out: how far outside of them */
export function pane(out) {
  const B = P.bow, y = DECK.bridge.y, n = P.rooms.bridge.n, T = Math.tan(STEP / 2), l = Math.hypot(B.z0 - B.z1, B.y1 - B.y0), ny = -(B.z0 - B.z1) / l, nz = -(B.y1 - B.y0) / l, pos = [], nor = [], index = []; for (let i = -n; i <= n; i++) { const a = i * STEP, s = Math.sin(a), c = Math.cos(a), k = pos.length / 3; for (const [z, h, x] of [[B.z0, B.y0, -1], [B.z0, B.y0, 1], [B.z1, B.y1, 1], [B.z1, B.y1, -1]]) { const X = x * z * T, D = z - nz * out; pos.push(s * D + c * X, y + h - ny * out, c * D - s * X); nor.push(s * nz, ny, c * nz); } index.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g;
}

export class Outside {
  constructor(level, probe, high) {
    this.level = level; const g = (this.group = new THREE.Group()), pd = toward(...PLANET), size = 0.116, planet = { value: new THREE.Vector4(pd.x, pd.y, pd.z, Math.cos(size)) }, S = toward(...SUN); g.name = 'outside'; this.pix = { value: 1 }; this.mat = { uPlanet: planet, uBurst: { value: new THREE.Vector4(0, 0, 1, 0) } }; /* uBurst: where the white light is, see tern.js */
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(W.r - 0.02, 64), new THREE.ShaderMaterial({ uniforms: { ...this.mat, uFrom: { value: new V(-0.42, 0.44, -0.79).normalize() }, uRing: { value: new V(-0.36, 0.84, -0.36).normalize() }, uPole: { value: new V() }, uCube: probe.cube, uCubeK: probe.k, uProbe: { value: probe.at }, uRoom: { value: probe.room }, uMain: RAIL.uMain }, vertexShader: VS, fragmentShader: FS, depthWrite: false })); this.disc.position.set(0, Y, Z); this.disc.rotation.y = Math.PI; this.disc.renderOrder = -3;
    if (high) { this.high = new THREE.Mesh(pane(0.1), this.disc.material.clone()); Object.assign(this.high.material.uniforms, this.disc.material.uniforms, { uCube: high.cube, uCubeK: high.k, uProbe: { value: high.at }, uRoom: { value: high.room } }); this.high.renderOrder = -3; this.high.frustumCulled = false; g.add(this.high); }
    const ink = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.40), new THREE.MeshBasicMaterial({ map: drawing(), transparent: true, color: new THREE.Color(0.36, 0.35, 0.33), depthWrite: false })); ink.position.copy(glass(SUN[0], SUN[1])); ink.position.y -= (0.40 * (256 - 170)) / 512; ink.position.z -= 0.012; ink.rotation.y = Math.PI; ink.renderOrder = 3; this.ink = ink; g.add(this.disc, ink); for (const o of g.children) o.userData.noWall = true; this.sun = S; level.scene.add(g);
  }
  async load() {
    const b = await (await fetch(STARS)).arrayBuffer(), v = new DataView(b), n = b.byteLength / 8, at = (i) => new V(v.getInt16(i * 8, true), v.getInt16(i * 8 + 2, true), v.getInt16(i * 8 + 4, true)).normalize();
    // Turned so that the sun stands behind its circle, and north a little to the right of up
    const s = at(0), up = new V(0, 0, 1), basis = (f, u) => { u.addScaledVector(f, -u.dot(f)).normalize(); return new THREE.Matrix4().makeBasis(f, u, new V().crossVectors(f, u)); }, A = basis(s, up), S = this.sun, U = new V(0, 1, 0); U.addScaledVector(S, -U.y * S.y).normalize(); U.applyAxisAngle(S, TILT); const M = basis(S.clone(), U).multiply(A.transpose()), pos = new Float32Array(n * 3), star = new Uint8Array(n * 2);
    for (let i = 0; i < n; i++) { at(i).applyMatrix4(M).toArray(pos, i * 3); star[i * 2] = v.getUint8(i * 8 + 6); star[i * 2 + 1] = v.getUint8(i * 8 + 7); } this.disc.material.uniforms.uPole.value.copy(new V(-0.8677, -0.1981, 0.4560).applyMatrix4(M)); // the pole of the Milky Way
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('star', new THREE.BufferAttribute(star, 2, true)); this.stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uPlanet: this.mat.uPlanet, uPix: this.pix }, vertexShader: STAR_VS, fragmentShader: STAR_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.stars.frustumCulled = false; this.stars.renderOrder = 2; this.stars.userData.noWall = true; this.group.add(this.stars);
  }
  update(cam) { const y = cam.position.y, on = level(y); this.group.visible = on !== 'hold' && on !== 'engines' && (y < 24 || on !== 'commons'); this.disc.visible = this.ink.visible = on === 'commons'; if (this.high) this.high.visible = on === 'bridge'; this.pix.value = Math.max(0.8, (this.level.game.renderer.domElement.height || 900) / 1000); }
}
