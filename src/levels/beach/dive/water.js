import * as THREE from 'three';
import { TAU, rng } from '../../../core/util.js';

// What water does to light. y = 0 is the surface, everything is in meters. Red is gone after a few meters, green later, blue last, on the way down as well as on the way to the eye.
// Every material down here goes through wet(): it takes the sun through the waves (the bright net that moves over the sand), the light that comes from all around, the small light of the bubble, and the haze.

const V3 = THREE.Vector3;
/** Where the sun is, seen from under water: the same afternoon sun as above, bent steeper by the surface. */
export const SUN = new V3(-0.46, 0.74, -0.5).normalize(); { const h = Math.hypot(SUN.x, SUN.z), s = h / 1.333; SUN.set((SUN.x / h) * s, Math.sqrt(1 - s * s), (SUN.z / h) * s); }
export const TILE = 7.5; // meters after which the waves repeat
const fix = (a) => a.map((v) => v.toFixed(5)).join(), DOWN = [0.058, 0.021, 0.014], AWAY = [0.108, 0.040, 0.0265];
/** Below 30 meters it gets dark quickly here, much sooner than in the real sea: what is down there is for somebody who brings a light, see deep.js. */
export const gone = (d) => Math.exp(-0.2 * Math.max(0, d - 30));
/** How much light is left after d meters straight down. */
export const down = (d, out = new THREE.Color()) => out.setRGB(...DOWN.map((k) => Math.exp(-k * Math.max(0, d))));

export const U = { uwT: { value: 0 }, uwNet: { value: null }, uwLamp: { value: new THREE.Vector4(0, 0, 0, 0) }, uwEye: { value: 0 }, /* the orb that goes round her bubble: where, and how bright */ uwOrb: { value: new THREE.Vector4(0, -999, 0, 0) }, uwSurge: { value: new THREE.Vector2() }, uwD0: { value: new THREE.Color(1, 1, 1) } }; // uwD0: how much of the sun is gone already in the color of the lamp that stands for it, because the cat needs that
export const GLSL = `
uniform float uwT, uwEye; uniform vec3 uwD0; uniform sampler2D uwNet; uniform vec4 uwLamp, uwOrb;
const vec3 uwSun = vec3(${fix([SUN.x, SUN.y, SUN.z])});
/* A direction. Where there is none, as at the very rim of some meshes, it is n and not a black dot */
vec3 whole(vec3 v, vec3 n){ float l = dot(v, v); return l > 1e-12 ? v*inversesqrt(l) : n; }
float uwGone(float d){ return exp(-.2*max(d - 30., 0.)); }
vec3 uwDown(float d){ return exp(-vec3(${fix(DOWN)})*max(d, 0.)); }
/* The color of the water itself, looking along v from d meters down */
vec3 uwWater(vec3 v, float d){
  float s = max(dot(v, uwSun), 0.); vec3 c = mix(vec3(.0020,.024,.120), vec3(.0075,.125,.335), smoothstep(-.95, .12, v.y));
  c += vec3(.030,.250,.360)*pow(max(v.y, 0.), 1.7)*1.25 + vec3(.05,.20,.25)*(pow(s, 5.)*.55 + pow(s, 26.)*.6);
  return c*exp(-vec3(.045,.016,.010)*max(d - 4., 0.))*uwGone(d - v.y*6.);
}
vec3 uwHaze(vec3 c, vec3 p){ vec3 v = p - cameraPosition; float l = length(v); vec3 T = exp(-vec3(${fix(AWAY)})*l); return c*T + uwWater(v/max(l, 1e-3), -cameraPosition.y)*(1. - T); }
/* The net of light that the waves throw on whatever is below: 1 on the average */
vec3 uwCaustic(vec3 p, float soft){
  float d = max(-p.y, 0.); vec2 q = (p.xz + uwSun.xz*(d/uwSun.y))/${TILE.toFixed(2)}; float l = soft + d*.055; vec2 e = uwSun.xz*(.0011 + d*.00012);
#ifdef UW_FINE
  vec3 c = vec3(textureLod(uwNet, q - e, l).r, textureLod(uwNet, q, l).r, textureLod(uwNet, q + e, l).r); c = mix(c, textureLod(uwNet, q.yx*.61 + .37, l + .6).rrr, .28);
#else
  vec3 c = textureLod(uwNet, q, l + .4).rrr;
#endif
  return mix(vec3(1.), c, smoothstep(0., 1.6, d)*mix(1.05, .62, smoothstep(5., 22., d)));
}
/* What comes from all around, for something that faces n */
vec3 uwAround(vec3 n, float d){ float u = n.y*.5 + .5; vec3 c = mix(vec3(.105,.175,.215), vec3(.54,.80,.92), u*u); float s = max(dot(n, uwSun), 0.); c += vec3(.12,.20,.20)*s; return c*uwDown(d*1.05)*uwGone(d); }
/* The bubble gives a little light of its own, so near it things have the colors that the water has swallowed */
vec3 uwNear(vec3 p, vec3 n){ vec3 v = uwLamp.xyz - p, o = vec3(0.); float l = length(v); if (uwOrb.w > 0.) { vec3 w = uwOrb.xyz - p; float q = length(w); o = vec3(1.22,.95,.60)*uwOrb.w*(max(dot(n, w/max(q, .01)), 0.)*.82 + .18)*exp(-vec3(${fix(AWAY)})*q*1.2)/(2.2 + q*q*.058)*smoothstep(34., 13., q); } return o + vec3(1.10,.93,.74)*uwLamp.w*(max(dot(n, v/max(l, .01)), 0.)*.75 + .25)*exp(-vec3(${fix(AWAY)})*l*2.)/(1. + l*l*.34)*smoothstep(10., 5., l); }
`;

