import * as THREE from 'three';
import { lerp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { R } from './ball.js';

// Light, sky and haze of the small world. The ball does not turn: the sun stands still over one side of it, so every place has its own hour, always, and whoever runs around the world runs through a whole day.
// All of it is counted from the middle of the ball. What is drawn asks here how high the sun stands at that very spot, so from the dusk one sees the last light on the hills behind.

const V = THREE.Vector3, dir = (yaw, up) => new V(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up));
/** The same sky as outside the ship. There the star, the planet with the thin ring and the axis of the ring stand like this (levels/space/sky.js: SUN, PLANET, uRing), and must be changed here too if they are changed there. */
const OUT = { sun: new V(-0.42, 0.44, -0.79).normalize(), planet: new V(0.1457, 0.0412, 0.9885).normalize(), ring: new V(-0.36, 0.84, -0.36).normalize() };
const basis = (a, b) => { const z = new V().crossVectors(a, b).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, new V().crossVectors(z, a), z)); };
/** Turns a direction from outside the ship into one on the ball. The ball lies in space so that it is morning at the start, and the planet stands high where the night is deepest. Whoever draws the ball from outside turns it by the inverse of this. */
export const OUTSIDE = basis(dir(0.44, 0.62), dir(4.0, 0.24)).multiply(basis(OUT.sun, OUT.planet).invert());
/** Where the star stands, seen from the ball, the big neighbor, which lights most of the night, and the axis of its ring. */
export const SUN = OUT.sun.clone().applyQuaternion(OUTSIDE), BIG = OUT.planet.clone().applyQuaternion(OUTSIDE), RING = OUT.ring.clone().applyQuaternion(OUTSIDE);
/** A direction square to each of them: shadows are laid out along it, so that their edges hold still while the ball rolls. */
const side = (d) => new THREE.Vector3(0.3, 1, 0.2).cross(d).normalize(), SIDE = [side(SUN), side(BIG)];

export const world = { uEye: { value: new THREE.Vector3(0, R, 0) }, uToBall: { value: new THREE.Matrix4() }, uSunB: { value: SUN }, uBigB: { value: BIG }, uRingB: { value: RING }, uKey: { value: 0 }, uTime: shared.uTime, uNoise: shared.uNoise, uSlope: { value: null } };

