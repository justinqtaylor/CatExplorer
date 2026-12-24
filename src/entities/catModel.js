import * as THREE from 'three';
import { buildCreature, instantiate, furShells, furMaterial } from '../world/creature.js';
import { eyeTexture, softDot } from '../world/textures.js';
import { noise2, fbm, clamp, lerp, smooth, damp, TAU } from '../core/util.js';

export const CAT_SCALE = 1.3;

// Rest-pose joints in model space, x mirrored per side. y up, z forward.
const FRONT = { root: [0.05, 0.29, 0.11], mid: [0.054, 0.185, 0.082], ankle: [0.05, 0.062, 0.102], foot: [0.05, 0.02, 0.122] };
const HIND = { root: [0.05, 0.3, -0.17], mid: [0.06, 0.19, -0.125], ankle: [0.056, 0.105, -0.222], foot: [0.056, 0.02, -0.192] };
const BODY = [0, 0.3, -0.03], HIPS = [0, 0.3, -0.1], CHEST = [0, 0.3, 0.04], NECK = [0, 0.335, 0.16], HEAD = [0, 0.435, 0.255];
const TAIL_N = 7, TAIL_L = 0.055, TAIL0 = [0, 0.33, -0.235];

const mir = (p, s) => [p[0] * s, p[1], p[2]];

