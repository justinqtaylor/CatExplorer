import * as THREE from 'three';
import { GLSL_LAMP, knows } from '../../world/lamp.js';
import { LIGHT, GLSL_WAY } from './light.js';

// How the market is drawn. Its light is already known for every wall and every plate, so this only has to know what things are made of: scanned surfaces, a tint, how much they shine, and the snow that lies on them.

export const LOOK = { uTc: { value: null }, uTn: { value: null }, uMean: { value: Array.from({ length: 29 }, () => new THREE.Vector3(1, 1, 1)) }, uCube: { value: null }, uCubeK: { value: 0 }, uMirror: { value: null }, uMirrorK: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uEmit: { value: 1 }, uSee: { value: new THREE.Vector3() }, uIce: { value: new THREE.Vector4(0, 0, 1, 0) }, uIceW: { value: 0 } };
const HEAD = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uTc, uTn; uniform vec3 uMean[29]; uniform samplerCube uCube; uniform float uCubeK, uTime, uEmit; varying vec3 vP; ${GLSL_WAY}
#ifdef LAMP
${GLSL_LAMP}
#endif
mat3 frameOf(vec3 N, vec3 p, vec2 u){ vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(u), d = dFdy(u); vec3 x = cross(b, N), y = cross(N, a), T = x*c.x + y*d.x, B = x*c.y + y*d.y; float k = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); return mat3(T*k, B*k, N); }
float hash(vec2 p){ vec3 q = fract(mod(p, 4096.).xyx*vec3(.1031, .1030, .0973)); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
/** What shines: the lamps nearby as one soft spot, and a picture of the whole square */
vec3 shine(vec3 n, vec3 v, vec3 way, float m, vec3 l, float ro, vec3 f0, float open){
  float nv = clamp(dot(n, v), .02, 1.), a = max(ro*ro, .012), a2 = a*a; vec3 F = f0 + (max(vec3(1.-ro), f0)-f0)*pow(1.-nv, 5.), h = normalize(v+way); float nh = max(dot(n, h), 0.), nl = max(dot(n, way), 0.), d = nh*nh*(a2-1.)+1., D = a2/(3.14159*d*d), k = a*.5, G = .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
  vec3 s = l*m*3.*nl*min(D*G, 24.)*(f0 + (1.-f0)*pow(1.-max(dot(v, h), 0.), 5.)); vec3 r = reflect(-v, n); return s*(1.-uCubeK*(1.-ro)) + uCubeK*textureLod(uCube, r, ro*6.5).rgb*F*open; }
/** Fresh snow: soft light, a little blue where it is dark, and single grains that glitter as she walks */
vec3 snowy(vec3 l, vec3 n, vec3 v, vec3 way, float m, float clean){ float e = distance(vP, cameraPosition), g = 0.; vec3 h2 = normalize(v + way); vec2 w = vP.xz + vP.y*.37;
  for (int i = 0; i < 2; i++) { vec2 q = w*(i == 0 ? 330. : 120.); vec2 c = floor(q); vec3 t = normalize(vec3(hash(c+3.)-.5, .5, hash(c+7.)-.5)*2.); g += step(i == 0 ? .955 : .975, hash(c))*smoothstep(.42, .12, length(fract(q)-.5))*pow(max(dot(h2, normalize(n + t*.9)), 0.), i == 0 ? 70. : 90.)*(i == 0 ? smoothstep(3.6, 1.2, e) : .8*smoothstep(11., 4., e)); }
  float grain = (hash(floor(w*520.)) - .5)*.16*smoothstep(2.6, .9, e) + (noise(w*95.) - .5)*.20*smoothstep(6., 1.5, e); return l*(vec3(.83,.845,.87)*(1. + grain) + g*14.*clean*(.25 + m)); }`;

const VS = /* glsl */`
attribute vec4 more; varying vec3 vP, vN; varying vec4 vMore; varying vec2 vU;
#ifndef GROUND
  attribute vec4 tint; varying vec3 vTint; flat varying int vLay;
#endif
#ifdef DOTS
  attribute vec4 lit; varying vec3 vLit;
#else
  attribute vec2 uv1; varying vec2 vU1;
#endif
#ifdef SWAY
  uniform float uTime;
#endif
void main(){
  vec4 w = modelMatrix*vec4(position, 1.); vN = normalize(normal); vMore = more;
  #ifndef GROUND
    vU = uv/UVK; vTint = tint.rgb*tint.rgb; vLay = int(tint.w*255. + .5);
  #endif
  #ifdef SWAY
    w.xyz += vec3(sin(uTime*1.3 + w.x*2. + w.y), 0., cos(uTime*1.1 + w.z*2.))*.0035;
  #endif
  #ifdef DOTS
    vLit = lit.rgb*lit.rgb*KLIT;
  #elif defined(GROUND)
    vU1 = position.xz; vU1.y = 1. - vU1.y;
  #else
    vU1 = uv1;
  #endif
  vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;

const FS = HEAD + /* glsl */`
varying vec3 vN, vTint; varying vec4 vMore; varying vec2 vU; flat varying int vLay;
#ifdef DOTS
  varying vec3 vLit;
#else
  varying vec2 vU1; uniform sampler2D uLight;
#endif
#ifdef LEAF
  uniform vec3 uSee;
  /** Boughs between the camera and the cat step aside, and so do those right in front of the lens */
  float thin(){ vec3 a = uSee - cameraPosition, q = vP - cameraPosition; float l = length(a), t = dot(q, a)/l, r = mix(.38, .62, clamp(t/l, 0., 1.)), k = smoothstep(r*.55, r, length(q - a*t/l)); return max(k, smoothstep(l - .55, l - .25, t))*smoothstep(.35, .95, length(q)); }
#endif
void main(){
  vec3 v = cameraPosition - vP; float dist = length(v); v /= dist; vec3 N = normalize(vN);
  #ifdef LEAF
    if (!gl_FrontFacing) N = -N;
  #endif
  float L = float(vLay); vec2 U = vU;
  #ifndef LEAF
    if (vLay == 2) { vec3 q = abs(vN); U = (q.y > .45*length(vN) ? vP.xz : q.x > q.z ? vP.zy : vP.xy)/2.2; } // snow lies as it fell, whatever is under it
  #endif
  vec4 c = texture(uTc, vec3(U, L)), r = texture(uTn, vec3(U, L));
  #ifdef LEAF
    float a = clamp((r.b-.42)/max(fwidth(r.b), .02) + .5, 0., 1.); if (a < .02 || thin() < hash(floor(gl_FragCoord.xy))*.96 + .02) discard;
  #endif
  vec3 al = vTint*c.rgb/uMean[vLay]; float gloss = vMore.x, ro = clamp(.94 - gloss*.9, .05, 1.);
  mat3 T = frameOf(N, vP, U);
  #ifdef WALLS
    // An old wall: lime wash that has dried unevenly, patches of newer plaster, streaks where the rain runs down, a damp foot and here and there a crack
    if (vLay == 8 || vLay == 9) { vec2 p = abs(N.y) > .7 ? vP.xz : vec2(abs(N.x) > abs(N.z) ? vP.z : vP.x, vP.y); float big = noise(p*.55), mid = noise(p*2.1 + 5.), run = noise(vec2(p.x*7., p.y*.55))*.6 + noise(vec2(p.x*1.9, p.y*.25) + 3.)*.4, far = smoothstep(26., 8., dist); vec2 wv = vec2(noise(p*5.3), noise(p*5.3 + 11.)) - .5, wf = vec2(noise(p*21.), noise(p*21. + 5.)) - .5; float q = noise(p*.47 + 17. + wv*.13 + wf*.03) + (mid - .5)*.05;
      al *= .74 + .34*big + .18*mid; al *= mix(vec3(1.), vec3(.60,.56,.49), smoothstep(.50, .78, run)*.62*smoothstep(-.30, -.04, N.y)); al *= mix(vec3(.50,.48,.42), vec3(1.), smoothstep(.05, 1.35, vP.y + (mid - .5)*1.1)); al *= 1. + .13*smoothstep(.690, .698, q) - .16*far*smoothstep(.684, .690, q)*smoothstep(.700, .693, q);
      al *= 1. - .5*far*smoothstep(.0085, .0015, abs(noise(p*.83 + wv*.55 + wf*.16 + 31.) - .5))*smoothstep(.60, .74, noise(p*.29 + 8.)); }
  #endif
  bool raw = vLay > 15 && vLay != 19 && vLay != 24; vec3 n = raw ? N : normalize(T*vec3((r.rg-.50196)*(vLay == 15 && gloss > .6 ? .35 : 1.7), .8));
  #ifdef WALLS
    if (vLay == 19 && gloss > .9) { vec2 q = floor(vec2((vP.x + vP.z)*1.4, vP.y*1.5)); n = normalize(N + (vec3(hash(q), hash(q + 3.), hash(q + 7.)) - .5)*.035); } // every pane of an old window hangs a little differently
  #endif
  #ifdef LEAF
    float cover = clamp((vMore.y*1.15 - .30 - .62*noise(vU*46.) + .20*N.y)*5., 0., 1.)*.92; // it lies on a bough in small heaps
  #else
    float cover = clamp((vMore.y - .55*r.b)*5., 0., 1.);
  #endif
  if (cover > .01 && vLay != 2) { vec2 q = abs(N.y) > .6 ? vP.xz : abs(N.x) > abs(N.z) ? vP.zy : vP.xy; vec4 s = texture(uTn, vec3(q/2.2, 2.)); vec3 b = normalize(N + vec3(s.r-.5, 0., s.g-.5)*.8); n = normalize(mix(n, b, cover)); }
  #ifdef DOTS
    vec3 l = vLit;
  #else
    vec3 l = texture(uLight, vU1).rgb; l *= l*KLIT;
  #endif
  vec4 w = wayAt(vP + N*.22); float wl = length(w.xyz), m = min(wl/2.6, 1.); vec3 way = w.xyz/max(wl, 1e-4);
  l *= clamp((1. + dot(w.xyz, n))/max(1. + dot(w.xyz, N), .45), .25, 2.2); l *= standIn(vP, N, way, m); l += glowAt(vP, n);
  #ifdef LAMP
    l += lampAt(vP, n); // the orb, see entities/orb.js
  #endif
  vec3 f0 = vec3(.04); float metal = 0.; if (vLay == 15) { metal = gloss*.6; } if (vLay == 21) { metal = .42; } if (vLay == 19 && gloss > .9) metal = .55; f0 = mix(f0, al*1.2 + .03, metal);
  vec3 col = al*l*(1.-metal*.6); float lum = dot(l, vec3(.3,.6,.1));
  if (gloss > .02) col += shine(n, v, way, m, l, ro, f0, clamp(lum*4. + metal, 0., 1.))*(1.-cover);
  if (cover > .004 || vLay == 2) { float k = vLay == 2 ? 1. : cover; vec3 s = snowy(l, n, v, way, m, 1.); if (vLay != 2) col = mix(col, s, k); else col = s*vTint/.8*(c.rgb/uMean[2]); }
  #ifdef LAMP
    if (gloss > .02) col += lampShine(vP, n, v, ro, f0)*(1. - cover);
  #endif
  col += al*vMore.z*vMore.z*EMK*uEmit;
  #ifdef LEAF
    gl_FragColor = vec4(hazed(col, dist), a);
  #else
    gl_FragColor = vec4(hazed(col, dist), 1.);
  #endif
}`;

// The ground: dark cobbles in large squares, with bands of lighter, smaller stones between them, trodden snow, and wet stones in which the lamps stand on their heads
const GROUND = HEAD + /* glsl */`
varying vec3 vN; varying vec4 vMore; varying vec2 vU1; uniform sampler2D uLight, uMirror, uTracks; uniform float uMirrorK; uniform vec2 uPx; uniform vec4 uIce; uniform float uIceW;
#ifdef LEAF
  uniform vec3 uSee;
  /** Boughs between the camera and the cat step aside, and so do those right in front of the lens */
  float thin(){ vec3 a = uSee - cameraPosition, q = vP - cameraPosition; float l = length(a), t = dot(q, a)/l, r = mix(.38, .62, clamp(t/l, 0., 1.)), k = smoothstep(r*.55, r, length(q - a*t/l)); return max(k, smoothstep(l - .55, l - .25, t))*smoothstep(.35, .95, length(q)); }
#endif
void main(){
  vec3 v = cameraPosition - vP; float dist = length(v); v /= dist; vec3 N = normalize(vN); vec2 g = vP.xz;
  // Fields of dark, uneven cobbles, and between them broad bands of light, even ones with two dark lines
  vec2 c = abs(fract((g + vec2(1.2, 2.1))/7.4) - .5)*7.4; float e = 3.7 - max(c.x, c.y); float band = smoothstep(1.21, 1.17, e), line = max(smoothstep(.07, .05, abs(e - .36)), smoothstep(.06, .04, abs(e - 1.13)));
  vec2 ua = g/1.5, ub = g/1.7;
  #ifdef DEEP
    // The stones are round: look a little further along where they are low
    { float fade = smoothstep(9., 3., dist); if (fade > 0.) { vec2 s = -v.xz/max(v.y, .22)*.020*fade; float h = 1.; for (int i = 0; i < 7; i++) { float t = band > .5 ? texture(uTn, vec3(ub, 1.)).b : texture(uTn, vec3(ua, 0.)).b; if (t >= h) break; h -= .143; ua += s/1.5*.143; ub += s/1.7*.143; } } }
  #endif
  vec4 c0 = texture(uTc, vec3(ua, 0.)), r0 = texture(uTn, vec3(ua, 0.)), c1 = texture(uTc, vec3(ub, 1.)), r1 = texture(uTn, vec3(ub, 1.));
  vec3 al = mix(vec3(.078,.077,.080)*c0.rgb/uMean[0], mix(vec3(.168,.160,.146), vec3(.050,.049,.050), line)*c1.rgb/uMean[1], band); vec3 r = mix(r0.rgb, r1.rgb, band); al *= .72 + .56*noise(g*.37);
  vec2 dn = r.rg - .50196; vec3 n = normalize(vec3(N.x + dn.x*1.5, N.y, N.z + dn.y*1.5));
  float cover = vMore.y, tread = vMore.z, wet = clamp(vMore.x/.55, 0., 1.), h = r.b;
  // Where people have walked: shoe prints, one dot of the picture for each centimeter
  float tr = 0.; vec2 tn = vec2(0.);
  #ifdef TRACKS
    { float t = texture(uTracks, vU1).r, near = smoothstep(16., 5., dist); vec2 e = 1./vec2(textureSize(uTracks, 0)); tn = vec2(texture(uTracks, vU1 + vec2(e.x, 0.)).r - t, t - texture(uTracks, vU1 + vec2(0., e.y)).r)*near; tr = smoothstep(.20, .66, t); }
  #endif
  // Nobody walks over the shoveled heaps; they are made of lumps
  float heap = smoothstep(.08, .17, vP.y); tr *= 1. - heap; tn *= 1. - heap;
  // Snow stays longest between the stones
  float f = noise(g*3.1)*.6 + noise(g*9.7)*.4, raw = clamp((cover*1.22 + (f-.5)*.95 + (noise(g*31.)-.5)*.16 - h*.34 - tr*.42*(1.-smoothstep(.55, 1., cover)) - .02)/.62, 0., 1.), k = raw*raw*(3. - 2.*raw), old = clamp(max(1. - smoothstep(.35, .95, raw), tread*1.15 - .25 + (f-.5)*.5 + (1.-smoothstep(.3, .8, cover))*.6), 0., 1.);
  vec4 s2 = texture(uTn, vec3(g/2.2, 2.)), s3 = texture(uTn, vec3(g/1.6, 3.)); vec3 sc = mix(vec3(1.), texture(uTc, vec3(g/1.6, 3.)).rgb/uMean[3], old*.9); vec2 sn = mix((s2.rg-.5)*1.1, (s3.rg-.5)*1.7, old); sn += tn*3.4*smoothstep(.2, .6, cover); float hole = 1.; if (heap > 0.) { vec3 t1 = texture(uTn, vec3(g/.62, 3.)).rgb, t2 = texture(uTn, vec3(g.yx/.27 + .37, 3.)).rgb; sn += heap*((t1.rg - .5)*3.4 + (t2.rg - .5)*1.6); hole = mix(1., .73 + .42*(t1.b*.6 + t2.b*.4), heap); } vec3 ns = normalize(vec3(N.x + sn.x, N.y, N.z + sn.y));
  // The slide: snow that so many soles have polished until it is ice. Gray and deep, with fine scratches along it, and somewhere the stones show through
  float ice = 0.;
  #ifdef TRACKS
    if (uIceW > 0.) { vec2 d = uIce.zw - uIce.xy, q = g - uIce.xy; float len = length(d); d /= len; float s = dot(q, d), t = dot(q, vec2(-d.y, d.x)), W = uIceW*.5*(1. + .12*sin(s*1.9)) + (f - .5)*.30; ice = smoothstep(W, W - .09, abs(t))*smoothstep(-.1, .25, s + (f - .5)*.5)*smoothstep(-.1, .25, len - s + (f - .5)*.5);
      if (ice > 0.) { float cloud = noise(g*1.3)*.6 + noise(g*4.7)*.4, cut = smoothstep(.72, .86, noise(vec2(s*.55, t*38.)))*.5 + smoothstep(.76, .88, noise(vec2(s*.9 + 9., t*71.)))*.35, see = smoothstep(.60, .35, cloud)*.55; vec3 deep = mix(vec3(.185,.230,.265), vec3(.44,.52,.58), smoothstep(.35, .75, cloud)); al = mix(al, mix(deep, al*vec3(.62,.74,.82), see) + cut*vec3(.17,.19,.20), ice); n = normalize(mix(n, N + vec3(-d.y, 0., d.x)*(noise(vec2(s*.55, t*38.)) - .5)*.10 + vec3(noise(g*2.3) - .5, 0., noise(g*2.3 + 5.) - .5)*.05, ice)); k *= 1. - ice; cover *= 1. - ice; h = mix(h, .5, ice); } }
  #endif
  // Melted snow stands in the joints
  float water = (1.-k)*smoothstep(.16, .60, wet*.76 + (noise(g*.9 + 7.)-.5)*.75 + (noise(g*.31)-.5)*.5 - h*.75)*(1. - ice), damp = (1.-k)*clamp(wet*1.3 + .25, 0., 1.)*(1. - ice);
  al *= mix(1., .42, damp); n = normalize(mix(n, N, water*.93)); float ro = mix(mix(mix(.75, .34, damp), .055, water), .13, ice);
  // Brown slush where hundreds of boots have been: thin, wet, and most of it between the stones
  float sl = (1.-k)*(1. - ice)*clamp(wet*1.4 - .2, 0., 1.)*smoothstep(.46, .62, noise(g*.62 + 3.)*.50 + noise(g*2.7)*.30 + noise(g*9.1)*.20 + cover*.45 - h*.17 - tr*.10);
  vec3 l = texture(uLight, vU1).rgb; l *= l*KLIT; vec4 w = wayAt(vP + vec3(0., .25, 0.)); float wl = length(w.xyz), m = min(wl/2.6, 1.); vec3 way = w.xyz/max(wl, 1e-4), nn = normalize(mix(n, ns, max(k, sl*.8)));
  l *= clamp((1. + dot(w.xyz, nn))/max(1. + dot(w.xyz, N), .5), .3, 2.); l *= mix(.55 + .45*h, 1., max(k, max(water, ice))); l *= standIn(vP, N, way, m); l += glowAt(vP, nn);
  #ifdef LAMP
    l += lampAt(vP, nn);
  #endif
  vec3 col = al*l; vec3 snow = snowy(l, ns, v, way, m, 1.-old)*mix(vec3(1.), sc*vec3(.60,.565,.53), old)*hole*(1.-.34*tr*smoothstep(.15, .6, cover));
  float nv = clamp(dot(n, v), 0., 1.), F = .025 + .975*pow(1.-nv, 5.)*(1.-ro*.75); vec3 far = shine(n, v, way, m, l, ro, vec3(.03), clamp(dot(l, vec3(3.)), 0., 1.));
  if (uMirrorK > .5) { vec2 q = gl_FragCoord.xy/uPx; vec4 vn = viewMatrix*vec4(n.x-N.x, 0., n.z-N.z, 0.); q += vec2(vn.x, vn.y)*vec2(.10, .20)*mix(1., .55, water)*min(1., 3./dist); q.x = 1.-q.x; vec3 a = vec3(0.); float blur = 1.4 + ro*5., up = exp2(blur)*.95/float(textureSize(uMirror, 0).y); for (int i = -4; i < 5; i++) { float e = float(i)/2.6; a += textureLod(uMirror, q + vec2(0., float(i)*up), blur).rgb*exp(-e*e)*.2175; } // wet stones draw every lamp out into a streak, so the samples have to touch each other
    far = far*.45 + a*F*1.75*mix(1., .75 + .25*h, 1.-water); }
  col = mix(col, l*sc*vec3(.205,.165,.128)*(.72 + .5*noise(g*27.)), sl*.86); col += far*(1.-k)*mix(.15, 1., max(damp, ice))*(1. - .62*sl); col = mix(col, snow, k); gl_FragColor = vec4(hazed(col, dist), 1.); }`;

/** A material for one part of the world: d.dots says that its light sits in its corners, d.leaf that its pictures have holes */
export function material(part, W, { deep = false } = {}) {
  const dots = !part.map, ground = !!part.flat, leaf = /^(green|farf)/.test(part.name), defines = { KLIT: part.K.toFixed(4), UVK: W.uvk.toFixed(1), EMK: W.emk.toFixed(1) }; if (dots) defines.DOTS = 1; if (ground) defines.GROUND = 1; if (leaf) { defines.LEAF = 1; defines.SWAY = 1; } if (deep) defines.DEEP = 1; if (part.name === 'house' || part.name === 'far') defines.WALLS = 1; if (part.tracks) defines.TRACKS = 1;
  const m = new THREE.ShaderMaterial({ defines, uniforms: { ...LIGHT, ...LOOK, uTracks: { value: part.tracks || null }, uLight: { value: part.map } }, vertexShader: VS, fragmentShader: ground ? GROUND : FS, side: leaf ? THREE.DoubleSide : THREE.FrontSide }); if (leaf) m.alphaToCoverage = true; return knows(m);
}
export function dress(W) { LOOK.uTc.value = W.color; LOOK.uTn.value = W.relief; W.mean.forEach((m, i) => LOOK.uMean.value[i].fromArray(m)); }
/** A thing that the cat can move, made of the same stuff as the market but lit by the grids: a standard material with one layer of the stack */
/** worn: clothes, whose corners carry a tint and how much of the sky they see */
export function stuff(layer, { color = 0xffffff, gloss = 0.3, scale = 1, relief = 0.6, worn = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: Math.max(0.05, 0.94 - gloss * 0.9), vertexColors: worn, side: worn ? THREE.DoubleSide : THREE.FrontSide }); m.onBeforeCompile = (s) => { s.uniforms.uTc = LOOK.uTc; s.uniforms.uTn = LOOK.uTn; s.uniforms.uMean = LOOK.uMean; s.vertexShader = 'varying vec2 vSu;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvSu = uv*${scale.toFixed(3)};`); s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uTc, uTn; uniform vec3 uMean[29]; varying vec2 vSu;\n` + s.fragmentShader.replace('#include <map_fragment>', `diffuseColor.rgb *= texture(uTc, vec3(vSu, ${layer}.)).rgb/uMean[${layer}];`).replace('#include <normal_fragment_maps>', `{ vec2 g = (texture(uTn, vec3(vSu, ${layer}.)).rg-.50196)*${relief.toFixed(2)}; vec3 a = dFdx(vViewPosition), b = dFdy(vViewPosition); vec2 c = dFdx(vSu), d = dFdy(vSu); vec3 x = cross(b, normal), y = cross(normal, a), T = x*c.x+y*d.x, B = x*c.y+y*d.y; float k = inversesqrt(max(max(dot(T,T),dot(B,B)), 1e-20)); normal = normalize(normal - (T*g.x + B*g.y)*k); }`); if (worn) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'float sky = vColor.a; if (!gl_FrontFacing) sky *= .25; diffuseColor.rgb *= vColor.rgb*vColor.rgb*mix(.7, 1., sky);').replace('#include <aomap_fragment>', '{ float fz = pow(1.-abs(dot(normal, normalize(vViewPosition))), 3.); reflectedLight.indirectDiffuse *= sky*(1.+fz*.9); reflectedLight.directDiffuse *= mix(.45, 1., sky)*(1.+fz*.5); reflectedLight.indirectSpecular *= sky*sky; }'); }; m.customProgramCacheKey = () => `stuff${layer}|${scale}|${relief}|${worn}`; return m;
}
