import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { instantiate, furShells, furMaterial } from '../world/creature.js';
import { patch, GLSL_BUMP } from '../world/materials.js';
import { beads, once, skin } from './animals.js';
import { clamp, damp, lerp, rng, smooth, wrapAngle, TAU } from '../core/util.js';

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0);
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// ---------------------------------------------------------------- shapes

/** Smooth curve through rows of numbers; t runs from 0 to 1. */
const spline = (K) => (t) => { const s = clamp(t) * (K.length - 1), i = Math.min(K.length - 2, Math.floor(s)), f = s - i, a = K[Math.max(0, i - 1)], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)]; return K[i].map((v, j) => v + 0.5 * f * (c[j] - a[j] + f * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + f * (3 * (v - c[j]) + d[j] - a[j])))); };

/** Builds one skinned mesh out of tubes. A penguin is a stack of ovals, so this is smoother than soft shapes at a quarter of the triangles. */
class Loft {
  constructor(bones) { this.bones = bones; this.names = Object.keys(bones); this.pos = []; this.col = []; this.fur = []; this.si = []; this.sw = []; this.idx = []; this.poles = []; }
  vert(p, weights, color, fur = 0) { this.pos.push(...p); this.col.push(...color); this.fur.push(fur); for (let i = 0; i < 4; i++) { this.si.push(weights[i] ? this.names.indexOf(weights[i][0]) : 0); this.sw.push(weights[i] ? weights[i][1] : 0); } return this.fur.length - 1; }
  /** keys: [x, y, z, half thickness, half width]. `wide` is the direction of the width. An end is closed if it narrows to nothing, and open if it does not (those are hidden inside the body). The functions get t (0..1 along), the point, and the side it is on (-1..1 across the thickness). */
  tube(keys, n, seg, { wide = [0, 0, 1], axis, bone, color, fur = () => 0 }) {
    const S = spline(keys), wd = new V(...wide), T = new V(), U = new V(), W = new V(), first = this.fur.length, at = (i, j) => first + i * seg + (j % seg);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), k = S(t), a = S(t - 0.01), b = S(t + 0.01); if (axis) T.copy(axis); else T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U.crossVectors(wd, T).normalize(); W.crossVectors(T, U); if ((!i || i === n - 1) && k[3] < 1e-6) this.poles.push([at(i, 0), seg, T.clone().multiplyScalar(i ? 1 : -1)]);
      for (let j = 0; j < seg; j++) { const c = Math.cos(j / seg * TAU), s = Math.sin(j / seg * TAU) * k[4]; const p = [k[0] + U.x * c * k[3] + W.x * s, k[1] + U.y * c * k[3] + W.y * s, k[2] + U.z * c * k[3] + W.z * s]; this.vert(p, typeof bone === 'string' ? [[bone, 1]] : bone(t, p), color(t, p, c), fur(t, p)); }
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < n - 1; i++) this.idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  }
  finish() {
    const geo = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.pos, 3], ['color', this.col, 3], ['fur', this.fur, 1], ['skinWeight', this.sw, 4]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); geo.setIndex(this.idx); geo.computeVertexNormals(); for (const [at, seg, n] of this.poles) for (let j = 0; j < seg; j++) geo.attributes.normal.setXYZ(at + j, n.x, n.y, n.z); geo.computeBoundingSphere(); return { geo, bones: this.bones };
  }
}

const pair = (n, o) => ({ [n + 'l']: o, [n + 'r']: { ...o, pos: [-o.pos[0], o.pos[1], o.pos[2]] } });
const rig = (y, jaw, wing, tip, foot, tail) => ({ root: { pos: [0, 0, 0] }, body: { parent: 'root', pos: [0, y[0], 0] }, chest: { parent: 'body', pos: [0, y[1], 0] }, neck: { parent: 'chest', pos: [0, y[2], 0] }, head: { parent: 'neck', pos: [0, y[3], 0] }, jaw: { parent: 'head', pos: jaw }, ...pair('w', { parent: 'chest', pos: wing }), tl: { parent: 'wl', pos: tip }, tr: { parent: 'wr', pos: [-tip[0], tip[1], tip[2]] }, ...pair('f', { parent: 'root', pos: foot }), tail: { parent: 'body', pos: tail } });