/** How bright and how warm it is, by the height of the sun (the sine of it): once here for the cat, and once more below for everything else. They must say the same. */
const mix3 = (a, b, k, out) => out.setRGB(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
const sunLight = (e, c) => mix3([3.5, 1.25, 0.42], [3.65, 2.92, 2.12], smooth(-0.02, 0.32, e), c).multiplyScalar(smooth(-0.07, 0.12, e));
const bigLight = (g, e, c) => c.setRGB(0.36, 0.47, 0.62).multiplyScalar(smooth(-0.04, 0.2, g) * smooth(0.06, -0.1, e));

export const GLSL_AIR = /* glsl */`
uniform vec3 uEye, uSunB, uBigB; uniform mat4 uToBall; uniform float uTime, uKey;
const float RAD = ${R.toFixed(1)};
float dayAt(float e){ return smoothstep(-.17, .20, e); }
vec3 sunLight(float e){ return mix(vec3(3.5,1.25,.42), vec3(3.65,2.92,2.12), smoothstep(-.02,.32,e))*smoothstep(-.07,.12,e); }
vec3 bigLight(float g, float e){ return vec3(.36,.47,.62)*(smoothstep(-.04,.2,g)*smoothstep(.06,-.1,e)); }
/* from above, and from the ground below */
vec3 skyLight(float e, float g){ float d = dayAt(e); return mix(vec3(.15,.20,.28)*(1. + .35*smoothstep(0.,.4,g)), mix(vec3(.66,.56,.66), vec3(.84,.91,.92), smoothstep(-.05,.35,e)), d); }
vec3 lowLight(float e){ return mix(vec3(.055,.065,.080), vec3(.42,.36,.27), dayAt(e)); }
/* the air right at the horizon, looking along d (level), where the sun stands at e */
vec3 rimAir(vec3 d, float e){
  float day = dayAt(e), s = max(dot(d, uSunB), 0.); vec3 c = mix(vec3(.020,.028,.044), mix(vec3(.36,.24,.24), vec3(.60,.64,.60), smoothstep(-.02,.42,e)), day);
  return c + vec3(1.05,.42,.13)*pow(s, 5.)*smoothstep(-.30,-.02,e)*smoothstep(.62,.05,e)*.75 + vec3(.55,.42,.26)*pow(s, 9.)*day*.5;
}`;

const SKY = /* glsl */`
uniform vec3 uRingB;
float hash31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
/* so many stars to the cell: in space they do not move with her */
vec3 stars(vec3 d, float n){ vec3 p = d*n, i = floor(p), c = vec3(0.); for (int q = 0; q < 2; q++) { vec3 k = i + vec3(float(q)); float h = hash31(k); if (h > .955) { vec3 o = k + .5 + (vec3(hash31(k+3.1), hash31(k+7.7), hash31(k+5.3))-.5)*.5; vec3 s = normalize(o); float a = length(cross(s, d))*float(n > 0.)*900.; float b = pow((h-.955)/.045, 5.)*1.8 + .10; c += b*exp(-a*a*.55)*mix(vec3(1.,.82,.62), vec3(.72,.85,1.), hash31(k+9.)); } } return c; }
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
vec3 sky(vec3 d){
  float r = length(uEye), alt = max(r - RAD, .5), mu = dot(d, uEye)/r, e = dot(uEye, uSunB)/r, rim = -sqrt(max(0., 1. - RAD*RAD/(r*r))), k = mu - rim, thin = exp(-alt/70.);
  vec3 up = uEye/r, lev = normalize(d - up*mu); float day = dayAt(e), s = dot(d, uSunB);
  vec3 zen = mix(vec3(.0035,.006,.013), mix(vec3(.030,.040,.085), vec3(.040,.115,.165), smoothstep(-.02,.45,e)), day);
  vec3 air = mix(zen, rimAir(lev, e), exp(-max(k,0.)*4.2)); air += vec3(.9,.72,.5)*pow(max(s,0.), 34.)*day*.35;
  vec3 back = neighbor(d, stars(d, 46.)*(1. - .93*day*thin));
  /* past the edge of the ball, from high up, one sees its air as a thin bright rim */
  float glow = 0.; vec3 limb = vec3(0.); if (mu < 0. && k > 0.) { float t = -dot(uEye, d); vec3 L = uEye + d*t; float a = max(length(L) - RAD, 0.), eL = dot(normalize(L), uSunB); limb = rimAir(lev, eL)*exp(-a/11.)*(1. - thin)*(1. - exp(-t/90.)); }
  vec3 col = back*(k > 0. ? 1. : 0.)*(1. - clamp(dot(air, vec3(.45))*thin, 0., .75)) + air*thin + limb;
  col += vec3(10.,8.,5.6)*smoothstep(.99990, .99995, s)*step(0., k)*mix(vec3(1.,.45,.18), vec3(1.), smoothstep(-.05,.3,e*thin + (1.-thin)));
  return col;
}`;

/** Haze between the eye and a point on the ball. It lies low: from high up one looks through less of it. */
export const GLSL_HAZE = /* glsl */`
vec3 hazed(vec3 c, vec3 b){
  vec3 v = b - uEye; float d = length(v), r = length(uEye), h = max(r - RAD, .5), hb = max(length(b) - RAD, 0.), dh = abs(h - hb), t = .0070*d*exp(-min(h,hb)/38.)*(dh > .5 ? (1. - exp(-dh/38.))/(dh/38.) : 1.);
  vec3 up = uEye/r, w = v/d, lev = normalize(w - up*dot(w, up) + up*1e-4); float e = mix(dot(up, uSunB), dot(b, uSunB)/length(b), .55); return mix(c, rimAir(lev, e), 1. - exp(-t));
}`;

const LIGHTS = () => THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color = (UNROLLED_LOOP_INDEX == 0) == (uKey < .5) ? sunLight(lE) : bigLight(lG, lE);')
  .replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', 'vec3 irradiance = vec3(0.);').replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += mix(lowLight(lE), skyLight(lE, lG), .5 + .5*dot(geometryNormal, normalize(vUpV)));');

/**
 * Makes a standard material belong to this world: light and haze by where on the ball it is. `head` and `color` add to the fragment shader; there `vB` is the place on the ball, `vP` the same or, for things that stand there many times over, the place on the thing, `vS` its number (0 to 1), and `bump` can lean the normal with `leanN(slope)`.
 */
