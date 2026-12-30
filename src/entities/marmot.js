import { PAINT, both, tube, sculpt, Beast } from './wild.js';
import { once } from './animals.js';
import { clamp, damp, lerp, smooth } from '../core/util.js';

// The alpine marmot: a big squirrel that lives in the ground. Broad and low, with short legs, small round ears and two front teeth that never stop growing.

const MARMOT_PAINT = `vec3 paint(vec3 p, float sh){
  float X = abs(p.x), n = vn(p*60.) - .5, n2 = vn(p*vec3(210.,210.,110.)) - .5, m = n*.016 + n2*.012;
  /* Gray and straw on the back, every hair with a dark foot and a pale tip, and rust below */
  vec3 back = mix(vec3(.225,.172,.118), vec3(.375,.300,.205), smoothstep(.0,1., sh*.45 + n2*.30 + n*.9 + .28)), rust = vec3(.46,.245,.095)*(1. + n*.4);
  vec3 c = mix(rust, back, smoothstep(.075,.128, p.y + m*1.4 - smoothstep(.09,.05,X)*.0)); c = mix(c, back*vec3(1.05,.95,.85), smoothstep(-.06,-.13,p.z)*.35);
  if (p.z < -.165) c = mix(c*.8, vec3(.035,.026,.022), smoothstep(-.215,-.262,p.z + m));
  if (p.z > .125 && p.y > .125) {
    c = mix(c, vec3(.115,.088,.068)*(1.+n*.8), smoothstep(.184,.202,p.y + m)*smoothstep(.13,.16,p.z)*smoothstep(.249,.225,p.z)); c = mix(c, vec3(.55,.46,.35)*(1.+n*.3), smoothstep(.222,.236,p.z + m*.4)*smoothstep(.196,.178,p.y));
    c = mix(c, vec3(.42,.27,.13)*(1.+n*.4), smoothstep(.03,.015,length(vec3(X-.045,p.y-.165,p.z-.196)))*.7); c = mix(c, vec3(.018,.015,.016), smoothstep(.0105,.0085,length((p - vec3(0.,.1795,.2535))*vec3(.8,1.,1.)))); c = mix(c, vec3(.05,.03,.025), smoothstep(.0028,.0008,abs(p.y - .1625 + X*.25))*smoothstep(.232,.24,p.z)*step(X,.02)); }
  c = mix(c, vec3(.05,.036,.028), smoothstep(.024,.014,p.y + m*.5)*.75); return c; }`;