/** Measurements. rows: height, half width, reach to the front and to the back. soft: where each part of the spine hands over to the next. */
const ADULT = {
  h: 1.12, bones: rig([0.12, 0.44, 0.83, 0.955], [0, 1.013, 0.07], [0.125, 0.778, -0.005], [0.197, 0.62, -0.015], [0.078, 0.04, 0.02], [0, 0.1, -0.15]), soft: [[0.26, 0.62], [0.72, 0.93], [0.86, 1.02]], eye: [0.0585, 1.043, 0.0625], er: 0.0138, tip: [0, 0.991, 0.1755],
  rows: [[0.022, 0, -0.03, 0.03], [0.027, 0.07, 0.045, 0.11], [0.05, 0.118, 0.09, 0.152], [0.105, 0.163, 0.142, 0.179], [0.2, 0.198, 0.186, 0.184], [0.33, 0.21, 0.21, 0.172], [0.46, 0.203, 0.207, 0.157], [0.59, 0.184, 0.189, 0.143], [0.7, 0.156, 0.162, 0.13], [0.78, 0.129, 0.13, 0.115], [0.845, 0.1, 0.099, 0.097], [0.9, 0.082, 0.082, 0.082], [0.95, 0.0765, 0.084, 0.075], [1.0, 0.079, 0.093, 0.075], [1.042, 0.0785, 0.095, 0.0745], [1.08, 0.066, 0.081, 0.064], [1.105, 0.043, 0.056, 0.043], [1.117, 0.021, 0.03, 0.02], [1.12, 0, 0.004, -0.004]],
  wing: [[0.09, 0.82, -0.004, 0.01, 0.014], [0.13, 0.782, -0.006, 0.018, 0.032], [0.168, 0.72, -0.01, 0.0175, 0.044], [0.197, 0.64, -0.014, 0.0135, 0.047], [0.214, 0.56, -0.018, 0.011, 0.044], [0.224, 0.49, -0.024, 0.009, 0.038], [0.227, 0.43, -0.032, 0.007, 0.027], [0.226, 0.398, -0.038, 0.004, 0.012], [0.225, 0.392, -0.04, 0, 0]],
  tail: [[0, 0.115, -0.14, 0.02, 0.045], [0, 0.075, -0.195, 0.014, 0.04], [0, 0.045, -0.235, 0.008, 0.03], [0, 0.03, -0.258, 0.003, 0.018], [0, 0.027, -0.262, 0, 0]],
  beak: [[0, 1.03, 0.066, 0.036, 0.032], [0, 1.0285, 0.092, 0.0225, 0.0215], [0, 1.026, 0.11, 0.0132, 0.0132], [0, 1.022, 0.128, 0.0094, 0.0091], [0, 1.014, 0.148, 0.0069, 0.0065], [0, 1.003, 0.164, 0.0046, 0.0044], [0, 0.993, 0.174, 0.0014, 0.0017], [0, 0.991, 0.1755, 0, 0]],
  jaw: [[0, 1.013, 0.076, 0.015, 0.0095], [0, 1.012, 0.101, 0.0112, 0.0074], [0, 1.0095, 0.124, 0.0083, 0.0056], [0, 1.0035, 0.144, 0.006, 0.0041], [0, 0.995, 0.16, 0.0032, 0.0024], [0, 0.9905, 0.167, 0, 0]],
};
const CHICK = {
  h: 0.42, bones: rig([0.045, 0.13, 0.24, 0.265], [0, 0.308, 0.066], [0.1, 0.205, 0], [0.14, 0.145, -0.004], [0.045, 0.02, 0.03], [0, 0.05, -0.1]), soft: [[0.08, 0.17], [0.215, 0.262], [0.25, 0.285]], eye: [0.054, 0.331, 0.062], er: 0.0118, tip: [0, 0.304, 0.109],
  rows: [[0.014, 0, 0, 0], [0.018, 0.055, 0.055, 0.055], [0.04, 0.092, 0.092, 0.095], [0.085, 0.116, 0.116, 0.118], [0.135, 0.118, 0.12, 0.114], [0.185, 0.106, 0.108, 0.102], [0.225, 0.088, 0.088, 0.084], [0.256, 0.073, 0.074, 0.069], [0.29, 0.0745, 0.077, 0.07], [0.325, 0.0765, 0.079, 0.072], [0.355, 0.067, 0.07, 0.063], [0.38, 0.045, 0.05, 0.042], [0.392, 0.022, 0.027, 0.02], [0.396, 0, 0.003, -0.003]],
  wing: [[0.085, 0.215, 0, 0.008, 0.016], [0.112, 0.2, 0, 0.012, 0.024], [0.135, 0.165, -0.003, 0.01, 0.027], [0.148, 0.125, -0.006, 0.008, 0.024], [0.152, 0.095, -0.01, 0.005, 0.014], [0.152, 0.088, -0.011, 0, 0]],
  tail: [[0, 0.06, -0.09, 0.014, 0.022], [0, 0.045, -0.125, 0.01, 0.016], [0, 0.036, -0.145, 0, 0]],
  beak: [[0, 0.318, 0.06, 0.018, 0.016], [0, 0.317, 0.078, 0.0115, 0.0115], [0, 0.314, 0.092, 0.0075, 0.0075], [0, 0.308, 0.104, 0.004, 0.0045], [0, 0.304, 0.109, 0, 0]],
  jaw: [[0, 0.306, 0.066, 0.009, 0.006], [0, 0.306, 0.084, 0.007, 0.0045], [0, 0.303, 0.096, 0.004, 0.003], [0, 0.3005, 0.102, 0, 0]],
};
const ovals = (K) => K.rows.map(([y, x, f, b]) => [0, y, (f - b) / 2, x, (f + b) / 2]);
/** Bone weights up the spine. */
const spine = (K, y) => { const [a, b, c] = K.soft.map(([p, q]) => smooth(p, q, y)); return [['body', 1 - a], ['chest', a * (1 - b)], ['neck', b * (1 - c)], ['head', b * c]]; };
const flipper = (L, K, s, n, seg, color, fur) => { const w = s > 0 ? 'l' : 'r'; L.tube(K.wing.map(([x, ...r]) => [x * s, ...r]), n, seg, { bone: (t) => { const a = smooth(0, 0.2, t), b = smooth(0.35, 0.65, t); return [['chest', 1 - a], ['w' + w, a * (1 - b)], ['t' + w, a * b]]; }, color: (t, p, side) => color(t, side * s), fur }); };
/** Ankle, webbed sole, three toes and three claws. */
function foot(L, s, x, z, k) {
  const bone = s > 0 ? 'fl' : 'fr', at = (keys) => keys.map((q) => [s * x + s * q[0] * k, q[1] * k, z + q[2] * k, q[3] * k, q[4] * k]), dark = (t, p) => mix([0.03, 0.03, 0.035], [0.075, 0.07, 0.075], smooth(0.012, 0.03, p[1] / k)), claw = () => [0.09, 0.08, 0.075], wide = [1, 0, 0];
  L.tube(at([[0, 0.08, -0.04, 0.02, 0.024], [0, 0.046, -0.018, 0.02, 0.023], [0, 0.022, 0, 0.016, 0.022]]), 3, 8, { wide, bone, color: dark });
  L.tube(at([[0, 0.02, -0.036, 0, 0], [0, 0.021, -0.028, 0.013, 0.018], [0, 0.022, 0.012, 0.02, 0.034], [0.003, 0.014, 0.055, 0.011, 0.042], [0.005, 0.009, 0.088, 0.005, 0.038], [0.005, 0.008, 0.096, 0, 0]]), 8, 10, { wide, bone, color: dark });
  for (const [a, l] of [[-0.3, 0.93], [0.06, 1.06], [0.4, 0.92]]) { const e = (r, y, h, w) => [Math.sin(a) * r * l, y, 0.012 + Math.cos(a) * r * l, h, w]; L.tube(at([e(0.01, 0.02, 0.008, 0.01), e(0.055, 0.021, 0.0115, 0.012), e(0.095, 0.0135, 0.0125, 0.0118), e(0.113, 0.011, 0, 0)]), 5, 7, { wide, bone, color: dark }); L.tube(at([e(0.1, 0.0165, 0.0062, 0.0065), e(0.118, 0.0135, 0.005, 0.005), e(0.13, 0.005, 0, 0)]), 3, 5, { wide, bone, color: claw }); }
}
const beak = (L, K, n, seg, upper, lower) => { const wide = [0, 1, 0], y = K.jaw; L.tube(K.beak, n, seg, { wide, bone: 'head', color: upper }); const S = spline(y); L.tube(y, n - 2, seg, { wide, bone: 'jaw', color: (t, p) => lower(t, (p[1] - S(t)[1]) / Math.max(1e-4, S(t)[4])) }); };

