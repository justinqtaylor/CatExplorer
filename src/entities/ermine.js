import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU } from '../core/util.js';
import { once } from './animals.js';
import { instantiate } from '../world/creature.js';
import { PAINT, both, tube, sculpt, hide, pelt, Eyes, face } from './wild.js';

const V = THREE.Vector3, Q = THREE.Quaternion, TAIL = 5, v1 = new V();
/** Winter coat: white with a breath of cream, and the last third of the tail dipped in ink. */
const ERMINE_PAINT = `vec3 paint(vec3 p, float sh){
  float X = abs(p.x), n = vn(p*110.) - .5, n2 = vn(p*300.) - .5, m = n*.009 + n2*.006; vec3 c = mix(vec3(.80,.75,.64), vec3(.90,.875,.82), smoothstep(.05,.1,p.y + m)); c *= 1. + n*.22;
  c = mix(c, vec3(.010,.009,.011), smoothstep(-.232,-.246, p.z + m)); c = mix(c, vec3(.30,.22,.18), smoothstep(.0112,.0082,length(vec3(X-.0145,p.y-.1295,p.z-.1845)))*step(.1,p.y)*.9);
  c = mix(c, vec3(.55,.33,.30), smoothstep(.196,.206,p.z)*.55); return mix(c, vec3(.045,.02,.022), smoothstep(.0062,.005,length(p - vec3(0.,.1195,.2085)))); }`;

const ermineGeo = () => once('ermine', () => {
  const bones = { root: { pos: [0, 0, 0] }, hips: { parent: 'root', pos: [0, 0.078, -0.1] }, waist: { parent: 'hips', pos: [0, 0.084, -0.035] }, chest: { parent: 'waist', pos: [0, 0.083, 0.04] }, neck: { parent: 'chest', pos: [0, 0.09, 0.1] }, head: { parent: 'neck', pos: [0, 0.119, 0.156] }, earl: { parent: 'head', pos: [0.0165, 0.14, 0.15] }, earr: { parent: 'head', pos: [-0.0165, 0.14, 0.15] } };
  both((s, k) => { bones['f' + k] = { parent: 'chest', pos: [s * 0.02, 0.07, 0.078] }; bones['f' + k + '2'] = { parent: 'f' + k, pos: [s * 0.022, 0.036, 0.069] }; bones['b' + k] = { parent: 'hips', pos: [s * 0.021, 0.07, -0.103] }; bones['b' + k + '2'] = { parent: 'b' + k, pos: [s * 0.027, 0.037, -0.083] }; });
  const tp = (i) => [0, 0.079 - i * 0.002, -0.13 - i * 0.034], R = [0.0125, 0.0115, 0.011, 0.0115, 0.0115, 0.003]; for (let i = 0; i < TAIL; i++) bones['t' + i] = { parent: i ? 't' + (i - 1) : 'hips', pos: tp(i) };
  const neck = [{ a: [0, 0.088, 0.098], b: [0, 0.119, 0.154], r: 0.0265, r2: 0.0235, bone: 'neck' }];
  const body = [{ a: [0, 0.079, 0.085], b: [0, 0.082, 0.03], r: 0.031, r2: 0.029, bone: 'chest', sq: [0.92, 1.04, 1] }, { a: [0, 0.083, 0.025], b: [0, 0.085, -0.05], r: 0.028, r2: 0.03, bone: 'waist', sq: [0.92, 1.04, 1] }, { a: [0, 0.083, -0.06], b: [0, 0.075, -0.112], r: 0.0325, r2: 0.027, bone: 'hips', sq: [0.95, 1, 1] },
    ...both((s, k) => [{ a: [s * 0.02, 0.066, 0.078], b: [s * 0.022, 0.036, 0.069], r: 0.0155, r2: 0.0105, bone: 'f' + k, k: 0.012 }, { a: [s * 0.022, 0.036, 0.069], b: [s * 0.022, 0.012, 0.077], r: 0.0102, r2: 0.0088, bone: 'f' + k + '2', k: 0.006 }, { a: [s * 0.022, 0.0095, 0.079], b: [s * 0.0225, 0.0085, 0.094], r: 0.0095, r2: 0.0078, bone: 'f' + k + '2', k: 0.006 },
      { a: [s * 0.021, 0.069, -0.1], b: [s * 0.027, 0.038, -0.083], r: 0.0225, r2: 0.0135, bone: 'b' + k, k: 0.012 }, { a: [s * 0.027, 0.037, -0.083], b: [s * 0.027, 0.013, -0.106], r: 0.0115, r2: 0.0088, bone: 'b' + k + '2', k: 0.006 }, { a: [s * 0.027, 0.0095, -0.106], b: [s * 0.028, 0.0085, -0.072], r: 0.0096, r2: 0.0078, bone: 'b' + k + '2', k: 0.006 }]),
    ...Array.from({ length: TAIL }, (_, i) => ({ a: tp(i), b: tp(i + 1), r: R[i], r2: R[i + 1], bone: 't' + i, k: 0.008 }))];
  const head = [{ a: [0, 0.1265, 0.1645], r: 0.0235, bone: 'head', sq: [1.06, 0.9, 1.12] }, ...both((s) => ({ a: [s * 0.011, 0.1185, 0.168], r: 0.0138, bone: 'head', k: 0.01 })), { a: [0, 0.1225, 0.18], b: [0, 0.1165, 0.199], r: 0.0138, r2: 0.0088, bone: 'head', k: 0.01 }, { a: [0, 0.1195, 0.2075], r: 0.0042, bone: 'head', k: 0.003 }];
  const ears = both((s, k) => tube(bones, [[s * 0.0155, 0.139, 0.152, 0.0045, 0.0085], [s * 0.018, 0.1445, 0.151, 0.0035, 0.0098], [s * 0.0202, 0.15, 0.1495, 0.0026, 0.008], [s * 0.0215, 0.1532, 0.1485, 0.0012, 0.0034], [s * 0.0218, 0.154, 0.148, 0, 0]], 9, 10, { wide: [0.86, 0, -0.5 * s], bone: 'ear' + k, cup: 0.4, color: (t, c) => (c < 0.2 ? [0.84, 0.8, 0.72] : [0.66, 0.4, 0.37]), fur: () => 0.2 }));
  return sculpt({ bones, body, neck, head, extra: ears, cell: 0.0074, fine: 0.0048, layers: 6, k: 0.016, skinSoft: 0.006, seam: (x, y, z) => (z - 0.128) * 0.8 + (y - 0.106) * 0.5, color: (x, y, z) => {
    const f = z < -0.12 ? 1.25 : y < 0.03 ? 0.2 : z > 0.15 && y > 0.1 ? (z > 0.18 ? 0.14 : 0.4) : lerp(0.4, 0.95, smooth(0.03, 0.06, y)); return [...PAINT, f * (Math.hypot(Math.abs(x) - 0.0145, y - 0.1295, z - 0.1845) < 0.0095 ? 0.04 : 1)]; } });
});

