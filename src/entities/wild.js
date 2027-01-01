import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCreature, instantiate, furShells } from '../world/creature.js';
import { patch } from '../world/materials.js';
import { once } from './animals.js';
import { Steps } from './steps.js';
import { clamp, damp, lerp, smooth, wrapAngle, TAU } from '../core/util.js';

const V = THREE.Vector3, Q = THREE.Quaternion, both = (f) => [f(1, 'l'), f(-1, 'r')].flat();

// ---------------------------------------------------------------- shapes

/** Colour that means "work it out per pixel": the animal's own paint function decides. */
const PAINT = [-60, 0, 0];
/** Smooth curve through rows of numbers; t runs from 0 to 1. */
const spline = (K) => (t) => { const s = clamp(t) * (K.length - 1), i = Math.min(K.length - 2, Math.floor(s)), f = s - i, a = K[Math.max(0, i - 1)], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)]; return K[i].map((v, j) => v + 0.5 * f * (c[j] - a[j] + f * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + f * (3 * (v - c[j]) + d[j] - a[j])))); };

/**
 * A skinned tube for what soft shapes are too blunt for: ears, horns, claws, feathers. keys: [x, y, z, half thickness, half width].
 * `wide` is the direction of the width. cup bends the middle back, as in an ear. The functions get t (0..1 along) and c, s: where on the ring (c = 1 front, s = 1 the `wide` side).
 */
