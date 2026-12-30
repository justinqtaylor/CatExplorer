import * as THREE from 'three';
import { rng } from '../../core/util.js';
import { shared } from '../../world/materials.js';

// The crystals in the hollow: their shapes, and how light sits in them. They are solid and not see-through for the graphics card. What one seems to see inside is worked out from where one looks at them.

const V = THREE.Vector3, a = new V(), b = new V(), c = new V(), n = new V();

/** One crystal along y, from 0 to `len`: `sides` faces that are not all equally wide, narrow slanted edges between them that catch the light, and a pointed end (`tip`, how long). Gives lists of corners: place, normal, and how much of an edge it is. */
export function prism({ r = 0.2, len = 1, sides = 6, tip = 0.4, tip2 = 0, edge = 0.1, seed = 1, plain = false } = {}, out = { p: [], n: [], e: [] }, M = null) {
  const q = rng(seed), C = Array.from({ length: sides }, (_, i) => { const w = ((i + (q() - 0.5) * 0.42) / sides) * Math.PI * 2, k = r * (0.86 + q() * 0.28); return [Math.sin(w) * k, Math.cos(w) * k]; }), ring = []; for (let i = 0; i < sides; i++) { const o = C[i]; if (plain) { ring.push([o[0], o[1]]); continue; } for (const j of [-1, 1]) { const s = C[(i + j + sides) % sides]; ring.push([o[0] + (s[0] - o[0]) * edge, o[1] + (s[1] - o[1]) * edge]); } }
  const m = ring.length, lean = [(q() - 0.5) * r * 0.7, (q() - 0.5) * r * 0.7], lift = ring.map((_, i) => tip * 0.42 * (q.last = plain || i % 2 === 0 ? q() : q.last)), end = (k, t, y0) => { const P = ring.map(([x, z], i) => new V(x, y0 + (k > 0 ? -1 : 1) * lift[i], z)), A = new V(lean[0] * k, y0 + k * t, lean[1] * k); return { P, A }; }, top = end(1, tip, len - tip), low = tip2 ? end(-1, tip2, tip2) : { P: ring.map(([x, z]) => new V(x, 0, z)), A: new V(0, 0, 0) };
  const tri = (x, y, z, e) => { n.copy(y).sub(x).cross(c.copy(z).sub(x)); if (n.lengthSq() < 1e-14) return; n.normalize(); if (M) { for (const v of [x, y, z]) { a.copy(v).applyMatrix4(M); out.p.push(a.x, a.y, a.z); } n.transformDirection(M); } else for (const v of [x, y, z]) out.p.push(v.x, v.y, v.z); for (let i = 0; i < 3; i++) { out.n.push(n.x, n.y, n.z); out.e.push(e, x === low.A || y === low.A || z === low.A ? 0 : 1); } };
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, e = plain || i % 2 ? 0 : 1; tri(low.P[i], low.P[j], top.P[j], e); tri(low.P[i], top.P[j], top.P[i], e); tri(top.P[i], top.P[j], top.A, e); if (tip2) tri(low.P[j], low.P[i], low.A, e); } return out;
}
export const geometry = ({ p, n: N, e }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(e, 2)); return g; };
/** A bunch of them that grows out of one spot, about as high as 1. */
export function bunch(seed, { count = 9, wide = 0.5, plain = false, thin = 0.13, spread = 0.42, tall = 1.14 } = {}) { const q = rng(seed), o = { p: [], n: [], e: [] }, M = new THREE.Matrix4(), T = new THREE.Quaternion(), Y = new V(0, 1, 0); for (let i = 0; i < count; i++) { const w = i * 2.4 + q(), d = Math.sqrt(i / count) * wide, s = i ? 0.35 + q() * 0.55 * (1 - d * 0.5) : 1; b.set(Math.sin(w) * d * 0.75, 1, Math.cos(w) * d * 0.75).normalize(); T.setFromUnitVectors(Y, b); M.compose(a.set(Math.sin(w) * d * spread, -0.14, Math.cos(w) * d * spread).clone(), T, new V(1, 1, 1)); prism({ r: thin * (0.55 + s * 0.6) * (0.7 + q() * 0.6), len: s * tall, tip: thin * (1 + q()), seed: seed * 31 + i, plain }, o, M); } return geometry(o); }

