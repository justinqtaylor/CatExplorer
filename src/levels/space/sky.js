import * as THREE from 'three';
import STARS from './data/stars.bin?url';

// What is around the ship: the real stars, as they stand from four light years out (tools/ship/stars.py), the planet with the thin ring, and the star that lights it. The same picture as in the windows of the ship (levels/ship/outside.js), only that here one can look everywhere.

const V = THREE.Vector3;
/** Where the light comes from. The planet stands where it is seen from the round window */
export const SUN = new V(-0.42, 0.44, -0.79).normalize(), PLANET = new V(0.1457, 0.0412, 0.9885).normalize();
/** The sun of Earth, a star like the others. The dish has to point at it */
export const HOME = new V(-0.0696, 0.1486, 0.9864).normalize();
const TILT = 0.55, SIZE = 0.116;

const STAR_VS = /* glsl */`attribute vec2 star; uniform vec4 uPlanet; uniform float uPix; varying vec4 vC;
void main(){ vec3 d = position; float m = star.x*10.2 - 2., b = star.y*2.833 - .5, I = 4.2*pow(10., -.225*m); vC.rgb = mix(mix(vec3(.62, .76, 1.), vec3(1., .97, .92), clamp((b + .2)/.8, 0., 1.)), vec3(1., .70, .42), clamp((b - .6)/1.1, 0., 1.)); float s = 2.4 + 1.0*clamp(I - .3, 0., 3.2); vC.a = I; if (dot(d, uPlanet.xyz) > uPlanet.w) vC.a = 0.; gl_PointSize = s*uPix; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*d*30., 1.); }`;
const STAR_FS = /* glsl */`varying vec4 vC; void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = dot(q, q); gl_FragColor = vec4(vC.rgb*vC.a*exp(-r*2.6)*1.15*smoothstep(1., .5, r), 1.); }`;
const VS = /* glsl */`varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position, 1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const FS = /* glsl */`varying vec3 vP; uniform vec4 uPlanet; uniform vec3 uFrom, uRing, uPole; 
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
    float rim = pow(1. - max(-dot(n, d), 0.), 3.); col += vec3(.26, .32, .36)*rim*smoothstep(-.15, .5, sun)*.5 + vec3(.0011, .0014, .0018); c = mix(c, col, hit); }
  else { float e = (sqrt(off) - s)/s; vec3 n = normalize(d*b - uPlanet.xyz); c += vec3(.22, .29, .34)*exp(-e*80.)*smoothstep(-.1, .6, dot(n, uFrom))*.22; } // its air
  { float k = dot(uPlanet.xyz, uRing)/dot(d, uRing); vec3 q = d*k - uPlanet.xyz; float r = length(q)/s, w = k > 0. && (k < t || hit < .5) ? ring(r) : 0.; if (w > .001) { float l = dot(q, uFrom), sh = l < 0. ? .42 + .58*smoothstep(.70, 1.08, length(q - uFrom*l)/s) : 1.; c = mix(c, vec3(.50, .45, .38)*(.62*sh + .003), w*.85); } }
  { float a = acos(clamp(dot(d, uFrom), -1., 1.)); c += (vec3(1., .80, .56)*60.*smoothstep(.0112, .0098, a) + vec3(1., .62, .34)*(.55*exp(-a*46.) + .05*exp(-a*9.)))*(1. - hit); } // the star that all the light comes from: small, orange and near
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;


export class Sky {
  constructor(level) {
    const g = (this.group = new THREE.Group()), planet = (this.planet = { value: new THREE.Vector4(PLANET.x, PLANET.y, PLANET.z, Math.cos(SIZE)) }); this.level = level; this.pix = { value: 1 }; g.name = 'sky'; level.scene.add(g);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.ShaderMaterial({ uniforms: { uPlanet: planet, uFrom: { value: SUN }, uRing: { value: new V(-0.36, 0.84, -0.36).normalize() }, uPole: { value: new V(0, 1, 0) } }, vertexShader: VS, fragmentShader: FS, depthWrite: false, depthTest: false, side: THREE.BackSide })); this.dome.renderOrder = -9; this.dome.frustumCulled = false; g.add(this.dome);
  }
  async load() {
    const b = await (await fetch(STARS)).arrayBuffer(), v = new DataView(b), n = b.byteLength / 8, at = (i) => new V(v.getInt16(i * 8, true), v.getInt16(i * 8 + 2, true), v.getInt16(i * 8 + 4, true)).normalize();
    const s = at(0), up = new V(0, 0, 1), basis = (f, u) => { u.addScaledVector(f, -u.dot(f)).normalize(); return new THREE.Matrix4().makeBasis(f, u, new V().crossVectors(f, u)); }, A = basis(s, up), U = new V(0, 1, 0); U.addScaledVector(HOME, -U.dot(HOME)).normalize(); U.applyAxisAngle(HOME, TILT); const M = basis(HOME.clone(), U).multiply(A.transpose()), pos = new Float32Array(n * 3), star = new Uint8Array(n * 2);
    for (let i = 0; i < n; i++) { at(i).applyMatrix4(M).toArray(pos, i * 3); star[i * 2] = v.getUint8(i * 8 + 6); star[i * 2 + 1] = v.getUint8(i * 8 + 7); } this.dome.material.uniforms.uPole.value.copy(new V(-0.8677, -0.1981, 0.4560).applyMatrix4(M));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('star', new THREE.BufferAttribute(star, 2, true)); this.stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uPlanet: this.planet, uPix: this.pix }, vertexShader: STAR_VS, fragmentShader: STAR_FS, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); this.stars.frustumCulled = false; this.stars.renderOrder = -8; this.group.add(this.stars);
    this.group.traverse((o) => { o.userData.noWall = true; });
  }
  /** Always around the eye, so that nothing out there comes any nearer */
  update(cam) { this.dome.position.copy(cam.position); this.pix.value = Math.max(0.8, (this.level.game.renderer.domElement.height || 900) / 1000); }
}