const HEAD = { v: 'varying vec3 vUW;', f: 'varying vec3 vUW;\n' };
/**
 * Puts a standard material under water. `o.bend`: GLSL that moves `transformed` (the vertex, before its instance places it), `o.vert`: declarations for it, `o.after`: GLSL after the instance matrix, on `transformed` in the world,
 * `o.paint`: GLSL that changes diffuseColor, `o.last`: GLSL on outgoingLight before the haze, `o.frag`: declarations for it, `o.shade`: how dark what faces down is, `o.thin`: how much sun shines through it, `o.uniforms`.
 */
export function wet(m, o = {}) {
  const f = (s) => {
    Object.assign(s.uniforms, U, o.uniforms); s.vertexShader = HEAD.v + '\nuniform float uwT; uniform vec2 uwSurge;\n' + (o.vert || '') + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.normal || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.bend || ''))
      .replace('#include <project_vertex>', `vec4 uwP = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n uwP = instanceMatrix*uwP;\n#endif\n uwP = modelMatrix*uwP; ${o.after || ''} vUW = uwP.xyz; vec4 mvPosition = viewMatrix*uwP; gl_Position = projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = uwP;');
    s.fragmentShader = HEAD.f + GLSL + (o.frag || '') + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.paint || ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 wn = inverseTransformDirection(normal, viewMatrix); float dp = -vUW.y; vec3 net = uwCaustic(vUW, ${(o.soft || 0).toFixed(2)}), sun = uwDown(dp/uwSun.y)*net/uwD0*uwGone(dp);
          ${o.thin ? `reflectedLight.directDiffuse += diffuseColor.rgb*directionalLights[0].color*RECIPROCAL_PI*${o.thin.toFixed(2)}*max(dot(-wn, uwSun)*.8 + .2, 0.);` : ''}
          reflectedLight.directDiffuse *= sun; reflectedLight.directSpecular *= sun*.35; reflectedLight.indirectSpecular = vec3(0.);
          reflectedLight.indirectDiffuse = diffuseColor.rgb*(uwAround(wn, dp)*${(o.shade ?? 1).toFixed(2)} + uwNear(vUW, wn)); }`)
      .replace('#include <opaque_fragment>', '' + (o.last || '') + '\noutgoingLight = uwHaze(outgoingLight, vUW);\n#include <opaque_fragment>');
  };
  // As a property of its own: in Photo every standard material would else be lit by the light saved for the island
  Object.defineProperty(m, 'onBeforeCompile', { value: f, configurable: true, writable: true }); const key = 'uw' + (o.key || '') + (fine ? 'f' : ''); Object.defineProperty(m, 'customProgramCacheKey', { value: () => key, configurable: true, writable: true }); m.fog = false; m.defines = { ...m.defines, ...(fine ? { UW_FINE: '' } : {}) }; return m;
}
let fine = true; export const setFine = (on) => { fine = on; };