/** Shared by everything in the hollow that shines by itself for a moment: up to eight lights that move or come and go, each a place and how far it reaches, and its color. */
export const glows = { uGa: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uGc: { value: Array.from({ length: 8 }, () => new V()) }, uFog: { value: new THREE.Vector4(0.02, 0.03, 0.035, 0.012) }, uSee: { value: new V() }, uCat: { value: new V(0, -99, 0) }, uThin: { value: 0 }, uSpot: { value: new THREE.Vector4() }, uSpotK: { value: 0 }, uSpotM: { value: new THREE.Matrix3() }, uWave: { value: new THREE.Vector4() }, uWaveK: { value: 0 }, uTime: shared.uTime, uNoise: shared.uNoise };
export const GLSL_GLOWS = /* glsl */`
uniform vec4 uGa[8]; uniform vec3 uGc[8]; uniform vec4 uWave; uniform float uWaveK; uniform vec4 uFog; uniform vec3 uSee; uniform float uTime; uniform sampler2D uNoise;
vec3 glowAt(vec3 p, vec3 n, float wrap){ vec3 c = vec3(0.); for (int i = 0; i < 8; i++) { vec3 d = uGa[i].xyz - p; float q = dot(d, d), r = uGa[i].w; if (q > r*r*9.) continue; float k = r*r/(q + r*r*.12)*pow(max(1. - q/(r*r*9.), 0.), 2.); c += uGc[i]*k*max((dot(n, d)/sqrt(q + 1e-4) + wrap)/(1. + wrap), 0.); } return c; }
vec3 dim(vec3 c, vec3 p){ return mix(uFog.rgb, c, exp(-distance(p, uSee)*uFog.w)); }
/* what a round crystal in the light throws on the walls: spots, each drawn out into its colors, all turning with it */
uniform vec4 uSpot; uniform float uSpotK; uniform mat3 uSpotM;
vec3 spots(vec3 p, vec3 n){ if (uSpotK < .004) return vec3(0.); vec3 d = p - uSpot.xyz; float l = length(d); d /= l; vec3 q = uSpotM*d, a = abs(q); vec2 u = a.x > a.y && a.x > a.z ? q.yz/a.x : a.y > a.z ? q.zx/a.y + 7. : q.xy/a.z + 13.; vec2 g = u*5.5, i = floor(g), f = fract(g) - .5, h = fract(sin(vec2(dot(i, vec2(127.1,311.7)), dot(i, vec2(269.5,183.3))))*43758.5453); if (h.x < .30) return vec3(0.); f -= (h - .5)*.45; float s = .10 + .09*h.y; vec2 w = normalize(h - .37)*s*(.18 + .55*h.x); vec3 c = vec3(smoothstep(s, s*.35, length(f - w)), smoothstep(s, s*.35, length(f)), smoothstep(s, s*.35, length(f + w))); return c*vec3(1.15,1.,1.3)*uSpotK*(4.2/(1. + l*l*.012))*max(dot(n, -d)*.8 + .2, 0.)*smoothstep(.3, 1.2, l); }
vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }`;

/**
 * `aLight` (many at once) or uLight: the light that falls on it. `aWay`: where most of it comes from, and how much of it. `aTone`: its own color, and how much light it carries inside. Everything is counted in meters of the hollow's own group.
 * The small ones need the define MANY: three.js tells only the first half of a shader that it draws many at once.
 * `uRoom` is a picture of the chamber all around, for what the faces mirror and let through (see `#views` in cavern.js). Inside it is dark and deep in color. Bright are the edges, whatever mirrors the light, and what the light shines through from behind. The foot is dull and dirty, like the crust it grows on.
 */
