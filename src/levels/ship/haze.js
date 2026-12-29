import * as THREE from 'three';
import { shared } from '../../world/materials.js';
import PLAN from './garden.json';
import { place } from './furnish.js';
import { DECK, P } from './plan.js';

// The morning in the garden, see birds.js. The lamps of this deck can do what the sun did at home: they go down, and then the light comes back, dark blue at first, then red, then gold, from one end of the room to the other. Meanwhile there is mist over the beds.
// It lies on top of everything that is drawn on this deck, whatever that is made of. While no morning is on, nothing of it is worked out.
// Two more things that lie on everything are here as well: the water of the tank, with the light that moves in it and in front of it, and the warmer lamps of the gallery on this deck. And the light of the planet for whatever moves; for the walls and the leaves it is baked.

/** uDawn: how much of it there is, how far the morning has come (0 is night and 1 is day), how much mist, and its clock */
export const DAWN = { uDawn: { value: new THREE.Vector4(0, 1, 0, 0) }, uMistTex: shared.uNoise, /* the clock, how much of the gallery is lit warmer, how bright the lamps are */ uAir: { value: new THREE.Vector4(0, 0, 1, 0) }, /* what comes in through the tall window */ uSky: { value: new THREE.Color(0, 0, 0) } };
const Y = DECK.garden.y, f = (n) => n.toFixed(2), W = PLAN.window, T = PLAN.things.find((o) => o.k === 'tank'), AT = place(T.on, 'garden'), S = Math.sin(AT.yaw), C = Math.cos(AT.yaw);
/** The water in the tank, told from its middle: x along the wall, y from the deck, z away from her. half: how large it is, high: where its middle is */
export const WATER = { half: [T.size[0] / 2 - 0.045, (T.size[1] - 0.5) / 2, T.size[2] / 2 - 0.045], high: (T.size[1] + 0.3) / 2, at: AT };
const HALF = `vec3(${WATER.half.map(f).join(', ')})`;
/** Light that the moving water has gathered: bright lines that wander, 0 .. 1. p: on the level of the water */
export const GLSL_RIPPLE = /* glsl */`float ripple(vec2 p, float t){ vec2 w = vec2(sin(p.y*5.1 + t*.7), sin(p.x*4.3 - t*.6))*.035; float a = texture2D(uMistTex, (p + w)*.52 + vec2(t*.013, -t*.009)).g, b = texture2D(uMistTex, (p - w)*.47 + vec2(-t*.011, t*.012) + .37).g, k = 1. - min(abs(a - b)*5.5, 1.); return k*k; }
`;
export const GLSL_DAWN = /* glsl */`uniform vec4 uDawn; uniform vec4 uAir; uniform vec3 uSky; uniform sampler2D uMistTex; ${GLSL_RIPPLE}
/** The planet in the window, for what moves: a is how much light there is, d where it comes from (as in market/light.js) */
void skyAt(vec3 p, inout vec3 a, inout mat3 d){
  if (uSky.g <= 0. || p.y < ${f(Y - 0.1)} || p.y > ${f(Y + 7)}) return; vec3 v = vec3(clamp(p.x, -1.4, 1.4), ${f(Y)} + clamp(p.y - ${f(Y)}, ${f(W.y0 + 1.2)}, ${f(W.y1 - 1.2)}), ${f(P.hull + 0.3)}) - p; float q = dot(v, v); v *= inversesqrt(q); float k = 1.3*max(v.z, 0.)*smoothstep(${f(P.shaft.out - 0.8)}, ${f(P.shaft.out + 2)}, p.z)*5./(q + 5.); vec3 l = uSky*k, L = vec3(.3, .6, .1); float o = dot(l, L)/(dot(l, L) + dot(a, L) + 1e-4); a += l; d[0] = mix(d[0], vec3(v.x*.9), o); d[1] = mix(d[1], vec3(v.y*.9), o); d[2] = mix(d[2], vec3(v.z*.9), o); }
/** Seen through the water everything loses its red first, and the farther it is the more it goes blue */
vec3 waterAt(vec3 c, vec3 p){
  vec2 e = p.xz - vec2(${AT.x.toFixed(3)}, ${AT.z.toFixed(3)}); if (dot(e, e) > 20.) return c; vec3 q = vec3(${C.toFixed(4)}*e.x - ${S.toFixed(4)}*e.y, p.y - ${f(Y + WATER.high)}, ${S.toFixed(4)}*e.x + ${C.toFixed(4)}*e.y), h = ${HALF}, a = abs(q) - h;
  if (max(a.x, max(a.y, a.z)) < .012) { vec3 g = cameraPosition - p; float n = length(g); g /= n; vec3 r = vec3(${C.toFixed(4)}*g.x - ${S.toFixed(4)}*g.z, g.y, ${S.toFixed(4)}*g.x + ${C.toFixed(4)}*g.z), t = (sign(r)*h - q)/(sign(r)*max(abs(r), vec3(1e-4))); float l = clamp(min(t.x, min(t.y, t.z)), 0., n), up = q.y/h.y*.5 + .5; c *= (1. + 2.2*(1. - uAir.z)) /* its own small lamp stays on */ *(.62 + 1.5*ripple(q.xz + vec2(.22, .10)*(h.y - q.y), uAir.x)*(.45 + .55*up)); return c*exp(-l*vec3(1.25, .50, .36)) + vec3(.010, .046, .058)*(1. - exp(-l*1.15))*(.45 + .9*up*up)*(.45 + .55*uAir.z); }
  // and in front of it, and beside it, the light of it moves over whatever is there
  float near = max(max(a.x, a.z), 0.), k = smoothstep(2.3, .15, near)*smoothstep(.05, .14, near)*smoothstep(1.5, .1, q.y - .4)*(q.z < 0. || a.x > 0. ? 1. : 0.); if (k <= 0.) return c; return c*(1. + k*(1.5*ripple(vec2(q.x + q.z*.6, q.y*.9 + q.z*.8)*.50, uAir.x*.8) - .30)*vec3(.80, 1.05, 1.06)); }
vec3 dawnTone(float k){ vec3 a = vec3(.070, .105, .20), b = vec3(.46, .25, .27), c = vec3(1.18, .78, .47); return k < .36 ? mix(a, b, smoothstep(0., .36, k)) : k < .68 ? mix(b, c, smoothstep(.36, .68, k)) : mix(c, vec3(1.), smoothstep(.68, 1., k)); }
/** lit: 0 for what does not get its light from the lamps, such as the stars in the window */
vec3 dawnAt(vec3 c, vec3 p, float lit){
  if (p.y < ${f(Y - 0.1)} || p.y > ${f(Y + 7.3)}) return c; float r = length(p.xz); if (r < ${f(P.shaft.out)}) c *= mix(vec3(1.), vec3(.98, .66, .43), uAir.y*lit*smoothstep(${f(P.shaft.out)}, ${f(P.shaft.in - 0.05)}, r)*smoothstep(5.5, 3., p.y - ${f(Y)})); else if (lit > .95) c = waterAt(c, p);
  if (uDawn.x <= 0.) return c; float s = atan(p.x, p.z)/1.31*smoothstep(${f(P.shaft.out - 0.6)}, ${f(P.shaft.out + 1.2)}, r), k = clamp(uDawn.y*1.45 - (.5 - .5*s)*.45, 0., 1.); vec3 tone = dawnTone(k); c *= mix(vec3(1.), tone, uDawn.x*lit); if (uDawn.z <= 0.) return c;
  // How much of the mist there is on the way from the eye to here: it is thickest at the floor. It has thin places, and they move
  vec3 e = cameraPosition, d = p - e; float n = min(length(d), 16.), a = max(e.y - ${f(Y)}, 0.), b = max(p.y - ${f(Y)}, 0.), g = b - a, q = abs(g) < .02 ? exp(-1.7*a) : (exp(-1.7*a) - exp(-1.7*b))/(1.7*g); vec2 go = vec2(uDawn.w*.0045, -uDawn.w*.003); vec2 up = vec2(.9, 1.3)*(p.y - ${f(Y)}); /* or it would hang in stripes on everything upright */ float t = texture2D(uMistTex, (p.xz + up)*.045 + go).g*.6 + texture2D(uMistTex, (p.xz + e.xz - up.yx)*.034 - go*1.7).g*.4;
  float m = (1. - exp(-n*max(q, 0.)*uDawn.z*.60*(.10 + .90*smoothstep(.36, .66, t))))*smoothstep(${f(P.shaft.out)}, ${f(P.shaft.out + 1.4)}, r); return mix(c, tone*vec3(.36, .37, .36), m*mix(.40, .86, lit)); }
`;
/** For the materials of the garden that are written out here in full. They call the place they draw vP. What is only added to the picture, such as a beam of light, gets weaker in the mist but brings none of its own */
export function misty(m, lit = 1) {
  if (m.uniforms.uDawn) return m; Object.assign(m.uniforms, DAWN); let own = GLSL_DAWN; for (const k of ['vec4 uAir', 'vec3 uSky', 'sampler2D uMistTex']) if (new RegExp(`uniform[^;]*\\b${k.split(' ')[1]}\\b`).test(m.fragmentShader)) own = own.replace(`uniform ${k};`, ''); if (m.fragmentShader.includes(GLSL_RIPPLE)) own = own.replace(GLSL_RIPPLE, ''); // nothing twice
  m.fragmentShader = `${m.fragmentShader.replace('void main(){', 'void main0(){')}\n${own}void main(){ main0(); gl_FragColor.rgb = dawnAt(gl_FragColor.rgb, vP, ${lit.toFixed(1)})${m.blending === THREE.AdditiveBlending ? ` - dawnAt(vec3(0.), vP, ${lit.toFixed(1)})` : ''}; }`; m.needsUpdate = true; return m;
}