const adultGeo = () => once('penguin', () => {
  const L = new Loft(ADULT.bones), slate = [0.05, 0.06, 0.078], pale = [0.72, 0.73, 0.73], ink = [0.016, 0.017, 0.021];
  L.tube(ovals(ADULT), 55, 34, { axis: UP, bone: (t, p) => spine(ADULT, p[1]), color: () => [1, 1, 1], fur: () => 1 });
  for (const s of [1, -1]) { flipper(L, ADULT, s, 15, 12, (t, out) => (out < -0.2 && t > 0.08 && t < 0.86 ? pale : slate), () => 0.5); foot(L, s, 0.078, 0.02, 1); }
  L.tube(ADULT.tail, 6, 10, { wide: [1, 0, 0], bone: 'tail', color: () => [0.03, 0.034, 0.042], fur: () => 0.5 });
  // The stripe on the lower half of the beak goes from orange to lilac
  beak(L, ADULT, 12, 10, () => ink, (t, v) => (v > 0.55 ? [0.4, 0.09, 0.09] : v < -0.8 || t > 0.9 ? ink : mix(mix([0.86, 0.27, 0.09], [0.62, 0.22, 0.4], smooth(0.25, 0.75, t)), ink, smooth(0.82, 0.9, t) + smooth(0.14, 0.04, t)))); return L.finish();
});
const chickGeo = () => once('penguinChick', () => {
  const d = (p, q) => Math.hypot(Math.abs(p[0]) - q[0], p[1] - q[1], p[2] - q[2]), grey = [0.33, 0.345, 0.38], light = [0.56, 0.57, 0.59], dark = [0.13, 0.135, 0.15], horn = () => [0.028, 0.026, 0.028];
  // Bare round the eyes and beak, short on the face, long everywhere else
  const down = (t, p) => (p[1] > 0.262 ? lerp(1, 0.62, smooth(-0.02, 0.03, p[2])) : 1) * lerp(0.12, 1, smooth(0.014, 0.036, d(p, CHICK.eye))) * lerp(0.15, 1, smooth(0.014, 0.04, d(p, [0, 0.312, 0.08])));
  const fluff = (L, all) => { L.tube(ovals(CHICK), 18, 21, { axis: UP, bone: (t, p) => spine(CHICK, p[1]), color: (t, p) => mix(grey, light, smooth(0.03, 0.1, p[2]) * smooth(0.24, 0.17, p[1])), fur: down }); for (const s of [1, -1]) flipper(L, CHICK, s, 6, 6, () => dark, (t) => 0.55 * smooth(1, 0.8, t)); if (all) L.tube(CHICK.tail, 4, 6, { wide: [1, 0, 0], bone: 'tail', color: () => dark }); return L; };
  const L = fluff(new Loft(CHICK.bones), true); for (const s of [1, -1]) foot(L, s, 0.045, 0.036, 0.62); beak(L, CHICK, 7, 8, horn, (t, v) => (v > 0.55 ? [0.4, 0.09, 0.09] : [0.12, 0.07, 0.075])); return { ...L.finish(), shell: furShells(fluff(new Loft(CHICK.bones), false).finish().geo, 6) };
});

// ---------------------------------------------------------------- plumage