export const crystalMaterial = () => new THREE.ShaderMaterial({ uniforms: { ...glows, uRing: { value: 0 }, uRoom: { value: null }, uRoomK: { value: 1 } }, fog: false,
  vertexShader: `attribute vec2 edge; varying vec3 vP, vN, vL, vA; varying vec2 vE; varying float vS; varying vec4 vTone, vWay; varying vec3 vLight;
    #ifdef USE_INSTANCING
    attribute vec4 aTone, aWay; attribute vec3 aLight;
    #else
    uniform vec4 uTone, uWay; uniform vec3 uLight;
    #endif
    void main(){ mat4 m = mat4(1.);
    #ifdef USE_INSTANCING
      m = instanceMatrix; vTone = aTone; vLight = aLight; vWay = aWay;
    #else
      vTone = uTone; vLight = uLight; vWay = uWay;
    #endif
      vec4 p = m*vec4(position, 1.); vP = p.xyz; vN = mat3(m)*normal; vA = normalize(m[1].xyz); vS = length(m[1].xyz); vL = position*vS + fract(m[3].xyz*.37)*17.; vE = vec2(edge.x, position.y); gl_Position = projectionMatrix*modelViewMatrix*p; }`,
  fragmentShader: `varying vec3 vP, vN, vL, vA; varying vec2 vE; varying float vS; varying vec4 vTone, vWay; varying vec3 vLight; uniform float uRing, uThin; uniform vec3 uCat; ${GLSL_GLOWS}
    #ifndef MANY
    uniform float uGone; uniform vec3 uAxis;
    #endif
    uniform samplerCube uRoom; uniform float uRoomK; vec3 room(vec3 d, float blur){ return textureLod(uRoom, d, blur).rgb*uRoomK; }
    /* the two lights that move about (places 5 and 6): a face throws them back when it stands right, a little split into colors */ vec3 flash(vec3 r, vec3 n, float k){ vec3 c = vec3(0.); n *= uRoomK < .96 ? .085 : .035; for (int i = 5; i < 7; i++) { if (uGc[i].x + uGc[i].y < .004) continue; vec3 d = uGa[i].xyz - vP; float q = dot(d, d); d /= sqrt(q); c += uGc[i]/(1. + q*.16)*pow(max(vec3(dot(normalize(r + n), d), dot(r, d), dot(normalize(r - n), d)), 0.), vec3(k)); } return c; }
    /* light and dark by turns, by where a face sends the eye: a crystal among many sees mostly the others, and hardly two faces the same */ float play(vec3 d, float k){ return .5 + .5*sin(d.x*6.3 + d.y*4.1 + k)*sin(d.z*7.1 - d.x*3.7 + k*1.7); }
    void main(){
      /* right between the eye and the cat it is almost see-through, so the camera doesn't have to come closer */ if (uThin > .5) { float hash = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
      #ifndef MANY
        if (uGone > 0. && hash > 1. - uGone*.86) discard; if (uGone >= 0.) hash = 0.; /* the short ones fade as a whole */
      #endif
        vec3 a = uCat + vec3(0.,.25,0.) - uSee, q = vP - uSee; float L = length(a), k = dot(q, a)/(L*L), d = length(q - a*k), o = min(smoothstep(.30, .85, d + max(k - .8, 0.)*3.), 1.); o = min(k > 1.05 ? 1. : o, smoothstep(.25, .9, length(q))); if (o < .99 && hash > mix(.10, 1., o)) discard; }
      vec3 n = normalize(vN), v = normalize(uSee - vP), w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z;
      #ifdef MANY
      vec3 ax = vA; float s = tri(vec3(vL.x*.35, vL.y*3.1, vL.z*.35), w).g - .5;
      #else
      vec3 ax = uAxis, X = normalize(cross(ax, vec3(.31,.2,.93))), Y = cross(ax, X); float along = dot(vP, ax), s = texture2D(uNoise, vec2(dot(vP, X)*.9 + dot(vP, Y)*.7, along*.035)).g - .5;
      #endif
      float side = 1. - abs(dot(n, ax)), s2 = tri(vL*1.7, w).r - .5; n = normalize(n + ax*s*.12*side + (vec3(s2, s, -s2))*.05);
      float f = max(dot(n, v), 0.), fr = .05 + .95*pow(1. - f, 5.); vec3 t = refract(-v, n, .64), r = reflect(-v, n), l = normalize(vWay.xyz + 1e-4); float wd = clamp(vWay.w, 0., 1.);
      #ifdef MANY
      float veil = smoothstep(.42, .78, tri((vL + t*.10)*1.1, w).r), dim0 = 1.;
      #else
      vec3 q = vP + t*.35; float veil = smoothstep(.40, .80, texture2D(uNoise, vec2(dot(q, X)*.8 + dot(q, Y)*.6, dot(q, ax)*.05)).r*.6 + texture2D(uNoise, vec2(dot(q, X)*3.1 + dot(q, Y)*2.3, dot(q, ax)*.09)).g*.5), dim0 = mix(.16, 1.5, smoothstep(2.5, 15., vP.y));
      #endif
      vec3 own = vTone.rgb, deep = own*own, near = glowAt(vP, n, .5), fall = vLight + near; float carry = vTone.a*dim0, lam = max(dot(n, l), 0.)*wd, thru = pow(max(dot(-v, l), 0.), 2.)*wd;
      /* the chamber through the stone: once straight through, once mirrored on the far side. The longer the way, the more of its color */ vec3 u = normalize(t - 1.6*ax*dot(t, ax) + n*.3), far; float ph = vTone.a*91., g1 = play(u, ph), g2 = play(t*1.2, ph + 2.);
      #ifdef MANY
      far = room(t, 1.5)*own*(.015 + .80*g2*g2) + room(u, .8)*deep*(.03 + 2.9*g1*g1*g1);
      #else
      far = room(t, 1.5)*own*(.22 + .45*g2) + room(u, .8)*deep*(.30 + 1.1*g1*g1);
      #endif
      float lit1 = .10 + 2.3*g1*g2;
      #ifdef MANY
      /* what one sees through a face are the far faces, with a crease between each two: most of them dark, a few bright, here and there one that mirrors like a pane */
      vec3 q = (vL + t*.22*vS)*(4.6/vS); float h1 = dot(q, vec3(.62,.31,-.55)) + ph, h2 = dot(q, vec3(-.48,.22,.71))*.8 + ph*1.7, f1 = fwidth(h1) + .004, f2 = fwidth(h2) + .004, w1 = fract(h1), w2 = fract(h2), c1 = mix(mix(.22, .12 + .88*w1, smoothstep(.36 - f1, .36 + f1, w1)*(1. - smoothstep(1. - f1, 1., w1))), .5, smoothstep(.15, .6, f1)), c2 = mix(mix(.25 + w2*.5, 1., smoothstep(.55 - f2, .55 + f2, w2)*(1. - smoothstep(1. - f2, 1., w2))), .7, smoothstep(.15, .6, f2)), cut = smoothstep(.40, .92, g1*.6 + g2*.4), pane = smoothstep(.84, .92, play(r*1.3, ph + 4.)), tipk = smoothstep(.40, 1., vE.y);
      vec3 pale = mix(own, vec3(dot(own, vec3(.4))), .40), inside = far*(.25 + 1.2*cut) + (deep*(.03 + .22*c2) + pale*cut*cut*(.10 + 1.1*c1*c2))*(fall*(.10 + .46*lam + .3*thru) + near*.10 + carry*(.14 + .30*tipk));
      vec3 back = room(r, .6)*(.5 + 14.*pane) + fall*(pane*1.1 + wd*5.*pow(max(dot(r, l), 0.), 70.)); vec3 c = inside*(1. - fr) + back*(fr + .08) + mix(own, vec3(1.), .45)*(fall*(.02 + .12*lam) + carry*.07)*vE.x;
      #else
      vec3 inside = far + own*fall*lit1*(.012 + .10*lam)*(.35 + 1.1*veil) + deep*fall*.30*thru + near*own*.12 + own*carry*lit1*(.10 + .34*veil + .16*pow(1. - f, 2.));
      vec3 back = room(r, .6)*(.5 + 16.*smoothstep(.82, .98, play(r*1.15, ph + 4.))) + fall*wd*(.35*pow(max(dot(r, l), 0.), 8.) + 5.*pow(max(dot(r, l), 0.), 90.)); vec3 c = inside*(1. - fr) + back*(fr + .05) + own*(fall*(.03 + .16*lam) + carry*.12)*vE.x;
      #endif
      #ifdef MANY
      float foot = 1. - smoothstep(.05, .42, vE.y + s2*.30 + s*.12); c = mix(c, mix(vec3(.17,.14,.115), vec3(.08,.055,.036), smoothstep(-.12, .2, s2))*fall*(.10 + .26*lam), foot*.94); if (uWaveK > 0.) { float q = distance(vP, uWave.xyz) - uWave.w; c += vec3(.16,.34,.85)*uWaveK*exp(-q*q*(q > 0. ? 2.2 : .22))*(.12 + 1.2*cut*c1)*(1. - foot*.8); }
      #endif
      if (uRoomK > .96) c += flash(r, n, 90.)*5. + flash(u, n, 40.)*(own*.7 + .3)*1.1; 
      #ifdef MANY
      else c = c*.8 + (flash(r, n, 60.)*8. + (flash(u, n, 10.)*own*(.10 + 2.6*cut*c1) + flash(t, n, 7.)*deep*(.10 + 1.8*c1*c2))*(1.2 - .5*f))*(1. - foot*.9);
      #endif

      #ifndef MANY
      /* struck: the light goes up in it, brightest in the milky parts */ c += uRing*(vec3(.10,.30,.72)*(.10 + .50*veil + .22*lit1) + vec3(.30,.55,.85)*(.20*pow(1. - f, 2.)*uRing + .55*vE.x*uRing));
      #endif
      gl_FragColor = vec4(dim(c, vP), 1.); }` });