function catGeometry() {
  const bones = {
    body: { pos: BODY }, hips: { parent: 'body', pos: HIPS }, chest: { parent: 'body', pos: CHEST },
    neck: { parent: 'chest', pos: NECK }, head: { parent: 'neck', pos: HEAD },
  };
  const prims = [
    { a: [0, 0.295, 0.115], b: [0, 0.292, 0.0], r: 0.082, r2: 0.08, bone: 'chest', sq: [0.86, 1, 1] },
    { a: [0, 0.29, 0.0], b: [0, 0.292, -0.08], r: 0.08, r2: 0.078, bone: 'body', sq: [0.92, 1, 1] },
    { a: [0, 0.292, -0.08], b: [0, 0.3, -0.18], r: 0.078, r2: 0.074, bone: 'hips', sq: [0.92, 1, 1] },
    { a: [0, 0.325, 0.13], b: [0, 0.42, 0.24], r: 0.068, r2: 0.05, bone: 'neck' },
    { a: [0, 0.458, 0.285], r: 0.067, bone: 'head', sq: [1.05, 0.95, 1] },
    { a: [0.03, 0.437, 0.312], r: 0.034, bone: 'head' }, { a: [-0.03, 0.437, 0.312], r: 0.034, bone: 'head' },
    { a: [0, 0.447, 0.34], b: [0, 0.44, 0.355], r: 0.02, r2: 0.016, bone: 'head', k: 0.02 },
    { a: [0.012, 0.432, 0.352], r: 0.0165, bone: 'head', k: 0.012 }, { a: [-0.012, 0.432, 0.352], r: 0.0165, bone: 'head', k: 0.012 },
    { a: [0, 0.417, 0.34], r: 0.015, bone: 'head', k: 0.012 },
  ];
  for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    for (const [J, n, par] of [[FRONT, 'f', 'chest'], [HIND, 'h', 'hips']]) {
      bones[n + 'Upper' + S] = { parent: par, pos: mir(J.root, s) };
      bones[n + 'Lower' + S] = { parent: n + 'Upper' + S, pos: mir(J.mid, s) };
      bones[n + 'Foot' + S] = { parent: n + 'Lower' + S, pos: mir(J.ankle, s) };
      const h = n === 'h';
      prims.push(
        { a: mir(J.root, s), b: mir(J.mid, s), r: h ? 0.06 : 0.044, r2: h ? 0.034 : 0.027, bone: n + 'Upper' + S, sq: [0.75, 1, 1], k: 0.025 },
        { a: mir(J.mid, s), b: mir(J.ankle, s), r: h ? 0.031 : 0.026, r2: h ? 0.0165 : 0.0185, bone: n + 'Lower' + S, k: 0.015 },
        { a: mir(J.ankle, s), b: mir(J.foot, s), r: h ? 0.0165 : 0.0185, r2: 0.019, bone: n + 'Foot' + S, k: 0.012 },
        { a: mir(J.foot, s), b: [J.foot[0] * s, 0.018, J.foot[2] + 0.022], r: 0.0205, r2: 0.0185, bone: n + 'Foot' + S, sq: [1.15, 0.92, 1], k: 0.012 },
      );
    }
  }
  for (let i = 0; i < TAIL_N; i++) {
    const z = TAIL0[2] - i * TAIL_L, a = [0, TAIL0[1], z];
    bones['tail' + i] = { parent: i ? 'tail' + (i - 1) : 'hips', pos: a };
    prims.push({ a, b: [0, TAIL0[1], z - TAIL_L], r: lerp(0.021, 0.016, i / TAIL_N), r2: lerp(0.021, 0.016, (i + 1) / TAIL_N), bone: 'tail' + i, k: i ? 0.01 : 0.03 });
  }

  const orange = [0.60, 0.235, 0.055], dark = [0.29, 0.085, 0.018], cream = [0.80, 0.67, 0.50], white = [0.86, 0.83, 0.77];
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const color = (x, y, z, n, bone) => {
    let fur = 1, stripe;
    const w = noise2(x * 30 + 50, y * 30 + z * 20 + 50) - 0.5, ax = Math.abs(x);
    if (bone.startsWith('tail')) stripe = Math.sin((z + w * 0.01) * 85);
    else if (bone === 'head') {
      const top = smooth(0.46, 0.49, y), side = smooth(0.03, 0.05, ax);
      stripe = Math.max(top * Math.sin(ax * 190 + 1.2 + w) * smooth(0.36, 0.33, z), side * Math.sin((y + z * 0.4) * 150 + w * 2) * 0.8) ;
      fur = lerp(0.22, 0.85, smooth(0.335, 0.27, z));
      if (y < 0.44 && z < 0.33) fur = Math.max(fur, 0.6);
    } else if (/Lower|Foot/.test(bone)) { stripe = Math.sin(y * 150 + w * 2); fur = lerp(0.28, 0.6, smooth(0.05, 0.2, y)); }
    else {
      const spine = smooth(0.022, 0.008, ax) * smooth(0.33, 0.36, y);
      stripe = Math.max(Math.sin((z + ax * 0.25 + w * 0.022) * 118 + Math.sin(y * 40) * 0.6), spine * 1.2);
    }
    let c = mix(orange, dark, smooth(0.15, 0.75, stripe) * 0.8);
    c = mix(c, [0.68, 0.31, 0.09], clamp(fbm(x * 40 + 9, z * 40 + y * 30 + 9, 2) - 0.35));
    const belly = smooth(-0.35, -0.8, n[1]) * smooth(0.12, 0.2, y) * (bone.startsWith('tail') || bone === 'head' ? 0 : 1);
    c = mix(c, cream, belly);
    if (bone === 'neck' || bone === 'chest' || bone === 'head') c = mix(c, white, smooth(0.02, 0.6, n[2] - n[1] * 0.6 - 0.55) * smooth(0.445, 0.41, y) * smooth(0.055, 0.03, ax) * smooth(0.13, 0.17, z));
    if (bone === 'head') {
      const muzzle = smooth(0.036, 0.024, Math.hypot(x, (y - 0.43) * 1.1, (z - 0.355) * 0.9));
      c = mix(c, white, muzzle);
      c = mix(c, white, smooth(0.010, 0.004, ax) * smooth(0.33, 0.345, z) * smooth(0.49, 0.46, y));
      c = mix(c, cream, smooth(0.006, 0.002, Math.abs(Math.hypot(ax - 0.031, y - 0.467) - 0.021)) * smooth(0.31, 0.33, z) * 0.8);
    }
    c = mix(c, white, smooth(0.055, 0.035, y) * (bone.includes('Foot') ? 1 : 0));
    if (bone === 'tail6') c = mix(c, white, smooth(-0.575, -0.6, z));
    if (bone === 'chest' && n[2] > 0.3) fur = 1.25;
    return [...c, fur];
  };
  return buildCreature({ prims, bones, cell: 0.0082, k: 0.032, color });
}