const marmotGeo = () => once('marmot', () => {
  const bones = { body: { pos: [0, 0.125, 0.06] }, waist: { parent: 'body', pos: [0, 0.125, -0.01] }, hips: { parent: 'waist', pos: [0, 0.125, -0.075] }, neck: { parent: 'body', pos: [0, 0.145, 0.12] }, head: { parent: 'neck', pos: [0, 0.176, 0.172] }, jaw: { parent: 'head', pos: [0, 0.162, 0.196] }, earl: { parent: 'head', pos: [0.037, 0.212, 0.163] }, earr: { parent: 'head', pos: [-0.037, 0.212, 0.163] } };
  both((s, k) => { bones['f' + k] = { parent: 'body', pos: [s * 0.050, 0.105, 0.100] }; bones['f' + k + '2'] = { parent: 'f' + k, pos: [s * 0.060, 0.060, 0.082] }; bones['f' + k + '3'] = { parent: 'f' + k + '2', pos: [s * 0.056, 0.020, 0.103] }; bones['b' + k] = { parent: 'hips', pos: [s * 0.050, 0.105, -0.105] }; bones['b' + k + '2'] = { parent: 'b' + k, pos: [s * 0.070, 0.064, -0.070] }; bones['b' + k + '3'] = { parent: 'b' + k + '2', pos: [s * 0.062, 0.026, -0.128] }; });
  const tp = (i) => [0, 0.112 - i * 0.002, -0.158 - i * 0.034], R = [0.024, 0.026, 0.026, 0.021, 0.008]; for (let i = 0; i < 4; i++) bones['t' + i] = { parent: i ? 't' + (i - 1) : 'hips', pos: tp(i) };
  const neck = [{ a: [0, 0.132, 0.100], b: [0, 0.172, 0.165], r: 0.069, r2: 0.052, bone: 'neck', sq: [1.04, 1, 1] }];
  const body = [
    { a: [0, 0.114, 0.105], b: [0, 0.120, 0.020], r: 0.076, r2: 0.088, bone: 'body', sq: [1.08, 0.95, 1] }, { a: [0, 0.117, 0.015], b: [0, 0.117, -0.065], r: 0.093, r2: 0.100, bone: 'waist', sq: [1.12, 0.90, 1] }, { a: [0, 0.117, -0.070], b: [0, 0.106, -0.128], r: 0.098, r2: 0.072, bone: 'hips', sq: [1.10, 0.94, 1] },
    ...both((s, k) => [
      { a: [s * 0.050, 0.105, 0.100], b: [s * 0.060, 0.060, 0.082], r: 0.034, r2: 0.022, bone: 'f' + k, k: 0.02 }, { a: [s * 0.060, 0.060, 0.082], b: [s * 0.056, 0.022, 0.102], r: 0.0205, r2: 0.0145, bone: 'f' + k + '2', k: 0.010 }, { a: [s * 0.056, 0.013, 0.104], b: [s * 0.057, 0.0115, 0.128], r: 0.0135, r2: 0.0105, bone: 'f' + k + '3', sq: [1.25, 0.9, 1], k: 0.007 },
      { a: [s * 0.055, 0.100, -0.100], b: [s * 0.070, 0.066, -0.072], r: 0.052, r2: 0.034, bone: 'b' + k, sq: [0.8, 1, 1], k: 0.02 }, { a: [s * 0.070, 0.062, -0.072], b: [s * 0.063, 0.030, -0.122], r: 0.028, r2: 0.0165, bone: 'b' + k + '2', k: 0.010 }, { a: [s * 0.062, 0.013, -0.128], b: [s * 0.064, 0.0115, -0.086], r: 0.0145, r2: 0.0115, bone: 'b' + k + '3', sq: [1.25, 0.9, 1], k: 0.007 }]),
    ...Array.from({ length: 4 }, (_, i) => ({ a: tp(i), b: tp(i + 1), r: R[i], r2: R[i + 1], bone: 't' + i, k: 0.014 }))];
  // A flat head, broad cheeks and a blunt nose
  const head = [{ a: [0, 0.184, 0.176], r: 0.047, bone: 'head', sq: [1.16, 0.90, 1.1] }, ...both((s) => ({ a: [s * 0.027, 0.166, 0.192], r: 0.031, bone: 'head', k: 0.02 })), { a: [0, 0.181, 0.206], b: [0, 0.172, 0.236], r: 0.0315, r2: 0.0205, bone: 'head', sq: [1.08, 1, 1], k: 0.018 }, { a: [0, 0.1795, 0.2505], r: 0.0082, bone: 'head', k: 0.005 }, { a: [0, 0.158, 0.198], b: [0, 0.153, 0.228], r: 0.021, r2: 0.0125, bone: 'jaw', k: 0.010 }];
  const ears = both((s, k) => tube(bones, [[s * 0.036, 0.206, 0.166, 0.008, 0.015], [s * 0.041, 0.217, 0.163, 0.006, 0.0175], [s * 0.046, 0.228, 0.160, 0.004, 0.0135], [s * 0.049, 0.235, 0.158, 0, 0]], 7, 9, { wide: [0.75, 0, -0.66 * s], bone: 'ear' + k, cup: 0.4, color: (t, c) => (c < 0.2 ? [0.16, 0.115, 0.08] : [0.42, 0.30, 0.21]), fur: () => 0.3 }));
  const teeth = [-1, 1].map((s) => tube(bones, [[s * 0.0036, 0.166, 0.2455, 0.0018, 0.0033], [s * 0.0036, 0.158, 0.2465, 0.0018, 0.0033], [s * 0.0036, 0.1535, 0.2455, 0, 0.0030]], 3, 5, { bone: 'head', color: () => [0.78, 0.52, 0.22] }));
  const claws = both((s, k) => [['f' + k + '3', 0.057, 0.134], ['b' + k + '3', 0.064, -0.078]].flatMap(([bone, x, z]) => [-0.0095, -0.003, 0.0035, 0.010].map((o) => tube(bones, [[s * x + o, 0.0125, z - 0.004, 0.0040, 0.0036], [s * x + o * 1.15, 0.0115, z + 0.006, 0.0034, 0.0028], [s * x + o * 1.25, 0.004, z + 0.016, 0, 0]], 4, 5, { bone, color: () => [0.04, 0.032, 0.028] }))));
  return sculpt({ bones, body, neck, head, extra: [...ears, ...teeth, ...claws], cell: 0.0128, fine: 0.0068, layers: 6, k: 0.028, skinSoft: 0.011, seam: (x, y, z) => (z - 0.142) * 0.8 + (y - 0.158) * 0.6, color: (x, y, z) => {
    const lx = Math.abs(x), f = z < -0.16 ? lerp(0.9, 1.7, smooth(-0.17, -0.22, z)) : y < 0.03 ? 0.08 : z > 0.215 && y > 0.12 ? 0.10 : z > 0.16 && y > 0.14 ? lerp(0.62, 0.22, smooth(0.17, 0.215, z)) : lerp(0.55, 1.1, smooth(0.04, 0.10, y));
    return [...PAINT, f * (Math.hypot(lx - 0.034, y - 0.194, z - 0.208) < 0.012 ? 0.12 : 1)];
  } });
});

