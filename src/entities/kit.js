import { smooth, lerp } from '../core/util.js';
import { once } from './animals.js';
import { Beast, FOX, PAINT, both, sculpt, tube } from './wild.js';

// A fox pup of about six weeks, after photographs. It is not a small fox: the coat is wool, gray-brown and standing out on all sides, and only the face has turned gold. The head is round with a short blunt muzzle, the eyes are still blue, the ears are short and broad,
// the legs short and thick with paws that it has yet to grow into, and the tail is thin and has just a little white at the end.

const TAIL = 7, TZ = -0.178, TG = 0.044;
const KIT_PAINT = `vec3 paint(vec3 p, float sh){
  float X = abs(p.x), n = vn(p*48.) - .5, n2 = vn(p*vec3(170.,170.,120.)) - .5, big = vn(p*17. + 4.) - .5, m = n*.022 + n2*.012, w = 0.;
  // Wool: dark at the roots and along the back, warmer on the sides, with lighter tips
  vec3 c = mix(vec3(.50,.285,.140), vec3(.275,.175,.110), smoothstep(.335,.415,p.y + m)*smoothstep(.09,.02,X + n*.03)); c = mix(c, vec3(.40,.265,.170), smoothstep(-.1,.25,big)*.6); c *= .84 + .38*sh + .5*n;
  if (p.z < -.182 && p.y > .24) { float a = -p.z - ${(-TZ).toFixed(3)}; c = mix(vec3(.40,.245,.135), vec3(.15,.100,.070), smoothstep(.02,.22,a + n*.1)*.8) * (.85 + .3*sh + .4*n); w = smoothstep(-.012,.012, a - ${(TAIL * TG - 0.036).toFixed(3)} + m*1.4); }
  else {
    // Chest and belly: pale gray, without an edge
    float s = (p.z-.17)*.80 - (p.y-.40)*.60; float chest = smoothstep(-.035,.03, s - X*.35 + m*1.5) * smoothstep(.235,.29,p.y+m) * smoothstep(.485,.44,p.y); c = mix(c, vec3(.50,.41,.33)*(.8 + .35*sh + .5*n), chest*.62);
    c = mix(c, vec3(.40,.315,.245)*(.9+.5*n), smoothstep(.285,.255,p.y + m)*smoothstep(.055,.035,X)*smoothstep(.2,.225,p.y)*.8);
    if (p.y > .425 && p.z > .15) {
      // The face: gold on the brow and round the eyes, gray-brown toward the ears and the neck
      float gold = smoothstep(.245,.285,p.z + n*.02) * smoothstep(.585,.535,p.y + m) ; vec3 g = mix(vec3(.60,.290,.090), vec3(.68,.37,.140), smoothstep(-.2,.3,n)); c = mix(c, g*(.86 + .22*sh + .35*n), max(gold, smoothstep(.215,.26,p.z)*.55));
      // A soft gray-brown muzzle, with a darker shade from the inner corner of the eye down to the lip, and pale lips, chin and cheeks
      float snout = smoothstep(.300,.332,p.z + m*.5); c = mix(c, vec3(.33,.205,.130)*(.95+.5*n), snout*.75); float tear = smoothstep(.016,.004, abs(X - .0235 + (p.z-.31)*.10)) * smoothstep(.298,.312,p.z) * smoothstep(.503,.49,p.y) * smoothstep(.460,.472,p.y); c = mix(c, vec3(.095,.058,.042), tear*.6);
      float lip = .4615 + smoothstep(.35,.29,p.z)*.004; w = max(w, .72*smoothstep(.007,-.009, p.y - lip + m*.6)*smoothstep(.262,.295,p.z)); w = max(w, .40*smoothstep(.016,-.020, length(vec2((p.y-.458)*1.25, p.z-.262)) - .030 + m*1.6)*smoothstep(.03,.045,X));
      // Dark rims round the eyes
      c = mix(c, vec3(.03,.02,.016), smoothstep(.0205,.0165, length(vec3(X-.0375, p.y-.4985, (p.z-.2965)*.8)))*.9);
    }
  }
  c = mix(c, vec3(.70,.62,.54)*(.8+.25*sh+.4*n), w);
  // Dark legs, but not yet the black stockings: the wool gets darker toward the paw, and lighter again on the toes
  float leg = p.z > 0. ? .205 : .165; c = mix(c, vec3(.085,.060,.047)*(1.+n*.8), smoothstep(.055,-.075, p.y - leg + m*2.5)*.86);
  return mix(c, vec3(.016,.013,.013), smoothstep(.0150,.0130,length((p - vec3(0.,.4745,.3745))*vec3(.92,1.05,1.)))); }`;

