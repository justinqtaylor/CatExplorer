import * as THREE from 'three';
import { GLSL_LAMP, knows } from '../../world/lamp.js';
import { LIGHT, RAIL, GLSL_HERE, GLSL_STAR, GLSL_WAY } from './light.js';

// How the ship is drawn. The light on every wall and every bag is already known, so this only has to know what things are made of: a layer of the picture stack, a tint, how much it shines, and how far its paint is gone.

export const LOOK = { uTc: { value: null }, uTn: { value: null }, uMean: { value: Array.from({ length: 21 }, () => new THREE.Vector3(1, 1, 1)) }, uPx: { value: 0.001 }, uShow: { value: 5 } };
// `centroid`: at the edge of a thin triangle the smoothing would otherwise read light and color from beside it, and now and then a single dot flashes up
const VS = /* glsl */`
attribute vec4 more, tint; varying vec3 vP, vN; centroid varying vec3 vTint, vMore; varying vec2 vU; flat varying int vLay; uniform vec3 uLo, uSize;
#ifdef DOTS
  attribute vec4 lit; centroid varying vec4 vLit;
  #ifdef DAY
    centroid varying float vDay;
  #endif
#elif !defined(MOVES)
  attribute vec2 uv1; varying vec2 vU1;
#endif
#ifdef LEAF
  uniform mat4 uLeaf; varying vec3 vQ;
#endif
void main(){ vP = uLo + position*uSize; vN = normal;
  #ifdef LEAF
    vQ = vP; vP = (uLeaf*vec4(vP, 1.)).xyz; vN = mat3(uLeaf)*normal;
  #endif
  #ifdef MOVES
    vP = (modelMatrix*vec4(vP, 1.)).xyz; vN = mat3(modelMatrix)*normal;
  #endif
  vMore = more.rgb*vec3(1., 1., 255.); vU = uv; vTint = tint.rgb*tint.rgb; vLay = int(tint.w*255. + .5);
  #ifdef DOTS
    vLit = lit*lit;
    #ifdef DEEP
      vLit *= vLit;
    #endif
    #ifdef DAY
      vDay = more.w*more.w;
    #endif
  #elif !defined(MOVES)
    vU1 = uv1;
  #endif
  gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
export const ROOM = /* glsl */`
/** What shines shows the room: the picture was taken in uProbe, and the walls stand where uRoom says (floor, ceiling, inner and outer wall, both round) */
vec3 room(vec3 p, vec3 r, float ro){ float t = r.y > 0. ? (uRoom.y - p.y)/max(r.y, 1e-4) : (uRoom.x - p.y)/min(r.y, -1e-4), a = max(dot(r.xz, r.xz), 1e-5), b = dot(p.xz, r.xz), q = dot(p.xz, p.xz); t = min(max(t, .05), max((-b + sqrt(max(b*b - a*(q - uRoom.w*uRoom.w), 0.)))/a, .05)); float d = b*b - a*(q - uRoom.z*uRoom.z); if (b < 0. && d > 0.) { float s = (-b - sqrt(d))/a; if (s > 0.) t = mix(t, min(t, s), smoothstep(0., .3, d/(a*uRoom.z*uRoom.z))); }
  vec3 w = p + r*t - uProbe; return textureLod(uCube, w, clamp(ro*7.2 - .4, 0., 7.)).rgb*uCubeK; }`;
const FS = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uTc, uTn; uniform vec3 uMean[21]; uniform samplerCube uCube; uniform float uCubeK, uMain, uPx, uShow, uSolid; uniform vec3 uRail, uProbe; uniform vec4 uRoom; varying vec3 vP, vN; centroid varying vec3 vTint, vMore; varying vec2 vU; flat varying int vLay;
#ifdef OUT
  uniform vec3 uFrom;
#endif
#ifdef MOVES
  ${GLSL_HERE}
#else
  ${GLSL_WAY}
  ${GLSL_STAR}
#endif
#ifdef DOTS
  centroid varying vec4 vLit;
#elif !defined(MOVES)
  varying vec2 vU1; uniform sampler2D uLight, uDayMap;
#endif
#ifdef LAMP
  ${GLSL_LAMP}
#endif
#ifdef DAY
  uniform vec3 uDay;
  #ifdef DOTS
    centroid varying float vDay;
  #endif
#endif
#ifdef HOLE
  uniform vec4 uHole; uniform vec3 uAxis; varying vec3 vQ;
#endif
mat3 frameOf(vec3 N, vec3 p, vec2 u){ vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(u), d = dFdy(u); vec3 x = cross(b, N), y = cross(N, a), T = x*c.x + y*d.x, B = x*c.y + y*d.y; float k = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); return mat3(T*k, B*k, N); }
${ROOM}
void main(){
  #ifdef HOLE
    { vec3 d = vQ - uHole.xyz; d -= uAxis*dot(d, uAxis); if (dot(d, d) < uHole.w*uHole.w) discard; } // the round window in a hatch, see lock.js
  #endif
  vec3 v = cameraPosition - vP; float dist = length(v); v /= dist; vec3 N = normalize(vN); float L = float(vLay);
  vec4 c = texture(uTc, vec3(vU, L)), r = texture(uTn, vec3(vU, L)); float gloss = vMore.x, wear = vMore.y, ro = clamp(.94 - gloss*.86, .06, 1.), metal = vLay == 2 ? .82 : vLay == 13 ? .7 : 0.; vec3 al = vTint*c.rgb/uMean[vLay]; vec3 n = N; if (vLay == 15) al = mix(vTint, al, .6); // cork is quiet
  #ifdef INK
    float k = vLay == 11 ? smoothstep(-.6, .6, (r.b - .5)/max(fwidth(r.b), 1e-4)) : r.b*r.b*(3. - 2.*r.b)*.85; if (vLay == 12 && wear > .5) k = 1.; if (k < .01) discard;
  #else
    if (vLay < 10 || vLay > 12 && vLay < 19) { mat3 T = frameOf(N, vP, vU); float far = smoothstep(14., 5., dist); n = normalize(T*vec3((r.rg - .50196)*(vLay == 15 ? .3 : 1.7)*mix(.35, 1., far), .8)); }
    if (vLay < 2) { // paint goes first at the edges, then in patches where hands and boots are
      float bend = length(fwidth(vN))/max(dist*uPx, 1e-5), edge = smoothstep(14., 90., bend)*smoothstep(9., 3., dist)*step(.01, wear); float many = smoothstep(.45, .95, texture(uTn, vec3(vU*.137 + .31, L)).b); float w = clamp(wear*(vLay == 0 ? wear*.40 : .72)*(.15 + many) + edge*(.16 + .34*wear)*(.5 + .7*many), 0., .9), s = smoothstep(1. - w, 1. - w + .05, r.b)*step(.01, wear), rim = smoothstep(1. - w - .07, 1. - w, r.b)*(1. - s)*step(.01, wear);
      vec3 bare = vLay == 0 ? vec3(.33, .33, .315) : vec3(.215, .218, .212); al = mix(al*(1. - .16*rim), bare*(.75 + .5*r.b), s*(vLay == 0 ? .9 : .62)); metal = s*(vLay == 0 ? .6 : .35); ro = mix(ro, vLay == 0 ? .42 : .40, s); }
    else if (vLay == 3 || vLay == 4) al *= .90 + .20*r.b; // folds are a little darker, down where nobody dusts
  #endif
  #ifdef OUT
    float sun = max(dot(n, uFrom), 0.)*smoothstep(-.05, .12, dot(N, uFrom)); vec3 l = vec3(1.05, .98, .88)*sun + vec3(.020, .024, .032)*(.75 + .35*n.y); float open = 0.;
  #elif defined(MOVES)
    vec3 A; mat3 D; float R; hereAt(vP + N*.03, A, D, R); vec3 l = max(A*(1. + D[0]*n.x + D[1]*n.y + D[2]*n.z), A*.18)*uMain + R*uRail; float open = dot(A, vec3(.3, .6, .1));
  #elif defined(DOTS)
    vec3 l = vLit.rgb*KLIT*uMain + vLit.a*KRAIL*uRail; float open = dot(vLit.rgb, vec3(.3, .6, .1))*KLIT;
  #else
    vec4 q = texture(uLight, vU1); q *= q;
    #ifdef DEEP
      q *= q;
    #endif
    vec3 l = q.rgb*KLIT*uMain + q.a*KRAIL*uRail; float open = dot(q.rgb, vec3(.3, .6, .1))*KLIT;
  #endif
  #ifdef DAY
    if (uDay.g > 0.) {
    #ifdef DOTS
      float o = vDay*DAY;
    #else
      float o = texture(uDayMap, vU1).r; o *= o*DAY;
    #endif
    l += o*uDay; open += o*uDay.g; }
  #endif
  #ifndef MOVES
  vec4 w = wayAt(vP + N*.22); float wl = length(w.xyz); l *= clamp(max(1. + dot(w.xyz, n), .45)/max(1. + dot(w.xyz, N), .45), .3, 2.); l *= pow(standIn(vP, N, w.xyz/max(wl, 1e-4), min(wl/2., 1.)), 1.7);
  { vec4 s; float q = starAt(vP, s); if (q + s.w > 0.) l += vec3(1., .97, .92)*(q*max(dot(n, uStar.xyz), 0.)*smoothstep(-.05, .1, dot(N, uStar.xyz)) + s.w*(.12 + max(dot(n, s.xyz), 0.))*clamp(open*5., .25, 1.)); }
  #endif
  #ifdef LAMP
    l += lampAt(vP, n); // the orb, see entities/orb.js
  #endif
  float nv = clamp(dot(n, v), .02, 1.); vec3 f0 = mix(vec3(.04), al, metal); vec4 e = ro*vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a004 = min(e.x*e.x, exp2(-9.28*nv))*e.x + e.y; vec2 ab = vec2(-1.04, 1.04)*a004 + e.zw;
  vec3 m = vLay == 2 ? normalize(N + (n - N)*.35) : n; // brushed metal would sparkle
  vec3 col = al*l*(1. - metal) + room(vP, reflect(-v, m), vLay == 2 ? max(ro, .34) : ro)*(f0*ab.x + ab.y)*clamp(open*5., .02, 1.15)*uMain;
  #ifdef LAMP
    col += lampShine(vP, m, v, ro, f0);
  #endif
  #ifdef OUT
    col += (f0*ab.x + ab.y)*pow(max(dot(reflect(-v, m), uFrom), 0.), mix(220., 14., ro))*mix(9., 1., ro)*step(.001, sun);
  #endif
  #ifdef DAY
    if (uDay.g > 0.) { vec3 q = reflect(-v, m); float a = max(dot(q.xz, q.xz), 1e-5), b = dot(vP.xz, q.xz), t = (-b + sqrt(max(b*b - a*(dot(vP.xz, vP.xz) - 128.), 0.)))/a, s = .15 + ro*2.6; vec3 h = vP + q*t; h.y -= uRoom.x; col += uDay*(f0*ab.x + ab.y)*smoothstep(.7 - s, .7 + s, h.y)*smoothstep(3.7 + s, 3.7 - s, h.y)*smoothstep(-s*2., s*2., h.z*1.05 - abs(h.x))*clamp(open*6., 0., 1.)*.8; } // the window in what shines
  #endif
  #ifdef LENS
    col += uRail/max(uRail.r, 1.)*(.7 + 2.6*pow(max(dot(N, v), 0.), 2.));
  #else
    if (vMore.z > .5) col = vTint*uShow*uMain*(.80 + .20*max(dot(N, v), 0.));
  #endif
  float hash = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); col = pow(max(pow(clamp(col, 0., 30.), vec3(.4545)) + (hash - .5)*.006, 0.), vec3(2.2)); // in the dark the steps between two shades would show as bands
  #ifdef INK
    gl_FragColor = vec4(col, k);
  #else
    gl_FragColor = vec4(col, uSolid);
  #endif
}`;
const ONE = { value: 1 };
export const QUIET = { value: new THREE.Color() };
/** A material for one part of the ship as it is seen from one of the places where a picture of the room was taken */
export function material(part, probe, solid = ONE, from) { // from: it is outside, and that is where the sun stands
  const moves = part.kind === 'loose', ink = part.ink || part.kind === 'ink', defines = moves ? { MOVES: 1 } : { KLIT: part.K.toFixed(4), KRAIL: part.Kr.toFixed(4) }; if (!part.map && !moves) defines.DOTS = 1; if (part.deep) defines.DEEP = 1; if (part.Kd) defines.DAY = part.Kd.toFixed(4); if (ink) defines.INK = 1; if (from) defines.OUT = 1; if (part.kind === 'lens') defines.LENS = 1;
  const m = new THREE.ShaderMaterial({ defines, uniforms: { ...LIGHT, ...RAIL, ...LOOK, uLo: { value: new THREE.Vector3(...part.lo) }, uSize: { value: new THREE.Vector3(...part.size) }, uLight: { value: part.map || null }, uDayMap: { value: part.day || null }, uCube: probe.cube, uCubeK: probe.k, uSolid: solid, uProbe: { value: probe.at }, uRoom: { value: probe.room } }, vertexShader: VS, fragmentShader: FS }); if (ink) { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; } if (part.deep) m.uniforms.uRail = QUIET; if (from) m.uniforms.uFrom = from; if (solid !== ONE) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor }); /* as in figure.js, or the first time that somebody becomes see-through the picture would stand still for a moment */ return knows(m);
}
export function dress(W) { LOOK.uTc.value = W.color; LOOK.uTn.value = W.relief; W.mean.forEach((m, i) => LOOK.uMean.value[i].fromArray(m)); }