const vec = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`;
const NOISE = `float h3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f *= f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
/** Settings for a material lit by the level's sky. One set of materials is kept per sky. */
const sky = (env, o) => ({ ...o, ...(env && { envMap: env, envMapIntensity: 0.5 }) }), kept = (name, env, make) => once(name + (env?.uuid || ''), make);
const REST = { vertHead: 'attribute float fur; varying float vFur; varying vec3 vRest;', vert: { begin_vertex: 'vRest = position; vFur = fur;' } };
/** Markings are worked out per pixel from the resting shape, so the borders stay crisp up close. tone picks the warmth of the ear patch. */
const plumage = (env, tone) => kept('plumage' + tone, env, () => patch(new THREE.MeshStandardMaterial(sky(env, { vertexColors: true, roughness: 0.6 })), { key: 'penguin', ...REST,
  uniforms: { uPatch: { value: new THREE.Color(...[[1, 0.33, 0.01], [1, 0.42, 0.02], [1, 0.27, 0.008]][tone]) } }, fragHead: `varying float vFur; varying vec3 vRest; uniform vec3 uPatch; ${GLSL_BUMP} ${NOISE}`,
  frag: { color_fragment: `diffuseColor.rgb = max(diffuseColor.rgb, 0.);
      vec3 p = vRest; float X = abs(p.x), y = p.y, r = length(p.xz), a = atan(X + 1e-5, p.z), coat = step(.8, vFur), plume = step(.2, vFur), hF = 0., gloss = 0.;
      if (plume > .5) {
        // Down, and small overlapping feathers in staggered rows on the dark parts
        float down = vn(vec3(p.x*150., y*26., p.z*150.)), row = y*92. + down*.5 + vn(p*30.)*2.6, col = mix(p.z*95., a*21., coat) + vn(p*22.)*1.5 + .5*mod(floor(row), 2.), fx = fract(col)-.5, fy = fract(row) - 1.3*fx*fx, fw = fwidth(y)*92., near = 1.-smoothstep(.12, .45, fw), white = 0., arm = (p.z+.012)/.05, rim = max(0., 1.-abs(dot(normalize(vNormal), normalize(vViewPosition))));
        float tip = smoothstep(.34, .06, abs(fy-.12)), fluff = vn(p*vec3(420.,120.,420.))*.6 + down*.4;
        if (coat > .5) {
          // Where the dark back begins, as an angle from the front, and where the black hood ends
          float edge = 1.62 + .16*smoothstep(.3,.08,y) - .5*smoothstep(.52,.76,y) + .12*smoothstep(.78,.86,y) + .55*smoothstep(.85,.94,y) + .36*smoothstep(.93,1.02,y), hood = .897 + .04*smoothstep(.0,.9,a) + .112*smoothstep(.55,1.85,a);
          float side = (edge-a)*r, d = min(side, hood-y) + (down-.5)*.0035; white = smoothstep(-.0016, .0016, d);
          vec3 sun = mix(vec3(.9,.9,.88), vec3(1.,.86,.5), smoothstep(.66,.8,y)); sun = mix(sun, vec3(1.,.66,.16), smoothstep(.8,.9,y)*smoothstep(.0,.7,a)); sun = mix(sun, uPatch, smoothstep(.9,.975,y));
          vec3 ink = vec3(.013,.014,.018), back = mix(vec3(.165,.19,.232), ink, max(smoothstep(.8,.93,y), smoothstep(.034,.014,-side))); back *= .8 + .4*down;
          diffuseColor.rgb = mix(back, sun*(.93+.1*down), white);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13,.118,.12), smoothstep(.0235, .0125, length(vec3(X,y,p.z)-${vec(ADULT.eye)})) * .8);
          diffuseColor.rgb *= 1. - .3*exp(-arm*arm)*smoothstep(.36,.5,y)*smoothstep(.82,.74,y)*smoothstep(.08,.12,X); diffuseColor.rgb *= mix(.6, 1., smoothstep(.04,.12,y));
        }
        gloss = 1.-white; hF = (1.-smoothstep(.0006, .003, fwidth(y))) * fluff * .00055; diffuseColor.rgb *= 1. + near*((tip-.4)*mix(.0, .2, gloss) + (fluff-.5)*mix(.09, .3, gloss));
        diffuseColor.rgb += mix(vec3(.03), vec3(.05,.068,.1), gloss) * rim*rim*rim;
      }`, roughnessmap_fragment: 'roughnessFactor = mix(mix(.42, .78, plume), .46, gloss);', normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hF);' } }));
/** The chick's black hood with a white face, for skin and down alike. */
const HOOD = `{ vec3 p = vRest; if (p.y > .235 && vFur > .02 && abs(p.x) < .1) { float a = atan(abs(p.x) + 1e-5, p.z), y = p.y; float face = 1. - length(vec2((a-.72)/.95, (y-.322)/.05)); face = min(face, max((a - .05 - max(0., y-.325)*7.)*1.6, (.33-y)*14.)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.022,.022,.027), vec3(.95,.95,.93), smoothstep(-.03,.05,face)), smoothstep(.248,.268,y)); } }`;
const chickSkin = (env) => kept('chickSkin', env, () => patch(new THREE.MeshStandardMaterial(sky(env, { vertexColors: true, roughness: 0.7 })), { key: 'penguinChick', ...REST, fragHead: 'varying float vFur; varying vec3 vRest;', frag: { color_fragment: HOOD + ' diffuseColor.rgb *= mix(1., .6, vFur);' } }));
const chickDown = (env) => kept('chickDown', env, () => { const m = furMaterial({ length: 0.021, density: 215, curl: 0.55 }), grow = m.onBeforeCompile; m.setValues(sky(env)); m.onBeforeCompile = (s) => { grow(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + HOOD); }; m.customProgramCacheKey = () => 'penguinDown'; return m; });

// ---------------------------------------------------------------- clothes

const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c).flat(), 3)); return g; };
const wire = (pts, r, c, n = 14) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), n, r, 5), c);
const GOLD = [0.95, 0.56, 0.12];
/** The sash follows the resting body, bone weights and all, so it moves exactly as the feathers under it do. */
const sashGeo = () => once('penguinSash', () => {
  const L = new Loft(ADULT.bones), S = spline(ovals(ADULT)), N = 64, slope = -1.36, mid = 0.728, half = 0.04, tint = [[0.72, 0.02, 0.025], [0.88, 0.88, 0.86], [0.004, 0.07, 0.4]];
  const on = (a, c) => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, k = S(m); if (k[1] - slope * Math.sin(a) * k[3] < c) lo = m; else hi = m; } const k = S(lo); return new V(Math.sin(a) * k[3], k[1], k[2] + Math.cos(a) * k[4]); };
  tint.forEach((c, s) => { const rows = [0, 0.5, 1].map((e) => Array.from({ length: N }, (_, i) => { const a = i / N * TAU, w = (v) => mid + v * half * Math.hypot(1, slope * Math.cos(a)), v = -1 + (s + e) * 2 / 3, p = on(a, w(v)), n = on(a + 0.02, w(v)).sub(p).cross(on(a, w(v) + 0.004).sub(p)).normalize(); p.addScaledVector(n, Math.abs(v) > 0.9 ? 0.003 : 0.0075); return L.vert(p.toArray(), spine(ADULT, p.y), c); }));
    for (const k of [0, 1]) for (let i = 0; i < N; i++) { const j = (i + 1) % N, lo = rows[k], hi = rows[k + 1]; L.idx.push(lo[i], lo[j], hi[i], lo[j], hi[j], hi[i]); } }); return L.finish().geo;
});
/** A gold medal on a red ribbon. The fish on it was awarded for fish. */
const medalGeo = () => once('penguinMedal', () => mergeGeometries([paint(new THREE.BoxGeometry(0.02, 0.04, 0.003).translate(0, 0.036, 0.001), [0.62, 0.015, 0.02]), paint(new THREE.BoxGeometry(0.005, 0.04, 0.0036).translate(0, 0.036, 0.001), [0.85, 0.85, 0.82]), paint(new THREE.BoxGeometry(0.026, 0.0045, 0.0045).translate(0, 0.056, 0.001), GOLD), paint(new THREE.CylinderGeometry(0.0205, 0.0205, 0.004, 24).rotateX(Math.PI / 2), GOLD), paint(new THREE.TorusGeometry(0.0195, 0.0021, 5, 24).translate(0, 0, 0.002), GOLD),
  paint(new THREE.SphereGeometry(0.0085, 10, 6).scale(1, 0.55, 0.3).translate(-0.002, 0, 0.0025), [0.98, 0.72, 0.3]), paint(new THREE.CylinderGeometry(0.0062, 0.0062, 0.0035, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0.009, 0, 0.002), [0.98, 0.72, 0.3])]));
