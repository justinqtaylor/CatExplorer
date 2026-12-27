import * as THREE from 'three';
import { shared } from '../../../world/materials.js';
import { photo } from '../../../photo/state.js';
import { GLSL_AIR, sea } from '../sea.js';
import { SEA } from '../layout.js';
import { MAP } from '../island.js';

// What the plane sees of Salt Cay: the whole island as one picture with a point for every metre, laid over its true heights, crowns of bushes and trees as small pictures that always face the camera, and a sea that is made to be
// looked at from above. Nothing here is loaded or made anew on the way. tools/air makes the pictures.

const f1 = (v) => (Number.isInteger(v) ? v + '.' : String(v)), HALFS = THREE.HalfFloatType, FAR = 950, MANY = 17;
/** What everything here shares. uEdge: from where to where, in metres from the camera, this picture takes over from the one that is seen from the ground. */
const common = (h) => /* glsl */`
uniform sampler2D uNear, uFar, uSpots; uniform vec4 uTide; uniform vec2 uEdge; uniform float uBias, uBand, uTime; uniform vec4 uPlane; ${GLSL_AIR}
float bedAt(vec2 p){ vec2 a = (p - vec2(${f1(h.far.x0)}, ${f1(h.far.z0)}))/${f1(h.far.cell)}, b = (p - vec2(${f1(h.near.x0)}, ${f1(h.near.z0)}))/${f1(h.near.cell)}, n = vec2(${f1(h.near.nx)}, ${f1(h.near.nz)}), e = min(b, n - 1. - b); float k = clamp(min(e.x, e.y)/12., 0., 1.), v = k < 1. ? textureLod(uFar, (a + .5)/vec2(${f1(h.far.nx)}, ${f1(h.far.nz)}), 0.).r : 0.; return k > 0. ? mix(v, textureLod(uNear, (b + .5)/n, 0.).r, k) : v; }
float ringAt(float d){ return smoothstep(uEdge.x, uEdge.y, d); }
/** Shadows of the small clouds, which drift with the trade wind. */
float shade(vec2 p){ vec2 q = p - vec2(-uTime*4.6, -uTime*1.4), m = p - vec2(640., 1330.); return smoothstep(.60, .78, texture2D(uSpots, q/5300.).r*.62 + texture2D(uSpots, q.yx/1900. + .3).r*.38)*smoothstep(250., 900., length(m)); }
float box(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return max(q.x, q.y); }
/** The shadow of the plane, softer the higher it flies. */
float planeAt(vec3 w){ float up = uPlane.y - w.y; if (up < 0.) return 0.; vec2 d = w.xz - uPlane.xz + uSun.xz/uSun.y*up; if (dot(d, d) > 90.) return 0.; float s = sin(uPlane.w), c = cos(uPlane.w); vec2 q = vec2(d.x*c - d.y*s, d.x*s + d.y*c); q.x = abs(q.x); float b = min(box(q, vec2(0., .6), vec2(.55, 2.9)), min(box(q, vec2(2.9, .05), vec2(3., .72)), min(box(q, vec2(1.3, -3.2), vec2(.12, 2.4)), box(q, vec2(0., -5.3), vec2(1.5, .4))))), k = .06 + up*.007; return smoothstep(k, -k, b)*.62; }
vec3 hazed(vec3 c, vec3 V, float dist){ return mix(c, hazeAt(-V), 1. - exp(-dist*dist*1.15e-7)); }`;