export function lit(m, key, { head = '', color = '', bump = '', vertHead = '', vert = '', uniforms = {} } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, world, uniforms); s.vertexShader = `varying vec3 vB, vP, vUpV, vNB, vNO; varying mat3 vTV; varying float vS; uniform mat4 uToBall; ${vertHead}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vP = position; vS = 0.; mat4 toW = modelMatrix;
      #ifdef USE_INSTANCING
        toW = modelMatrix * instanceMatrix; vS = fract(dot(instanceMatrix[3].xyz, vec3(.731,.337,.519)));
      #endif
      ${vert}
      vB = (uToBall * toW * vec4(transformed, 1.)).xyz; vNO = objectNormal; vTV = mat3(viewMatrix) * mat3(toW); vNB = mat3(uToBall) * mat3(toW) * objectNormal; vUpV = mat3(viewMatrix) * transpose(mat3(uToBall)) * vB;`);
    s.fragmentShader = `varying vec3 vB, vP, vUpV, vNB, vNO; varying mat3 vTV; varying float vS; uniform sampler2D uNoise; ${GLSL_AIR}${GLSL_HAZE}${BUMP}vec3 leanN(vec3 g){ return normalize(vTV*(normalize(vNO) - g)); }${head}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${color}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump}`)
      .replace('#include <lights_fragment_begin>', 'float lR = length(vB), lE = dot(vB, uSunB)/lR, lG = dot(vB, uBigB)/lR;\n' + LIGHTS()).replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = hazed(gl_FragColor.rgb, vB);').replace('#include <fog_fragment>', '');
  };
  m.customProgramCacheKey = () => 'planet' + key; m.fog = false; return m;
}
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
    this.level = level; const S = level.scene, dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ...world }, vertexShader: 'uniform mat4 uToBall; varying vec3 vD; void main(){ vD = mat3(uToBall)*position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: `varying vec3 vD; uniform sampler2D uNoise; ${GLSL_AIR}${SKY} void main(){ gl_FragColor = vec4(sky(normalize(vD)), 1.); }` })); dome.frustumCulled = false; dome.renderOrder = -10; S.add(dome);
    // The first one throws shadows. It is the sun by day and the neighbor by night, and changes when neither of them is bright where she is
    this.key = new THREE.DirectionalLight(0xffffff, 1); this.other = new THREE.DirectionalLight(0xffffff, 1); this.sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); S.add(this.key, this.key.target, this.other, this.other.target, this.sky); const k = this.key, c = k.shadow.camera; k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0006; k.shadow.normalBias = 0.03; k.shadow.radius = 2.2; this.wide(26); c.near = 1; c.far = 190;
    level.sun = k; level.sunDir = shared.uSun.value; this.v = new THREE.Vector3(); this.u = new THREE.Vector3(); this.c = new THREE.Color(); this.n = new THREE.Vector3();
  }
  wide(w) { const c = this.key.shadow.camera; this.w = w; c.left = c.bottom = -w; c.right = c.top = w; c.updateProjectionMatrix(); }
  /** A dim picture of the sky, for what shines on the cat: eyes, collar and fur. */
  mirror(renderer) { const S = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), ball = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vD; void main(){ float y = normalize(vD).y; gl_FragColor = vec4(y > 0. ? mix(vec3(.62,.64,.58), vec3(.18,.30,.38), pow(y,.6)) : vec3(.20,.17,.13), 1.); }' })); S.add(ball); const t = pm.fromScene(S, 0.03, 0.1, 20).texture; pm.dispose(); return t; }
  update() {
    const { level, key, other } = this, f = level.frame, p = level.cat.pos, B = this.n.set(f.m[3], f.m[4], f.m[5]), e = (this.e = B.dot(SUN)), g = B.dot(BIG), night = e < -0.055 ? 1 : 0; world.uKey.value = night; const D = [SUN, BIG];
    const aim = (l, i) => { f.hereWay(D[i], this.v); if (i) bigLight(g, e, l.color); else sunLight(e, l.color); l.intensity = 1; l.target.position.copy(p); return l.position.copy(p).addScaledVector(this.v, 95); }; aim(other, 1 - night); aim(key, night); f.hereWay(SUN, shared.uSun.value);
    // The shadow picture lies still on the ball: its rows run along a fixed line, and it moves on by whole points
    { const d = D[night], u = SIDE[night], r = this.u.crossVectors(u, d), step = (this.w * 2) / key.shadow.mapSize.x, b = f.ball(p.x, p.y, p.z, this.v), a = b.dot(r), c = b.dot(u), da = Math.round(a / step) * step - a, dc = Math.round(c / step) * step - c, m = this.off ||= new THREE.Vector3(); f.hereWay(b.copy(r).multiplyScalar(da).addScaledVector(u, dc), m); key.position.add(m); key.target.position.add(m); f.hereWay(u, key.shadow.camera.up); }
    const day = smooth(-0.17, 0.20, e), H = this.sky, m = smooth(-0.05, 0.35, e), L = (a, b, c, k) => lerp(a * (1 + 0.35 * smooth(0, 0.4, g)), lerp(b, c, m), k); H.color.setRGB(L(0.15, 0.66, 0.84, day), L(0.20, 0.56, 0.91, day), L(0.28, 0.66, 0.92, day)); H.groundColor.setRGB(lerp(0.055, 0.42, day), lerp(0.065, 0.36, day), lerp(0.08, 0.27, day)); H.intensity = 1;
    this.day = day; const x = lerp(1.9, 0.92, smooth(-0.12, 0.2, e)); level.game.renderer.toneMappingExposure = x; for (const o of Object.values(level.game.cats || {})) o.skylight?.(level.env, (lerp(0.03, 0.42, day) - 0.36) / 0.74); // that much of it counts, see CatModel
  }
  /** Where the eye is, seen from the ball. Last of all, right before the picture is drawn. */
  look(camera) { const f = this.level.frame, m = f.m; world.uToBall.value.set(m[0], m[3], m[6], -(m[0] * f.x - m[3] * R + m[6] * f.z), m[1], m[4], m[7], -(m[1] * f.x - m[4] * R + m[7] * f.z), m[2], m[5], m[8], -(m[2] * f.x - m[5] * R + m[8] * f.z), 0, 0, 0, 1); f.ball(camera.position.x, camera.position.y, camera.position.z, world.uEye.value); }
}