/** Round spectacles sat on the beak, and a pencil tucked into the feathers. */
const clerkGeo = () => once('penguinClerk', () => {
  const [ex, ey, ez] = ADULT.eye, turn = 0.72, n = [Math.sin(turn), Math.cos(turn)], c = [ex + n[0] * 0.016, ey, ez + n[1] * 0.016 + 0.004], R = 0.0225, inner = [c[0] - n[1] * R, ey + 0.002, c[2] + n[0] * R], outer = [c[0] + n[1] * R, ey + 0.002, c[2] - n[0] * R], brass = [0.8, 0.5, 0.16];
  const parts = [1, -1].flatMap((s) => [paint(new THREE.TorusGeometry(R, 0.0019, 6, 26).rotateY(s * turn).translate(s * c[0], c[1], c[2]), brass), wire([[s * outer[0], outer[1], outer[2]], [s * (outer[0] + 0.001), ey + 0.006, 0.01], [s * 0.075, ey + 0.004, -0.03]], 0.0015, brass, 8)]);
  parts.push(wire([inner, [inner[0] * 0.5, ey + 0.005, inner[2] + 0.004], [-inner[0] * 0.5, ey + 0.005, inner[2] + 0.004], [-inner[0], inner[1], inner[2]]], 0.0019, brass));
  const put = (g) => g.rotateX(Math.PI / 2 - 0.28).rotateY(0.1).translate(-0.0685, 1.078, 0.008), rod = (r0, r1, l, y, col) => parts.push(paint(put(new THREE.CylinderGeometry(r1, r0, l, 6).translate(0, y, 0)), col));
  rod(0.0046, 0.0046, 0.105, 0, [0.9, 0.48, 0.03]); rod(0.0046, 0.0013, 0.014, 0.0595, [0.78, 0.55, 0.32]); rod(0.0013, 0.0002, 0.004, 0.0685, [0.02, 0.02, 0.025]); rod(0.0049, 0.0049, 0.009, -0.057, [0.6, 0.6, 0.6]); rod(0.0046, 0.0042, 0.01, -0.0665, [0.75, 0.25, 0.24]);
  for (const [z, l, q] of [[0.036, 0.046, -1.0], [0.026, 0.056, -1.25], [0.014, 0.06, -1.45], [0.002, 0.058, -1.6], [-0.01, 0.05, -1.8], [-0.02, 0.04, -2.0]]) { const g = new THREE.ConeGeometry(0.0078, l, 7, 6).scale(0.42, 1, 1).translate(0, l / 2, 0), a = g.attributes.position, T = Array.from({ length: a.count }, (_, i) => a.getY(i) / l); g.rotateX(q); T.forEach((t, i) => a.setXYZ(i, a.getX(i) - Math.sin(t * 2) * 0.017, a.getY(i) - t * t * 0.014, a.getZ(i))); g.computeVertexNormals(); parts.push(paint(g.translate(-0.056, 1.087, z), [0.02, 0.021, 0.026])); } return mergeGeometries(parts);
});
/** A closed eye is a small smile. */
const lidGeo = (K) => once('penguinLid' + K.h, () => { const [x, y, z] = K.eye, a = Math.atan2(x, z), out = K.er * (K === CHICK ? 0.3 : 0.45); return mergeGeometries([1, -1].map((s) => new THREE.TorusGeometry(K.er * 0.86, K.er * 0.13, 4, 9, Math.PI * 0.86).rotateZ(Math.PI * 1.07).rotateY(s * a).translate(s * (x + Math.sin(a) * out), y + K.er * 0.35, z + Math.cos(a) * out))); });