const VS = /* glsl */`varying vec3 vW;`, PLACE = /* glsl */`
/** Where a point is drawn. Its depth is moved a little toward the camera while both pictures are there, so that this one lies on top; and what is further away than the camera sees is still there. */
vec4 place(vec3 w, float near, float else_){ vec4 v = viewMatrix*vec4(w, 1.), c = projectionMatrix*v; float d = max(length(v.xyz), .01); near = mix(else_*d, near, uBias > 0. ? 1. - smoothstep(uBand*.72, uBand, d) : 0.); vec4 q = projectionMatrix*vec4(v.xyz*(1. - clamp(near/d, -.01, .4)), 1.); c.z = q.w > .01 ? q.z/q.w*c.w : c.z; c.z = min(c.z, c.w*.999999); return c; }`;
/** Ground: the picture, more grain when it is close, and the scrub closes up when one looks along it. */
const groundVS = (h) => /* glsl */`attribute vec2 aAt; ${common(h)} ${PLACE} ${VS} void main(){ vec2 p = position.xz + aAt; vec3 w = vec3(p.x, bedAt(p) + ${f1(SEA)} + position.y, p.y); vW = w; gl_Position = place(w, uBias, -.0016); }`;
const groundFS = (h) => /* glsl */`${common(h)} ${VS} uniform sampler2D uGround, uMap; uniform float uGain;
void main(){ vec3 V = cameraPosition - vW; float a = ringAt(length(V.xz)), dist = length(V); if (a < .004 || vW.y < ${f1(SEA)} + uTide.x - .2) discard; /* the ponds close by keep their old bed as long as there is one: their water lies on it */ if (uBias > 0. && dist < uBand && texture2D(uMap, (vW.xz - vec2(${f1(MAP.x0)}, ${f1(MAP.z0)}) + ${f1(MAP.cell / 2)})/(vec2(${f1(MAP.nx)}, ${f1(MAP.nz)})*${f1(MAP.cell)})).g > -.5) discard; V /= dist; vec2 p = vW.xz, uv = (p - vec2(${f1(h.ground.x0)}, ${f1(h.ground.z0)}))/vec2(${f1(h.ground.w)}, ${f1(h.ground.h)});
  vec3 col = texture2D(uGround, uv).rgb, wide = texture2D(uGround, uv, 3.).rgb; float l = dot(wide, vec3(.3, .55, .15)), veg = smoothstep(.5, .95, (wide.g - wide.b)/max(l, .02)*2.2), low = smoothstep(.34, .05, V.y);
  col *= 1. + ((texture2D(uSpots, p/2.9).g - .5)*.30 + (texture2D(uSpots, p/9.7).r - .5)*.16)*smoothstep(420., 50., dist)*mix(1., .55, veg);
  col = mix(col, wide*vec3(.66, .72, .60), veg*low*.75*smoothstep(260., 900., dist)); col *= ${f1(h.peak)}*uGain; float s = max(shade(p)*.46, planeAt(vW)); col *= mix(vec3(1.), vec3(.42, .50, .66), s);
  gl_FragColor = vec4(hazed(col, V, dist), a); }`;

/** Crowns: a picture for each of eight directions and three heights; between two directions one goes over into the other. */
const crownVS = (h) => /* glsl */`attribute vec4 aP; ${common(h)} ${PLACE} uniform vec4 uKind[${MANY}]; uniform vec2 uKeep; varying vec4 vU; varying vec4 vM; varying vec3 vW;
void main(){
  vec2 q = mod(aP.xy, 1024.)*.25, s = floor(aP.xy/1024.)/63.; s = s*s*4.; int kind = int(mod(aP.z, 32.)); vec4 k = uKind[kind]; s *= k.w; float rank = floor(aP.z/256.)/256.; vec2 p = vec2(${f1(h.ground.x0)}, ${f1(h.ground.z0)}) + vec2(mod(aP.w, ${f1(h.ni)}), floor(aP.w/${f1(h.ni)}))*${f1(h.square)} + q + .12;
  vec3 m = vec3(p.x, bedAt(p) + ${f1(SEA)} + k.x*s.y, p.y), V = cameraPosition - m; float d = length(V), keep = mix(uKeep.y, uKeep.x, rank), a = ringAt(length(V.xz))*(1. - smoothstep(keep*.86, keep, d)); if (a < .02) { gl_Position = vec4(2., 2., 2., 1.); return; } V /= d;
  float r1 = fract(aP.x*.0137 + aP.y*.0291), e = asin(clamp(V.y, -1., 1.))*57.2958 + (r1 - .5)*14., row = e < 19. ? 0. : e < 45. ? 1. : 2., az = mod(atan(V.x, V.z)/.7853982 + 8., 8.), i0 = floor(az), i1 = mod(i0 + 1., 8.), f = smoothstep(.25, .75, az - i0);
  vec3 right = normalize(cross(vec3(0., 1., 0.), V)), up = cross(V, right); float R = k.y; vec3 w = m + right*position.x*R*s.x + up*position.y*R*mix(s.y, s.x, V.y*V.y); vec2 c = vec2(.5 + .5*position.x, .5 - .5*position.y), n = vec2(24., ${f1(MANY)}); vU = vec4((vec2(row*8. + i0, float(kind)) + c)/n, (vec2(row*8. + i1, float(kind)) + c)/n);
  vM = vec4(f, a, r1, smoothstep(250., 900., length(p - vec2(640., 1330.)))); vW = w; gl_Position = place(w, uBias + R*s.x*.6, R*s.x*.6/max(d, 1.)); }`;