// Numbers of a pose: see FOX in wild.js. The tail has four pieces
const tail = (...lift) => [...lift, 0, 0, 0, 0], POSES = {
  stand: [0.125, 0.06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, ...tail(-0.35, -0.3, -0.15, 0)],
  // On its belly in the sun, as flat as it goes, all four feet out to the sides
  flat: [0.094, 0.055, 0.02, 0.02, 0.02, 0.34, 0.02, 0, 0, 0, 0.055, -0.055, 1.0, 0.9, -0.1, 0, ...tail(-0.05, 0, 0.05, 0.05)],
  sleep: [0.092, 0.055, 0.02, 0.02, 0.02, 0.62, 0.05, 0, 0, 0, 0.05, -0.055, 1.0, 0, -0.1, 0, ...tail(-0.05, 0, 0.05, 0.05)],
  // Upright on its haunches, the paws in front of its chest
  up: [0.206, 0.010, -1.22, -0.05, 0.02, -0.02, 0, 0, 0, 0, 0, 0.135, -1.45, 1, 0, 0, ...tail(0.15, 0.05, 0, 0)],
};

export class Marmot extends Beast {
  constructor({ env = null } = {}) {
    super('marmot', marmotGeo(), env, MARMOT_PAINT, { length: 0.0115, density: 820, stretch: 0.2 }, { poses: POSES, rate: { stand: 8, flat: 4, sleep: 3, up: 9 }, front: [0.056, 0, 0.106], hind: [0.062, 0, -0.126], size: 0.36, stiff: 0.7, tilt: 0.08, trail: 0.35, reach: [1.3, 0.7, 0.6], sway: (t, i) => Math.sin(t * 1.1 - i * 0.6) * 0.05, eyes: { at: [0.0345, 0.1945, 0.2075], r: 0.0102, turn: 1.0, tilt: 0.12, slant: 0.12, iris: [0.05, 0.026, 0.014], rim: [0.03, 0.015, 0.009], size: 0.98, pupil: [0.72, 0.72], lid: [0.14, 0.10, 0.07], open: 1.12, under: 1.05 } }); this.high = 0;
  }
  update(dt, o = {}) {
    super.update(dt, o); const k = (this.high = damp(this.high, o.pose === 'up' ? 1 : 0, 8, Math.min(dt, 0.05))); if (k < 0.01) return; const pitch = this.b.body.rotation.x, w = Math.sin(this.t * 2.3) * 0.05;
    for (const i of [0, 1]) { const [a, b, c] = this.legs[i].b, s = i ? -1 : 1; a.rotation.set(lerp(a.rotation.x, -pitch - 0.42 + w * 0.4, k), lerp(a.rotation.y, 0, k), lerp(a.rotation.z, -s * 0.16, k)); b.rotation.x = lerp(b.rotation.x, -1.05 + w, k); c.rotation.x = lerp(c.rotation.x, clamp(1.25 - w, 0, 2), k); }
  }
}