// ---------------------------------------------------------------- the penguin

/** The president's portrait for the speech box. */
export const PENGUIN_CAMEO = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><radialGradient id="png" cx=".5" cy=".35"><stop offset="0" stop-color="#bfe6f4"/><stop offset="1" stop-color="#21466f"/></radialGradient><linearGradient id="pny" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb93a"/><stop offset=".3" stop-color="#ffe49a"/><stop offset=".62" stop-color="#fffdf5"/></linearGradient><linearGradient id="pno" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#ff7d0a"/><stop offset=".7" stop-color="#ffae33"/><stop offset="1" stop-color="#ffcf66" stop-opacity="0"/></linearGradient><linearGradient id="pnb" x1="0" x2="1"><stop offset="0" stop-color="#f07a3c"/><stop offset="1" stop-color="#c987bd"/></linearGradient><clipPath id="pnc"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs>
  <ellipse cx="50" cy="60" rx="41" ry="51" fill="url(#png)"/><g clip-path="url(#pnc)"><path d="M6 6h88v13l-5 15-5-13-6 23-6-22-5 9-6-16H40l-5 13-5-11-6 24-6-22-5 13-7-14z" fill="#eefaff" opacity=".38"/><path d="M5 126l12-37 9 11 9-21 12 47zM66 126l12-32 7 8 10-15v39z" fill="#eefaff" opacity=".22"/>
  <g transform="matrix(.88 0 0 .88 4 10)"><path d="M28 40c-3 14-11 21-19 31C0 83-4 104-4 134h52V44z" fill="#66768d"/><path d="M27 34c-2 14-4 26-10 37 5 3 10 1 15-3l5-30z" fill="#262a34"/><path d="M31 54c-1 13-8 19-10 32-2 13-1 30 1 48h17l4-72z" fill="#16181e"/><path d="M33 54c1 14-6 21-8 33-2 13 0 29 3 47h74c0-28-7-48-21-62-9-9-19-14-23-26z" fill="url(#pny)"/>
  <path d="M27 32c-4 11-3 24 3 34 5 9 13 15 21 13 3-13-9-27-12-46z" fill="url(#pno)"/><path d="M26 33C26 18 36 9 48 9s21 9 21 22c0 12-3 21-8 29-3 5-7 8-10 6-7-5-9-17-15-26-3-5-7-8-10-7z" fill="#15161b"/><path d="M32 24c3-7 9-11 16-11 5 0 9 2 12 5-10-3-20-1-28 6z" fill="#fff" opacity=".17"/>
  <path d="M65 36c11 0 20 3 27 10.5-9-2.5-17-2-27-3.8z" fill="url(#pnb)"/><path d="M58 23c8 2 9 3.5 14 5 11 3 19 9 23.5 20.5C86 41 74 38.5 60 38.5z" fill="#15161b"/><path d="M72 30.5c7 1.8 13 5 17 10" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".3"/>
  <circle cx="53" cy="29" r="5.6" fill="#5d565e"/><circle cx="53" cy="29" r="4.5" fill="#08080a"/><circle cx="54.8" cy="27.2" r="1.6" fill="#fff"/><circle cx="51.5" cy="31" r=".8" fill="#fff" opacity=".6"/><path d="M47.5 25.2q5.2-4.2 11.2.4" stroke="#9a949d" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  <g fill="none" stroke-width="6.4"><path d="M10 84c28 5 53 22 67 52" stroke="#d8232f"/><path d="M11 78c29 5 56 22 71 53" stroke="#fdfdfb"/><path d="M13 72c29 5 58 22 74 54" stroke="#1f56b8"/></g>
  <path d="M69 74h7v10h-7z" fill="#c4202c"/><path d="M71.7 74h1.6v10h-1.6z" fill="#fff"/><circle cx="72.5" cy="88" r="5" fill="#e9b43c" stroke="#8c5f14" stroke-width=".9"/><path d="M69.6 88q2.3-2.2 4.3 0l1.6-1.5v3l-1.6-1.5q-2 2.2-4.3 0z" fill="#8c5f14"/></g></g>
  <g fill="none"><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#5a3614" stroke-width="7"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#e2b45a" stroke-width="4.5"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#fff0c0" stroke-width="1.2" stroke-dasharray="1 5" stroke-linecap="round"/></g></svg>`;

/** Poses: lying down, lean from the hips, bend of the chest, where the beak points (down is positive), flippers out and back, open beak, open eyes, how much it looks about; then how quickly it gets there. */
const POSES = {
  stand: [0, 0, 0, 0.04, 0.05, 0, 0, 1, 1, 4], slide: [1, 0, -0.26, -0.04, 0.3, 0.12, 0, 1, 0.7, 5], bow: [0, 0.34, 0.5, 1.35, 0.42, 0.75, 0, 0, 0, 2.5],
  trumpet: [0, -0.07, -0.15, -1.1, 0.3, 0.35, 0.42, 0.5, 0, 4], sleep: [0, 0.02, 0.07, 1.5, 0, 0, 0, 0, 0, 1.6],
};
const v1 = new V(), q1 = new Q(), q2 = new Q(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), FLAT = 1.46;

