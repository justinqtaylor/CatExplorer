import * as THREE from 'three';
import { lerp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { R } from './ball.js';
import { BIG, DAWN, GLSL_HOURS, OUTSIDE, RING, SUN } from './hours.js';
import { GLSL_COLD } from './forms.js';
import { Sky } from '../space/sky.js';

// Light, sky and haze of the small world. The ball does not turn: the sun stands still over one side of it, so every place has its own hour, always, and whoever runs around the world runs through a whole day.
// All of it is counted from the middle of the ball. What is drawn asks here how high the sun stands at that very spot, so from the dusk one sees the last light on the hills behind.

export { OUTSIDE, SUN, BIG, RING } from './hours.js';
/** How long the film is lit: longer at night, as with a camera and with an eye. */
export const EXPOSURE = { day: 1.42, dusk: 1.75, night: 3.2 };
/** A direction square to each of them: shadows are laid out along it, so that their edges hold still while the ball rolls. */
const side = (d) => new THREE.Vector3(0.3, 1, 0.2).cross(d).normalize(), SIDE = [side(SUN), side(BIG)];

export const world = { uEye: { value: new THREE.Vector3(0, R, 0) }, uToBall: { value: new THREE.Matrix4() }, uSunB: { value: SUN }, uBigB: { value: BIG }, uRingB: { value: RING }, uDawnB: { value: DAWN }, uMirror: { value: 0 }, uKey: { value: 0 }, uTime: shared.uTime, uNoise: shared.uNoise, uSlope: { value: null } };

/** How bright and how warm it is, by the height of the sun (the sine of it): once here for the cat, and once more below for everything else. They must say the same. */
const mix3 = (a, b, k, out) => out.setRGB(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
const sunLight = (e, c) => mix3([3.6, 1.30, 0.46], [4.1, 3.28, 2.40], smooth(-0.02, 0.34, e), c).multiplyScalar(smooth(-0.075, 0.09, e));
const bigLight = (g, e, c) => c.setRGB(0.40, 0.50, 0.62).multiplyScalar(smooth(-0.04, 0.2, g) * smooth(0.06, -0.1, e));

export const GLSL_AIR = /* glsl */`
uniform vec3 uEye, uSunB, uBigB; uniform mat4 uToBall; uniform float uTime, uKey, uMirror;
const float RAD = ${R.toFixed(1)};
${GLSL_HOURS}
float dayAt(float e){ return smoothstep(-.17, .20, e); }
vec3 sunLight(float e){ return mix(vec3(3.6,1.30,.46), vec3(4.1,3.28,2.40), smoothstep(-.02,.34,e))*smoothstep(-.075,.09,e); }
vec3 bigLight(float g, float e){ return vec3(.40,.50,.62)*(smoothstep(-.04,.2,g)*smoothstep(.06,-.1,e)); }
/* from above, and from the ground below */
vec3 skyLight(float e, float g){ float d = dayAt(e); return mix(vec3(.13,.18,.27)*(1. + .5*smoothstep(0.,.4,g)), mix(vec3(.74,.60,.70), vec3(.78,.90,.98), smoothstep(-.05,.35,e)), d); }
vec3 lowLight(float e){ return mix(vec3(.050,.062,.080), mix(vec3(.40,.30,.27), vec3(.46,.40,.29), smoothstep(-.05,.35,e)), dayAt(e)); }
/* the air right at the horizon, looking along d (level), where the sun stands at e. The warm part of it lies lower than the rest */
vec3 rimBase(vec3 d, float e){ float day = dayAt(e), a = max(-dot(d, uSunB), 0.); return mix(vec3(.020,.032,.052), mix(vec3(.36,.29,.36), vec3(.52,.63,.69), smoothstep(-.02,.42,e)), day) + vec3(.20,.04,.11)*a*day*smoothstep(.30,.0,e)*.5; }
vec3 rimWarm(vec3 d, float e){ float s = max(dot(d, uSunB), 0.); return vec3(1.25,.52,.18)*(.18 + .82*pow(s, 4.))*smoothstep(-.32,-.02,e)*smoothstep(.62,.05,e)*.85 + vec3(.62,.46,.28)*pow(s, 9.)*dayAt(e)*.5; }
vec3 rimAir(vec3 d, float e){ return rimBase(d, e) + rimWarm(d, e); }`;

export const GLSL_SKY = /* glsl */`
uniform vec3 uRingB;
/* the big neighbor, a planet with a thin ring, lit by the same star. The numbers are those of levels/space/sky.js, so that it is the same one: s is how large it looks */
float ringAt(float r){ return (smoothstep(1.50,1.52,r)*smoothstep(1.700,1.690,r)*(.55 + .45*texture2D(uNoise, vec2(r*2.7, .37)).g) + .30*smoothstep(1.735,1.742,r)*smoothstep(1.79,1.78,r))*.8; }
vec3 neighbor(vec3 d, vec3 c){
  float b = dot(d, uBigB); if (b < .97) return c; float s = .1157, off = 1. - b*b, on = smoothstep(s*s, s*s*.975, off), t = b - sqrt(max(s*s - off, 0.));
  if (on > 0.) { vec3 n = normalize(d*t - uBigB); float y = dot(n, uRingB), l = dot(n, uSunB), w = texture2D(uNoise, vec2(y*1.1 + .1, l*.12)).r, band = texture2D(uNoise, vec2(y*.62 + w*.05, .31)).r, fine = texture2D(uNoise, vec2(y*2.3 + w*.06, .77)).g;
    vec3 a = mix(vec3(.085,.105,.120), vec3(.235,.255,.245), smoothstep(.35,.62,band)); a = mix(a, vec3(.46,.415,.34), smoothstep(.45,.68, band*.6 + fine*.42)*.8); a = mix(a, vec3(.10,.125,.145), smoothstep(.62,.95,abs(y))*.7);
    a *= smoothstep(-.10,.75,l)*max(l + .06, 0.)*1.9*mix(vec3(1.,.60,.40), vec3(1.,.95,.88), smoothstep(0.,.35,l)); float k = -y/dot(uSunB, uRingB); if (k > 0.) a *= 1. - .75*ringAt(length(n + uSunB*k)); c = mix(c, a + .002, on); }
  float k = dot(uBigB, uRingB)/dot(d, uRingB); vec3 q = d*k - uBigB; float r = length(q)/s, w = k > 0. && (k < t || on < .5) ? ringAt(r) : 0.; if (w > .001) { float l = dot(q, uSunB), sh = l < 0. ? .42 + .58*smoothstep(.70, 1.08, length(q - uSunB*l)/s) : 1.; c = mix(c, vec3(.50,.45,.38)*(.62*sh + .003), w*.85); }
  return c;
}
/* thin high clouds on a shell of their own. The low sun lights them from below, long after it has set down here. From outside they are left out: there they would stand around the ball like a torn ring */
vec4 veil(vec3 o, vec3 d){ float b = dot(o, d), q = b*b - dot(o, o) + 341.*341.; if (q < 0.) return vec4(0.); float t = -b + sqrt(q); if (t < 0.) return vec4(0.); vec3 n = (o + d*t)/341., w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; vec3 p = vec3(dot(n, vec3(.62,.36,.70)), dot(n, vec3(-.55,.83,.06)), dot(n, vec3(-.56,-.43,.71)))*vec3(1.05,2.9,2.9) + uTime*vec3(.0004,0.,.0002);
  float a = texture2D(uNoise, p.zy).r*w.x + texture2D(uNoise, p.xz).r*w.y + texture2D(uNoise, p.xy).r*w.z, c = texture2D(uNoise, p.yz*3.7 + a*.35).g*w.x + texture2D(uNoise, p.zx*3.7 + a*.35).g*w.y + texture2D(uNoise, p.yx*3.7 + a*.35).g*w.z, k = smoothstep(.47, .86, a*.68 + c*.42);
  float e = dot(n, uSunB), s = max(dot(d, uSunB), 0.); k *= smoothstep(.36, .60, texture2D(uNoise, p.xz*.31 + .2).b*w.y + texture2D(uNoise, p.zy*.31 + .2).b*w.x + texture2D(uNoise, p.xy*.31 + .2).b*w.z); vec3 l = mix(vec3(3.7,1.30,.72), vec3(4.1,3.35,2.60), smoothstep(.0,.62,e))*smoothstep(-.17,0.,e)*(.075 + .13*pow(s, 7.)) + skyLight(e, 0.)*.15; return vec4(l, k*.50*smoothstep(0., .16, abs(b)/length(o) + .05)*smoothstep(362., 336., length(o))); }
vec3 skyFrom(vec3 o, vec3 d){
  float r = length(o), alt = max(r - RAD, .5), mu = dot(d, o)/r, e = dot(o, uSunB)/r, rim = -sqrt(max(0., 1. - RAD*RAD/(r*r))), k = mu - rim, thin = exp(-alt/70.);
  vec3 up = o/r, lev = normalize(d - up*mu + 1e-5); float day = dayAt(e), s = dot(d, uSunB);
  vec3 zen = mix(vec3(.0030,.0055,.013), mix(vec3(.055,.062,.135), vec3(.052,.142,.222), smoothstep(-.02,.45,e)), day);
  vec3 air = mix(zen, rimBase(lev, e), exp(-max(k,0.)*3.9)) + rimWarm(lev, e)*exp(-max(k,0.)*6.2); air += vec3(.9,.72,.5)*pow(max(s,0.), 34.)*day*.35;
  vec3 back = neighbor(d, vec3(0.));
  /* past the edge of the ball, from high up, one sees its air as a thin bright rim */
  float glow = 0.; vec3 limb = vec3(0.); if (mu < 0. && k > 0.) { float t = -dot(o, d); vec3 L = o + d*t; float a = max(length(L) - RAD, 0.), eL = dot(normalize(L), uSunB); limb = rimAir(lev, eL)*exp(-a/11.)*(1. - thin)*(1. - exp(-t/90.)); }
  vec3 col = back*(k > 0. ? 1. : 0.)*(1. - clamp(dot(air, vec3(.45))*thin, 0., .75)) + air*thin + limb; vec4 cl = veil(o, d); cl.a *= step(0., k); col = mix(col, cl.rgb, cl.a);
  col += vec3(10.,8.,5.6)*smoothstep(.99990, .99995, s)*step(0., k)*mix(vec3(1.,.45,.18), vec3(1.), smoothstep(-.05,.3,e*thin + (1.-thin)));
  return col;
}
vec3 sky(vec3 d){ return skyFrom(uEye, d); }`;

/** Haze between the eye and a point on the ball. It lies low: from high up one looks through less of it. And mist, lower still, over the water and in the valleys where it is always early. It needs `uNoise`. */
export const GLSL_HAZE = /* glsl */`
float layer(float h, float hb, float s){ float k = (hb - h)/s; return abs(k) < .02 ? exp(-h/s) : (exp(-h/s) - exp(-hb/s))/k; }
vec3 hazed(vec3 c, vec3 b){
  vec3 v = b - uEye; float d = length(v), r = length(uEye), h = max(r - RAD, .3), hb = max(length(b) - RAD, 0.); vec3 up = uEye/r, w = v/d, lev = normalize(w - up*dot(w, up) + up*1e-4), mid = normalize(uEye + b), nb = b/length(b); float e = mix(dot(up, uSunB), dot(nb, uSunB), .55);
  float hr = hourAt(mid), early = smoothstep(46., 76., hr)*smoothstep(124., 100., hr), late = smoothstep(-96., -112., hr) + smoothstep(118., 126., hr); vec3 q = mid*250. + b*.35; float drift = texture2D(uNoise, q.xz*.0075 + uTime*.0009).r*.6 + texture2D(uNoise, q.yx*.011 - uTime*.0007).r*.6;
  float t = .0034*d*layer(h, hb, 34.), m = (early*.075 + late*.012)*smoothstep(.34, .82, drift)*d*layer(h, hb, 1.7); float s = max(dot(w, uSunB), 0.);
  vec3 air = rimAir(lev, e); c = mix(c, air, 1. - exp(-t)); return mix(c, air*1.04 + sunLight(e)*(.05 + .10*pow(s, 5.)) + skyLight(e, 0.)*.05, 1. - exp(-m));
}`;

/** Nothing here is brighter than this. At the edge of a very thin triangle the graphics card guesses what lies beside it, and now and then the guess is a thousand times too bright: one pixel, for one frame, and around it the glow of a colored lamp. */
const MOST = '12.';
const LIGHTS = () => THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color = (UNROLLED_LOOP_INDEX == 0) == (uKey < .5) ? sunLight(lE)*vLit.x : bigLight(lG, lE);')
  .replaceAll('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n#ifdef THIN\n{ float back = max(dot(-geometryNormal, directLight.direction), 0.), see = pow(max(dot(-geometryViewDir, directLight.direction), 0.), 6.); reflectedLight.directDiffuse += directLight.color*thinner*(back*.55 + see*.35)*RECIPROCAL_PI; }\n#endif')
  .replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', 'vec3 irradiance = vec3(0.);').replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += mix(lowLight(lE), skyLight(lE, lG), clamp(.5 + .5*dot(geometryNormal, normalize(vUpV)), 0., 1.))*vLit.y;');

/**
 * Makes a standard material belong to this world: light and haze by where on the ball it is. `head` and `color` add to the fragment shader; there `vB` is the place on the ball, `vP` the same or, for things that stand there many times over, the place on the thing, `vS` its number (0 to 1), and `bump` can lean the normal with `leanN(slope)`.
 */
export function lit(m, key, { head = '', color = '', bump = '', rough = '', thin = '', vertHead = '', vert = '', norm = '', after = '', ice = false, uniforms = {} } = {}) {
  if (thin) m.defines = { ...m.defines, THIN: 1 }; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, world, uniforms); s.vertexShader = `varying vec3 vB, vP, vUpV, vNB, vNO; varying mat3 vTV; varying float vS; varying vec2 vLit; uniform mat4 uToBall;\n#ifdef USE_INSTANCING\nattribute vec2 shade;\n#endif\n${vertHead}\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${norm}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vP = position; vS = 0.; vLit = vec2(1.); mat4 toW = modelMatrix;
      #ifdef USE_INSTANCING
        toW = modelMatrix * instanceMatrix; vS = fract(dot(instanceMatrix[3].xyz, vec3(.731,.337,.519))); vLit = shade;
      #endif
      ${vert}
      vB = (uToBall * toW * vec4(transformed, 1.)).xyz; vNO = objectNormal; vTV = mat3(viewMatrix) * mat3(toW); vNB = mat3(uToBall) * mat3(toW) * objectNormal; vUpV = mat3(viewMatrix) * transpose(mat3(uToBall)) * vB;`).replace('#include <project_vertex>', `#include <project_vertex>
{ /* from far outside, hills are drawn lower and rounder, or the highest would be a point on the edge of the ball */ float hi = length(vB) - ${R.toFixed(1)}, far = smoothstep(60., 220., length(mvPosition.xyz - vUpV) - ${R.toFixed(1)}); if (hi > 12. && far > 0.) { mvPosition.xyz -= normalize(vUpV)*(hi - 12. - 9.*(1. - exp((12. - hi)/9.)))*far; gl_Position = projectionMatrix*mvPosition; } }`);
    s.fragmentShader = `varying vec3 vB, vP, vUpV, vNB, vNO; varying mat3 vTV; varying float vS; varying vec2 vLit; uniform sampler2D uNoise; ${GLSL_AIR}${GLSL_HAZE}${BUMP}${FROST}vec3 leanN(vec3 g){ return normalize(vTV*(normalize(vNO) - g)); }${head}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nif (uMirror > .5 && dot(vB, vB) < (RAD-.02)*(RAD-.02)) discard;\n${color}\n${ice ? '' : 'frost(diffuseColor.rgb);'}\ndiffuseColor.rgb = min(max(diffuseColor.rgb, 0.), 1.);`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump}`)
      .replace('#include <lights_fragment_begin>', 'float lR = length(vB), lE = dot(vB, uSunB)/lR, lG = dot(vB, uBigB)/lR;\n' + (thin ? `vec3 thinner = ${thin};\n` : '') + LIGHTS()).replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${after}gl_FragColor.rgb = min(max(hazed(min(max(gl_FragColor.rgb, 0.), ${MOST}), vB), 0.), ${MOST});`).replace('#include <fog_fragment>', '');
  };
  m.customProgramCacheKey = () => 'planet' + key; m.fog = false; return m;
}
/** In the coldest place there is frost on everything that looks up. `frostK`: how much of it there, for whoever knows better. */
const FROST = /* glsl */`
${GLSL_COLD}
float frostK = 1., frostN = 0.;
vec3 sides3(vec3 n){ vec3 w = n*n; return w/(w.x + w.y + w.z); }
void frost(inout vec3 c){ vec3 u = normalize(vB); float k = coldAt(u, texture2D(uNoise, vB.xz*.0052).r); if (k < .01) return; float up = dot(normalize(vNB), u), h = length(vB); vec2 q = pondUV(u); float n = texture2D(uNoise, q*.61 + h*.37).g, m = texture2D(uNoise, q.yx*3.1 + h*1.7).b; frostN = clamp(k*frostK*smoothstep(.30, .85, abs(up)*.62 + n*.42 + m*.22 - .12), 0., 1.); c = mix(c, vec3(.56,.66,.77)*(.82 + .36*m), frostN*.92); }`;
/** `tri`: the noise from three sides, so that it fits around any shape. `triG`: how steep it is there, for the relief. That comes from a picture of its own and not from neighboring pixels, or it would crawl and flicker while the ground rolls by. */
const BUMP = /* glsl */`
uniform sampler2D uSlope;
vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }
vec3 triG(vec3 p, vec3 w){ vec2 a = texture2D(uSlope, p.zy).rg - .5, b = texture2D(uSlope, p.xz).rg - .5, c = texture2D(uSlope, p.xy).rg - .5; return vec3(0., a.y, a.x)*w.x + vec3(b.x, 0., b.y)*w.y + vec3(c, 0.)*w.z; }`;
/** The slopes of the finer noise in core/synth.js. */
export function slopes(noise) { const { data, width: n } = noise.image, o = new Uint8Array(n * n * 4), at = (x, y) => data[(((y + n) % n) * n + ((x + n) % n)) * 4 + 1] / 255, q = (v) => Math.max(0, Math.min(255, Math.round(127.5 + v * 765))); for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) { o[k] = q((at(x + 1, y) - at(x - 1, y)) * 3); o[k + 1] = q((at(x, y + 1) - at(x, y - 1)) * 3); o[k + 3] = 255; } const t = new THREE.DataTexture(o, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = noise.anisotropy; t.needsUpdate = true; return t; }