/** The waves over one tile: a picture of how steep they are, and from it the net of light they throw. Both are drawn anew for every picture of the game. */
export class Waves {
  constructor(renderer, q) {
    this.r = renderer; const R = rng(7), list = []; for (let i = 0; i < 22; i++) { const k = 2 + 11 * (i / 22) ** 1.25, a = -2.2 + (R() - 0.5) * (i < 8 ? 1.7 : 4.4); list.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), 0.062 / (1 + k * 0.16) * R.range(0.7, 1.3), R() * TAU]); }
    const w = list.filter((v) => v[0] || v[1]).map(([x, y, s, p]) => { const l = Math.hypot(x, y); return `{ float a = 6.2831853*(${x}.*u.x + ${y}.*u.y) - uwT*${Math.sqrt((9.8 * TAU * l) / TILE).toFixed(4)} + ${p.toFixed(3)}; s += vec2(${((x / l) * s).toFixed(5)}, ${((y / l) * s).toFixed(5)})*cos(a); }`; }).join('\n');
    const rt = (n, mip) => { const t = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, generateMipmaps: mip }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; return t; };
    this.slope = rt(256, true); this.net = rt(q ? 512 : 256, true); this.net.texture.anisotropy = 4; U.uwNet.value = this.net.texture; const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const pass = (g, m) => { const s = new THREE.Scene(), o = new THREE.Mesh(g, m); o.frustumCulled = false; s.add(o); return s; }; this.cam = new THREE.Camera();
    this.one = pass(tri, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uwT: U.uwT }, vertexShader: 'varying vec2 u; void main(){ u = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 u; uniform float uwT; void main(){ vec2 s = vec2(0.); ${w} gl_FragColor = vec4(s, 0., 1.); }` }));
    // A sheet of squares falls through the waves. Where it folds together the light is bright: each spot shows how much of the sheet has come down on it
    const n = q ? 210 : 110, g = new THREE.PlaneGeometry(1.44, 1.44, n, n); this.two = pass(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { tS: { value: this.slope.texture } },
      vertexShader: `uniform sampler2D tS; varying vec2 o; void main(){ vec2 u = position.xy + .5; o = u; vec2 s = textureLod(tS, u, 0.).xy; vec2 p = u - s*${(0.25 * 6.2 / TILE).toFixed(5)}; gl_Position = vec4(p*2. - 1., 0., 1.); }`,
      fragmentShader: `varying vec2 o; void main(){ vec2 a = dFdx(o), b = dFdy(o); float k = abs(a.x*b.y - a.y*b.x)*${(this.net.width ** 2).toFixed(1)}; gl_FragColor = vec4(vec3(min(k, 7.)), 1.); }` }));
    this.every = q ? 1 : 2; this.n = 0;
  }
  draw() {
    if (this.n++ % this.every) return; const r = this.r, was = r.getRenderTarget(), auto = r.autoClear, tone = r.toneMapping, a = r.getClearAlpha(), c = r.getClearColor(new THREE.Color()), sh = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.toneMapping = THREE.NoToneMapping; r.autoClear = true; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setClearColor(0, 1);
    r.setRenderTarget(this.slope); r.render(this.one, this.cam); r.setRenderTarget(this.net); r.render(this.two, this.cam); r.setRenderTarget(was); r.autoClear = auto; r.toneMapping = tone; r.setClearColor(c, a); r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = nu;
  }
  dispose() { this.slope.dispose(); this.net.dispose(); for (const s of [this.one, this.two]) { s.children[0].geometry.dispose(); s.children[0].material.dispose(); } }
}

