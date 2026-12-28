import * as THREE from 'three';
import { shared } from '../../world/materials.js';
import { damp } from '../../core/util.js';

// The white. There is no floor in it, no edge and no up or down, only light: a little warmer where it comes from, a little cooler on the other side, and never quite still.
// Whatever dissolves in here takes the color that the white has right behind it. So the white is a function of the way one looks, and everything uses the same one.
// `uTense`: how strongly it pulls, 0 to 1. `uOpen`: how wide the way out stands open. `uTo`: where that is. `uRun`: how far the light has run toward it.

const V = THREE.Vector3, v = new V(), a = new V();
export const LIGHT = new V(-0.46, 0.76, 0.46).normalize();
export const U = { uTime: shared.uTime, uTense: { value: 0 }, uOpen: { value: 0 }, uRun: { value: 0 }, uWarm: { value: 0 }, uTo: { value: new V(0, 0, 1) }, uToA: { value: new V(1, 0, 0) }, uToB: { value: new V(0, 1, 0) }, uFrom: { value: LIGHT } };
export const VOID = /* glsl */`
uniform float uTime, uTense, uOpen, uRun, uWarm; uniform vec3 uTo, uToA, uToB, uFrom;
float vh(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(vh(i), vh(i + e.yxx), f.x), mix(vh(i + e.xyx), vh(i + e.yyx), f.x), f.y), mix(mix(vh(i + e.xxy), vh(i + e.yxy), f.x), mix(vh(i + e.xyy), vh(i + e.yyy), f.x), f.y), f.z); }
vec3 voidAt(vec3 d){
  float t = uTime, n = vn(d*1.6 + vec3(t*.020, 9. - t*.013, 4.)), m = vn(d*3.7 + n*1.4 + vec3(5. - t*.024, 3., t*.018)), w = smoothstep(-.75, .95, dot(d, uFrom) + (n - .5)*.9);
  vec3 c = mix(vec3(.80, .845, .925), vec3(1.10, 1.085, 1.055), w)*(.955 + .09*m); c = mix(c, c*vec3(1.05, 1., .90), uWarm*w);
  if (uTense > .001) {
    float z = clamp(dot(d, uTo), -1., 1.), r = acos(z), l = log(r + .05); vec2 e = vec2(dot(d, uToA), dot(d, uToB))/max(sqrt(1. - z*z), 1e-3);
    float s = vn(vec3(e*3.1, l*1.3 + uRun))*.55 + vn(vec3(e*9.7, l*1.9 + uRun*1.5 + 7.))*.45, q = smoothstep(.15, 2.3, r);
    c *= mix(vec3(1.), mix(vec3(.93, .965, 1.), vec3(.40, .50, .70), q), uTense); c *= 1. - uTense*.42*smoothstep(.42, .78, s)*smoothstep(.02, .55, r); c += vec3(1., 1.02, 1.06)*uTense*.7*exp(-r*r*5.);
    if (uOpen > .001) { // the way out: a round place where there is no white any more
      float o = r/(uOpen*3.5), sw = atan(e.y, e.x) + 2.3*log(o + .07) + uRun*.8, arm = pow(.5 + .5*sin(sw*3.), 2.), g = o + (s - .5)*.30;
      vec3 deep = vec3(.0045, .0070, .0150) + vec3(.03, .13, .36)*arm*s*smoothstep(.10, .95, o)*1.6 + vec3(.40, .72, 1.25)*pow(smoothstep(.45, 1.02, g), 3.)*.9; float gone = smoothstep(.55, .95, uOpen); deep = mix(deep, vec3(.0012, .0018, .0040), gone);
      c = mix(c, deep, 1. - smoothstep(.86, 1.06, g)); c += vec3(.45, .70, 1.)*exp(-pow((g - 1.)*7., 2.))*.5*(1. - gone); }
  }
  return c;
}`;