function tube(bones, keys, n, seg, { wide = [1, 0, 0], bone, color, fur = () => 0, cup = 0, swell = null }) {
  const S = spline(keys), names = Object.keys(bones), wd = new V(...wide), T = new V(), U = new V(), W = new V(), pos = [], col = [], fu = [], si = [], sw = [], idx = [], at = (i, j) => i * seg + (j % seg);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), k = S(t), a = S(t - 0.01), b = S(t + 0.01); T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U.crossVectors(wd, T).normalize(); W.crossVectors(T, U);
    for (let j = 0; j < seg; j++) { const c = Math.cos(j / seg * TAU), s = Math.sin(j / seg * TAU), h = c * k[3] * (swell ? swell(t, c, s) : 1) - cup * k[4] * (1 - s * s), w = s * k[4]; pos.push(k[0] + U.x * h + W.x * w, k[1] + U.y * h + W.y * w, k[2] + U.z * h + W.z * w); col.push(...color(t, c, s)); fu.push(fur(t, c, s)); const B = typeof bone === 'string' ? [[bone, 1]] : bone(t); for (let q = 0; q < 4; q++) { si.push(B[q] ? names.indexOf(B[q][0]) : 0); sw.push(B[q] ? B[q][1] : 0); } }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  const g = new THREE.BufferGeometry(); for (const [k, a, m] of [['position', pos, 3], ['color', col, 3], ['fur', fu, 1], ['skinWeight', sw, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, m)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Keep only the triangles whose corners all pass `keep`. */
function clip(geo, keep) {
  const p = geo.attributes.position, ok = Array.from({ length: p.count }, (_, i) => keep(p.getX(i), p.getY(i), p.getZ(i))), to = new Int32Array(p.count).fill(-1), from = [], idx = [], src = geo.index.array;
  for (let i = 0; i < src.length; i += 3) if (ok[src[i]] && ok[src[i + 1]] && ok[src[i + 2]]) for (let j = 0; j < 3; j++) { const v = src[i + j]; if (to[v] < 0) { to[v] = from.length; from.push(v); } idx.push(to[v]); }
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) { const a = geo.attributes[k], n = a.itemSize, arr = new a.array.constructor(from.length * n); from.forEach((v, i) => { for (let c = 0; c < n; c++) arr[i * n + c] = a.array[v * n + c]; }); g.setAttribute(k, new THREE.BufferAttribute(arr, n)); } g.setIndex(idx); return g;
}

/** The animal in two pieces, so that the head can have finer detail than the body. They overlap a little at the neck, under the fur. seam(x, y, z) is negative on the body side. */
function sculpt({ bones, body, neck, head, cell, fine, seam, extra = [], layers, weigh, ...o }) {
  const B = buildCreature({ prims: [...body, ...neck], bones, cell, ...o }).geo, H = buildCreature({ prims: [...neck, ...head], bones, cell: fine, ...o }).geo;
  const geo = mergeGeometries([clip(B, (x, y, z) => seam(x, y, z) < cell * 1.2), clip(H, (x, y, z) => seam(x, y, z) > -cell * 0.6), ...extra]); geo.computeBoundingSphere(); weigh?.(geo, Object.keys(bones)); return { geo, bones, shell: coat(geo, layers) };
}

/** Fur in layers like furShells, but short hair gets fewer of them and bare skin none. That saves about half the triangles. */
function coat(geo, layers) {
  const out = furShells(geo, layers), n = geo.attributes.position.count, f = geo.attributes.fur.array, sh = out.attributes.shell.array, src = geo.index.array, idx = [];
  const need = Array.from(f, (v) => (v < 0.03 ? 0 : clamp(Math.ceil(layers * (0.2 + v)), 1, layers)));
  for (let l = 0; l < layers; l++) { for (let i = 0; i < n; i++) sh[l * n + i] = Math.min(1, (l + 1) / Math.max(1, need[i])); for (let i = 0; i < src.length; i += 3) if (l < Math.max(need[src[i]], need[src[i + 1]], need[src[i + 2]])) idx.push(src[i] + l * n, src[i + 1] + l * n, src[i + 2] + l * n); }
  out.setIndex(idx); return out;
}

// ---------------------------------------------------------------- materials

const NOISE = `float hh(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f *= f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
/** Settings for a material lit by the level's sky. One set of materials is kept per sky. */
const sky = (env, o) => ({ ...o, ...(env && { envMap: env, envMapIntensity: 0.5 }) }), kept = (name, env, make) => once(name + (env?.uuid || ''), make);
/** Skin and fur share one paint function, so markings line up and stay crisp up close. It gets the resting position and how far out along the hair we are. */
const painted = (paint, sh) => `if (diffuseColor.r < 0.) diffuseColor.rgb = paint(vRest, ${sh}); { float rim = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb *= 1. + rim*rim*.35; }`;
const hide = (name, env, paint, o) => kept(name + 'Hide', env, () => patch(new THREE.MeshStandardMaterial(sky(env, { vertexColors: true, roughness: 0.8, ...o })), { key: name + 'Hide', vertHead: 'varying vec3 vRest;', vert: { begin_vertex: 'vRest = position;' }, fragHead: `varying vec3 vRest; ${NOISE} ${paint}`, frag: { color_fragment: painted(paint, '0.') } }));
/** Hair in layers, combed one way: strands are long along the comb and thin across it, each with its own shade and its own glint. */
const pelt = (name, env, paint, { length, density, comb = [0, -0.55, -0.67], stretch = 0.3, thin = 0.4 }) => kept(name + 'Fur', env, () => {
  const [, cy, cz] = comb, cl = Math.hypot(cy, cz), F = (v) => v.toFixed(4);
  return patch(new THREE.MeshStandardMaterial(sky(env, { vertexColors: true, roughness: 0.82 })), { key: name + 'Fur', vertHead: 'attribute float shell; attribute float fur; varying vec3 vRest; varying float vShell; varying float vFur;',
    vert: { begin_vertex: `vec3 lie = vec3(${comb.map(F).join(',')}); lie -= normal * dot(lie, normal); transformed += normalize(normal + lie*shell*1.5) * shell * fur * ${F(length)}; vRest = position; vShell = shell; vFur = fur;` },
    fragHead: `varying vec3 vRest; varying float vShell; varying float vFur; ${NOISE} ${paint}`,
    frag: { color_fragment: `vec3 fp = vec3(vRest.x, vRest.y*${F(cz / cl)} - vRest.z*${F(cy / cl)}, (vRest.y*${F(cy / cl)} + vRest.z*${F(cz / cl)})*${F(stretch)}) * ${F(density)} * (vFur < .4 ? 1.8 : 1.); fp += (vec3(vn(vRest*70.), vn(vRest*70.+9.), 0.) - .5) * (1.2 + vShell*1.6);
        vec3 fc = floor(fp), fd = fract(fp) - .5 - (vec3(hh(fc+3.), hh(fc+5.), hh(fc+9.))-.5)*.4; float fh = hh(fc);
        if (vShell > .3 + fh*.75 || length(fd) > .86 - vShell*${F(thin + 0.1)}) discard;
        ${painted(paint, 'vShell')} diffuseColor.rgb *= mix(.5, 1.12, smoothstep(0., .9, vShell)) * (.84 + fh*.32);`, normal_fragment_maps: 'normal = normalize(normal + (vec3(hh(fc+1.), hh(fc+2.), hh(fc+4.))-.5)*.5);' } });
});

/** Eyeballs with a real iris and pupil, and lids that close over them. at: where on the head; turn, tilt: which way they face; slant: how far the outer corner is lifted. */
class Eyes {
  constructor(name, env, bone, head, { at: [x, y, z], r, turn, tilt = 0, slant = 0, iris, rim, size, pupil, lid, open = 0.95, under = 0.75 }) {
    const ball = kept(name + 'Eye', env, () => patch(new THREE.MeshStandardMaterial(sky(env, { roughness: 0.06 })), { key: 'wildEye', uniforms: { uIris: { value: new THREE.Color(...iris) }, uRim: { value: new THREE.Color(...rim) }, uEye: { value: new V(...pupil, size) } }, vertHead: 'varying vec3 vEye;', vert: { begin_vertex: 'vEye = normalize(position);' }, fragHead: `varying vec3 vEye; uniform vec3 uIris; uniform vec3 uRim; uniform vec3 uEye; ${NOISE}`, frag: { color_fragment: `
      vec2 e = vEye.xy; float d = length(e), w = fwidth(d) + .012, ray = vn(vec3(normalize(e + 1e-5)*7., d*3.));
      vec3 c = mix(uIris, uRim, smoothstep(uEye.z*.45, uEye.z, d)) * (.72 + ray*.55); c = mix(c, vec3(.012), smoothstep(uEye.z - .12, uEye.z, d));
      c = mix(vec3(.008), c, smoothstep(1. - w*3., 1. + w*3., length(e / uEye.xy))); if (vEye.z < 0.) c = vec3(.012);
      diffuseColor.rgb = mix(vec3(1.4), c, smoothstep(.1, .1 + w, length(e - vec2(-.26, .36))));` } }));
    const skin = kept(name + 'Lid', env, () => new THREE.MeshStandardMaterial(sky(env, { vertexColors: true, roughness: 0.7 }))), g = once(name + 'EyeG', () => new THREE.SphereGeometry(r, 16, 12)), cap = once(name + 'LidG', () => { const c = new THREE.SphereGeometry(r * 1.09, 14, 7, 0, TAU, 0, 1.66), n = c.attributes.position.count; c.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => (Math.floor(i / 45) > 5 ? 0.014 : lid[i % 3])), 3)); return c; });
    this.open = open; this.under = under; this.lids = both((s) => { const e = new THREE.Mesh(g, ball), tip = new THREE.Group(), up = new THREE.Mesh(cap, skin), lo = new THREE.Mesh(cap, skin); e.position.set(s * x, y - head[1], z - head[2]); e.rotation.set(-tilt, s * turn, 0, 'YXZ'); tip.rotation.z = s * slant; tip.add(up, lo); e.add(tip); bone.add(e); return [[up, lo]]; }); this.set(1);
  }
  /** 1 is open and 0 shut, for the left and right eye. */
  set(l, r = l) { [l, r].forEach((k, i) => { const [up, lo] = this.lids[i]; up.rotation.x = -0.09 - lerp(-0.4, this.open, k); lo.rotation.x = Math.PI + 0.09 + lerp(0.36, this.under, k); }); }
}

// ---------------------------------------------------------------- moving

const v1 = new V(), q1 = new Q(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), I = new Q();
/** Turn a bone to face a given way as seen from the whole animal, whatever its parent (facing `p`) is doing. Leaves the result in `out`. */
const face = (bone, p, out, x, y, z = 0) => { out.setFromEuler(e1.set(x, y, z)); bone.quaternion.copy(q1.copy(p).invert()).multiply(out); return out; };

/** A leg of three bones. `sole` is where its foot rests on the ground; bend is 1 for a knee that points forwards and -1 for an elbow that points back. */
class Leg {
  constructor(rest, map, names, sole, bend) {
    const [a, b, c] = names.map((n) => rest[n].pos), up = rest[rest[names[0]].parent].pos, sub = (p, q) => p.map((v, i) => v - q[i]); this.b = names.map((n) => map[n]); this.b[0].rotation.order = 'ZXY'; this.hip = new V(...sub(a, up)); this.A = sub(b, a); this.B = sub(c, b); this.C = sub(sole, c); this.sole = sole; this.bend = bend;
    const ang = (v) => Math.atan2(v[2], -v[1]), len = (v) => Math.hypot(v[1], v[2]); this.a0 = ang(this.A); this.b0 = ang(this.B); this.la = len(this.A); this.lb = len(this.B); this.s0 = Math.atan2(this.A[0] + this.B[0], -this.A[1] - this.B[1]);
  }
  /** Put the foot at x, y, z, turned by `toe` (positive: sole to the back), and bend the joints to suit. inv undoes the parent's position, whose pitch is given too. */
  plant(inv, pitch, x, y, z, toe) {
    const { A, C, bend, la, lb, b } = this, c = Math.cos(toe), s = Math.sin(toe); v1.set(x - C[0], y - C[1] * c + C[2] * s, z - C[1] * s - C[2] * c).applyMatrix4(inv).sub(this.hip);
    const fall = Math.max(0.02, -v1.y), side = clamp(Math.atan2(v1.x, fall) - this.s0, -1.1, 1.1), dy = v1.y < -0.02 ? Math.hypot(v1.x, v1.y) : fall, full = Math.hypot(dy, v1.z), d = clamp(full, Math.abs(la - lb) * 1.05, (la + lb) * 0.998), to = Math.atan2(v1.z, dy), al = Math.acos(clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1)), a = to + bend * al;
    const t1 = this.a0 - a, t2 = this.b0 - Math.atan2(d * Math.sin(to) - la * Math.sin(a), d * Math.cos(to) - la * Math.cos(a)) - t1; b[0].rotation.set(t1, 0, side); b[1].rotation.x = t2; b[2].rotation.x = toe - pitch - t1 - t2;
  }
}

/** What foxes and ibex share: a spine, four legs that keep their feet on the ground, a head that looks about, and a tail. */
class Beast {
  constructor(name, model, env, paint, fur, spec) {
    const { mesh, bones, skeleton } = instantiate(model, hide(name, env, paint)), f = new THREE.SkinnedMesh(model.shell, pelt(name, env, paint, fur)); f.bind(skeleton, mesh.bindMatrix); f.receiveShadow = true; f.boundingSphere = mesh.boundingSphere; mesh.add(f);
    this.b = bones; this.mesh = mesh; this.group = new THREE.Group(); this.group.add(mesh); this.spec = spec; this.rest = model.bones; const L = (n, s, sole, bend) => new Leg(model.bones, bones, [n, n + '2', n + '3'], [s * sole[0], sole[1], sole[2]], bend);
    this.legs = [L('fl', 1, spec.front, -1), L('fr', -1, spec.front, -1), L('bl', 1, spec.hind, 1), L('br', -1, spec.hind, 1)]; this.tails = Object.keys(bones).filter((n) => /^t\d/.test(n)).map((n) => bones[n]);
    this.eyes = new Eyes(name, env, bones.head, model.bones.head.pos, spec.eyes); this.p = spec.poses.stand.slice(); this.t = Math.random() * 60; this.phase = Math.random(); this.v = 0; this.yaw = 0; this.steps = new Steps([[0, 3], [1, 2]], { secs: 0.2 * Math.sqrt(spec.size), far: 0.24, most: 0.62 }); this.aw = 1; this.chew = 0; this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 1 }; this.blink = 2; this.ear = [0, 1].map(() => ({ next: Math.random() * 4, a: 0 })); this.lastY = null; this.vy = 0; this.feet = [0, 0, 0, 0]; /* how far in front of its place each foot is, for stance.js */
    this.M = [0, 1].map(() => ({ m: new THREE.Matrix4(), inv: new THREE.Matrix4(), q: new Q(), pitch: 0 })); this.q = Array.from({ length: 12 }, () => new Q()); /* without weight: how much of it, and how hard it paddles */ this.light = 0; this.paddle = 0;
  }
  /** Ease every number of the pose towards the one asked for. */
  blend(dt, pose) { const T = this.spec.poses[pose] || this.spec.poses.stand, r = this.spec.rate[pose] || 6, k = 1 - Math.exp(-r * dt), p = this.p; for (let i = 0; i < p.length; i++) p[i] += (T[i] - p[i]) * k; return p; }
  /** Where the front (0) and back (1) halves of the body are now, for the legs and the tail. */
  frames() { const { body, waist, hips } = this.b, [F, H] = this.M; body.updateMatrix(); waist.updateMatrix(); hips.updateMatrix(); F.m.copy(body.matrix); F.q.copy(body.quaternion); H.m.multiplyMatrices(F.m, waist.matrix).multiply(hips.matrix); H.q.copy(F.q).multiply(waist.quaternion).multiply(hips.quaternion); for (const o of this.M) { o.inv.copy(o.m).invert(); const e = o.m.elements; o.pitch = Math.atan2(-e[9], Math.hypot(e[8], e[10])); } }
  /** Where a foot is at this moment of the stride: on the ground it goes back exactly as fast as the animal goes forward, so it does not slip. */
  stride(off, duty, travel, lift, curl, over) { const f = (this.phase + off) % 1, on = f < duty, q = on ? f / duty : (f - duty) / (1 - duty); return on ? [travel * (0.5 - q), 0, smooth(0.7, 1, q) * 0.45] : [travel * (smooth(0, 1, q) - 0.5) + over * Math.sin(q * Math.PI) * (q - 0.5) * 2.4, Math.sin(q * Math.PI) * lift, Math.sin(Math.min(1, q * 1.25) * Math.PI) * curl * (1 - q * 0.4) + (1 - smooth(0, 0.3, q)) * 0.45 - smooth(0.6, 0.85, q) * smooth(1, 0.85, q) * 0.3]; }
  /** Turn towards `look` as far as a neck goes, or find something else to gaze at. */
  gazeAt(dt, look, [yaw, up, down], rate = 5) {
    const G = this.gaze, h = this.rest.head.pos;
    if (look) { this.group.worldToLocal(v1.copy(look)); v1.y -= this.b.head.getWorldPosition(v2).y - this.group.position.y; v1.z -= h[2] * 0.8; G.tx = clamp(Math.atan2(v1.x, v1.z), -yaw, yaw); G.ty = clamp(-Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), -up, down); G.next = 1; } else if ((G.next -= dt) < 0) { G.next = 1.5 + Math.random() * 4.5; G.tx = (Math.random() - 0.5) * 1.3; G.ty = (Math.random() - 0.5) * 0.3; }
    G.x = damp(G.x, G.tx, rate, dt); G.y = damp(G.y, G.ty, rate, dt); return G;
  }
  /** Eyes blink now and then; `lid` is how far open they are meant to be. */
  wink(dt, lid) { this.blink -= dt; if (this.blink < -0.12) this.blink = 1.8 + Math.random() * 4; this.eyes.set(Math.min(lid, this.blink < 0 ? 0 : 1)); }
  /** Ears listen on their own: now and then one flicks round. */
  listen(dt) { return this.ear.map((e) => { if ((e.next -= dt) < -0.35) e.next = 1.5 + Math.random() * 5; e.a = damp(e.a, e.next < 0 ? 1 : 0, 22, dt); return e.a; }); }
  /** One tick. chew: the jaw works away on something. soles: how much higher or lower the ground is under each paw, see stance.js. */
  update(dt, { speed = 0, pose = 'stand', look = null, chew = false, soles = null } = {}) {
    dt = Math.min(dt, 0.05); this.soles = soles; const { b, q: n, spec: S, tails } = this, N = tails.length, u = S.size, w = Math.sqrt(u), t = (this.t += dt), P = this.blend(dt, pose), [y, z, pitch, waist, hips, neck, head, curl, , roll, , , heel, lid] = P;
    // Bigger animals take slower strides, so the sums are done at the speed of an animal with a fox's legs. On the spot the feet stay where they stand, and step over (steps.js)
    const yaw = this.group.rotation.y; this.yaw = yaw; const up = pose === 'stand' || pose === 'crouch'; this.v = damp(this.v, up ? speed : 0, 9, dt); this.steps.update(dt, yaw, up && this.v < 0.12 && !this.light ? 1 : 0); const v = this.v / w, go = smooth(0.04, 0.5, v), run = smooth(3, 4.6, v), trot = smooth(0.6, 1.3, v) * (1 - run), f = (v < 1 ? 1.1 + v * 0.7 : lerp(1.55 + v * 0.42, 2.1 + v * 0.17, run)) / w, duty = lerp(lerp(0.62, 0.44, trot), lerp(0.34, 0.2, smooth(4, 9, v)), run), travel = Math.min(this.v * duty / f, 0.44 * u);
    this.phase = (this.phase + dt * f * (go > 0.01 ? 1 : 0)) % 1; const ph = this.phase * TAU, G = this.group.position.y; this.vy = damp(this.vy, dt && this.lastY !== null ? clamp((G - this.lastY) / dt, -9, 9) : 0, 14, dt); this.lastY = G; this.light = damp(this.light, pose === 'float' || pose === 'ball' || pose === 'nap' ? 1 : 0, 2.5, dt); if (this.light < 1e-3) this.light = 0;
    // In a leap the body follows the arc: nose up on the way up, nose down on the way down
    const leap = S.leaps ? smooth(0.35, 0.9, heel) : 0, breath = Math.sin(t * lerp(2.4, 1.3, 1 - lid)), rock = Math.sin(ph - 0.6) * run, wave = Math.sin(ph + 0.6) * run, stiff = S.stiff;
    b.body.position.set(Math.sin(t * 0.7) * 0.003 * u * (1 - go), y + (run * Math.sin(ph + 2.2) * 0.022 - go * lerp(0.012, 0.035, run) + trot * Math.abs(Math.sin(ph)) * 0.012 + breath * 0.0014) * u, z); b.body.rotation.set(pitch - clamp(this.vy * 0.3, -0.75, 0.95) * leap + rock * 0.16 * stiff, 0, roll);
    b.waist.rotation.set(waist + wave * 0.2 * stiff, -0.85 * curl, 0); b.hips.rotation.set(hips + wave * 0.26 * stiff, -0.85 * curl, 0); b.waist.scale.setScalar(1 + breath * lerp(0.022, 0.008, lid)); this.frames();
    // Neck and head face where they want to, however the body moves
    const g = this.gazeAt(dt, pose === 'sleep' || pose === 'bow' ? null : look, S.reach), aw = (1 - curl) * (pose === 'bow' ? 0.15 : 1), calm = 1 - run * 0.5; this.aw = damp(this.aw, aw, 5, dt); const k = this.aw;
    face(b.neck, this.M[0].q, n[0], neck + (run * 0.5 + trot * 0.12) * stiff + g.y * 0.3 * k + go * (1 - run) * Math.sin(ph * 2) * 0.02, g.x * 0.42 * k * calm + curl * 1.15); face(b.head, n[0], n[1], head + g.y * k + run * 0.06, g.x * k * calm + curl * 2.05, Math.sin(t * 0.45) * S.tilt * k * (1 - go) + curl * 0.35);
    this.#legs(P, { go, run, trot, duty, travel, leap, u }); let q = this.M[1].q;
    for (let i = 0; i < N; i++) { const c = i / N, lift = P[16 + i] + ((0.55 - c * 0.25) * trot + (0.85 - c * 0.55) * run + Math.sin(ph - i * 0.7) * (run * 0.13 + trot * 0.05)) * S.trail + breath * 0.012 * curl, sway = S.sway(t, i, c) * k * (pose === 'sit' ? 0.25 * c : 1) + Math.sin(ph - i * 0.6) * trot * 0.08 + this.light * Math.sin(t * 0.6 - i * 0.55) * 0.3 * c; q = face(tails[i], q, n[2 + i], lift + this.light * Math.sin(t * 0.47 - i * 0.5 + 1) * 0.22 * c, P[16 + N + i] + sway); }
    this.wink(dt, lid * (1 - run * 0.1)); const [l, r] = this.listen(dt), back = run * 0.55 + curl * 0.35 - leap * 0.1; b.earl.rotation.set(-back, l * 0.55 - back * 0.3, -l * 0.2); b.earr.rotation.set(-back, -r * 0.55 + back * 0.3, r * 0.2);
    if (b.jaw) { this.chew = damp(this.chew, chew && Math.sin(t * 0.37) > -0.5 ? 1 : 0, 4, dt); b.jaw.rotation.set(this.chew * (0.05 + Math.sin(t * 8.4) * 0.05), this.chew * Math.cos(t * 8.4) * 0.1, 0); }
  }
  #legs(P, { go, run, trot, duty, travel, leap, u }) {
    // Walk: one foot after the other. Trot: opposite corners together. Gallop: front pair, then back pair
    const tuck = P[8], walk = [0.25, 0.75, 0, 0.5], diag = [0.5, 0, 0, 0.5], race = [0.12, 0, 0.62, 0.52], near = (a, c) => a + wrapAngle((c - a) * TAU) / TAU;
    this.legs.forEach((L, i) => {
      const hind = i > 1, M = this.M[hind ? 1 : 0], [x, , z] = L.sole, d = near(walk[i], diag[i]), off = lerp(lerp(walk[i], d, Math.min(1, trot + run)), near(d, race[i]), run) + 2, [dz, dy, toe] = this.stride(off, duty, travel, (lerp(0.05, hind ? 0.085 : 0.11, run) + trot * 0.025) * u, hind ? 0.7 : 1.35, run * 0.14 * u);
      let X = x * (1 - go * 0.25), Y = dy * go + P[15] + (this.soles ? this.soles[i] / this.group.scale.y : 0) + (hind ? Math.max(0, -P[12]) * (this.spec.heel || 0) : 0), Z = z + P[hind ? 11 : 10] + dz * go, T = toe * go + P[hind ? 12 : 14]; this.feet[i] = (Z - z) * this.group.scale.z;
      { const w = this.steps.off[i], up = this.steps.up[i]; if (w || up) { const c = Math.cos(w), s = Math.sin(w), x0 = X; X = x0 * c + Z * s; Z = Z * c - x0 * s; Y += up * 0.045 * u; T += up * 0.35; } }
      if (this.light > 0) { const k = this.light, l = i % 2, h = this.paddle * k, w = this.t * 6.8 + l * Math.PI + (hind ? 1.9 : 0); Y += ((Math.sin(this.t * (0.63 + i * 0.09) + i * 1.9) * 0.016) * k + Math.max(0, Math.sin(w)) * 0.055 * h) * u; Z += ((Math.sin(this.t * (0.5 + i * 0.08) + i * 2.6) * 0.024) * k + Math.cos(w) * 0.06 * h) * u; X += (l ? -1 : 1) * (0.008 + Math.sin(this.t * 0.44 + i * 2.2) * 0.01) * k * u; T += Math.sin(this.t * 0.7 + i * 1.3) * 0.2 * k - (0.2 + Math.cos(w) * 0.4) * h; }
      if (leap > 0.01) { v2.set(x, -0.33, hind ? -0.24 : 0.2).applyMatrix4(M.m); X = lerp(X, v2.x, leap); Y = lerp(Y, Math.max(0, v2.y), leap); Z = lerp(Z, v2.z, leap); T = lerp(T, hind ? 0.9 : 0.3, leap); }
      // Curled up, the legs shrink away inside the curl, where nobody can see them
      if (tuck > 0.01) { v2.set(x * 0.4, -0.055, hind ? -0.02 : 0.08).applyMatrix4(M.m); X = lerp(X, v2.x, tuck); Y = lerp(Y, this.light ? lerp(0.03, v2.y, this.light) : 0.03, tuck); Z = lerp(Z, v2.z, tuck); } L.b[0].scale.setScalar(1 - tuck * 0.88);
      L.plant(M.inv, M.pitch, X, Y, Z, T);
    });
  }
}
const v2 = new V();

// ---------------------------------------------------------------- fox

const BRUSH = 7;
const FOX_PAINT = `vec3 paint(vec3 p, float sh){
  float X = abs(p.x), n = vn(p*55.) - .5, n2 = vn(p*vec3(160.,160.,90.)) - .5, up = smoothstep(.36,.5,p.y);
  vec3 c = mix(vec3(.62,.215,.05), vec3(.5,.13,.022), up*smoothstep(.06,.0,X)); c *= .9 + .5*n;
  float m = n*.02 + n2*.012, w = 0.;
  if (p.z < -.255) { float a = -p.z; c = mix(c, vec3(.16,.06,.025), smoothstep(.1,.75, vn(p*vec3(120.,120.,30.)))*.55*smoothstep(.3,.45,a)); w = smoothstep(-.012,.012, a - .665 + m*2.); }
  else {
    // Throat and chest: everything below a line down the front of the neck
    float s = (p.z-.235)*.816 - (p.y-.5)*.578; w = smoothstep(-.006,.006, s - .022 - X*.35 + m) * smoothstep(.1,.13,p.z + m) * smoothstep(.27,.3,p.y+m) * (1. - smoothstep(.29,.3,p.z)*smoothstep(.54,.55,p.y));
    w = max(w, smoothstep(.006,-.006, p.y - mix(.31, .335, smoothstep(-.1,.0,p.z)) + m) * smoothstep(.05,.035, X - .03*smoothstep(-.12,-.04,p.z)) * smoothstep(.0,.035,p.y - mix(.27,.2,smoothstep(-.14,-.08,p.z)) + m));
    // Face: white cheeks and lips, a dark line from the eye to the nose
    if (p.z > .27 && p.y > .52) { float lip = .58 - max(0., p.z-.35)*.12 + smoothstep(.36,.31,p.z)*.012 - max(0., .3-p.z)*.5; w = max(w, smoothstep(.004,-.004, p.y - lip + m*.5)); w = max(w, smoothstep(.004,-.004, length(vec2((p.y-.57)*1.1, p.z-.312)) - .034 + m)*step(.03,X));
      float tear = smoothstep(.007,.002, abs(p.y - .594 + (p.z-.36)*.28)) * smoothstep(.355,.37,p.z)*smoothstep(.425,.4,p.z)*smoothstep(.008,.014,X); c = mix(c, vec3(.05,.025,.018), tear*.75); }
  }
  c = mix(c, vec3(.86,.83,.78)*(.92+.3*n), w);
  // Black stockings
  float leg = p.z > 0. ? .245 : .175 + smoothstep(-.2,-.28,p.z)*.03; c = mix(c, vec3(.022,.018,.018), smoothstep(.02,-.02, p.y - leg + m*2.));
  return mix(c, vec3(.012,.01,.011), smoothstep(.0138,.0125,length(p - vec3(0.,.578,.449)))); }`;

const foxGeo = () => once('fox', () => {
  const bones = { body: { pos: [0, 0.4, 0.08] }, waist: { parent: 'body', pos: [0, 0.41, -0.02] }, hips: { parent: 'waist', pos: [0, 0.415, -0.12] }, neck: { parent: 'body', pos: [0, 0.44, 0.185] }, head: { parent: 'neck', pos: [0, 0.57, 0.285] }, earl: { parent: 'head', pos: [0.038, 0.64, 0.295] }, earr: { parent: 'head', pos: [-0.038, 0.64, 0.295] } };
  both((s, k) => { bones['f' + k] = { parent: 'body', pos: [s * 0.052, 0.385, 0.165] }; bones['f' + k + '2'] = { parent: 'f' + k, pos: [s * 0.054, 0.23, 0.135] }; bones['f' + k + '3'] = { parent: 'f' + k + '2', pos: [s * 0.053, 0.075, 0.155] }; bones['b' + k] = { parent: 'hips', pos: [s * 0.05, 0.39, -0.195] }; bones['b' + k + '2'] = { parent: 'b' + k, pos: [s * 0.056, 0.245, -0.155] }; bones['b' + k + '3'] = { parent: 'b' + k + '2', pos: [s * 0.055, 0.125, -0.26] }; });
  const tp = (i) => [0, 0.415, -0.265 - i * 0.072]; for (let i = 0; i < BRUSH; i++) bones['t' + i] = { parent: i ? 't' + (i - 1) : 'hips', pos: tp(i) };
  const R = [0.022, 0.03, 0.04, 0.046, 0.046, 0.04, 0.028, 0.01];
  const neck = [{ a: [0, 0.435, 0.18], b: [0, 0.555, 0.272], r: 0.07, r2: 0.052, bone: 'neck', sq: [0.92, 1, 1] }];
  const body = [
    { a: [0, 0.395, 0.15], b: [0, 0.402, 0.04], r: 0.09, r2: 0.082, bone: 'body', sq: [0.78, 1.06, 1] }, { a: [0, 0.37, 0.195], r: 0.068, bone: 'body', sq: [0.85, 1, 1] }, { a: [0, 0.408, 0.02], b: [0, 0.415, -0.09], r: 0.08, r2: 0.075, bone: 'waist', sq: [0.78, 1, 1] }, { a: [0, 0.415, -0.1], b: [0, 0.405, -0.205], r: 0.08, r2: 0.074, bone: 'hips', sq: [0.84, 1, 1] },
    ...both((s, k) => [
      { a: [s * 0.048, 0.385, 0.165], b: [s * 0.054, 0.23, 0.135], r: 0.044, r2: 0.023, bone: 'f' + k, sq: [0.8, 1, 1], k: 0.04 }, { a: [s * 0.054, 0.23, 0.135], b: [s * 0.053, 0.075, 0.155], r: 0.022, r2: 0.0155, bone: 'f' + k + '2', k: 0.012 }, { a: [s * 0.053, 0.075, 0.155], b: [s * 0.053, 0.028, 0.162], r: 0.0155, r2: 0.017, bone: 'f' + k + '3', k: 0.01 }, { a: [s * 0.053, 0.019, 0.163], b: [s * 0.054, 0.016, 0.192], r: 0.0195, r2: 0.0155, bone: 'f' + k + '3', k: 0.01 },
      { a: [s * 0.05, 0.385, -0.19], b: [s * 0.056, 0.25, -0.155], r: 0.068, r2: 0.034, bone: 'b' + k, sq: [0.7, 1, 1], k: 0.04 }, { a: [s * 0.056, 0.245, -0.155], b: [s * 0.055, 0.13, -0.255], r: 0.03, r2: 0.0165, bone: 'b' + k + '2', k: 0.014 }, { a: [s * 0.055, 0.125, -0.26], b: [s * 0.054, 0.028, -0.238], r: 0.0165, r2: 0.016, bone: 'b' + k + '3', k: 0.01 }, { a: [s * 0.054, 0.019, -0.236], b: [s * 0.055, 0.016, -0.205], r: 0.0185, r2: 0.0155, bone: 'b' + k + '3', k: 0.01 }]),
    ...Array.from({ length: BRUSH }, (_, i) => ({ a: tp(i), b: tp(i + 1), r: R[i], r2: R[i + 1], bone: 't' + i, k: 0.02 }))];
  const head = [{ a: [0, 0.6, 0.305], r: 0.056, bone: 'head', sq: [1.14, 0.92, 1.05] }, ...both((s) => ({ a: [s * 0.038, 0.578, 0.3], r: 0.034, bone: 'head', k: 0.03 })), { a: [0, 0.593, 0.34], b: [0, 0.573, 0.432], r: 0.034, r2: 0.0145, bone: 'head', k: 0.028 }, { a: [0, 0.566, 0.34], b: [0, 0.557, 0.418], r: 0.02, r2: 0.0095, bone: 'head', k: 0.014 }, { a: [0, 0.576, 0.4435], r: 0.0095, bone: 'head', k: 0.005 }];
  // Big ears: black behind, pale and fluffy inside
  const ears = both((s, k) => tube(bones, [[s * 0.038, 0.622, 0.292, 0.013, 0.036], [s * 0.046, 0.648, 0.292, 0.01, 0.04], [s * 0.054, 0.679, 0.29, 0.0075, 0.033], [s * 0.061, 0.707, 0.288, 0.0055, 0.0205], [s * 0.066, 0.728, 0.287, 0.0035, 0.008], [s * 0.068, 0.736, 0.287, 0, 0]], 10, 12, { wide: [0.88, 0, -0.47 * s], bone: 'ear' + k, cup: 0.5, color: (t, c, q) => (c < 0.15 ? (t < 0.16 ? [0.42, 0.12, 0.025] : [0.022, 0.018, 0.018]) : Math.abs(q) > 0.8 ? [0.5, 0.2, 0.07] : [0.62, 0.52, 0.44]), fur: (t, c, q) => (c < 0.15 ? 0.16 : 0.42 * (1 - t)) }));
  return sculpt({ bones, body, neck, head, extra: ears, cell: 0.0205, fine: 0.01, layers: 6, k: 0.045, skinSoft: 0.016, seam: (x, y, z) => (z - 0.235) * 0.65 + (y - 0.505) * 0.76, color: (x, y, z) => {
    const lx = Math.abs(x);
    const f = z < -0.25 && y > 0.3 ? lerp(0.9, 1.75, smooth(-0.27, -0.42, z)) : y < 0.2 ? 0.2 : z > 0.27 && y > 0.52 ? (z > 0.34 ? lerp(0.24, 0.07, smooth(0.34, 0.39, z)) : lx > 0.035 && y < 0.6 ? 0.8 : 0.36) : z > 0.1 && y > 0.3 ? 1.1 : lerp(0.3, 0.9, smooth(0.2, 0.34, y));
    return [...PAINT, f * (Math.hypot(lx - 0.031, y - 0.606, z - 0.352) < 0.017 ? 0.15 : 1)];
  } });
});

// Numbers of a pose:   y      z     pitch waist hips  neck  head curl tuck roll  front  hind  heel  lids toe  up | the brush: how far each piece is lifted, then turned
const flat = (n, a) => (Array.isArray(a) ? a : Array(n).fill(a)), brush = (lift, turn) => [...flat(BRUSH, lift), ...flat(BRUSH, turn)];
const FOX = {
  stand: [0.4, 0.08, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, ...brush([-0.75, -0.95, -0.95, -0.8, -0.55, -0.3, -0.1], 0)],
  sit: [0.322, 0.03, -1.05, -0.1, 0, 0.02, 0, 0, 0, 0, -0.07, 0.25, -1.35, 1, 0, 0, ...brush([0.2, 0.08, 0, 0, 0, 0, 0], [-1.1, -1.8, -2.6, -3.15, -3.5, -4.0, -4.5])],
  sleep: [0.092, 0.02, 0, -0.02, -0.1, 0.92, 0.55, 1, 1, 0.12, 0, 0, 0, 0, 0, 0, ...brush([-0.45, -0.3, -0.08, 0, 0.08, 0.1, 0.05], [-2.0, -2.4, -2.8, -3.2, -3.7, -4.2, -4.7])],
  pounce: [0.4, 0.08, 0, 0.18, 0.12, 0.45, 0.55, 0, 0, 0, 0.12, -0.12, 0.9, 1, 0, 0, ...brush([0.1, 0.2, 0.25, 0.25, 0.2, 0.1, 0], 0)],
  play: [0.275, 0.07, 0.4, 0.05, 0.02, -0.34, -0.05, 0, 0, 0, 0.075, 0, 0, 1, 0, 0, ...brush([0.7, 0.4, 0.2, 0.1, 0, -0.1, -0.2], 0)],
  crouch: [0.255, 0.08, 0.04, 0.08, 0.06, 0.6, 0.1, 0, 0, 0, 0.02, 0.03, 0, 1, 0, 0, ...brush([-0.55, -0.35, -0.15, 0, 0.1, 0.1, 0.05], 0)],
  // Without weight, in the air bubble (levels/space/company.js): the back loose, the legs hanging half bent
  float: [0.4, 0.08, -0.2, -0.3, 0.22, 0.05, 0, 0, 0, 0, 0.03, 0.05, 0.3, 1, 0.8, 0.1, ...brush([-0.1, 0, 0.08, 0.12, 0.12, 0.1, 0.05], 0)],
  ball: [0.4, 0.05, 0.05, -0.05, -0.1, 0.5, 0.1, 0.88, 1, 0.1, 0, 0, 0, 1, 0, 0, ...brush([-0.2, -0.1, 0, 0, 0.05, 0.05, 0], [-1.7, -2.1, -2.5, -2.9, -3.4, -3.9, -4.4])],
  nap: [0.4, 0.05, 0, -0.02, -0.1, 0.85, 0.45, 1, 1, 0.06, 0, 0, 0, 0, 0, 0, ...brush([-0.3, -0.2, -0.05, 0, 0.05, 0.08, 0.05], [-1.9, -2.3, -2.7, -3.1, -3.6, -4.1, -4.6])],
};

/** Red fox. */
export class Fox extends Beast {
  constructor({ env = null } = {}) {
    super('fox', foxGeo(), env, FOX_PAINT, { length: 0.034, density: 230 }, { poses: FOX, rate: { stand: 7, sit: 6, sleep: 3.5, pounce: 12, play: 11, crouch: 8, float: 3, ball: 9, nap: 2 }, front: [0.053, 0, 0.17], hind: [0.054, 0, -0.228], size: 1, stiff: 1, tilt: 0.07, trail: 1, leaps: true, heel: 0.0155, reach: [1.35, 0.7, 0.75], sway: (t, i) => Math.sin(t * 1.3 - i * 0.55) * 0.07, eyes: { at: [0.0297, 0.607, 0.3505], r: 0.0132, turn: 0.7, tilt: 0.1, slant: 0.24, iris: [0.8, 0.3, 0.02], rim: [0.34, 0.09, 0.005], size: 0.8, pupil: [0.17, 0.52], lid: [0.4, 0.13, 0.03], open: 0.72, under: 0.55 } });
  }
}

// ---------------------------------------------------------------- ibex

const IBEX_PAINT = `vec3 paint(vec3 p, float sh){
  float X = abs(p.x), n = vn(p*26.) - .5, n2 = vn(vec3(p.x*110., p.y*60., p.z*110.)) - .5, m = n*.05 + n2*.025;
  vec3 dark = vec3(.042,.029,.023), c = mix(vec3(.13,.085,.055), vec3(.33,.255,.185), smoothstep(.55,.88,p.y + m)*.75); c = mix(c, vec3(.1,.066,.045), smoothstep(.34,.44,p.z + m)*smoothstep(1.,.8,p.y)*.7); c *= 1. + n*.6;
  c = mix(c, vec3(.07,.046,.032), smoothstep(.035,.012,X + abs(m))*smoothstep(.8,.86,p.y)*smoothstep(.45,.3,p.z)*.8);
  // A dark line along the flank with the pale belly under it, and dark legs with a lighter stripe down the back
  if (p.z < .5) { float low = p.y - (.56 - .05*smoothstep(-.1,.35,p.z)); c = mix(c, dark, smoothstep(.07,.0,abs(low - .02) + m*.6)*.75); c = mix(c, vec3(.6,.52,.42)*(1.+n*.3), smoothstep(.01,-.03,low + m)*smoothstep(.15,.1,X)*smoothstep(-.45,-.38,p.z)*smoothstep(.36,.3,p.z)*smoothstep(.42,.46,p.y)); float leg = smoothstep(.5,.4,p.y + m); c = mix(c, dark*(1.+n*.4), leg*(1.-.0*sh)); }
  c = mix(c, vec3(.55,.48,.4), smoothstep(-.5,-.53,p.z + m*.5)*smoothstep(.09,.06,X)*smoothstep(.56,.62,p.y)*smoothstep(.8,.76,p.y));
  // Face: dark down the nose, pale round the lips and the eyes
  if (p.y > .84 && p.z > .56) { c = mix(c, vec3(.075,.05,.036), smoothstep(.04,.015,X + m*.3)*smoothstep(.64,.7,p.z)); c = mix(c, vec3(.42,.34,.27), smoothstep(.055,.025,length(vec3(X*.5,p.y-.905,p.z-.83)) + m*.3)*.8); c = mix(c, vec3(.4,.31,.23), smoothstep(.04,.025,length(p.yz - vec2(1.045,.672)))*.6);
    c = mix(c, vec3(.015), smoothstep(.0125,.007,length(vec2((X-.019)*.8, p.y-.952 + (X-.019)*.5)))*step(.8,p.z)); c = mix(c, vec3(.03,.02,.016), smoothstep(.005,.001,abs(p.y - .921 + (p.z-.8)*.22))*smoothstep(.7,.76,p.z)*.8); }
  return c; }`;

const ibexGeo = () => once('ibex', () => {
  const bones = { body: { pos: [0, 0.7, 0.2] }, waist: { parent: 'body', pos: [0, 0.71, -0.02] }, hips: { parent: 'waist', pos: [0, 0.71, -0.24] }, neck: { parent: 'body', pos: [0, 0.78, 0.38] }, head: { parent: 'neck', pos: [0, 1.0, 0.585] }, jaw: { parent: 'head', pos: [0, 0.985, 0.635] }, earl: { parent: 'head', pos: [0.075, 1.055, 0.56] }, earr: { parent: 'head', pos: [-0.075, 1.055, 0.56] } };
  both((s, k) => { bones['f' + k] = { parent: 'body', pos: [s * 0.1, 0.6, 0.32] }; bones['f' + k + '2'] = { parent: 'f' + k, pos: [s * 0.105, 0.41, 0.27] }; bones['f' + k + '3'] = { parent: 'f' + k + '2', pos: [s * 0.1, 0.215, 0.305] }; bones['b' + k] = { parent: 'hips', pos: [s * 0.095, 0.62, -0.36] }; bones['b' + k + '2'] = { parent: 'b' + k, pos: [s * 0.112, 0.42, -0.28] }; bones['b' + k + '3'] = { parent: 'b' + k + '2', pos: [s * 0.1, 0.25, -0.445] }; });
  const tp = (i) => [0, 0.775, -0.52 - i * 0.055]; for (let i = 0; i < 2; i++) bones['t' + i] = { parent: i ? 't0' : 'hips', pos: tp(i) };
  const neck = [{ a: [0, 0.76, 0.36], b: [0, 0.985, 0.56], r: 0.165, r2: 0.102, bone: 'neck', sq: [0.82, 1, 1] }];
  const body = [
    { a: [0, 0.675, 0.3], b: [0, 0.685, 0.1], r: 0.195, r2: 0.195, bone: 'body', sq: [0.86, 1.08, 1] }, { a: [0, 0.6, 0.4], r: 0.135, bone: 'body', sq: [0.85, 1, 1] }, { a: [0, 0.82, 0.24], b: [0, 0.81, 0.1], r: 0.085, bone: 'body', sq: [0.8, 1, 1] }, { a: [0, 0.675, 0.04], b: [0, 0.685, -0.18], r: 0.205, r2: 0.195, bone: 'waist', sq: [0.95, 1.02, 1] }, { a: [0, 0.71, -0.2], b: [0, 0.71, -0.4], r: 0.17, r2: 0.145, bone: 'hips', sq: [0.88, 1.05, 1] },
    ...both((s, k) => [
      { a: [s * 0.095, 0.61, 0.32], b: [s * 0.105, 0.42, 0.275], r: 0.09, r2: 0.052, bone: 'f' + k, sq: [0.75, 1, 1], k: 0.08 }, { a: [s * 0.105, 0.41, 0.27], b: [s * 0.1, 0.225, 0.305], r: 0.047, r2: 0.034, bone: 'f' + k + '2', k: 0.025 }, { a: [s * 0.1, 0.215, 0.305], b: [s * 0.1, 0.07, 0.315], r: 0.033, r2: 0.028, bone: 'f' + k + '3', k: 0.02 },
      { a: [s * 0.09, 0.62, -0.35], b: [s * 0.112, 0.43, -0.285], r: 0.135, r2: 0.07, bone: 'b' + k, sq: [0.66, 1, 1], k: 0.08 }, { a: [s * 0.112, 0.42, -0.28], b: [s * 0.1, 0.255, -0.44], r: 0.062, r2: 0.036, bone: 'b' + k + '2', k: 0.03 }, { a: [s * 0.1, 0.25, -0.445], b: [s * 0.1, 0.07, -0.41], r: 0.035, r2: 0.029, bone: 'b' + k + '3', k: 0.02 }]),
    { a: tp(0), b: tp(1), r: 0.034, r2: 0.03, bone: 't0', k: 0.03 }, { a: tp(1), b: tp(2.2), r: 0.03, r2: 0.012, bone: 't1', k: 0.02 }];
  const head = [{ a: [0, 1.04, 0.6], r: 0.086, bone: 'head', sq: [0.92, 1, 1.05] }, { a: [0, 1.02, 0.65], b: [0, 0.95, 0.79], r: 0.076, r2: 0.052, bone: 'head', sq: [0.88, 1, 1], k: 0.05 }, { a: [0, 0.965, 0.645], b: [0, 0.902, 0.775], r: 0.054, r2: 0.036, bone: 'jaw', k: 0.035 }, { a: [0, 0.938, 0.806], r: 0.046, bone: 'head', sq: [0.95, 0.9, 0.9], k: 0.03 }];
  // Horns: a long sweep back with a knob on the front for every year or two
  const KNOBS = 13, grow = (t) => (t * 1.08) ** 0.86 * KNOBS, knob = (t) => { const g = grow(t) % 1; return t < 0.9 ? Math.exp(-(((g - 0.5) / 0.2) ** 2)) * smooth(0.95, 0.7, t) : 0; }, HR = 0.36, arc = Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = 0.12 + t * 2.22; return [0.036 + 0.17 * t ** 1.35, 1.085 + HR * (Math.sin(a) - Math.sin(0.12)), 0.6 - HR * (Math.cos(0.12) - Math.cos(a)), lerp(0.052, 0.007, t ** 1.1), lerp(0.036, 0.006, t ** 1.2)]; }); arc.push(arc[8].map((v, i) => (i < 3 ? v + (v - arc[7][i]) * 0.06 : 0)));
  const horns = both((s) => tube(bones, arc.map(([x, ...r]) => [x * s, ...r]), 78, 9, { bone: 'head', swell: (t, c) => 1 + (c > 0.1 ? knob(t) * 0.5 * smooth(0.1, 0.6, c) - 0.14 : 0), color: (t, c) => { const k = lerp(0.72, 1.15, knob(t)) * (0.94 + 0.12 * Math.sin(t * 170)); return [0.2 * k, 0.15 * k, 0.105 * k].map((v) => lerp(v, 0.05, smooth(0.75, 1, t) * 0.7)); } }));
  const ears = both((s, k) => tube(bones, [[s * 0.07, 1.058, 0.56, 0.018, 0.02], [s * 0.105, 1.068, 0.55, 0.012, 0.032], [s * 0.145, 1.074, 0.535, 0.008, 0.032], [s * 0.18, 1.072, 0.52, 0.005, 0.018], [s * 0.198, 1.068, 0.512, 0, 0]], 9, 10, { wide: [0, s, 0.15 * s], bone: 'ear' + k, cup: 0.35, color: (t, c) => (c > 0.2 ? [0.4, 0.31, 0.24] : [0.17, 0.115, 0.08]), fur: () => 0.2 }));
  const beard = tube(bones, [[0, 0.92, 0.75, 0.04, 0.026], [0, 0.875, 0.755, 0.036, 0.028], [0, 0.835, 0.755, 0.026, 0.02], [0, 0.8, 0.75, 0.013, 0.01], [0, 0.78, 0.745, 0, 0]], 9, 8, { bone: 'jaw', color: () => [0.055, 0.036, 0.026], fur: () => 0.75 });
  // Two toes to each hoof
  const hooves = both((s, k) => [['f' + k + '3', 0.1, 0.318], ['b' + k + '3', 0.1, -0.407]].flatMap(([bone, x, z]) => [-1, 1].map((e) => tube(bones, [[s * x + e * 0.012, 0.085, z, 0.024, 0.014], [s * x + e * 0.0165, 0.055, z + 0.004, 0.034, 0.018], [s * x + e * 0.018, 0.02, z + 0.01, 0.042, 0.0185], [s * x + e * 0.018, 0, z + 0.013, 0.045, 0.0185], [s * x + e * 0.018, -0.001, z + 0.013, 0, 0]], 9, 8, { bone, color: () => [0.03, 0.026, 0.024] }))));
  return sculpt({ bones, body, neck, head, extra: [...horns, ...ears, beard, ...hooves], cell: 0.0385, fine: 0.0195, layers: 6, k: 0.09, skinSoft: 0.03, seam: (x, y, z) => (z - 0.48) * 0.66 + (y - 0.89) * 0.75, color: (x, y, z) => {
    const lx = Math.abs(x), f = y < 0.45 ? lerp(0.15, 0.7, smooth(0.25, 0.45, y)) : z > 0.56 && y > 0.86 ? lerp(0.5, 0.1, smooth(0.62, 0.74, z)) : z > 0.3 && y > 0.7 ? 1.25 : 0.95;
    return [...PAINT, f * (Math.hypot(lx - 0.066, y - 1.045, z - 0.672) < 0.03 ? 0.15 : 1)];
  } });
});

const IBEX = {
  stand: [0.7, 0.2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1.0, -1.25, 0, 0],
  lie: [0.232, 0.2, 0.0, -0.08, -0.12, -0.1, 0.05, 0, 0, 0.05, -0.04, 0.34, -1.4, 0.7, 1.5, 0.05, -0.9, -1.1, 0, 0],
  bow: [0.64, 0.16, 0.2, -0.05, -0.08, 0.95, 0.85, 0, 0, 0, 0.1, 0, 0, 0.8, 0, 0, -0.9, -1.0, 0, 0],
};

/** Alpine ibex, a big old male with a great deal of horn. */
export class Ibex extends Beast {
  constructor({ env = null } = {}) {
    super('ibex', ibexGeo(), env, IBEX_PAINT, { length: 0.042, density: 135 }, { poses: IBEX, rate: { stand: 4.5, lie: 2.6, bow: 3 }, front: [0.1, 0, 0.325], hind: [0.1, 0, -0.4], size: 1.62, stiff: 0.6, tilt: 0.04, trail: 0.3, reach: [1.2, 0.5, 0.7], sway: (t, i) => Math.max(0, Math.sin(t * 0.9)) * Math.sin(t * 11 - i) * 0.35, eyes: { at: [0.0655, 1.048, 0.668], r: 0.0205, turn: 1.12, tilt: 0.05, slant: 0.15, iris: [0.62, 0.3, 0.06], rim: [0.3, 0.13, 0.03], size: 0.8, pupil: [0.52, 0.2], lid: [0.1, 0.068, 0.046], open: 0.62, under: 0.6 } });
  }
  update(dt, o = {}) { super.update(dt, { chew: true, ...o }); }
}

// ---------------------------------------------------------------- owl

const OWL_PAINT = `vec3 paint(vec3 p, float sh){
  float X = abs(p.x), y = p.y, a = atan(X + 1e-5, p.z), n = vn(p*45.) - .5, n2 = vn(p*vec3(190.,70.,190.)) - .5;
  vec3 ink = vec3(.04,.026,.017), buff = vec3(.6,.37,.16), front = mix(vec3(.66,.5,.31), buff, smoothstep(.12,.3,y)), back = mix(vec3(.2,.12,.06), buff*.8, smoothstep(.1,.35,n + n2*.8)), c = mix(front, back, smoothstep(1.15,1.6,a + n*.5));
  if (y < .385) {
    // Fine bars all over, and bold dark drops down the breast
    c *= 1. - .28*smoothstep(.2,.7,sin(y*520. + n*7.))*smoothstep(.02,.06,y); float w = a*sign(p.x)*7.5, col = floor(w), h = hh(vec3(col,3.,7.)), row = y/.052 + h, f = fract(row), k = hh(vec3(col,floor(row),1.));
    float drop = abs(fract(w)-.5 + (k-.5)*.3) - mix(.05,.33,smoothstep(1.,.15,f))*smoothstep(.02,.2,f)*(.55 + k*.6); c = mix(c, ink, smoothstep(.05,-.05,drop + n2*.12)*smoothstep(.07,.16,y)*(1.-smoothstep(1.3,1.7,a))*.92);
    c = mix(c, vec3(.92,.89,.82), smoothstep(.034,.024,length(vec2(y-.336, X*.42)) + n2*.006)*step(0.,p.z)); c = mix(c, vec3(.68,.54,.36)*(1.+n2*.5), smoothstep(.1,.06,y));
    // Wings: brown feathers laid like roof tiles, each with a pale edge and a dark middle
    float wing = smoothstep(1.02,1.1,a + n*.12)*smoothstep(2.75,2.6,a)*smoothstep(.1,.115,y)*smoothstep(.335,.315,y + n*.01); if (wing > 0.) { float R = y*30., k = floor(R), c0 = a*4.4*sign(p.x), fx = fract(c0 + .5*mod(k,2.)) - .5, under = 0.; if (R - k < 2.*fx*fx) { under = smoothstep(.35,.0,2.*fx*fx - R + k); k -= 1.; fx = fract(c0 + .5*mod(k,2.)) - .5; }
      float t = R - k - 2.*fx*fx, h = hh(vec3(k, floor(c0 + .5*mod(k,2.)), 5.)); vec3 q = mix(vec3(.17,.1,.052), vec3(.3,.185,.09), h); q = mix(q, buff*.95, smoothstep(.2,.05,sin(t*9. + h*3.))*.45); q = mix(q, ink, smoothstep(.13,.05,abs(fx) + t*.05)*.75); q = mix(q, vec3(.56,.39,.21), smoothstep(.24,.04,t + n2*.35 + n*.2)*.85); c = mix(c, q*(1. - under*.55), wing); }
  } else {
    c = mix(c, ink, smoothstep(.12,.3,vn(vec3(p.x*110.,y*30.,p.z*60.)) - .42)*.85); vec2 e = vec2(X-.041, (y-.434)*.95); float d = length(e), ang = atan(e.y, e.x), hair = vn(vec3(ang*9., d*60., 2.)) - .5, face = smoothstep(.004,-.004,d - .062)*smoothstep(.02,.04,p.z);
    // The face: a disc of fine rays round each eye with a dark rim, and pale brows that meet at the beak
    vec3 disc = mix(vec3(.62,.46,.29), vec3(.34,.23,.13), smoothstep(.03,.06,d)) * (1. + hair*.9) * (1. - .2*smoothstep(.3,.9,sin(d*560.))); disc = mix(disc, ink, smoothstep(.036,.029,d)*.9); c = mix(c, disc, face); c = mix(c, ink, smoothstep(.0055,.002,abs(d-.063) + hair*.002)*smoothstep(.015,.035,p.z)*smoothstep(.005,.02,e.x + .02));
    float brow = abs((y-.44) - (X-.004)*1.05) - .0085; c = mix(c, vec3(.88,.82,.72)*(1.+hair*.3), smoothstep(.003,-.003,brow + n2*.004)*smoothstep(.055,.045,X)*step(.43,y)*step(.03,p.z)); c = mix(c, vec3(.86,.8,.7), smoothstep(.017,.012,X + n2*.004)*smoothstep(.44,.43,y)*smoothstep(.385,.392,y)*step(.05,p.z));
  }
  return c; }`;

const PERCH = 0.045;
const owlGeo = () => once('owl', () => {
  const bones = { root: { pos: [0, 0, 0] }, body: { parent: 'root', pos: [0, 0.09, 0] }, throat: { parent: 'body', pos: [0, 0.335, 0.07] }, n1: { parent: 'body', pos: [0, 0.335, 0.004] }, n2: { parent: 'n1', pos: [0, 0.36, 0.004] }, head: { parent: 'n2', pos: [0, 0.385, 0.004] }, earl: { parent: 'head', pos: [0.052, 0.5, 0.02] }, earr: { parent: 'head', pos: [-0.052, 0.5, 0.02] }, tail: { parent: 'body', pos: [0, 0.11, -0.08] } };
  const body = [{ a: [0, 0.165, 0.004], b: [0, 0.265, 0.004], r: 0.115, r2: 0.115, bone: 'body', sq: [1.07, 1, 1] }, { a: [0, 0.195, 0.016], r: 0.118, bone: 'body', sq: [1.12, 1, 1] }, { a: [0, 0.09, 0.004], r: 0.084, bone: 'body', sq: [1.05, 1, 1] }, ...both((s) => ({ a: [s * 0.096, 0.285, -0.012], b: [s * 0.078, 0.15, -0.062], r: 0.054, r2: 0.034, bone: 'body', sq: [0.55, 1, 1.3], k: 0.025 })), { a: [0, 0.12, -0.06], b: [0, 0.06, -0.095], r: 0.05, r2: 0.028, bone: 'body', sq: [1.2, 1, 0.8] }, ...both((s) => ({ a: [s * 0.048, 0.085, 0.032], b: [s * 0.046, 0.024, 0.012], r: 0.042, r2: 0.025, bone: 'body', k: 0.03 }))];
  const neck = [{ a: [0, 0.335, 0.004], r: 0.1, bone: 'n1', sq: [1.04, 1, 0.98] }, { a: [0, 0.43, 0.004], r: 0.098, bone: 'head', sq: [1.12, 0.92, 1] }], head = [{ a: [0, 0.42, 0.045], r: 0.062, bone: 'head', sq: [1.45, 0.95, 0.9] }];
  // Shallow dishes round the eyes and a ridge between them
  const displace = (x, y, z) => { if (y < 0.36 || z < 0.03) return 0; const d = Math.hypot(Math.abs(x) - 0.041, y - 0.434); return (0.012 * Math.exp(-((d / 0.034) ** 2)) - 0.005 * Math.exp(-(((d - 0.06) / 0.012) ** 2)) - 0.007 * Math.exp(-((x / 0.013) ** 2) - ((y - 0.43) / 0.045) ** 2)) * smooth(0.03, 0.06, z); };
  const plume = (bone, from, to, w, wide, tint) => { const [a, b] = [new V(...from), new V(...to)], at = (t, h, q) => [...a.clone().lerp(b, t).toArray(), h, q * w]; return tube(bones, [at(0, 0.0026, 0.6), at(0.3, 0.0026, 0.95), at(0.7, 0.002, 1), at(0.92, 0.0016, 0.62), at(1, 0, 0)], 8, 4, { wide, bone, color: (t, c, s) => { const bar = Math.sin(t * tint[1] + tint[2]) > 0.1 ? 0.34 : 1, edge = Math.abs(s) > 0.5 ? 1.25 : 0.8; return [0.36, 0.215, 0.105].map((v, i) => v * bar * edge * tint[0] * (i ? 1 : 1.05)); } }); };
  // The long wing feathers cross over the root of the tail
  const wings = both((s) => Array.from({ length: 7 }, (_, i) => { const q = i / 6, a = lerp(1.15, 2.6, q), b = lerp(1.75, 2.75, q), R = 0.123 + (i % 2) * 0.0025; return plume('body', [s * Math.sin(a) * R * 1.04, 0.2, Math.cos(a) * R - 0.012], [s * Math.sin(b) * (R - 0.02), lerp(0.075, 0.02, q), Math.cos(b) * (R + 0.008) - 0.02], 0.021, [Math.cos(a) * s, 0, -Math.sin(a)], [0.72 + ((i * 3) % 4) * 0.1, 19, i * 1.7]); }));
  const tail = Array.from({ length: 7 }, (_, i) => { const q = i - 3; return plume('tail', [q * 0.01, 0.12, -0.092 - (3 - Math.abs(q)) * 0.0035], [q * 0.017, -0.085 + Math.abs(q) * 0.009, -0.15 - (3 - Math.abs(q)) * 0.004], 0.019, [1, 0, 0], [0.95, 17, 0]); });
  const tufts = both((s, k) => [[0, 1], [0.012, 0.8], [-0.01, 0.72]].map(([o, l], i) => tube(bones, [[s * (0.044 + o), 0.497, 0.024, 0.008, 0.011], [s * (0.057 + o * 1.2), 0.497 + 0.03 * l, 0.018, 0.007, 0.012], [s * (0.07 + o * 1.4), 0.497 + 0.056 * l, 0.01, 0.004, 0.007], [s * (0.079 + o * 1.5), 0.497 + 0.073 * l, 0.002, 0, 0]], 6, 6, { bone: 'ear' + k, color: (t, c, q) => (q * s > 0.4 || i === 1 ? [0.5, 0.33, 0.17] : [0.035, 0.024, 0.017]), fur: (t) => 0.4 * (1 - t) })));
  const beak = tube(bones, [[0, 0.436, 0.092, 0.012, 0.011], [0, 0.424, 0.108, 0.011, 0.0105], [0, 0.408, 0.1185, 0.0085, 0.0085], [0, 0.392, 0.119, 0.005, 0.0055], [0, 0.381, 0.1125, 0, 0]], 9, 9, { bone: 'head', color: (t) => [0.035, 0.034, 0.038].map((v) => v * lerp(2.2, 0.8, t)) });
  // Two toes over the front of the branch and two over the back, with claws
  const toes = both((s) => [[-0.017, 1], [0.014, 1], [-0.012, -1], [0.012, -1]].flatMap(([o, d]) => { const p = (a, h, r, q = 0) => [s * 0.046 + o * (0.7 + a * 0.45) + q, -PERCH + Math.cos(a) * (PERCH + h), d * Math.sin(a) * (PERCH + h) + 0.004, r, r]; return [tube(bones, [p(0, 0.015, 0.0145), p(0.4, 0.0125, 0.0135), p(0.8, 0.0115, 0.0125), p(1.08, 0.008, 0.009), p(1.2, 0.005, 0)], 7, 6, { bone: 'root', color: () => [0.5, 0.39, 0.25], fur: (t) => 0.3 * (1 - t) }), tube(bones, [p(1.0, 0.013, 0.0058), p(1.32, 0.0135, 0.0045), p(1.72, 0.002, 0)], 4, 5, { bone: 'root', color: () => [0.02, 0.019, 0.02] })]; }));
  return sculpt({ bones, body, neck, head, extra: [...wings, ...tail, ...tufts, beak, ...toes], cell: 0.0158, fine: 0.0102, layers: 6, k: 0.05, displace, seam: (x, y) => y - 0.378, color: (x, y, z) => {
    const lx = Math.abs(x), a = Math.atan2(lx, z), d = Math.hypot(lx - 0.041, y - 0.434), wing = smooth(0.95, 1.15, a) * smooth(0.08, 0.12, y) * smooth(0.335, 0.31, y); return [...PAINT, y > 0.385 ? (z > 0.04 && d < 0.066 ? lerp(0.05, 0.42, smooth(0.03, 0.06, d)) : lx < 0.02 && z > 0.05 ? 0.35 : 0.85) : lerp(y < 0.1 ? 0.7 : 1, 0.12, wing)];
  }, weigh: (geo, names) => {
    // The neck twists evenly over its whole height, so the head can look right round to the back. The throat is a bag of its own
    const p = geo.attributes.position, I = geo.attributes.skinIndex, W = geo.attributes.skinWeight, N = ['body', 'n1', 'n2', 'head', 'throat'].map((n) => names.indexOf(n));
    for (let i = 0; i < p.count; i++) { const was = names[I.getX(i)]; if (!['body', 'n1', 'head'].includes(was) || W.getX(i) === 1) continue; const x = p.getX(i), y = p.getY(i), z = p.getZ(i), g = Math.exp(-(((y - 0.33) / 0.026) ** 2) - (x / 0.05) ** 2) * smooth(0.04, 0.08, z) * 0.95, a = [0.305, 0.345, 0.385].map((h) => smooth(h - 0.022, h + 0.022, y)), w = [1 - a[0], a[0] * (1 - a[1]), a[1] * (1 - a[2]), a[2]].map((v) => v * (1 - g)), low = a[2] > 0 ? 1 : 0; I.setXYZW(i, N[low], N[low + 1], N[low + 2], N[4]); W.setXYZW(i, w[low], w[low + 1], w[low + 2], g); }
  } });
});

/** Eagle owl on a branch. The branch runs along x with its top at y = 0; the toes are bent to fit one about 9 cm thick. */
export class Owl {
  constructor({ env = null } = {}) {
    const model = owlGeo(), { mesh, bones, skeleton } = instantiate(model, hide('owl', env, OWL_PAINT)), f = new THREE.SkinnedMesh(model.shell, pelt('owl', env, OWL_PAINT, { length: 0.021, density: 150, comb: [0, -1, -0.12], stretch: 0.34, thin: 0.3 })); f.bind(skeleton, mesh.bindMatrix); f.receiveShadow = true; f.boundingSphere = mesh.boundingSphere; mesh.add(f);
    this.b = bones; this.mesh = mesh; this.group = new THREE.Group(); this.group.add(mesh); for (const n of ['head', 'n1', 'n2']) bones[n].rotation.order = 'YXZ';
    this.eyes = new Eyes('owl', env, bones.head, model.bones.head.pos, { at: [0.0405, 0.4345, 0.0745], r: 0.0275, turn: 0.3, tilt: 0.02, slant: 0.1, iris: [1, 0.36, 0.015], rim: [0.75, 0.13, 0.002], size: 0.9, pupil: [0.44, 0.44], lid: [0.42, 0.31, 0.2], open: 0.72, under: 0.95 });
    this.t = Math.random() * 60; this.yaw = 0; this.pitch = 0; this.roll = 0; this.vy = 0; this.vp = 0; this.goal = { yaw: 0, pitch: 0, roll: 0, wait: 0, next: 2 }; this.blink = 2; this.one = 0; this.hoot = 0; this.ruffle = 8;
  }
  update(dt, { look = null, hoot = 0 } = {}) {
    dt = Math.min(dt, 0.05); const t = (this.t += dt), b = this.b, G = this.goal, FAR = 2.36; this.hoot = damp(this.hoot, clamp(hoot), 14, dt); const hu = this.hoot; let turn = false;
    if (look) {
      // It notices late, then turns in one quick movement. If you walk round behind it, it has to swing back the other way
      this.group.worldToLocal(v1.copy(look)); let a = Math.atan2(v1.x, v1.z); if (Math.abs(a) > FAR) a = Math.abs(a) > 2.7 && G.yaw ? Math.sign(G.yaw) * FAR : Math.sign(a) * FAR; const p = clamp(-Math.atan2(v1.y - 0.43, Math.hypot(v1.x, v1.z)), -0.6, 0.8);
      if (Math.abs(a - G.yaw) > 0.14 || Math.abs(p - G.pitch) > 0.14) { if ((G.wait += dt) > 0.4) { turn = Math.abs(a - G.yaw) > 0.5; G.yaw = a; G.pitch = p; G.roll = Math.random() < 0.45 ? (Math.random() - 0.5) * 0.7 : 0; G.wait = 0; } } else G.wait = 0; G.next = 2;
    } else if ((G.next -= dt) < 0) { G.next = 1.8 + Math.random() * 5; const a = (Math.random() - 0.5) * (Math.random() < 0.25 ? 4.4 : 2); turn = Math.abs(a - G.yaw) > 0.7; G.yaw = a; G.pitch = (Math.random() - 0.35) * 0.45; G.roll = Math.random() < 0.3 ? (Math.random() - 0.5) * 0.6 : 0; }
    if (turn) this.blink = Math.min(this.blink, 0.02); const w = 15; this.vy = (this.vy + w * w * dt * (G.yaw - this.yaw)) / (1 + w * dt) ** 2; this.yaw += this.vy * dt; this.vp = (this.vp + w * w * dt * (G.pitch - this.pitch)) / (1 + w * dt) ** 2; this.pitch += this.vp * dt; this.roll = damp(this.roll, G.roll, 7, dt);
    // Now and then it shakes its feathers loose
    if ((this.ruffle -= dt) < -0.7) this.ruffle = 9 + Math.random() * 14; const ru = this.ruffle < 0 ? Math.sin(-this.ruffle / 0.7 * Math.PI) : 0, br = Math.sin(t * 1.9), shake = Math.sin(t * 46) * ru, sway = Math.sin(t * 0.6) * 0.012;
    b.body.position.y = 0.09 + br * 0.0012; b.body.rotation.set(sway * 0.6 + hu * 0.13, 0, sway + shake * 0.02); b.body.scale.set(1 + br * 0.008 + ru * 0.07, 1 + br * 0.003, 1 + br * 0.014 + ru * 0.07);
    const y = this.yaw / 3; b.n1.rotation.set(0, y, 0); b.n2.rotation.set(0, y, 0); b.head.rotation.set(this.pitch + hu * 0.1 - b.body.rotation.x * Math.cos(this.yaw) + Math.sin(t * 0.8) * 0.015, y + shake * 0.12, this.roll + shake * 0.05); b.head.position.y = 0.025 + Math.sin(t * 1.1) * 0.0012 - hu * 0.006;
    b.throat.scale.set(1 + hu * 0.9, 1 + hu * 0.95, 1 + hu * 1.1); b.throat.position.set(0, 0.245 - hu * 0.006, 0.07 + hu * 0.022); b.tail.rotation.set(-sway - hu * 0.3 + Math.sin(t * 40) * ru * 0.12, 0, 0);
    const perk = Math.sin(t * 0.43) * 0.12 + hu * 0.25; b.earl.rotation.set(-perk * 0.5, 0, -perk); b.earr.rotation.set(-perk * 0.5, 0, perk);
    // Slow blinks, and one eye at times
    this.blink -= dt; if (this.blink < -0.24) { this.blink = 1.6 + Math.random() * 5; this.one = Math.random() < 0.35 ? (Math.random() < 0.5 ? 1 : 2) : 0; } const shut = this.blink < 0 ? Math.sin(-this.blink / 0.24 * Math.PI) : 0, lid = 1 - Math.min(1, shut * 1.5), wide = 1 - hu * 0.35; this.eyes.set(this.one === 2 ? wide : lid * wide, this.one === 1 ? wide : lid * wide);
  }
}

// ---------------------------------------------------------------- squirrel

const PLUME = 8;
const SQUIRREL_PAINT = `vec3 paint(vec3 p, float sh){
  float X = abs(p.x), n = vn(p*120.) - .5, n2 = vn(p*330.) - .5, m = n*.008 + n2*.006; vec3 red = mix(vec3(.56,.19,.05), vec3(.4,.105,.02), smoothstep(.1,.2,p.y + n*.05)); red *= 1. + n*.5;
  vec3 tail = mix(red*.8, vec3(.2,.055,.012), smoothstep(.2,.7,vn(p*vec3(260.,260.,60.)))*.7);
  float front = smoothstep(.024,.017, X + m + smoothstep(.1,.05,p.y)*-.004) * smoothstep(.012,.02, p.z + m) * smoothstep(.036,.046,p.y) * smoothstep(.172,.164,p.y + max(0.,p.z-.05)*.25 + m*.5); vec3 c = mix(red, vec3(.88,.85,.79)*(1.+n*.25), front);
  c = mix(c, vec3(.72,.42,.2), smoothstep(.0145,.0105,length(vec3(X-.022,p.y-.1875,p.z-.044)))*step(.15,p.y)*.8); c = mix(c, vec3(.055,.024,.02), smoothstep(.007,.0055,length(p - vec3(0.,.1735,.0785)))); return p.z < -.052 ? tail : c; }`;

const squirrelGeo = () => once('squirrel', () => {
  const bones = { root: { pos: [0, 0, 0] }, body: { parent: 'root', pos: [0, 0.04, -0.01] }, chest: { parent: 'body', pos: [0, 0.075, 0] }, neck: { parent: 'chest', pos: [0, 0.135, 0.01] }, head: { parent: 'neck', pos: [0, 0.165, 0.02] }, earl: { parent: 'head', pos: [0.016, 0.204, 0.022] }, earr: { parent: 'head', pos: [-0.016, 0.204, 0.022] } };
  both((s, k) => { bones['a' + k] = { parent: 'chest', pos: [s * 0.026, 0.124, 0.02] }; bones['a' + k + '2'] = { parent: 'a' + k, pos: [s * 0.032, 0.096, 0.036] }; });
  const tp = (i) => [0, 0.034, -0.05 - i * 0.036], R = [0.014, 0.02, 0.026, 0.03, 0.031, 0.029, 0.025, 0.018, 0.006]; for (let i = 0; i < PLUME; i++) bones['t' + i] = { parent: i ? 't' + (i - 1) : 'body', pos: tp(i) };
  const neck = [{ a: [0, 0.13, 0.009], b: [0, 0.168, 0.022], r: 0.029, r2: 0.026, bone: 'neck' }];
  const body = [{ a: [0, 0.052, -0.012], r: 0.043, bone: 'body', sq: [1.06, 1, 1.05] }, { a: [0, 0.075, -0.002], b: [0, 0.126, 0.007], r: 0.042, r2: 0.032, bone: 'chest' },
    ...both((s, k) => [{ a: [s * 0.034, 0.047, -0.01], b: [s * 0.039, 0.028, 0.02], r: 0.036, r2: 0.021, bone: 'body', sq: [0.62, 1, 1.1], k: 0.012 }, { a: [s * 0.036, 0.0095, -0.005], b: [s * 0.038, 0.0085, 0.05], r: 0.0105, r2: 0.0085, bone: 'root', sq: [1.1, 0.9, 1], k: 0.008 }, { a: [s * 0.026, 0.124, 0.02], b: [s * 0.032, 0.096, 0.036], r: 0.0135, r2: 0.0095, bone: 'a' + k, k: 0.01 }, { a: [s * 0.032, 0.096, 0.036], b: [s * 0.011, 0.113, 0.06], r: 0.0088, r2: 0.0062, bone: 'a' + k + '2', k: 0.005 }, { a: [s * 0.0095, 0.115, 0.062], b: [s * 0.007, 0.119, 0.0675], r: 0.0068, r2: 0.005, bone: 'a' + k + '2', k: 0.004 }]),
    ...Array.from({ length: PLUME }, (_, i) => ({ a: tp(i), b: tp(i + 1), r: R[i], r2: R[i + 1], bone: 't' + i, k: 0.012 }))];
  const head = [{ a: [0, 0.183, 0.03], r: 0.0285, bone: 'head', sq: [1, 0.96, 1.08] }, ...both((s) => ({ a: [s * 0.012, 0.174, 0.042], r: 0.0165, bone: 'head', k: 0.012 })), { a: [0, 0.18, 0.05], b: [0, 0.1705, 0.069], r: 0.0165, r2: 0.0095, bone: 'head', k: 0.012 }];
  const ears = both((s, k) => [tube(bones, [[s * 0.0155, 0.2, 0.023, 0.006, 0.011], [s * 0.018, 0.211, 0.022, 0.0045, 0.0125], [s * 0.021, 0.224, 0.02, 0.003, 0.0085], [s * 0.0235, 0.234, 0.018, 0.0015, 0.003], [s * 0.024, 0.236, 0.018, 0, 0]], 8, 9, { wide: [0.88, 0, -0.47 * s], bone: 'ear' + k, cup: 0.4, color: (t, c) => (c < 0.2 ? [0.3, 0.075, 0.015] : [0.62, 0.36, 0.22]), fur: () => 0.25 }),
    // The long brushes on the tips of the ears
    ...[[0, 1], [0.004, 0.75], [-0.003, 0.8]].map(([o, l]) => tube(bones, [[s * 0.0225, 0.226, 0.018, 0.003, 0.0045], [s * (0.025 + o), 0.226 + 0.016 * l, 0.015, 0.0025, 0.0035], [s * (0.028 + o * 2), 0.226 + 0.033 * l, 0.01, 0, 0]], 5, 5, { bone: 'ear' + k, color: () => [0.2, 0.045, 0.01], fur: (t) => 0.5 * (1 - t) }))]);
  const claws = both((s) => [-0.007, 0, 0.007].map((o) => tube(bones, [[s * 0.038 + o, 0.009, 0.052, 0.0048, 0.0042], [s * 0.038 + o * 1.25, 0.008, 0.062, 0.0045, 0.0038], [s * 0.038 + o * 1.4, 0.004, 0.071, 0, 0]], 4, 5, { bone: 'root', color: (t) => (t > 0.7 ? [0.05, 0.03, 0.02] : [0.42, 0.13, 0.035]) })));
  return sculpt({ bones, body, neck, head, extra: [...ears, ...claws], cell: 0.0082, fine: 0.0056, layers: 6, k: 0.018, skinSoft: 0.007, seam: (x, y, z) => y - 0.153 + (z - 0.02) * 0.3, color: (x, y, z, n, bone) => {
    const lx = Math.abs(x); if (bone[0] === 'a') return [...(bone[2] && z > 0.05 ? [0.3, 0.085, 0.025] : [0.5, 0.155, 0.04]), 0.3];
    const f = z < -0.045 ? lerp(0.7, 2.7, smooth(-0.05, -0.1, z)) : y < 0.02 ? 0.12 : y > 0.155 && z > 0.02 ? (z > 0.055 ? 0.12 : 0.4) : z > 0.03 && lx > 0.004 && y < 0.125 && y > 0.09 ? 0.3 : 0.95; return [...PAINT, f * (Math.hypot(lx - 0.022, y - 0.1875, z - 0.044) < 0.01 ? 0.15 : 1)];
  } });
});

// Numbers of a pose:  body: height, pitch | chest, neck, head pitch | arms: upper, lower | lids | the tail, piece by piece
const SQUIRREL = { sit: [0.04, 0, 0, 0, 0, 0, 0, 1, 0.55, 1.45, 1.85, 1.8, 1.45, 0.75, -0.1, -0.9], sleep: [0.036, 0.12, 1.5, 1.8, 0.5, 0.5, 0.3, 0, 0.8, 1.55, 2.3, 2.8, 3.1, 3.4, 3.7, 3.95] };

/** Red squirrel. Everything it does while awake is sudden. */
export class Squirrel {
  constructor({ env = null } = {}) {
    const model = squirrelGeo(), { mesh, bones, skeleton } = instantiate(model, hide('squirrel', env, SQUIRREL_PAINT)), f = new THREE.SkinnedMesh(model.shell, pelt('squirrel', env, SQUIRREL_PAINT, { length: 0.0125, density: 460 })); f.bind(skeleton, mesh.bindMatrix); f.receiveShadow = true; f.boundingSphere = mesh.boundingSphere; mesh.add(f);
    this.b = bones; this.mesh = mesh; this.group = new THREE.Group(); this.group.add(mesh); this.tails = Array.from({ length: PLUME }, (_, i) => bones['t' + i]); this.q = Array.from({ length: 14 }, () => new Q());
    this.eyes = new Eyes('squirrel', env, bones.head, model.bones.head.pos, { at: [0.0215, 0.1875, 0.0435], r: 0.0088, turn: 0.95, tilt: 0.1, slant: 0.1, iris: [0.05, 0.022, 0.012], rim: [0.03, 0.013, 0.008], size: 0.98, pupil: [0.7, 0.7], lid: [0.42, 0.13, 0.035], open: 0.95, under: 0.95 });
    this.p = SQUIRREL.sit.slice(); this.t = Math.random() * 60; this.gaze = { x: 0, y: 0, tx: 0, ty: 0, z: 0, next: 0.5, wait: 0 }; this.blink = 2; this.flick = 2; this.busy = 1; this.ear = [0, 1].map(() => ({ next: Math.random() * 3, a: 0 }));
  }
  update(dt, { pose = 'sit', look = null } = {}) {
    dt = Math.min(dt, 0.05); const t = (this.t += dt), b = this.b, p = this.p, T = SQUIRREL[pose] || SQUIRREL.sit, k = 1 - Math.exp(-(pose === 'sleep' ? 3 : 8) * dt), n = this.q, G = this.gaze; for (let i = 0; i < p.length; i++) p[i] += (T[i] - p[i]) * k; const [y, pitch, chest, neck, head, arm, fore, lid] = p, zz = 1 - lid;
    // Quick little turns of the head
    if (look) { this.group.worldToLocal(v1.copy(look)); const a = clamp(Math.atan2(v1.x, v1.z), -1.4, 1.4), e = clamp(-Math.atan2(v1.y - 0.19, Math.hypot(v1.x, v1.z)), -0.9, 0.6); if (Math.abs(a - G.tx) + Math.abs(e - G.ty) > 0.15) { if ((G.wait += dt) > 0.12) { G.tx = a; G.ty = e; G.wait = 0; G.tz = (Math.random() - 0.5) * 0.35; } } G.next = 1; } else if ((G.next -= dt) < 0) { G.next = 0.5 + Math.random() * 2.6; G.tx = (Math.random() - 0.5) * 1.9; G.ty = (Math.random() - 0.5) * 0.5; G.tz = (Math.random() - 0.5) * 0.4; }
    G.x = damp(G.x, G.tx, 18, dt); G.y = damp(G.y, G.ty, 18, dt); G.z = damp(G.z, G.tz || 0, 14, dt); if ((this.busy -= dt) < -1.3) this.busy = 2 + Math.random() * 5; if ((this.flick -= dt) < -0.5) this.flick = 1.5 + Math.random() * 5;
    // Awake it breathes fast, asleep slowly; now and then it rubs its paws or jerks its tail
    const br = Math.sin(t * lerp(1.5, 7.5, lid)), rub = (this.busy < 0 ? Math.sin(-this.busy / 1.3 * Math.PI) : 0) * lid, jerk = (this.flick < 0 ? Math.sin(-this.flick / 0.5 * TAU * 1.5) * (1 + this.flick / 0.5) : 0) * lid, sway = Math.sin(t * 0.9) * 0.02 * lid;
    b.body.position.y = y + br * 0.0004; b.body.rotation.set(pitch, 0, sway); b.body.scale.setScalar(1 + br * lerp(0.022, 0.006, lid)); n[0].copy(b.body.quaternion); face(b.chest, n[0], n[1], pitch + chest + Math.abs(G.y) * -0.05, G.x * 0.2 * lid, sway); face(b.neck, n[1], n[2], pitch + neck, G.x * 0.5 * lid); face(b.head, n[2], n[3], head + G.y * lid + rub * 0.2 + Math.sin(t * 27) * rub * 0.03 + br * 0.004, G.x * lid + zz * 0.35, G.z * lid + zz * 0.2);
    for (const [s, A, B] of [[1, b.al, b.al2], [-1, b.ar, b.ar2]]) { const w = Math.sin(t * 26 + s) * rub; A.rotation.set(arm - rub * 0.35 + w * 0.1, 0, 0); B.rotation.set(fore - rub * 0.35 + w * 0.22, s * w * 0.12, 0); }
    let q = n[0]; for (let i = 0; i < PLUME; i++) { const c = i / PLUME; q = face(this.tails[i], q, n[4 + i], p[8 + i] + jerk * 0.3 * (1 - c * 0.4) + Math.sin(t * 1.7 - i * 0.7) * 0.035 * lid + br * 0.012 * zz, Math.sin(t * 1.1 - i * 0.6) * 0.07 * lid * c - zz * 0.3 * c, 0); }
    const [l, r] = this.ear.map((e) => { if ((e.next -= dt) < -0.2) e.next = 0.8 + Math.random() * 4; e.a = damp(e.a, e.next < 0 ? 1 : 0, 28, dt); return e.a; }); b.earl.rotation.set(-zz * 0.5 - l * 0.3, l * 0.3, -l * 0.25); b.earr.rotation.set(-zz * 0.5 - r * 0.3, -r * 0.3, r * 0.25); this.blink -= dt; if (this.blink < -0.09) this.blink = 1.2 + Math.random() * 4; this.eyes.set(Math.min(lid, this.blink < 0 ? 0 : 1));
  }
}

export { PAINT, both, tube, sculpt, hide, pelt, Eyes, face, Leg, Beast, FOX };