const kitGeo = () => once('kit', () => {
  const bones = { body: { pos: [0, 0.335, 0.07] }, waist: { parent: 'body', pos: [0, 0.342, -0.012] }, hips: { parent: 'waist', pos: [0, 0.345, -0.088] }, neck: { parent: 'body', pos: [0, 0.372, 0.14] }, head: { parent: 'neck', pos: [0, 0.468, 0.205] }, earl: { parent: 'head', pos: [0.052, 0.548, 0.222] }, earr: { parent: 'head', pos: [-0.052, 0.548, 0.222] } };
  both((s, k) => { bones['f' + k] = { parent: 'body', pos: [s * 0.053, 0.32, 0.135] }; bones['f' + k + '2'] = { parent: 'f' + k, pos: [s * 0.056, 0.193, 0.112] }; bones['f' + k + '3'] = { parent: 'f' + k + '2', pos: [s * 0.055, 0.066, 0.13] }; bones['b' + k] = { parent: 'hips', pos: [s * 0.052, 0.322, -0.135] }; bones['b' + k + '2'] = { parent: 'b' + k, pos: [s * 0.06, 0.2, -0.103] }; bones['b' + k + '3'] = { parent: 'b' + k + '2', pos: [s * 0.058, 0.104, -0.188] }; });
  const tp = (i) => [0, 0.345, TZ - i * TG]; for (let i = 0; i < TAIL; i++) bones['t' + i] = { parent: i ? 't' + (i - 1) : 'hips', pos: tp(i) };
  const R = [0.021, 0.024, 0.027, 0.028, 0.026, 0.021, 0.014, 0.005];
  const neck = [{ a: [0, 0.365, 0.135], b: [0, 0.47, 0.205], r: 0.07, r2: 0.053, bone: 'neck', sq: [0.94, 1, 1] }];
  const body = [
    { a: [0, 0.332, 0.13], b: [0, 0.33, 0.03], r: 0.088, r2: 0.092, bone: 'body', sq: [0.88, 1.02, 1] }, { a: [0, 0.312, 0.155], r: 0.068, bone: 'body', sq: [0.92, 1, 1] }, { a: [0, 0.33, 0.01], b: [0, 0.336, -0.07], r: 0.094, r2: 0.09, bone: 'waist', sq: [0.92, 1, 1] }, { a: [0, 0.34, -0.08], b: [0, 0.332, -0.142], r: 0.09, r2: 0.078, bone: 'hips', sq: [0.94, 1, 1] },
    ...both((s, k) => [
      { a: [s * 0.05, 0.32, 0.135], b: [s * 0.056, 0.195, 0.113], r: 0.046, r2: 0.032, bone: 'f' + k, sq: [0.86, 1, 1], k: 0.04 }, { a: [s * 0.056, 0.193, 0.112], b: [s * 0.055, 0.068, 0.13], r: 0.031, r2: 0.0245, bone: 'f' + k + '2', k: 0.014 }, { a: [s * 0.055, 0.066, 0.13], b: [s * 0.055, 0.032, 0.138], r: 0.0245, r2: 0.026, bone: 'f' + k + '3', k: 0.012 }, { a: [s * 0.055, 0.0235, 0.142], b: [s * 0.056, 0.0205, 0.17], r: 0.0255, r2: 0.021, bone: 'f' + k + '3', k: 0.012 },
      { a: [s * 0.052, 0.318, -0.13], b: [s * 0.06, 0.205, -0.103], r: 0.069, r2: 0.041, bone: 'b' + k, sq: [0.78, 1, 1], k: 0.04 }, { a: [s * 0.06, 0.2, -0.103], b: [s * 0.058, 0.11, -0.184], r: 0.037, r2: 0.0235, bone: 'b' + k + '2', k: 0.016 }, { a: [s * 0.058, 0.104, -0.188], b: [s * 0.057, 0.034, -0.172], r: 0.0235, r2: 0.0235, bone: 'b' + k + '3', k: 0.012 }, { a: [s * 0.057, 0.0235, -0.168], b: [s * 0.058, 0.0205, -0.136], r: 0.0245, r2: 0.0205, bone: 'b' + k + '3', k: 0.012 }]),
    ...Array.from({ length: TAIL }, (_, i) => ({ a: tp(i), b: tp(i + 1), r: R[i], r2: R[i + 1], bone: 't' + i, k: 0.02 }))];
  const head = [{ a: [0, 0.503, 0.228], r: 0.078, bone: 'head', sq: [1.1, 0.96, 1] }, { a: [0, 0.525, 0.245], r: 0.058, bone: 'head', sq: [1.15, 0.9, 0.95], k: 0.04 }, ...both((s) => ({ a: [s * 0.044, 0.474, 0.236], r: 0.044, bone: 'head', k: 0.035 })), { a: [0, 0.484, 0.288], b: [0, 0.4715, 0.354], r: 0.0355, r2: 0.0185, bone: 'head', sq: [1.05, 0.92, 1], k: 0.024 }, { a: [0, 0.459, 0.285], b: [0, 0.4555, 0.342], r: 0.0225, r2: 0.0115, bone: 'head', k: 0.014 }, { a: [0, 0.4745, 0.3715], r: 0.0108, bone: 'head', sq: [1.15, 0.95, 0.9], k: 0.005 }];
  const ears = both((s, k) => tube(bones, [[s * 0.05, 0.536, 0.222, 0.016, 0.038], [s * 0.060, 0.566, 0.222, 0.0125, 0.0450], [s * 0.072, 0.600, 0.22, 0.0095, 0.0430], [s * 0.083, 0.631, 0.217, 0.0075, 0.033], [s * 0.090, 0.651, 0.215, 0.005, 0.0175], [s * 0.093, 0.659, 0.214, 0, 0]], 11, 14, { wide: [0.86, 0, -0.5 * s], bone: 'ear' + k, cup: 0.42, color: (t, c, q) => (c < 0.1 ? (t < 0.25 ? [0.3, 0.18, 0.1] : [0.1, 0.068, 0.05]) : Math.abs(q) > 0.85 ? [0.42, 0.26, 0.15] : t < 0.45 ? [0.5, 0.4, 0.32] : [0.3, 0.205, 0.16]), fur: (t, c, q) => (c < 0.1 ? 0.3 : Math.abs(q) > 0.7 ? 0.3 : 0.62 * (1 - t)) }));
  return sculpt({ bones, body, neck, head, extra: ears, cell: 0.0195, fine: 0.0098, layers: 7, k: 0.045, skinSoft: 0.016, seam: (x, y, z) => (z - 0.175) * 0.6 + (y - 0.425) * 0.8, color: (x, y, z) => {
    const lx = Math.abs(x), eye = Math.hypot(lx - 0.0375, y - 0.4985, z - 0.3);
    const f = z < -0.185 && y > 0.24 ? 0.95 : y < 0.045 ? 0.28 : y < 0.2 ? lerp(0.45, 0.85, smooth(0.06, 0.2, y)) : y > 0.425 && z > 0.16 ? (z > 0.295 ? lerp(0.36, 0.07, smooth(0.295, 0.33, z)) : lx > 0.05 ? (y < 0.47 ? 0.72 : 0.95) : lerp(y < 0.45 ? 0.5 : 0.8, y < 0.47 ? 0.22 : 0.42, smooth(0.24, 0.295, z))) : 1.15;
    return [...PAINT, f * smooth(0.012, 0.027, eye)];
  } });
});