export class Penguin {
  constructor({ chick = false, look = 'plain', seed = 1, env = null } = {}) {
    const R = rng(seed * 7919 + 13), K = (this.kind = chick ? CHICK : ADULT), h = R.range(0.95, 1.05), g = h * R.range(0.94, 1.07), model = chick ? chickGeo() : adultGeo(), { mesh, bones, skeleton } = instantiate(model, chick ? chickSkin(env) : plumage(env, Math.floor(R() * 3)));
    const wear = (geo, mat, shadow) => { const o = new THREE.SkinnedMesh(geo, mat); o.bind(skeleton, mesh.bindMatrix); o.receiveShadow = true; o.castShadow = shadow; o.boundingSphere = mesh.boundingSphere; mesh.add(o); }, pin = (geo, bone, p = K.bones[bone].pos.map((v) => -v)) => { const o = new THREE.Mesh(geo, kept('penguinBrass', env, () => skin(sky(env, { roughness: 0.34, metalness: 0.3 })))); o.position.set(...p); o.castShadow = o.receiveShadow = true; bones[bone].add(o); return o; };
    if (chick) wear(model.shell, chickDown(env), false); else if (look === 'president') { wear(sashGeo(), kept('penguinSilk', env, () => skin(sky(env, { roughness: 0.5 }))), true); pin(medalGeo(), 'chest', [-0.079, 0.215, 0.162]).rotation.set(-0.16, -0.5, 0); } else if (look === 'clerk') pin(clerkGeo(), 'head');
    this.eyes = beads(bones.head, K.bones.head.pos, K.eye, K.er); this.lids = new THREE.Mesh(lidGeo(K), once('penguinLids' + K.h, () => new THREE.MeshStandardMaterial({ color: chick ? 0x17151a : 0x8d8587, roughness: 0.6 }))); this.lids.position.y = -K.bones.head.pos[1]; this.lids.visible = false; bones.head.add(this.lids);
    for (const n of ['chest', 'neck', 'head']) bones[n].rotation.order = 'YXZ'; mesh.scale.set(g, h, g); this.group = new THREE.Group(); this.group.add(mesh); this.b = bones; this.u = K.h / 1.12; this.height = K.h * h; this.R = R;
    this.p = POSES.stand.slice(0, 9); this.v = this.p.map(() => 0); this.t = R() * 60; this.phase = R(); this.go = 0; this.yaw = 0; this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: R() * 3 }; this.blink = R() * 4; this.fuss = 3 + R() * 9; this.say = 0; this.flap = 0; this.update(0);
  }

  update(dt, { speed = 0, pose = 'stand', look = null, talk = false, flap = 0 } = {}) {
    dt = Math.min(dt, 0.05); const { b, u, p, v, kind: K, gaze: G, R } = this, T = POSES[pose] || POSES.stand, w = T[9], small = K === CHICK ? 1 : 0, t = (this.t += dt);
    for (let i = 0; i < 9; i++) { v[i] = (v[i] + w * w * dt * (T[i] - p[i])) / (1 + w * dt) ** 2; p[i] += v[i] * dt; }
    const [lie, lean, bend, nod, out, back, open, lid, heed] = p, up = 1 - lie; this.say = damp(this.say, talk ? 1 : 0, 9, dt); this.flap = damp(this.flap, flap, 7, dt); const say = this.say, fl = this.flap;

    // Waddle. The feet keep pace with the ground, and turning on the spot takes small steps too
    const spin = dt ? Math.abs(wrapAngle(this.group.rotation.y - this.yaw)) / dt : 0; this.yaw = this.group.rotation.y; const pace = Math.max(speed, spin < 9 ? Math.min(spin * 0.13, 0.3) * u : 0) * up, reach = (0.1 + 0.13 * Math.min(1, pace / Math.sqrt(u))) * u;
    this.go = damp(this.go, pace > 0.015 && lie < 0.5 ? 1 : 0, 7, dt); this.phase = (this.phase + dt * Math.min(4, 0.56 * pace / reach)) % 1; const go = this.go, swing = (this.phase - 0.28) * TAU, tilt = Math.cos(swing) * go, calm = Math.sin(t * 0.55) * 0.016 * up;
    for (const s of [1, -1]) {
      const f = (this.phase + (s > 0 ? 0 : 0.5)) % 1, q = (f - 0.56) / 0.44, air = q > 0 ? Math.sin(q * Math.PI) : 0, rest = K.bones.fl.pos, F = s > 0 ? b.fl : b.fr, kick = lie * Math.sin(t * 2.1 + s) * 0.08;
      F.position.set(s * rest[0], rest[1] + air * 0.045 * u * go + lie * 0.03 * u, rest[2] + reach * (q > 0 ? smooth(0, 1, q) - 0.62 : 0.38 - f / 0.56) * go * Math.min(1, speed / Math.max(pace, 1e-3)) - lie * 0.03 * u); F.rotation.set((q > 0 ? Math.sin(q * TAU) * 0.45 * go : 0) + lie * (1.25 + kick), s * 0.12, 0);
    }

    // On its belly: tip the whole bird forward and rest its lowest point on the ground
    const flat = lie * FLAT, sn = Math.sin(flat), cs = Math.cos(flat); let ground = 0; if (lie > 0.001) for (const [y, , f] of K.rows) ground = Math.max(ground, f * sn - y * cs); b.root.position.set(0, ground - 0.018 * u * lie, -0.42 * u * sn); b.root.rotation.x = flat;
    const breath = Math.sin(t * lerp(1.1, 1.9, clamp(lid))) * lerp(0.02, 0.011, clamp(lid)), fuss = this.#fuss(dt), roll = -tilt * lerp(0.17, 0.22, small) - calm + (1 - lid) * up * (1 - Math.min(1, bend * 3)) * Math.sin(t * 0.8) * 0.03 + fuss * Math.sin(t * 38) * 0.03;
    b.body.position.set(tilt * 0.026 * u, K.bones.body.pos[1] + (Math.abs(tilt) * 0.012 + Math.abs(Math.sin(t * 13)) * fl * lerp(0.008, 0.05, small)) * u, -lean * 0.12 * u); b.body.rotation.set(lean + go * 0.05, Math.sin(swing) * 0.13 * go, roll + lie * Math.sin(t * 3.1) * 0.03);

    this.#look(dt, look, heed, lie); const turn = G.x * heed;
    b.chest.rotation.set(bend + breath * 0.6 - go * 0.04, turn * 0.2 * up, 0); b.chest.scale.set(1 + breath * 0.5, 1, 1 + breath);
    // Birds hold their heads level: work out which way the head should face, and let neck and head share the bending
    const beat = Math.max(0, Math.sin(t * 12.4)) * (0.55 + 0.45 * Math.sin(t * 4.3 + 1)), call = open * 2.2; e1.set(nod * (nod > 0 && small ? 0.72 : 1) + G.y * heed + say * (Math.sin(t * 5.1) * 0.05 + beat * 0.06) + call * Math.sin(t * 9) * 0.03 + fl * Math.sin(t * 13) * 0.05, turn, roll * 0.3 + Math.sin(t * 0.37) * 0.07 * heed + say * Math.sin(t * 1.9) * 0.07);
    q1.copy(b.root.quaternion).multiply(b.body.quaternion).multiply(b.chest.quaternion).invert().multiply(q2.setFromEuler(e1)); b.neck.quaternion.identity().slerp(q1, 0.52); b.head.quaternion.copy(q2.copy(b.neck.quaternion).invert()).multiply(q1);
    b.jaw.rotation.x = open * (0.92 + Math.sin(t * 31) * 0.08) + say * (0.05 + beat * 0.36);

    // Flippers: held out in a waddle, waved in conversation, rowing on the ice
    const row = lie * Math.max(0, Math.sin(t * 2.6)) * smooth(-0.2, 0.5, Math.sin(t * 0.7)), wave = Math.sin(t * 27) * fl;
    for (const s of [1, -1]) {
      const talkie = say * Math.max(0, Math.sin(t * 1.45 + (s > 0 ? 0 : 2.4))) * (0.75 + Math.sin(t * 6.2) * 0.12), W = s > 0 ? b.wl : b.wr, E = s > 0 ? b.tl : b.tr, lift = out + go * (0.34 - s * tilt * 0.12) + fl * 0.95 + wave * 0.6 + talkie * 0.8 + row * 0.85 + fuss * (0.35 + Math.sin(t * 38) * 0.2) + breath * 0.8;
      W.rotation.set(back - talkie * 0.75 + go * s * Math.sin(swing) * 0.16 - row * 0.1, s * (talkie * 0.4), s * lift); E.rotation.set(-talkie * 0.25, 0, s * (Math.cos(t * 27) * fl * -0.22 + go * 0.1 + row * 0.15 + talkie * 0.2));
    }
    b.tail.rotation.set(lie * -0.75, Math.sin(t * 24) * fuss * 0.5 + tilt * 0.25, 0);
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.4 + R() * 4.5; const shut = this.blink < 0 || lid < 0.22; this.lids.visible = shut; this.eyes.visible = !shut; this.eyes.scale.y = clamp(lid, 0.2, 1);
  }
  /** Now and then it shakes itself out, tail and all. Runs 0..1..0. */
  #fuss(dt) { if (this.go > 0.3 || this.p[0] > 0.1 || this.p[7] < 0.5) return 0; this.fuss -= dt; if (this.fuss < -0.7) this.fuss = 6 + this.R() * 11; return this.fuss < 0 ? Math.sin(-this.fuss / 0.7 * Math.PI) : 0; }
  /** Turn towards `look`, as far as a neck goes, or find something else to gaze at. */
  #look(dt, look, heed, lie) {
    const G = this.gaze, u = this.u, [, ey] = this.kind.eye;
    if (look && heed > 0.05) { this.group.worldToLocal(v1.copy(look)); v1.y -= lerp(ey, 0.34 * u, lie); v1.z -= lerp(0.05, 0.6, lie) * u; const lim = lerp(1.35, 0.75, lie); G.tx = clamp(Math.atan2(v1.x, v1.z), -lim, lim); G.ty = clamp(-Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), lerp(-0.75, -0.45, lie), lerp(0.72, 0.25, lie)); G.next = 1; }
    else if ((G.next -= dt) < 0) { G.next = 1.2 + this.R() * 4; G.tx = (this.R() - 0.5) * 1.7; G.ty = (this.R() - 0.45) * 0.45; }
    G.x = damp(G.x, G.tx, 5, dt); G.y = damp(G.y, G.ty, 5, dt);
  }
  beakWorld(out) { const [x, y, z] = this.kind.tip, h = this.kind.bones.head.pos; return this.b.head.localToWorld(out.set(x - h[0], y - h[1], z - h[2])); }
}

/** The same portrait for everybody else: no sash, no medal. */
export const PENGUIN_CAMEO_PLAIN = PENGUIN_CAMEO.replace(/<g fill="none" stroke-width="6\.4">[\s\S]*?<\/g>/, '').replace(/<path d="M69 74h7v10h-7z"[\s\S]*?(?=<\/g><\/g>)/, '');
/** Odile, with her spectacles. */
export const PENGUIN_CAMEO_CLERK = PENGUIN_CAMEO_PLAIN.replace(/(<path d="M47\.5 25\.2[^>]*>)/, '$1<g fill="none" stroke="#e2b45a" stroke-width="1.8" stroke-linecap="round"><circle cx="54" cy="30" r="8.6" fill="#fff" fill-opacity=".14"/><path d="M45.6 28.6 33 25M62.4 28.6q3-2.4 6.500-.6"/></g>');