const crownFS = (h, soft) => /* glsl */`${common(h)} uniform sampler2D uCrowns; uniform float uGain; varying vec4 vU; varying vec4 vM; varying vec3 vW;
void main(){ vec4 a = texture2D(uCrowns, vU.xy), b = texture2D(uCrowns, vU.zw); float A = mix(a.a, b.a, vM.x); vec3 c = mix(a.rgb*a.a, b.rgb*b.a, vM.x)/max(A, .01); A *= 1.25*vM.y; ${soft ? 'if (A < .1) discard;' : 'if (A < .42) discard; A = 1.;'}
  vec3 V = cameraPosition - vW; float dist = length(V); c *= ${f1(h.peak)}*uGain*(.84 + .32*vM.z)*mix(vec3(1.), vec3(.84, .80, .68), vM.w); c *= mix(vec3(1.), vec3(.42, .50, .66), max(shade(vW.xz)*.46, planeAt(vW))); gl_FragColor = vec4(hazed(c, V/dist, dist), min(A, 1.)); }`;

/** The sea from above. Light goes down through the water and comes back from white sand, dark reef and seagrass; the waves are three patterns of different size that never come together in the same way again. */
const seaVS = (h) => /* glsl */`${common(h)} ${PLACE} ${VS} void main(){ vec3 w = vec3(cameraPosition.x + position.x, ${f1(SEA)} + uTide.x - .015, cameraPosition.z + position.z); vW = w; gl_Position = place(w, uBias, 0.); }`;
const seaFS = (h, fine) => /* glsl */`${common(h)} ${VS} uniform sampler2D uGround, uSea, uChop, uSwell, uPod; uniform float uGain, uPods, uMarks; uniform mat4 uPV; uniform vec4 uMark[6];
vec2 turn(vec2 p, float a){ float s = sin(a), c = cos(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
vec2 back(vec2 p, float a){ return turn(p, -a); }
void main(){
  vec3 V = cameraPosition - vW; float flatd = length(V.xz), a = ringAt(flatd), dist = length(V); vec2 p = vW.xz; float bed0 = bedAt(p), D0 = vW.y - ${f1(SEA)} - bed0; if (a < .004 || D0 < 0.) discard; V /= dist; float t = uTime, px = dist*.0011/max(V.y, .04);
  // Slopes of the water. Where a pixel covers whole waves they are not seen any more, only how rough they make it
  vec4 w1 = texture2D(uChop, p/61. + vec2(.012, .062)*t), w2 = texture2D(uChop, turn(p, .5)/19. + vec2(-.03, .115)*t), w3 = texture2D(uSwell, p/420. + vec2(.004, .021)*t), w4 = texture2D(uSwell, turn(p, -.35)/147. + vec2(.01, .042)*t);
  vec2 s1 = (w1.rg - .5)*6.4, s2 = back((w2.rg - .5)*6.4, .5), s3 = (w3.rg - .5)*6.4, s4 = back((w4.rg - .5)*6.4, -.35); float lee = mix(1., .72, smoothstep(300., -60., p.y)*smoothstep(-900., -200., p.y)), open = smoothstep(.2, 3., D0)*lee; vec2 sl = (s1*.052 + s2*.050 + s3*.020 + s4*.030)*open;
  // Where a whale has been: a smooth round place in the water, or a white one
  float white = 0., rim = 0.; if (uMarks > 0.) for (int i = 0; i < 6; i++) { vec4 m = uMark[i]; if (m.z <= 0.) continue; float q = length(p - m.xy)/m.z + (w1.b - .5)*.35; if (m.w < 0.) { float in_ = smoothstep(1., .72, q)*min(1., -m.w*2.); sl *= 1. - .88*in_; rim = max(rim, smoothstep(.72, .92, q)*smoothstep(1.16, .96, q)*-m.w); } else white = max(white, smoothstep(1.15, .1, q)*m.w); }
  vec3 N = normalize(vec3(-sl.x, 1., -sl.y)); float nv = clamp(dot(N, V), .03, 1.);
  // Down to the bed, bent at the surface
  vec3 T = refract(-V, N, .75); float cosT = max(-T.y, .3); vec2 b = p + T.xz/cosT*min(D0, 9.) + sl*min(D0, 5.)*.9; float D = max(vW.y - ${f1(SEA)} - bedAt(b), D0*.35); vec3 m = texture2D(uSea, (b - vec2(${f1(h.sea.x0)}, ${f1(h.sea.z0)}))/(vec2(${f1(h.sea.nx)}, ${f1(h.sea.nz)})*${f1(h.sea.cell)})).rgb;
  vec4 q1 = texture2D(uSpots, turn(b, .4)/173.), q2 = texture2D(uSpots, turn(b, 1.3)/47.), q3 = texture2D(uSpots, turn(b, 2.1)/13.), q0 = texture2D(uSpots, turn(b, .8)/690.);
  float edge = .035 + min(px*.02, .3), rag = q1.r*.40 + q2.g*.42 + q3.g*.18, reef = m.r > .01 ? smoothstep(-edge, edge, rag - (1. - m.r*.86) - .02) : 0., mead = m.g > .01 ? smoothstep(-edge*2., edge*2., q0.r*.34 + q1.r*.42 + q2.r*.24 - (1. - m.g*.9)) : 0.;
  vec3 sand = vec3(.84, .79, .67)*(1. + (q0.r - .5)*.16 + (q1.r - .5)*.12 + (q3.r - .5)*.08*smoothstep(500., 90., dist)), rock = mix(vec3(.050, .060, .040), vec3(.20, .165, .090), clamp(q3.g*.7 + q2.r*.5 - .2, 0., 1.)), weed = vec3(.085, .125, .050)*(.7 + .6*q3.r);
  vec2 gu = (b - vec2(${f1(h.ground.x0)}, ${f1(h.ground.z0)}))/vec2(${f1(h.ground.w)}, ${f1(h.ground.h)}); vec3 pic = texture2D(uGround, gu).rgb*${f1(h.peak)}; float inside = step(0., min(min(gu.x, gu.y), min(1. - gu.x, 1. - gu.y))); sand = mix(sand, pic*vec3(.93, .97, 1.), inside*smoothstep(2.2, .5, D)*(1. - reef*.4));
  vec3 bed = mix(mix(sand, weed, mead*.86), rock, reef*.93); float net = q3.b*.5 + texture2D(uSpots, b/8.3 + t*.011).b*.5; bed *= 1. + .55*smoothstep(.72, .98, net)*smoothstep(.15, .8, D)*smoothstep(7., 1.5, D)*smoothstep(330., 60., dist);
  float clouds = shade(p), sun = 1. - clouds*.50; bed *= sun; float path = D*(.56 + .44/cosT); vec3 K = vec3(1.25, .150, .100), body = bed*exp(-K*path) + mix(vec3(.004, .078, .205), vec3(.004, .052, .175), smoothstep(12., 38., D))*(1. - exp(-vec3(.5, .28, .24)*D))*(1. - clouds*.34)*(1. + (w3.a - .5)*.22*open);
  // Whales, seen through the waves
  if (uPods > 0.) { vec4 q = uPV*vec4(p.x + sl.x*2.4, vW.y, p.y + sl.y*2.4, 1.), wh = texture2D(uPod, q.xy/q.w*.5 + .5); body = body*(1. - wh.a) + wh.rgb*sun; }
  body *= mix(1., .62, planeAt(vW)); body += vec3(.004, .045, .050)*clamp(dot(sl, normalize(-uSun.xz))*3.2, 0., 1.)*smoothstep(1., 5., D); // light comes through the backs of the waves
  // The sky in it. A rough sea seen at a slant shows less of the bright sky near the horizon than a flat one
  float rough = mix(.004, .030, smoothstep(.05, 3., px)), fres = .02 + .98*pow(1. - nv, 5.); fres = min(fres, .34)*mix(1., .74, smoothstep(300., 2400., dist)); vec3 R = reflect(-V, N); R.y = abs(R.y) + .10; vec3 col = mix(body, airAt(normalize(R))*.90, fres);
  // Glitter: how many of the little faces of the water lie so that they throw the sun at us
  vec3 H = normalize(V + uSun); vec2 want = -H.xz/max(H.y, .05) - sl; float var = rough*mix(.55, 1., open) + .0012, hit = exp(-dot(want, want)/(2.*var))/(6.2832*var); col += vec3(1., .95, .84)*min(hit*.010*(1. + 2.*fres), 1.7)*(1. - clouds*.85)*smoothstep(0., .6, D0);
  // Whitecaps: here and there a crest falls over, and is gone again
  vec2 wq = turn(p, -.2) + vec2(0., t*2.2); float life = texture2D(uSpots, wq/310. + vec2(t*.0021, -t*.0013)).r, cap = smoothstep(.915, .985, texture2D(uSpots, wq*vec2(.62, 1.1)/37.).a*.58 + life*.42 + (w1.b - .5)*.34)*smoothstep(3., 9., D0)*lee; cap *= mix(smoothstep(.25, .6, texture2D(uSpots, wq/5.3).b*.6 + w2.b*.4), .55, smoothstep(.3, 1.6, px));
  // Where the waves end: lines of white that run in, lace behind them, and a bright rim on the sand
  float run = D0*.95 + t/7.5 + (texture2D(uSpots, p/140.).r - .5)*1.3, wave = fract(run), front = smoothstep(.0, .10, wave)*smoothstep(.62, .12, wave), lace = texture2D(uSpots, p/6.1 + vec2(0., t*.02)).b*.55 + texture2D(uSpots, turn(p, .7)/2.3).b*.45, surf = m.b*smoothstep(1.55, .75, D0)*smoothstep(.0, .12, D0); float foam = surf*clamp(front*1.25 - (1. - lace)*.75, 0., 1.) + smoothstep(.17, .03, D0)*(.25 + .6*m.b)*smoothstep(.25, .75, lace + .1);
  // On a reef just under the surface it breaks as well
  foam += reef*m.b*smoothstep(3.4, 2.2, D)*smoothstep(1.2, 2., D)*clamp(front*1.1 - (1. - lace), 0., 1.)*.7;
  if (white > 0.) foam = max(foam, smoothstep(.95 - white, 1.25 - white, lace*.8 + white*.35)*min(1., white*2.5)); foam = max(foam, rim*.30*smoothstep(.35, .7, lace));
  col = mix(col, vec3(.90, .93, .93)*(.62 + .42*lace)*sun, clamp(foam, 0., .95)); col = mix(col, vec3(.88, .92, .94)*sun, cap*(.25 + .55*smoothstep(.3, .65, lace))); col *= uGain;
  gl_FragColor = vec4(hazed(col, V, dist), a);
}`;