/** The dome, the two lights that the cat and everything else of the game are lit with, and the shadows around her. */
export class Air {
  constructor(level) {
    this.level = level; const S = level.scene, dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ...world, uPole: (this.milky = { value: new THREE.Vector3(0, 1, 0) }) }, vertexShader: 'uniform mat4 uToBall; varying vec3 vD; void main(){ vD = mat3(uToBall)*position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: `varying vec3 vD; uniform sampler2D uNoise; ${GLSL_AIR}${GLSL_SKY} uniform vec3 uPole; void main(){ vec3 d = normalize(vD), c = sky(d); float g = asin(clamp(dot(d, uPole), -1., 1.)), dark = 1. - dayAt(dot(uEye, uSunB)/length(uEye))*exp(-(length(uEye) - RAD)/70.), mu = dot(d, uEye)/length(uEye) + sqrt(max(0., 1. - RAD*RAD/dot(uEye, uEye))); vec3 w = pow(abs(d), vec3(5.)); w /= w.x + w.y + w.z; float n = (texture2D(uNoise, d.zy*1.7).r*w.x + texture2D(uNoise, d.xz*1.7).r*w.y + texture2D(uNoise, d.xy*1.7).r*w.z)*.7 + (texture2D(uNoise, d.yz*5.3).g*w.x + texture2D(uNoise, d.zx*5.3).g*w.y + texture2D(uNoise, d.yx*5.3).g*w.z)*.35; c += vec3(.021,.0195,.021)*exp(-g*g*26.)*smoothstep(.30,.78,n)*dark*dark*smoothstep(.02,.3,mu); gl_FragColor = vec4(c, 1.); }` })); dome.frustumCulled = false; dome.renderOrder = -10; S.add(dome); this.dome = dome;
    this.stars = new THREE.Group(); S.add(this.stars);
    // The first one throws shadows. It is the sun by day and the neighbor by night, and changes when neither of them is bright where she is
    this.key = new THREE.DirectionalLight(0xffffff, 1); this.other = new THREE.DirectionalLight(0xffffff, 1); this.sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); S.add(this.key, this.key.target, this.other, this.other.target, this.sky); const k = this.key, c = k.shadow.camera; k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0006; k.shadow.normalBias = 0.03; k.shadow.radius = 2.2; this.wide(26); c.near = 1; c.far = 190;
    level.sun = k; level.sunDir = shared.uSun.value; this.v = new THREE.Vector3(); this.u = new THREE.Vector3(); this.c = new THREE.Color(); this.n = new THREE.Vector3();
  }
  wide(w) { const c = this.key.shadow.camera; this.w = w; c.left = c.bottom = -w; c.right = c.top = w; c.updateProjectionMatrix(); }
  /** The real stars, the same ones as outside the ship: read by the sky of levels/space, turned onto the ball. By day they are not seen, and low over the ground they are dim. */
  async sow() {
    const sky = new Sky({ scene: new THREE.Group(), game: this.level.game }); await sky.load(); const { stars } = sky, m = stars.material, k = (this.pix = sky.pix); stars.removeFromParent(); this.milky.value.copy(sky.dome.material.uniforms.uPole.value).applyQuaternion(OUTSIDE); stars.quaternion.copy(OUTSIDE); Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); /* they only add light, so that they cover nothing in the picture the water looks into */ Object.assign(m.uniforms, world, { uPlanet: { value: new THREE.Vector4(BIG.x, BIG.y, BIG.z, Math.cos(0.118)) } });
    m.vertexShader = `${GLSL_AIR}\n` + m.vertexShader.replace('vec3 d = position;', 'vec3 d = mat3(modelMatrix)*position, toB = mat3(uToBall)*d; float r0 = length(uEye), rim = -sqrt(max(0., 1. - RAD*RAD/(r0*r0))), up = dot(toB, uEye)/r0 - rim, thin = exp(-(r0 - RAD)/70.);').replace('dot(d, uPlanet.xyz)', 'dot(toB, uPlanet.xyz)').replace('vC.a = I;', 'vC.a = I*1.25*(1. - thin*smoothstep(-.20, .06, dot(uEye, uSunB)/r0))*mix(1., smoothstep(.01, .30, up), thin);');
    this.stars.add(stars); sky.dome.geometry.dispose(); sky.dome.material.dispose();
  }
  /** A dim picture of the sky, for what shines on the cat: eyes, collar and fur. */
  mirror(renderer) { const S = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), ball = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vD; void main(){ float y = normalize(vD).y; gl_FragColor = vec4(y > 0. ? mix(vec3(.62,.64,.58), vec3(.18,.30,.38), pow(y,.6)) : vec3(.20,.17,.13), 1.); }' })); S.add(ball); const t = pm.fromScene(S, 0.03, 0.1, 20).texture; pm.dispose(); return t; }
  update() {
    const { level, key, other } = this, f = level.frame, p = level.cat.pos, B = this.n.set(f.m[3], f.m[4], f.m[5]), e = (this.e = B.dot(SUN)), g = B.dot(BIG), night = e < -0.055 ? 1 : 0; world.uKey.value = night; const D = [SUN, BIG];
    const aim = (l, i) => { f.hereWay(D[i], this.v); if (i) bigLight(g, e, l.color); else sunLight(e, l.color); l.intensity = 1; l.target.position.copy(p); return l.position.copy(p).addScaledVector(this.v, 95); }; aim(other, 1 - night); aim(key, night); /* Where the sun has set and the neighbor has not risen, neither here nor a few steps ahead, there is nothing that could throw a shadow. They come back slowly, before its light does */ key.shadow.intensity = night ? smooth(-0.04, 0.02, Math.sin(Math.asin(g) + 0.14)) : 1; key.shadow.autoUpdate = key.shadow.intensity > 0; f.hereWay(SUN, shared.uSun.value);
    // The shadow picture lies still on the ball: its rows run along a fixed line, and it moves on by whole points
    { const d = D[night], u = SIDE[night], r = this.u.crossVectors(u, d), step = (this.w * 2) / key.shadow.mapSize.x, b = f.ball(p.x, p.y, p.z, this.v), a = b.dot(r), c = b.dot(u), da = Math.round(a / step) * step - a, dc = Math.round(c / step) * step - c, m = this.off ||= new THREE.Vector3(); f.hereWay(b.copy(r).multiplyScalar(da).addScaledVector(u, dc), m); key.position.add(m); key.target.position.add(m); f.hereWay(u, key.shadow.camera.up); }
    const day = smooth(-0.17, 0.20, e), H = this.sky, m = smooth(-0.05, 0.35, e), L = (a, b, c, k) => lerp(a * (1 + 0.5 * smooth(0, 0.4, g)), lerp(b, c, m), k), G = (a, b, c) => lerp(a, lerp(b, c, m), day); H.color.setRGB(L(0.13, 0.74, 0.78, day), L(0.18, 0.60, 0.90, day), L(0.27, 0.70, 0.98, day)); H.groundColor.setRGB(G(0.05, 0.40, 0.46), G(0.062, 0.30, 0.40), G(0.08, 0.27, 0.29)); H.intensity = 1;
    this.stars.quaternion.copy(f.q); if (this.pix) this.pix.value = Math.max(0.8, (level.game.renderer.domElement.height || 900) / 1000);
    this.day = day; const x = lerp(EXPOSURE.night * (2 - smooth(-0.08, 0.3, g)), lerp(EXPOSURE.dusk, EXPOSURE.day, smooth(0.0, 0.4, e)), smooth(-0.24, -0.02, e)); level.game.renderer.toneMappingExposure = x; for (const o of Object.values(level.game.cats || {})) o.skylight?.(level.env, (lerp(0.03, 0.42, day) - 0.36) / 0.74); // that much of it counts, see CatModel
  }
  /** Where the eye is, seen from the ball. Last of all, right before the picture is drawn. */
  look(camera) { const f = this.level.frame, m = f.m; world.uToBall.value.set(m[0], m[3], m[6], -(m[0] * f.x - m[3] * R + m[6] * f.z), m[1], m[4], m[7], -(m[1] * f.x - m[4] * R + m[7] * f.z), m[2], m[5], m[8], -(m[2] * f.x - m[5] * R + m[8] * f.z), 0, 0, 0, 1); f.ball(camera.position.x, camera.position.y, camera.position.z, world.uEye.value); }
}