// Numbers of a pose:   height, then the pitch of hips, waist, chest, neck, head as seen from outside | front legs: upper, lower | hind legs: upper, lower | tail
const POSE = { stand: [0.078, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.35], up: [0.062, -1.2, -1.42, -1.5, -1.0, 0, 0.75, 0.75, 1.25, -0.2, -0.95], bow: [0.074, -0.25, 0.1, 0.55, 0.5, 0.75, -0.5, 0.2, 0.25, 0, 0.5] };

/** An ermine: a stoat in its winter coat. It never walks if it can bound. */
export class Ermine {
  constructor({ env = null } = {}) {
    const model = ermineGeo(), { mesh, bones, skeleton } = instantiate(model, hide('ermine', env, ERMINE_PAINT)), f = new THREE.SkinnedMesh(model.shell, pelt('ermine', env, ERMINE_PAINT, { length: 0.0085, density: 900, stretch: 0.22 })); f.bind(skeleton, mesh.bindMatrix); f.receiveShadow = true; f.boundingSphere = mesh.boundingSphere; mesh.add(f);
    this.b = bones; this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; this.spin = new THREE.Group(); this.spin.position.y = 0.08; mesh.position.y = -0.08; this.spin.add(mesh); this.group.add(this.spin); this.tails = Array.from({ length: TAIL }, (_, i) => bones['t' + i]); this.q = Array.from({ length: 12 }, () => new Q());
    this.eyes = new Eyes('ermine', env, bones.head, model.bones.head.pos, { at: [0.0143, 0.1295, 0.1836], r: 0.0071, turn: 0.75, tilt: 0.12, slant: 0.1, iris: [0.018, 0.012, 0.01], rim: [0.012, 0.008, 0.007], size: 0.98, pupil: [0.7, 0.7], lid: [0.62, 0.57, 0.48], open: 0.95, under: 0.95 });
    this.p = POSE.stand.slice(); this.t = Math.random() * 60; this.phase = 0; this.v = 0; this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 0 }; this.blink = 2; this.lick = 0;
  }
  /** pose: 'stand', 'up' or 'bow'. bend curls the whole body to one side, roll turns it over like a sausage. */
  update(dt, { pose = 'stand', speed = 0, look = null, bend = 0, roll = 0 } = {}) {
    dt = Math.min(dt, 0.05); const t = (this.t += dt), b = this.b, p = this.p, T = POSE[pose], k = 1 - Math.exp(-11 * dt), n = this.q, G = this.gaze; for (let i = 0; i < p.length; i++) p[i] += (T[i] - p[i]) * k; this.v = damp(this.v, speed, 10, dt); const go = smooth(0.1, 0.8, this.v) * (pose === 'stand' ? 1 : 0); this.phase = (this.phase + dt * (1.7 + this.v * 0.55)) % 1;
    // Bounding: the back arches while the feet come together and stretches while they fly apart
    const ph = this.phase * TAU, arch = Math.sin(ph) * go, hop = Math.max(0, Math.sin(ph - 2.2)) * go, br = Math.sin(t * 5.2); this.spin.rotation.z = roll;
    if (look) { this.group.worldToLocal(v1.copy(look)); G.tx = clamp(Math.atan2(v1.x, v1.z - 0.1), -1.5, 1.5); G.ty = clamp(-Math.atan2(v1.y - (pose === 'up' ? 0.27 : 0.12), Math.hypot(v1.x, v1.z)), -0.8, 0.7); } else if ((G.next -= dt) < 0) { G.next = 0.35 + Math.random() * 1.1; G.tx = (Math.random() - 0.5) * 2.4; G.ty = (Math.random() - 0.5) * 0.5; } G.x = damp(G.x, G.tx, 14, dt); G.y = damp(G.y, G.ty, 14, dt);
    const up = clamp(-p[1] / 1.2), yaw = (c) => bend * c + G.x * up * c * 0.25; b.hips.position.set(0, p[0] + hop * 0.055 + arch * 0.012, -0.1 - up * 0.02); face(b.hips, n[10].identity(), n[0], p[1] - 0.42 * arch, yaw(-0.5)); face(b.waist, n[0], n[1], p[2] + 0.16 * arch, yaw(0.2)); face(b.chest, n[1], n[2], p[3] + 0.6 * arch, yaw(0.8)); b.chest.scale.setScalar(1 + br * 0.018);
    face(b.neck, n[2], n[3], p[4] + 0.15 * arch, yaw(1.1) + G.x * 0.5); face(b.head, n[3], n[4], p[5] + G.y + arch * 0.1, G.x + bend * 1.2, Math.sin(t * 0.9) * 0.12 * (1 - go));
    // Legs work in pairs. While it stands up straight, the front paws hang down
    const lag = (d) => Math.sin(ph + d) * go; for (const [s, k2] of [[1, 'l'], [-1, 'r']]) { const o = s * 0.12; b['f' + k2].rotation.set(p[6] - 0.95 * lag(0.9 + o) - 0.55 * arch, 0, s * up * 0.1); b['f' + k2 + '2'].rotation.x = -p[7] * 1.1 + Math.max(0, lag(2.3)) * 0.9; b['b' + k2].rotation.set(p[8] + 0.9 * lag(0.2 + o) + 0.3 * arch, 0, 0); b['b' + k2 + '2'].rotation.x = p[9] + Math.max(0, lag(-1.6)) * 0.8; }
    let q = n[0]; for (let i = 0; i < TAIL; i++) q = face(this.tails[i], q, n[5 + i], p[10] * (0.35 + i * 0.22) + arch * 0.3 - hop * 0.35, Math.sin(t * 6.5 - i * 0.7) * (0.12 + go * 0.1) * i * 0.5 - bend * 0.6 * i * 0.3);
    const e = Math.sin(t * 1.7) > 0.93 ? 0.3 : 0; b.earl.rotation.set(-go * 0.4, e, 0); b.earr.rotation.set(-go * 0.4, -e, 0); this.blink -= dt; if (this.blink < -0.09) this.blink = 1.4 + Math.random() * 3; this.eyes.set(this.blink < 0 ? 0 : 1);
  }
}