/** The poses of the fox, for a body that is lower and shorter: [height, forward, how far the front and the back feet go]. */
const LOW = { stand: [0.335, 0.07], sit: [0.268, 0.028, -0.052, 0.185], sleep: [0.097, 0.02], pounce: [0.335, 0.07, 0.1, -0.1], play: [0.23, 0.062, 0.062, 0], crouch: [0.215, 0.07, 0.018, 0.025], float: [0.335, 0.07], ball: [0.335, 0.04], nap: [0.335, 0.04] };
const POSES = Object.fromEntries(Object.entries(FOX).map(([k, p]) => { const [y, z, f = p[10], h = p[11]] = LOW[k], q = p.slice(); q[0] = y; q[1] = z; q[10] = f; q[11] = h; return [k, q]; }));

/** Fox pup. */
export class Kit extends Beast {
  constructor({ env = null } = {}) {
    super('kit', kitGeo(), env, KIT_PAINT, { length: 0.031, density: 330, comb: [0, -0.26, -0.3], stretch: 0.5, thin: 0.42 }, { poses: POSES, rate: { stand: 7, sit: 6, sleep: 3.5, pounce: 12, play: 11, crouch: 8, float: 3, ball: 9, nap: 2 }, front: [0.055, 0, 0.15], hind: [0.057, 0, -0.158], size: 0.86, stiff: 1.1, tilt: 0.12, trail: 0.8, leaps: true, heel: 0.018, reach: [1.35, 0.7, 0.75], sway: (t, i) => Math.sin(t * 1.9 - i * 0.6) * 0.09, eyes: { at: [0.0375, 0.4985, 0.2925], r: 0.0166, turn: 0.42, tilt: 0.04, slant: 0.12, iris: [0.36, 0.5, 0.64], rim: [0.1, 0.17, 0.25], size: 0.9, pupil: [0.45, 0.47], lid: [0.12, 0.07, 0.04], open: 1.02, under: 0.8 } });
  }
}