/** The sea from below. Straight up there is a round window in which the whole sky is squeezed together; outside of it the surface is a mirror for the blue. */
export function makeSurface(waves) {
  const g = new THREE.CircleGeometry(260, 64).rotateX(Math.PI / 2), m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, tS: { value: waves.slope.texture } }, vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelMatrix*vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 vP; uniform sampler2D tS; ${GLSL}
      const vec3 above = vec3(-.4600,.7400,-.5000);
      vec3 sky(vec3 r){ vec3 a = normalize(above); float s = max(dot(r, a), 0.); vec3 c = mix(vec3(.62,.86,1.), vec3(.16,.40,.86), smoothstep(0., .75, r.y)); c += vec3(1.,.95,.86)*(pow(s, 12.)*.45 + pow(s, 160.)*3. + smoothstep(.9990, .9996, s)*60.); return c*1.35; }
      void main(){
        vec3 v = vP - cameraPosition; float l = length(v); v /= l; float far = smoothstep(8., 70., l); vec2 q = vP.xz/${TILE.toFixed(2)};
        vec2 s = texture2D(tS, q).xy*mix(1.5, .5, far) + texture2D(tS, q.yx*.23 + .31).xy*1.15 + texture2D(tS, q*3.1 + .7).xy*.45*(1. - far); vec3 n = normalize(vec3(-s.x, 1., -s.y)); if (dot(n, v) < 0.02) n = normalize(n - v*(dot(n, v) - .02));
        float c = dot(n, v), k = 1. - 1.777*(1. - c*c); vec3 mirror = reflect(v, -n); vec3 w = uwWater(vec3(mirror.x, -abs(mirror.y), mirror.z), 6.)*1.25 + vec3(.006,.05,.06); vec3 col = w;
        if (k > 0.) { vec3 r = normalize(1.333*v + (-1.333*c + sqrt(k))*n); float a = sqrt(k), F = .5*(pow((1.333*c - a)/(1.333*c + a), 2.) + pow((c - 1.333*a)/(c + 1.333*a), 2.)); col = mix(sky(r), w, clamp(F, 0., 1.)); }
        gl_FragColor = vec4(min(uwHaze(col*uwGone(-cameraPosition.y), vP), vec3(14.)), 1.);
      }` }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -2; return o;
}
/** Nothing but water, in every direction. */
export function makeBlue() {
  const o = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position + cameraPosition, 1.); }', fragmentShader: `varying vec3 vP; ${GLSL} void main(){ gl_FragColor = vec4(uwWater(normalize(vP), -cameraPosition.y), 1.); }` })); o.frustumCulled = false; o.renderOrder = -3; return o;
}

/** Shafts of light: long soft bands along the way of the sun, always the same ones over the same place, that glow and fade as the waves above them do. */
export class Shafts {
  constructor(q) {
    const n = q ? 130 : 54, S = 62, R = rng(21), at = new Float32Array(n * 4), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); for (let i = 0; i < n; i++) at.set([R() * S, R() * S, R.range(0.22, 1.15), R() * TAU], i * 4); g.setAttribute('aS', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `attribute vec4 aS; varying vec4 vS; varying vec3 vP; ${GLSL}
      void main(){ vec2 c = cameraPosition.xz - uwSun.xz*(cameraPosition.y/uwSun.y); vec2 o = mod(aS.xy - c, ${S}.) - ${(S / 2).toFixed(1)} + c; float L = 34.*(.6 + .4*fract(aS.w*3.7)); vec3 a = vec3(o.x, 0., o.y) - uwSun*(position.y*L);
        vec3 m = vec3(o.x, 0., o.y) - uwSun*(L*.35); vec3 side = normalize(cross(uwSun, m - cameraPosition)); a += side*position.x*aS.z*(1. + position.y*.8); vP = a; float r = length(o - c)/${(S / 2).toFixed(1)};
        float beat = .5 + .5*sin(uwT*(.35 + .5*fract(aS.w*7.1)) + aS.w*5.) ; beat *= .55 + .45*sin(uwT*1.3 + aS.w*11.); vS = vec4(position.x, position.y, max(beat, 0.)*smoothstep(1., .72, r), 1.); gl_Position = projectionMatrix*viewMatrix*vec4(a, 1.); }`,
      fragmentShader: `varying vec4 vS; varying vec3 vP; ${GLSL} void main(){ vec3 v = vP - cameraPosition; float l = length(v); v /= l; float e = 1. - vS.x*vS.x; float a = e*e*vS.z*smoothstep(1.5, 7., l)*exp(-l*.045)*smoothstep(0., .06, vS.y)*pow(max(1. - vS.y, 0.), 1.3); float s = max(dot(v, uwSun), 0.); a *= .22 + 1.5*pow(s, 3.); gl_FragColor = vec4(vec3(.16,.62,.72)*a*.115*exp(-vec3(.05,.018,.012)*(-vP.y))*uwGone(-vP.y), 1.); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
}
/** What drifts in every sea: specks that catch the light. They go round with the camera, so there are always some. */
export function makeMotes(q) {
  const n = q ? 1500 : 450, S = 15, R = rng(3), p = new Float32Array(n * 3), a = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([R() * S, R() * S, R() * S], i * 3); a[i] = R(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 1));
  const uH = { value: 900 }, o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uH }, vertexShader: `attribute float aR; uniform float uH; uniform vec2 uwSurge; varying float vA; varying vec3 vC; ${GLSL}
    void main(){ vec3 q = position + vec3(sin(uwT*.21 + aR*40.)*.5 + uwT*.05, -uwT*(.015 + aR*.02), cos(uwT*.17 + aR*60.)*.5) + vec3(uwSurge.x, 0., uwSurge.y); q = mod(q - cameraPosition, ${S}.) - ${(S / 2).toFixed(1)} + cameraPosition; vec4 m = viewMatrix*vec4(q, 1.); float l = -m.z; gl_Position = projectionMatrix*m; float z = (.0022 + .0075*aR*aR*aR)*uH/max(l, .3); gl_PointSize = clamp(z, 1.2, 9.);
      vA = smoothstep(.35, 1.2, l)*smoothstep(${(S / 2).toFixed(1)}, 3.5, l)*min(1., z/1.2)*(.25 + .5*aR)*step(q.y, -.1); vC = uwWater(normalize(q - cameraPosition), -q.y)*1.6 + uwDown(-q.y)*uwGone(-q.y)*.20*texture2D(uwNet, q.xz/${TILE.toFixed(2)}).r + uwNear(q, vec3(0., 1., 0.))*.3; }`,
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2. - 1.; float d = 1. - dot(q, q); if (d < 0.) discard; gl_FragColor = vec4(vC, d*vA*.55); }' })); o.frustumCulled = false; o.renderOrder = 6; o.userData.uH = uH; return o;
}