/** One square of ground with n steps along each side, and an edge that hangs down so that no gap shows. */
function patch(S, n) { const P = [], I = [], W = n + 3; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const a = Math.min(n, Math.max(0, i - 1)), b = Math.min(n, Math.max(0, j - 1)); P.push((a * S) / n, i === 0 || j === 0 || i === W - 1 || j === W - 1 ? -4 : 0, (b * S) / n); } for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
/** Rings round the camera, out to the horizon and beyond. */
function rings() { const R = [0, 12, 30, 60, 110, 190, 320, 520, 850, 1400, 2300, 3600, 8000, 60000], N = 48, P = [0, 0, 0], I = []; for (let r = 1; r < R.length; r++) for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2; P.push(Math.cos(a) * R[r], 0, -Math.sin(a) * R[r]); } const at = (r, k) => (r ? 1 + (r - 1) * N + (k % N) : 0); for (let r = 0; r < R.length - 1; r++) for (let k = 0; k < N; k++) { if (r) I.push(at(r, k), at(r + 1, k), at(r, k + 1), at(r, k + 1), at(r + 1, k), at(r + 1, k + 1)); else I.push(0, at(1, k), at(1, k + 1)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }

/** The picture. It is filled bit by bit from what the worker sends: `step` puts one piece on the graphics card. */
export class AirView {
  constructor(renderer, { low, plain }) { this.r = renderer; this.low = low; this.queue = []; this.group = new THREE.Group(); this.group.visible = false; this.group.matrixAutoUpdate = false; this.all = []; this.gain = plain ? 1.12 : 1; this.edge = new THREE.Vector2(1e5, 1e5 + 1); this.plane = new THREE.Vector4(0, -1e4, 0, 0); this.box = new THREE.Box3(); this.frustum = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.done = false; }
  take(m) { this.queue.push(m); }
  #tex(d, w, h, format, type, o = {}) { const t = new THREE.DataTexture(d, w, h, format, type); t.magFilter = THREE.LinearFilter; t.minFilter = o.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = !!o.mips; t.wrapS = t.wrapT = o.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (o.color) t.colorSpace = THREE.SRGBColorSpace; if (o.sharp) t.anisotropy = Math.min(o.sharp, this.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; this.all.push(t); return t; }
  /** One small piece of work. False when there is nothing to do. */
  step() {
    const m = this.queue.shift(), r = this.r, gl = r.getContext(); if (!m) return false;
    if (m.kind === 'head') this.#build(m); else if (m.kind === 'square') { const t = this.#tex(m.d, m.S, m.S, THREE.RGBAFormat, THREE.UnsignedByteType, { wrap: true, mips: true, sharp: this.low ? 2 : 8 }); this.U[{ chop: 'uChop', swell: 'uSwell', spots: 'uSpots' }[m.name]].value = t; r.initTexture(t); t.image.data = null; }
    else if (m.kind === 'sea') { r.initTexture((this.U.uSea.value = this.#tex(new Uint8Array(m.d.buffer), m.w, m.h, THREE.RGBAFormat, THREE.UnsignedByteType))); } else if (m.kind === 'crowns') { const t = (this.U.uCrowns.value = this.#tex(m.d, m.w, m.h, THREE.RGBAFormat, THREE.UnsignedByteType, { color: true, mips: true })); r.initTexture(t); r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, r.properties.get(t).__webglTexture); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 4); }
    else if (m.kind === 'ground') {
      if (!this.U.uGround.value) { const t = this.#tex(null, m.w, m.h, THREE.RGBAFormat, THREE.UnsignedByteType, { color: true, mips: true, sharp: this.low ? 4 : 12 }); t.source.dataReady = false; r.initTexture(t); this.U.uGround.value = t; }
      const t = this.U.uGround.value; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, r.properties.get(t).__webglTexture); for (const [k, v] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_ALIGNMENT, 4], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE]]) gl.pixelStorei(k, v); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, m.y, m.w, m.n, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(m.d.buffer)); if (m.y + m.n >= m.h) gl.generateMipmap(gl.TEXTURE_2D);
    } else if (m.kind === 'done') this.done = true; return true;
  }
  #build({ head: h, near, far, squares, plants }) {
    const { low } = this, none = { value: null }, U = (this.U = { ...sea, uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uNear: { value: this.#tex(near, h.near.nx, h.near.nz, THREE.RedFormat, HALFS) }, uFar: { value: this.#tex(far, h.far.nx, h.far.nz, THREE.RedFormat, HALFS) }, uSpots: { value: null }, uChop: { value: null }, uSwell: { value: null }, uGround: { ...none }, uSea: { ...none }, uCrowns: { ...none }, uPod: { ...none }, uPods: { value: 0 }, uMarks: { value: 0 }, uPV: { value: new THREE.Matrix4() }, uMark: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uEdge: { value: this.edge }, uBias: { value: 0 }, uBand: { value: 1e6 }, uPlane: { value: this.plane }, uGain: { value: this.gain }, uKeep: { value: new THREE.Vector2(low ? 170 : 300, low ? 520 : FAR) }, uKind: { value: h.crown.mid.map((m, i) => new THREE.Vector4(m, h.crown.r[i], h.crown.top[i], i >= 14 ? 2 : 1)) } }); this.head = h; this.r.initTexture(U.uNear.value); this.r.initTexture(U.uFar.value);
    const mat = (vertexShader, fragmentShader, o = {}) => { const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, transparent: true, ...o }); this.all.push(m); return m; }, add = (g, m, order) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = order; q.userData.order = order; this.group.add(q); this.all.push(g); return q; };
    const G = mat(groundVS(h), groundFS(h)); this.patches = (low ? [32, 16, 8] : [64, 32, 16]).map((n, i) => { const g = patch(h.square, n), a = new THREE.InstancedBufferAttribute(new Float32Array(squares.length * 2), 2); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', a); g.instanceCount = 0; const m = add(g, G, 0); m.userData.a = a; m.userData.to = [low ? 350 : 520, low ? 1100 : 1700, 1e9][i]; return m; }); this.sea = add(rings(), mat(seaVS(h), seaFS(h, !low)), 1);
    const C = mat(crownVS(h), crownFS(h, !low), low ? {} : { alphaToCoverage: true, blending: THREE.NoBlending }), quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3), ix = [0, 1, 2, 0, 2, 3];
    this.squares = squares.map(([hi, from, n], k) => { const x = h.ground.x0 + (k % h.ni) * h.square, z = h.ground.z0 + Math.floor(k / h.ni) * h.square, s = { x, z, n, land: hi > -1.4, box: new THREE.Box3(new THREE.Vector3(x - 4, SEA - 3, z - 4), new THREE.Vector3(x + h.square + 4, SEA + Math.max(hi, 0) + 12, z + h.square + 4)) }; if (n) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad); g.setIndex(ix); g.setAttribute('aP', new THREE.InstancedBufferAttribute(plants.subarray(from * 4, (from + n) * 4), 4)); g.instanceCount = 0; s.m = add(g, C, 2); s.m.visible = false; } return s; }); this.fresh = this.squares.filter((s) => s.m);
  }
  /** Which squares are in view and how fine each has to be. */
  update(cam, on) {
    this.group.visible = on; if (!on) return; const { U, low } = this, c = cam.position, S = this.head.square, keep = U.uKeep.value; this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.frustum.planes[4].constant += 6000; /* further than the camera sees otherwise */ for (const p of this.patches) p.geometry.instanceCount = 0;
    for (const s of this.squares) {
      const d = Math.hypot(Math.max(0, Math.abs(c.x - s.x - S / 2) - S / 2), Math.max(0, Math.abs(c.z - s.z - S / 2) - S / 2)), far = d + S * 1.42, see = s.land && far > this.edge.x && this.frustum.intersectsBox(s.box); if (see) { const p = this.patches.find((q) => d < q.userData.to), g = p.geometry, a = p.userData.a; a.setXY(g.instanceCount++, s.x, s.z); a.needsUpdate = true; }
      if (s.m) { const up = Math.hypot(d, c.y - SEA), k = see ? Math.min(1, Math.max(0, (keep.y - up) / (keep.y - keep.x))) : 0; s.m.visible = k > 0; s.m.geometry.instanceCount = Math.ceil(s.n * k); }
    }
    for (const p of this.patches) p.visible = p.geometry.instanceCount > 0;
  }
  dispose() { for (const o of this.all) o.dispose(); this.all = []; this.queue = []; this.group.removeFromParent(); }
}