function earGeometry(front) {
  const nu = 10, nv = 8, pos = [], idx = [], col = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1, v = j / nv, w = 0.031 * Math.pow(1 - v, 0.75);
    pos.push(u * w, v * 0.068, -(1 - u * u) * 0.017 * (1 - v * 0.7) + (front ? 0.0025 : 0) - v * 0.006);
    const edge = smooth(0.55, 0.95, Math.abs(u)) + smooth(0.8, 1, v);
    const c = front ? [lerp(0.72, 0.6, clamp(edge)), lerp(0.33, 0.235, clamp(edge)), lerp(0.26, 0.06, clamp(edge))] : [lerp(0.55, 0.3, v * v), lerp(0.21, 0.09, v * v), 0.04];
    col.push(...c);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; front ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Leg solver: a two-bone reach in the side-on plane, with the paw angle chosen by the pose. */
class Leg {
  constructor(J, side, name, front) {
    this.J = J; this.side = side; this.front = front; this.name = name;
    const seg = (a, b) => ({ l: Math.hypot(b[1] - a[1], b[2] - a[2]), a: Math.atan2(-(b[2] - a[2]), -(b[1] - a[1])) });
    this.s1 = seg(J.root, J.mid); this.s2 = seg(J.mid, J.ankle);
    this.f = [J.foot[1] - J.ankle[1], J.foot[2] - J.ankle[2]];
    this.y = J.foot[1]; this.z = J.foot[2]; this.pitch = 0; this.out = 0;
  }
  solve(b, parent) {
    const { J } = this, base = this.front ? CHEST : HIPS;
    const ry = J.root[1] - base[1], rz = J.root[2] - base[2], c = Math.cos(parent.a), s = Math.sin(parent.a);
    const hy = parent.y + ry * c - rz * s, hz = parent.z + ry * s + rz * c;
    const fc = Math.cos(this.pitch), fs = Math.sin(this.pitch);
    const ay = this.y - (this.f[0] * fc - this.f[1] * fs), az = this.z - (this.f[0] * fs + this.f[1] * fc);
    const { l: l1, a: a1 } = this.s1, { l: l2, a: a2 } = this.s2;
    const d = clamp(Math.hypot(ay - hy, az - hz), Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.0015);
    const phi = Math.atan2(-(az - hz), -(ay - hy)), in1 = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const t1 = phi + (this.front ? in1 : -in1);
    const ky = -Math.cos(t1) * l1, kz = -Math.sin(t1) * l1, ty = -Math.cos(phi) * d, tz = -Math.sin(phi) * d;
    const t2 = Math.atan2(-(tz - kz), -(ty - ky));
    const d1 = t1 - a1, d2 = t2 - a2, n = this.name, S = this.side > 0 ? 'L' : 'R';
    b[n + 'Upper' + S].rotation.set(d1 - parent.a, 0, this.out * this.side);
    b[n + 'Lower' + S].rotation.x = d2 - d1;
    b[n + 'Foot' + S].rotation.x = this.pitch - d2;
  }
}

const POSES = {
  //        bodyY  bodyZ  body   hips   chest  neck   head   tail   curl   front[y,z,pitch]     hind[y,z,pitch]
  stand:  [0.30, -0.03, 0.00, 0.00, 0.00, 0.00, 0.00, 0.55, 0.16, 0.02, 0.122, 0, 0.02, -0.192, 0],
  walk:   [0.295, -0.03, 0.00, 0.00, 0.00, 0.10, -0.06, 0.62, 0.20, 0.02, 0.122, 0, 0.02, -0.192, 0],
  run:    [0.275, -0.03, 0.02, 0.00, 0.00, 0.32, -0.28, 0.10, 0.03, 0.02, 0.13, 0, 0.02, -0.18, 0],
  stalk:  [0.185, -0.03, 0.04, -0.10, 0.00, 0.62, -0.55, -0.35, 0.02, 0.02, 0.15, 0, 0.02, -0.17, 0],
  sit:    [0.225, -0.03, -0.80, 0.05, 0.10, 0.42, 0.25, -0.45, 0.10, 0.02, 0.085, 0, 0.018, -0.035, -1.0],
  loaf:   [0.088, -0.03, 0.00, 0.00, 0.00, 0.10, 0.00, -0.46, 0.075, 0.012, 0.165, -0.9, 0.012, -0.13, -1.0],
  sleep:  [0.098, -0.03, 0.00, 0.00, 0.00, 1.05, -0.35, -0.10, 0.00, 0.022, 0.19, -0.9, 0.018, -0.10, -1.0],
  rise:   [0.31, -0.03, -0.38, 0.18, -0.12, 0.25, 0.10, -0.20, 0.10, 0.16, 0.27, -1.0, 0.03, -0.30, 0.9],
  fall:   [0.30, -0.03, 0.22, -0.14, 0.05, -0.20, 0.00, 0.75, 0.05, 0.03, 0.22, -0.5, 0.06, -0.22, 0.4],
  pounce: [0.30, -0.03, -0.10, 0.12, -0.10, 0.05, 0.00, 0.20, 0.05, 0.17, 0.36, -1.5, 0.08, -0.34, 1.0],
  hang:   [0.34, -0.06, -1.32, 0.10, -0.05, 0.30, 0.30, -0.70, 0.12, 0.72, 0.06, -2.4, 0.10, -0.12, 0.7],
  scratch:[0.33, -0.05, -0.95, 0.00, -0.05, 0.55, 0.10, 0.10, 0.10, 0.52, 0.24, -1.6, 0.02, -0.13, 0],
};

export class CatModel {
  constructor({ shells = 14 } = {}) {
    const built = catGeometry();
    const { mesh, bones, skeleton } = instantiate(built, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    this.mesh = mesh; this.bones = bones;
    mesh.frustumCulled = false;
    if (shells) {
      const fur = new THREE.SkinnedMesh(furShells(built.geo, shells), furMaterial({ length: 0.0135, density: 330, curl: 0.35 }));
      fur.bind(skeleton, mesh.bindMatrix); fur.frustumCulled = false; fur.receiveShadow = true;
      mesh.add(fur); this.fur = fur;
    }
    this.group = new THREE.Group();       // position and heading
    this.tilt = new THREE.Group();        // slope and lean
    this.tilt.scale.setScalar(CAT_SCALE);
    this.tilt.rotation.order = 'YXZ';
    this.group.add(this.tilt); this.tilt.add(mesh);
    // A soft shadow right underneath, darkest when lying down
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.84).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.under.position.set(0, 0.012, -0.01); this.tilt.add(this.under);
    this.#face();
    this.legs = [new Leg(HIND, 1, 'h', false), new Leg(FRONT, 1, 'f', true), new Leg(HIND, -1, 'h', false), new Leg(FRONT, -1, 'f', true)];
    this.p = POSES.stand.slice();
    this.phase = 0; this.time = 0; this.blink = 2; this.look = { yaw: 0, pitch: 0 }; this.lookT = { yaw: 0, pitch: 0 };
    this.swat = 0; this.swatSide = 1; this.gait = 0; this.turn = 0; this.curl = 0; this.wiggle = 0; this.squash = 0; this.tuck = 0;
    this.eyesClosed = 0; this.purr = 0;
  }

  #face() {
    const head = this.bones.head, o = (x, y, z) => [x - HEAD[0], y - HEAD[1], z - HEAD[2]];
    const eyeMat = new THREE.MeshStandardMaterial({ map: eyeTexture(), roughness: 0.06, envMapIntensity: 1.4 });
    const eg = new THREE.SphereGeometry(0.0195, 24, 16); eg.rotateY(-Math.PI / 2);
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Mesh(eg, eyeMat); e.position.set(...o(s * 0.031, 0.467, 0.3325)); e.rotation.set(-0.08, s * 0.32, 0); head.add(e); return e;
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd9857c, roughness: 0.35 }));
    nose.scale.set(1.25, 0.8, 0.8); nose.position.set(...o(0, 0.4475, 0.3705)); head.add(nose);
    const line = new THREE.MeshStandardMaterial({ color: 0x4a2418, roughness: 0.8 });
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0011, 5, 10, Math.PI * 0.75), line);
      m.position.set(...o(s * 0.0085, 0.4315, 0.3665)); m.rotation.set(0.15, s * 0.35, Math.PI + (s < 0 ? 0.25 : 0.55)); head.add(m);
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.ears = [-1, 1].map((s) => {
      const e = new THREE.Group();
      [earGeometry(true), earGeometry(false)].forEach((g) => { const m = new THREE.Mesh(g, mat); m.castShadow = true; e.add(m); });
      e.position.set(...o(s * 0.041, 0.497, 0.28)); e.rotation.set(-0.12, s * 0.4, -s * 0.3); head.add(e); return e;
    });
    const w = [];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const y = 0.436 - i * 0.004, a = o(s * 0.018, y, 0.358), e = o(s * (0.098 - i * 0.006), y + 0.02 - i * 0.015, 0.335), m = o(s * 0.06, y + 0.012 - i * 0.006, 0.36);
      w.push(...a, ...m, ...m, ...e);
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(w, 3));
    head.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })));
  }

  /** Gold collar with a bell. */
  wearCollar(env) {
    if (this.collar) return; const g = (this.collar = new THREE.Group()), gold = new THREE.MeshStandardMaterial({ color: 0xffb93a, roughness: 0.2, metalness: 1, envMap: env || null, envMapIntensity: 1.6, emissive: 0x4a2a00, emissiveIntensity: 0.5 }), gem = new THREE.MeshStandardMaterial({ color: 0x0f8a4c, roughness: 0.05, metalness: 0.1, emissive: 0x0a5a30, emissiveIntensity: 0.7 }), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const R = 0.0735; g.scale.x = 0.89; const band = add(new THREE.CylinderGeometry(R, R, 0.02, 40, 1, true), gold, 0, 0, 0); band.material.side = THREE.DoubleSide; for (const y of [-0.01, 0.01]) add(new THREE.TorusGeometry(R, 0.0026, 8, 44).rotateX(Math.PI / 2), gold, 0, y, 0); for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * TAU; add(new THREE.SphereGeometry(0.0052, 10, 8), i % 2 ? gem : gold, Math.sin(a) * R, 0, Math.cos(a) * R); }
    this.bell = new THREE.Group(); const bell = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 20, 16), gold), slot = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.0026, 0.0135), new THREE.MeshStandardMaterial({ color: 0x1a0f00 })); bell.position.y = -0.016; bell.castShadow = true; slot.position.set(0, -0.021, 0.006); this.bell.add(bell, slot); this.bell.position.set(0, -0.009, R + 0.007); g.add(this.bell);
    g.position.set(0, 0.032, 0.03); g.rotation.x = 0.72; this.bones.neck.add(g);
  }
  /** Hold an object crosswise in the mouth, or drop it with null. */
  carry(o) { if (this.held) this.bones.head.remove(this.held); this.held = o; if (o) { o.position.set(0, -0.012, 0.118); o.rotation.set(0, 0, 0); this.bones.head.add(o); } }
  /** Snow sitting on the head and back. `dusted` runs down from 1 as it is shaken off. */
  #snow(dt) {
    if (!this.dusted && !this.caps) return; if (!this.caps) { const m = new THREE.MeshStandardMaterial({ color: 0xf2f6fc, roughness: 1 }), g = new THREE.IcosahedronGeometry(1, 2); this.caps = [];
      for (const [b, x, y, z, w, l, n] of [['head', 0, 0.082, 0.02, 0.03, 0.026, 11], ['head', 0, 0.022, 0.112, 0.004, 0.005, 2], ['chest', 0, 0.094, -0.01, 0.034, 0.065, 15], ['hips', 0, 0.09, -0.02, 0.036, 0.06, 15]]) for (let i = 0; i < n; i++) { const o = new THREE.Mesh(g, m), a = i * 2.4, q = Math.sqrt((i + 0.5) / n), r = 0.009 + ((i * 7) % 5) * 0.0024; o.position.set(x + Math.cos(a) * w * q, y - q * q * w * 0.45, z + Math.sin(a) * l * q); o.userData.r = n < 3 ? 0.008 : r * 1.4; o.castShadow = true; this.bones[b].add(o); this.caps.push(o); } }
    this.dusted = Math.max(0, (this.dusted || 0) - dt / 6); this.caps.forEach((o, i) => { const c = ((i * 13) % 37) / 50, k = smooth(c, c + 0.25, this.dusted), r = o.userData.r * k; o.visible = k > 0.01; o.scale.set(r, r * 0.8, r); });
  }
  /** Sky light on the cat, from 0 (indoors) to 1. */
  skylight(env, k) { if (!this.lit) { this.lit = []; this.group.traverse((o) => { if (o.material?.isMeshStandardMaterial && !this.lit.some((l) => l[0] === o.material)) { this.lit.push([o.material, o.material.envMapIntensity]); o.material.envMap ||= env; } }); } for (const [m, v] of this.lit) m.envMapIntensity = v * (0.36 + 0.74 * k); }

  noseWorld(out) { return this.bones.head.localToWorld(out.set(0, 0.03, 0.125)); }
  startSwat() { if (this.swat <= 0.25) { this.swat = 1; this.swatSide *= -1; } }

  /**
   * s: { pose, speed (m/s), slope, lean, dt, grounded, turn }
   */
  update(dt, s) {
    this.time += dt; this.#snow(dt);
    const t = this.time, target = POSES[s.pose] || POSES.stand, P = this.p;
    const rate = { rise: 16, fall: 7, pounce: 20, sit: 5, sleep: 3, loaf: 4, hang: 12, scratch: 10 }[s.pose] ?? 11;
    for (let i = 0; i < P.length; i++) P[i] = damp(P[i], target[i], rate, dt);
    const v = s.speed / CAT_SCALE, moving = s.grounded && ['stand', 'walk', 'run', 'stalk'].includes(s.pose);
    const run = smooth(4.2, 6, s.speed), trot = smooth(1.8, 3.6, s.speed);
    this.gait = damp(this.gait, moving ? smooth(0.05, 0.7, s.speed) : 0, 12, dt);
    const cad = lerp(lerp(1.25 + v * 0.35, 2.5, trot), 3.0, run) * (s.pose === 'stalk' ? 0.8 : 1);
    if (moving) this.phase = (this.phase + cad * dt * clamp(s.speed / 0.6)) % 1;
    const G = this.gait, ph = this.phase, duty = lerp(lerp(0.64, 0.5, trot), 0.32, run);
    const stride = Math.min(lerp(0.2, 0.36, run), (v * duty) / cad), lift = lerp(lerp(0.035, 0.05, trot), 0.085, run);
    const offs = [0, lerp(lerp(0.25, 0.5, trot), 0.5, run), lerp(0.5, 0.12, run), lerp(lerp(0.75, 1, trot), 0.63, run)];

    let [by, bz, ba, ha, ca, na, hd, ta, tc] = P;
    const wave = Math.sin(ph * TAU + 0.5);
    by += G * (Math.abs(Math.sin(ph * TAU * 2)) * lerp(0.006, 0.0, run) + run * (0.5 + 0.5 * Math.sin(ph * TAU - 0.6)) * 0.035);
    ba += G * run * wave * 0.13; ha += G * run * Math.sin(ph * TAU + 1.2) * -0.34; ca += G * run * Math.sin(ph * TAU + 1.2) * 0.2;
    na -= G * run * wave * 0.1;
    // Breathing, purring and settling
    const calm = 1 - G; by += calm * Math.sin(t * 2.1) * 0.0016 + this.purr * Math.sin(t * 70) * 0.0007;
    this.squash = damp(this.squash, 0, 9, dt); by -= this.squash * 0.09; na += this.squash * 0.3;
    by = Math.max(by, 0.082);

    const b = this.bones;
    b.body.position.set(0, by, bz); b.body.rotation.set(ba, 0, 0);
    this.turn = damp(this.turn, clamp(s.turn || 0, -1, 1), 8, dt);
    this.curl = damp(this.curl, s.pose === 'sleep' ? 1 : 0, 2.5, dt);
    this.tuck = damp(this.tuck, s.pose === 'loaf' ? 1 : 0, 3, dt); this.under.material.opacity = damp(this.under.material.opacity, s.grounded ? lerp(1, 0.45, smooth(0.1, 0.28, by)) : 0, 12, dt); this.under.visible = this.under.material.opacity > 0.02;
    this.wiggle = damp(this.wiggle, s.wiggle ? 1 : 0, 8, dt);
    const walkSway = G * (1 - run) * Math.sin(ph * TAU) * 0.05;
    b.hips.rotation.set(ha, -this.turn * 0.28 + walkSway + this.curl * 0.55 + this.wiggle * Math.sin(t * 17) * 0.13, 0);
    b.chest.rotation.set(ca, this.turn * 0.28 - walkSway - this.curl * 0.55, 0);

    const rot = (base, a) => { const y = base[1] - BODY[1], z = base[2] - BODY[2]; return { y: by + y * Math.cos(ba) - z * Math.sin(ba), z: bz + y * Math.sin(ba) + z * Math.cos(ba), a: ba + a }; };
    const pc = rot(CHEST, ca), phh = rot(HIPS, ha);
    this.swat = Math.max(0, this.swat - dt * 3.6);
    this.legs.forEach((L, i) => {
      const f = L.front, o = f ? 9 : 12;
      let y = P[o], z = P[o + 1], pitch = P[o + 2]; L.out = 0;
      const q = (ph + offs[i]) % 1;
      let gy, gz, gp;
      if (q < duty) { const u = q / duty; gz = lerp(stride, -stride, u) * 0.5; gy = 0; gp = smooth(0.7, 1, u) * 0.5; }
      else { const u = (q - duty) / (1 - duty); gz = lerp(-stride, stride, smooth(0, 1, u)) * 0.5; gy = Math.sin(u * Math.PI) * lift; gp = lerp(0.9, -0.15, u); }
      y += gy * G; z += gz * G; pitch += gp * G;
      if (s.pose === 'scratch' && f) { const k = Math.sin(t * 15 + (L.side > 0 ? 0 : Math.PI)); y += k * 0.06; z -= 0.01 * k; }
      if (s.pose === 'fall' || s.pose === 'rise') y += Math.sin(t * 6 + i * 2) * 0.008;
      if (f && L.side === this.swatSide && this.swat > 0) {
        const u = 1 - this.swat, k = Math.sin(Math.min(1, u * 1.25) * Math.PI);
        y = lerp(y, 0.27 - u * 0.12, k); z = lerp(z, 0.36, k); pitch = lerp(pitch, -1.5, k); L.out = -Math.sin(u * TAU) * 0.55 * k;
      }
      L.y = y; L.z = z; L.pitch = pitch; L.solve(b, f ? pc : phh);
    });

    // Head: look target, with a soft idle drift
    this.look.yaw = damp(this.look.yaw, clamp(this.lookT.yaw + calm * Math.sin(t * 0.37) * Math.sin(t * 0.83) * 0.5, -1.1, 1.1), 6, dt);
    this.look.pitch = damp(this.look.pitch, clamp(this.lookT.pitch, -0.7, 0.6), 6, dt);
    const awake = 1 - this.curl; this.neckX = na;
    b.neck.rotation.set(na + this.look.pitch * 0.4 * awake, this.look.yaw * 0.45 * awake - this.curl * 0.6, 0);
    b.head.rotation.set(hd + this.look.pitch * 0.6 * awake, this.look.yaw * 0.55 * awake - this.curl * 0.4, this.look.yaw * -0.12 + this.curl * 0.35);

    // Tail: base angle plus a travelling wave
    const sway = lerp(0.12, 0.05, run) + (s.pose === 'stalk' ? 0.05 : 0);
    for (let i = 0; i < TAIL_N; i++) {
      const lag = t * lerp(1.7, 6, run) - i * 0.55;
      const tip = i / (TAIL_N - 1), down = s.pose === 'sit' ? 0.12 : 0;
      b['tail' + i].rotation.set((i === 0 ? ta - ba - ha : tc * (s.pose === 'stand' || s.pose === 'walk' ? (i > 4 ? -1.5 : 1.35) : 1) + down) + Math.sin(lag * 1.3) * 0.03,
        Math.sin(lag) * sway * (0.5 + tip) - this.turn * 0.12 + (s.pose === 'sit' ? 0.3 : 0) + this.curl * 0.42 + this.tuck * 0.34, 0);
    }

    if (this.bell) { this.bell.rotation.x = Math.sin(t * 13) * 0.35 * G - this.neckX * 0.4; this.bell.rotation.z = Math.sin(t * 9) * 0.25 * G; }
    // Eyes and ears
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4;
    this.eyesClosed = damp(this.eyesClosed, s.pose === 'sleep' ? 1 : s.happy ? 0.72 : 0, 5, dt);
    const open = Math.max(0.05, Math.min(1 - this.eyesClosed, this.blink < 0 ? Math.abs(this.blink + 0.065) / 0.065 : 1));
    this.eyes.forEach((e) => e.scale.set(1, open, lerp(0.8, 1, open)));
    const back = (s.pose === 'stalk' ? 0.35 : 0) + run * 0.35;
    this.ears.forEach((e, i) => { const sg = i ? 1 : -1; e.rotation.set(-0.12 - back * 0.8, sg * (0.4 + back * 0.6 + Math.max(0, Math.sin(t * 0.9 + i * 2.1) - 0.93) * 6), -sg * (0.3 + back * 0.4)); });

    this.tilt.rotation.x = damp(this.tilt.rotation.x, s.slope || 0, 10, dt);
    this.tilt.rotation.z = damp(this.tilt.rotation.z, s.lean || 0, 8, dt);
    if (this.cold > 0) { this.tilt.position.x = Math.sin(t * 74) * 0.0045 * this.cold; this.tilt.rotation.z += Math.sin(t * 61) * 0.012 * this.cold; }
  }
}