export class Void {
  constructor(level) {
    this.level = level; const g = (this.group = new THREE.Group()); level.scene.add(g); this.tense = this.wantTense = 0; this.warm = this.wantWarm = 0; this.way = new V(0, 0, 1);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 32), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*viewMatrix*vec4(position + cameraPosition, 1.); }',
      fragmentShader: `varying vec3 vD; ${VOID} void main(){ vec3 c = voidAt(normalize(vD)); c += (vh(gl_FragCoord.xyx + fract(uTime)*61.) - .5)*.007*(.2 + c); gl_FragColor = vec4(c, 1.); }` })); // the grain hides the steps between two shades that are nearly the same
    this.dome.renderOrder = -20; this.dome.frustumCulled = false; this.dome.userData.noWall = true; g.add(this.dome); this.#motes();
  }
  /** Something small floats everywhere, so that one can tell that one is moving. It is always the same few around the eye: whatever is left behind comes in again on the other side */
  #motes() {
    const N = 1500, B = 15, p = new Float32Array(N * 3), k = new Float32Array(N * 3), R = Math.random; for (let i = 0; i < N; i++) { p.set([R() * B, R() * B, R() * B], i * 3); k.set([R(), R() ** 3, R()], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('kind', new THREE.BufferAttribute(k, 3));
    this.uPix = { value: 900 }; this.flow = { value: new V() }; this.puffs = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) }; this.motes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uPix: this.uPix, uFlow: this.flow, uPuff: this.puffs },
      vertexShader: `attribute vec3 kind; uniform float uPix; uniform vec3 uFlow; uniform vec4 uPuff[4]; varying vec4 vC; ${VOID}
        void main(){ float t = uTime*.12 + kind.x*40.; vec3 p = position + uFlow*(.6 + kind.x*.8) + vec3(sin(t + kind.z*9.), sin(t*.8 + kind.x*7.), cos(t*.9 + kind.y*5.))*.35; vec3 e = mod(p - cameraPosition + ${(B / 2).toFixed(1)}, ${B.toFixed(1)}) - ${(B / 2).toFixed(1)}, w = cameraPosition + e;
          for (int i = 0; i < 4; i++) { vec3 q = w - uPuff[i].xyz; w += q/max(length(q), .05)*uPuff[i].w*exp(-dot(q, q)*1.6); }
          vec4 m = viewMatrix*vec4(w, 1.); float d = length(e), blur = 1. + 5.*(1. - smoothstep(.4, 1.8, d)); gl_Position = projectionMatrix*m; gl_PointSize = (.006 + .022*kind.y)*blur*uPix/max(.15, -m.z);
          vec3 c = voidAt(normalize(e)); float dark = dot(c, vec3(.3333)); vec3 tint = mix(vec3(.50, .56, .70), vec3(.80, .66, .42), step(.62, kind.z)); vC.rgb = mix(c*tint, vec3(.75, .92, 1.25)*1.1, 1. - smoothstep(.25, .7, dark)); vC.a = (.55 + .35*kind.x)*(1. - smoothstep(${(B / 2 - 2.5).toFixed(1)}, ${(B / 2).toFixed(1)}, d))*smoothstep(.2, .7, d)/pow(blur, 1.5); }`,
      fragmentShader: 'varying vec4 vC; void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC.rgb, vC.a*pow(1. - r, 1.3)); }' })); this.motes.frustumCulled = false; this.motes.renderOrder = 5; this.motes.userData.noWall = true; this.group.add(this.motes); this.n = 0;
  }
  /** Something has been moved here: the small things around it give way, and settle again */
  puff(at, k = 0.5) { const p = this.puffs.value[(this.n = (this.n + 1) % 4)]; p.set(at.x, at.y, at.z, 0.01); p.want = k; }
  /** Where it pulls to */
  aim(d) { this.way.copy(d).normalize(); U.uTo.value.copy(this.way); a.set(0, 1, 0).cross(d).normalize(); U.uToA.value.copy(a); U.uToB.value.copy(v.copy(d).normalize().cross(a)); }
  quality(q) { this.motes.geometry.setDrawRange(0, { high: 1500, medium: 1000, low: 600 }[q]); }
  update(dt) {
    const G = this.level.game, calm = this.level.calm; this.tense = damp(this.tense, this.wantTense, this.wantTense > 0.8 ? 0.7 : 0.45, dt); this.warm = damp(this.warm, this.wantWarm, 0.6, dt); U.uTense.value = this.tense; U.uWarm.value = this.warm; const go = calm ? 0.05 : 0.05 + this.tense * 0.55 + U.uOpen.value * 0.9; U.uRun.value += dt * go;
    this.flow.value.addScaledVector(U.uTo.value, dt * this.tense * (calm ? 0.1 : 0.5 + this.tense * 1.6 + U.uOpen.value * 5)); this.uPix.value = G.renderer.domElement.height / (2 * Math.tan((G.camera.fov * Math.PI) / 360)); for (const p of this.puffs.value) { p.want = (p.want || 0) * Math.exp(-dt * 0.9); p.w = damp(p.w, p.want, 5, dt); }
  }
  /** The light that everything in here gets from all sides, as a picture for whatever shines */
  env(r) { const s = new THREE.Scene(), m = this.dome.clone(); s.add(m); const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(s, 0.02).texture; pm.dispose(); return t; }
}
