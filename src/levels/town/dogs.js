import { Steps } from '../../entities/steps.js';
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU, wrapAngle } from '../../core/util.js';
import { instantiate, peltMaterial, shellInstances } from '../../world/creature.js';
import { sniffs } from '../../entities/kevinMoves.js';
import { Toy } from '../toy.js';
import { undo } from '../../entities/crowdfolk.js';
import { eyeMaterial, noseShape, tongueMaterial, tongueShape } from '../../entities/kevin.js';
import { face, Leg } from '../../entities/wild.js';

// The dogs of Commercial Street, on the leash. Their shapes and colors come ready made out of public/town/dogs.bin, see tools/town/dogs.mjs; here is how they stand, walk, sit and look about.

const V = THREE.Vector3, Q = THREE.Quaternion, v1 = new V(), v2 = new V(), TAILS = 5, rnd = (a, b) => a + (b - a) * Math.random();
let stock = null;
export async function fetchDogs() {
  const z = new Uint8Array(await (await fetch(import.meta.env.BASE_URL + 'town/dogs.bin')).arrayBuffer()), raw = z[0] === 0x1f && z[1] === 0x8b ? await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : z.buffer; // some servers unpack it on the way
  const hn = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hn))), at = 4 + hn; stock = {};
  for (const [name, B] of Object.entries(head.breeds)) {
    const lods = B.lods.map((L) => { const n = L.n, get = (o, w, T) => undo(raw, at + o, n, w, T), F = (a, w, f) => new THREE.BufferAttribute(Float32Array.from(a, f), w), g = new THREE.BufferGeometry(); g.setAttribute('position', F(get(L.pos, 3, Uint16Array), 3, (v, i) => L.box[i % 3][0] + (v / 65535) * L.box[i % 3][1])); g.setAttribute('normal', new THREE.BufferAttribute(get(L.nor, 3, Int8Array), 3, true)); g.setAttribute('lay', F(get(L.lays, 3, Int8Array), 3, (v) => (v / 127) * L.lay)); const p = get(L.pelt, 2, Uint8Array), q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { q[i * 4] = (p[i * 2] / 255) * L.len; q[i * 4 + 2] = p[i * 2 + 1] / 255; } g.setAttribute('pelt', new THREE.BufferAttribute(q, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(get(L.si, 4, Uint8Array)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(get(L.sw, 4, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(undo(raw, at + L.index, L.tris * 3, 1, Uint16Array), 1)); g.computeBoundingSphere();
      const cols = Object.fromEntries(Object.entries(L.col).map(([k, o]) => [k, F(get(o, 3, Uint8Array), 3, (v) => (v / 255) ** 2)])); return (coat) => { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.setAttribute('color', cols[coat]); c.boundingSphere = g.boundingSphere; return c; }; }); stock[name] = { ...B, lods };
  }
}

const POSES = {
  // dip: how much lower the body is. back: how much further back. p: tipped, positive is nose down. f, h: front and hind feet [forward, up, turned back, apart]. In parts of the height of the body
  stand: { dip: 0, back: 0, p: 0, waist: 0, hips: 0, neck: 0, head: 0, f: [0, 0, 0, 0], h: [0, 0, 0, 0], tail: 0, wag: 0.3, rate: 6 },
  sit: { dip: 0.12, back: 0.19, p: -0.7, waist: -0.1, hips: 0.1, neck: 0.18, head: 0.25, f: [-0.14, 0, 0, 0], h: [0.36, 0.05, -1.25, 0.08], tail: -0.1, wag: 0.35, rate: 4.5 },
  sniff: { dip: 0.05, back: 0, p: 0.14, waist: -0.04, hips: -0.04, neck: 1.05, head: 0.35, f: [0.02, 0, 0, 0], h: [0, 0, 0, 0], tail: 0.1, wag: 0.4, rate: 4 },
  greet: { dip: 0.1, back: 0.03, p: 0.16, waist: -0.02, hips: -0.04, neck: 0.75, head: 0.1, f: [0.12, 0, 0, 0.02], h: [0, 0, 0, 0], tail: 0.15, wag: 1, rate: 5 },
};
const KEYS = ['dip', 'back', 'p', 'waist', 'hips', 'neck', 'head', 'tail', 'wag'];
/** How each breed carries itself. tail: how it stands at the root, and how much more at each joint. jump: how lively */
const WAYS = { lab: { tail: [0.25, 0.02], lively: 1 }, doodle: { tail: [0.9, 0.3], lively: 1.1 }, frenchie: { tail: [0.1, 0], lively: 0.8 }, dachs: { tail: [0.3, 0.06], lively: 1 }, terrier: { tail: [1.15, 0.12], lively: 1.3 } };
let eyeG, noseG, tongueG, noseM; const mats = {};

/** One dog. It looks toward +z of its group, and the ground is at 0 */
export class Pooch {
  constructor(breed, coat, { low = false, scale = 1 } = {}) {
    const S = (this.S = stock[breed]), W = (this.W = WAYS[breed]); this.breed = breed; const k = breed + low, M = (mats[k] ||= { skin: peltMaterial({ tint: true, cell: S.strand, sheen: 0.06, glow: 0.3, bare: low, key: breed }), far: peltMaterial({ tint: true, cell: S.strand, sheen: 0.05, glow: 0.3, bare: true, key: breed }), hair: peltMaterial({ tint: true, layered: true, cell: S.strand, sheen: breed === 'doodle' ? 0.05 : 0.09, glow: 0.35, key: breed }) });
    const near = S.lods[0](coat), { mesh, bones, skeleton } = instantiate({ geo: near, bones: S.bones }, M.skin), far = new THREE.SkinnedMesh(S.lods[1](coat), M.far); far.bind(skeleton, mesh.bindMatrix); far.boundingSphere = mesh.boundingSphere; far.castShadow = far.receiveShadow = true; this.group = new THREE.Group(); this.group.add(mesh, far); this.group.scale.setScalar(scale); this.scale = scale; this.mesh = mesh; this.far = far; this.b = bones; this.fur = null;
    if (!low) { const f = new THREE.SkinnedMesh(shellInstances(near, S.curl ? 9 : 5), M.hair); f.bind(skeleton, mesh.bindMatrix); f.boundingSphere = mesh.boundingSphere; f.receiveShadow = true; this.group.add((this.fur = f)); }
    const on = (o, p, b = 'head') => { const q = S.bones[b].pos; o.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); bones[b].add(o); return o; }; eyeG ||= new THREE.SphereGeometry(1, 20, 16); noseG ||= noseShape(); noseM ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34 }); tongueG ||= tongueShape(); mats.eye ||= eyeMaterial({ value: 0 }); this.eyes = [1, -1].map((s) => { const e = on(new THREE.Mesh(eyeG, mats.eye), [s * S.eye[0], S.eye[1], S.eye[2]]); e.scale.setScalar(S.er); e.rotation.set(-0.04, s * 0.42, 0, 'YXZ'); return e; });
    const nose = on(new THREE.Mesh(noseG, noseM), S.nose); nose.scale.setScalar(S.ns); nose.rotation.x = -0.15; this.out = { value: new THREE.Vector2(0, 0) }; const t = on(new THREE.Mesh(tongueG, tongueMaterial(this.out)), [0, S.bones.jaw.pos[1] + S.er * 0.7, S.bones.jaw.pos[2] + S.er], 'jaw'); t.scale.setScalar((S.jaw[2] - S.bones.jaw.pos[2]) / 0.079); t.scale.x *= breed === 'lab' ? 0.72 : 0.85; if (breed === 'doodle') { t.position.z += 0.014; t.position.y += 0.004; } this.tongue = t; this.small = [...this.eyes, nose, t];
    const L = (n, s, q, bend) => new Leg(S.bones, bones, [n, n + '2', n + '3'], [s * q[0], q[1], q[2]], bend); this.legs = [L('fl', 1, S.soles[0], -1), L('fr', -1, S.soles[0], -1), L('bl', 1, S.soles[1], 1), L('br', -1, S.soles[1], 1)]; this.h = S.bones.body.pos[1]; this.reach = S.bones.fl.pos[1] * 0.42;
    this.p = { ...POSES.stand, f: [0, 0, 0, 0], h: [0, 0, 0, 0] }; this.t = Math.random() * 60; this.phase = Math.random(); this.steps = new Steps([[0, 3], [1, 2]], { secs: 0.2, far: 0.24, most: 0.62 }); this.v = 0; this.yaw = 0; this.spin = 0; this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 1 }; this.wagK = 0.2; this.wagT = 0; this.pant = 0; this.blink = 2; this.open = 1; this.M = [0, 1].map(() => ({ m: new THREE.Matrix4(), inv: new THREE.Matrix4(), q: new Q(), pitch: 0 })); this.q = Array.from({ length: TAILS + 2 }, () => new Q()); this.detail(true);
  }
  /** near: with all its hair */
  detail(near) { if (this.near === near) return; this.near = near; this.mesh.visible = near; /* the materials are shared by all of a breed */ if (this.fur) this.fur.visible = near; this.far.visible = !near; for (const o of this.small) o.visible = near; }
  /** Where the leash is tied, out in the world */
  collar(out) { const n = this.S.neck; return this.b.neck.localToWorld(out.set(0, n[2] * 0.55, -n[2] * 0.62)); }
  noseAt(out) { const n = this.S.nose, h = this.S.bones.head.pos; return this.b.head.localToWorld(out.set(0, n[1] - h[1], n[2] - h[2])); }
  #stride(off, duty, travel, lift) { const f = (this.phase + off) % 1, on = f < duty, q = on ? f / duty : (f - duty) / (1 - duty); return on ? [travel * (0.5 - q), 0, smooth(0.7, 1, q) * 0.4] : [travel * (smooth(0, 1, q) - 0.5), Math.sin(q * Math.PI) * lift, Math.sin(Math.min(1, q * 1.25) * Math.PI) * 1.05 * (1 - q * 0.4) + (1 - smooth(0, 0.3, q)) * 0.4]; }
  /** Turning on the spot: each paw stays where it stands, or steps over (steps.js) */
  #stands(i, x, y, z, toe) { const w = this.steps.off[i], up = this.steps.up[i], c = Math.cos(w), s = Math.sin(w); return [x * c + z * s, y + up * 0.11 * this.h, z * c - x * s, toe + up * 0.35]; }
  /** speed in m/s. look: a place in the world. pant, wag: 0 to 1 */
  update(dt, { speed = 0, pose = 'stand', look = null, pant = 0, wag = null } = {}) {
    dt = Math.min(dt, 0.05); const { b, S, h, W } = this, t = (this.t += dt), T = POSES[pose] || POSES.stand, P = this.p, k = 1 - Math.exp(-T.rate * dt), R = S.bones; for (const n of KEYS) P[n] += (T[n] - P[n]) * k; for (const n of ['f', 'h']) for (let i = 0; i < 4; i++) P[n][i] += (T[n][i] - P[n][i]) * k;
    const yaw = this.group.rotation.y; this.yaw = yaw; this.v = damp(this.v, speed / this.scale, 9, dt); this.steps.update(dt, yaw, this.v < 0.12 && T === POSES.stand ? 1 : 0); const v = this.v, go = smooth(0.03, 0.3, v), u = v / Math.sqrt(9.8 * h * 1.1), trot = smooth(0.42, 0.62, u), duty = lerp(0.63, 0.46, trot), travel = Math.min(this.reach * (0.9 + u * 1.5), (v * duty) / 0.9), f = travel > 1e-4 ? (v * duty) / travel : 0; this.phase = (this.phase + dt * f) % 1; const ph = this.phase * TAU;
    // Wagging starts at the shoulders and grows toward the back
    this.wagK = damp(this.wagK, wag ?? T.wag, 3, dt); this.wagT += dt * lerp(7, 15, clamp(this.wagK)) * W.lively ** 0.5; const wg = Math.sin(this.wagT) * this.wagK, hip = wg * (this.breed === 'frenchie' ? 0.17 : 0.11) * smooth(0.35, 1, this.wagK), breath = Math.sin(t * 2.1), pn = (this.pant = damp(this.pant, pant, 2, dt)), puff = Math.sin(t * 24);
    b.body.position.set(0, h * (1 - P.dip) + trot * go * Math.abs(Math.sin(ph)) * h * 0.035 - go * h * 0.012 + pn * puff * 0.0012, R.body.pos[2] - P.back * h); b.body.rotation.set(P.p, -hip * 0.35 + Math.sin(ph) * go * (1 - trot) * 0.03, Math.sin(ph) * go * (1 - trot) * 0.025); b.waist.rotation.set(P.waist, hip * 0.6 - Math.sin(ph) * go * (1 - trot) * 0.05, 0); b.hips.rotation.set(P.hips, hip, Math.cos(ph) * go * (1 - trot) * 0.05); b.waist.scale.setScalar(1 + breath * 0.007 + pn * puff * 0.01);
    { const [F, H] = this.M; b.body.updateMatrix(); b.waist.updateMatrix(); b.hips.updateMatrix(); F.m.copy(b.body.matrix); F.q.copy(b.body.quaternion); H.m.multiplyMatrices(F.m, b.waist.matrix).multiply(b.hips.matrix); H.q.copy(F.q).multiply(b.waist.quaternion).multiply(b.hips.quaternion); for (const o of this.M) { o.inv.copy(o.m).invert(); const e = o.m.elements; o.pitch = Math.atan2(-e[9], Math.hypot(e[8], e[10])); } }
    // The head goes where it wants to look
    const G = this.gaze, free = pose === 'sniff' ? 0.15 : 1; if (look) { this.group.worldToLocal(v1.copy(look)); const e = v2.set(0, S.head[0], S.head[1]); G.tx = clamp(Math.atan2(v1.x, v1.z - e.z * 0.6), -1.3, 1.3); G.ty = clamp(-Math.atan2(v1.y - e.y, Math.hypot(v1.x, v1.z - e.z * 0.6)), -0.85, 0.7); G.next = 1; } else if ((G.next -= dt) < 0) { G.next = rnd(1, 4.5); G.tx = rnd(-0.8, 0.8) * (go > 0.5 ? 0.4 : 1); G.ty = rnd(-0.15, 0.18); } G.x = damp(G.x, G.tx * free, 5, dt); G.y = damp(G.y, G.ty * free, 5, dt);
    const nod = go * Math.sin(ph * 2 + 0.6) * lerp(0.035, 0.02, trot); face(b.neck, this.M[0].q, this.q[0], P.neck * (1 - go * 0.2) + G.y * 0.35 + nod + go * 0.1, G.x * 0.45, 0); face(b.head, this.q[0], this.q[1], P.head + G.y - nod, G.x, Math.sin(t * 0.43 + this.phase) * 0.06 * (1 - go) * free);
    // Legs. Walk: one foot after the other. Trot: opposite corners together
    const walk = [0.25, 0.75, 0, 0.5], diag = [0.5, 1, 0, 0.5]; this.legs.forEach((L, i) => { const hind = i > 1, side = i % 2 ? -1 : 1, M = this.M[hind ? 1 : 0], [x, , z] = L.sole, F = hind ? P.h : P.f, [dz, dy, toe] = this.#stride(lerp(walk[i], diag[i], trot) + 1, duty, travel, h * lerp(0.09, 0.15, trot)); L.plant(M.inv, M.pitch, ...this.#stands(i, x * (1 - go * 0.22) + side * F[3] * h, dy * go + F[1] * h, z + F[0] * h + dz * go, toe * go + F[2])); });
    let q = this.M[1].q; for (let i = 0; i < TAILS; i++) { const c = (i + 1) / TAILS; q = face(b['t' + i], q, this.q[2 + i], W.tail[0] + W.tail[1] * i + P.tail - Math.min(0, P.p) * 0 + smooth(0.4, 1, this.wagK) * 0.18, wg * (0.4 + c * 0.55) + Math.sin(t * 1.1 - i * 0.5) * 0.05 * c, 0); }
    // Ears swing with every step, the ones that stand up turn to what they hear
    for (const [s, n] of [[1, 'earl'], [-1, 'earr']]) { const e = b[n].rotation; if (this.breed === 'frenchie') e.set(this.wagK * -0.16, s * -G.x * 0.25, s * (0.05 + this.wagK * 0.12)); else e.set(go * Math.cos(ph * 2) * 0.07 - P.neck * 0.25, 0, s * (Math.max(0, Math.sin(ph * 2 + 0.8)) * go * lerp(0.08, 0.2, trot) + 0.02)); }
    b.jaw.rotation.x = smooth(0.1, 0.8, pn) * (0.34 + 0.04 * puff); this.out.value.set(smooth(0.2, 0.7, pn), pn * puff); this.tongue.visible = this.near && pn > 0.12; if ((this.blink -= dt) < -0.14) this.blink = rnd(1.8, 5.5); this.open = damp(this.open, this.blink < 0 ? 0.08 : 1, 34, dt); for (const e of this.eyes) e.scale.y = S.er * this.open;
  }
}

// ---- Who has a dog, and what its person says about it. The party is found by who walks in it and where: see PARTIES in folk.js
const L = (who, breed, coat, name, leash, says, scale = 1, where = 'street') => ({ who, breed, coat, name, leash, says, scale, where });
export const LEASHED = [
  L('beard sixty', 'doodle', 'apricot', 'Biscuit', '#c2452f', 'That\u2019s Biscuit. He\u2019s only one, and we already need a bigger car.'), L('pink bun', 'frenchie', 'fawn', 'Clem', '#2f7f86', 'This is Clem. She\u2019s wagging, there just isn\u2019t much to see.'),
  L('dad mom boy', 'lab', 'yellow', 'Moxie', '#27508a', 'Moxie, sit. Sit. Well, she knows you\u2019re a friend.'), L('curls', 'dachs', 'red', 'Frank', '#e0b03c', 'Frank doesn\u2019t like everybody. He likes you.'), L('tank blond', 'terrier', 'tan', 'Pip', '#d8583f', 'Gently, Pip. That\u2019s a cat, and she was here first.'),
  L('silver straw', 'doodle', 'silver', 'Olive', '#7a3560', 'Olive\u2019s fourteen. She\u2019s been saying hello on this street all her life.', 0.72), L('teal', 'frenchie', 'pied', 'Dot', '#3f7fa0', 'Dot, look, somebody your size.'), L('fringe plum', 'lab', 'black', 'Juniper', '#b8443a', 'Careful, Juniper\u2019s wet. She\u2019s just been in the harbor.'),
  L('cap red', 'dachs', 'blacktan', 'Otto', '#5a7a52', 'Otto, say hello. Good boy.', 1, 'pier'), L('silver2 straw2', 'lab', 'chocolate', 'Hazel', '#d8a83a', 'Hazel\u2019s waiting for the ferry. She doesn\u2019t get on, she just likes to see who gets off.', 1, 'pier'),
];
/** The cat of this game is a big one. A little larger than life, the small ones suit her better, and beside people nobody sees it */
const SIZE = { lab: 1.12, doodle: 1.12, frenchie: 1.36, dachs: 1.34, terrier: 1.32 }; for (const d of LEASHED) d.scale *= SIZE[d.breed];
/** How far to the side of its person a dog walks */
export const ASIDE = 0.52;
const KNOTS = 10, up = new V(0, 1, 0), a1 = new V(), a2 = new V(), n1 = new V(), n2 = new V();

/** The dog's picture beside what its owner says */
const cameo = (f) => `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="dog-${f}"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${import.meta.env.BASE_URL}town/dog_${f}.avif" width="100" height="120" clip-path="url(#dog-${f})"/><ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`;

/** A leash: a thin band between two places that sags when they are close together */
class Leash {
  constructor(scene, color) { const n = (KNOTS + 1) * 4, g = (this.g = new THREE.BufferGeometry()), ix = []; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < KNOTS; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4); ix.push(a, b, a + 4, b, b + 4, a + 4); } g.setIndex(ix); this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.userData.noWall = true; scene.add(this.mesh); }
  draw(a, b, floor, LONG) {
    const d = a.distanceTo(b), sag = 0.62 * Math.sqrt(Math.max(0, LONG * LONG - d * d)) * 0.7, at = (t, o) => { o.lerpVectors(a, b, t); o.y = Math.max(floor + 0.012, o.y - 4 * t * (1 - t) * sag); return o; }; n1.subVectors(b, a).cross(up).normalize(); for (let i = 0; i <= KNOTS; i++) { const t = i / KNOTS; at(t, a1); at(Math.min(1, t + 0.05), a2).sub(at(Math.max(0, t - 0.05), n2)).normalize(); n2.crossVectors(n1, a2); [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([u, v], j) => { const o = (i * 4 + j) * 3; for (const [c, k] of [['x', 0], ['y', 1], ['z', 2]]) { this.pos[o + k] = a1[c] + n1[c] * u * 0.0032 + n2[c] * v * 0.008; this.nor[o + k] = n1[c] * u + n2[c] * v; } }); } this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}

/** All of them. She can go up to each dog, nose to nose, and its person says who it is */
export class Dogs extends Toy {
  constructor(level, folk) {
    super(level, 'dogs'); this.folk = folk; const low = level.game.settings.quality === 'low'; this.list = [];
    for (const D of LEASHED) {
      const g = folk.parties.find((q) => q.leashed === D); if (!g) continue; const dog = new Pooch(D.breed, D.coat, { low, scale: D.scale }), owner = g.who[1] || g.who[0], k = owner.tall; owner.arms = { ...owner.arms, L: { at: new V(0.3 / k, 0.98 / k, 0.17), z: new V(0.05, -0.55, 0.8), y: new V(1, 0.15, 0.1), out: 0.8 } };
      const o = { D, g, dog, owner, x: 0, z: 0, y: 0, yaw: 0, v: 0, still: 0, mood: 'stand', moodT: 3, pull: new V(), hand: new V(), lead: new Leash(level.scene, D.leash) }; dog.group.userData.noWall = true; level.scene.add(dog.group); this.list.push(o); o.body = level.physics.addCylinder({ x: 0, z: 0, r: 0.15, top: 1, bottom: 0, tag: 'nocam' }); o.body.soft = true; owner.after = () => { owner.on_(9, 0, -0.085, 0.025, o.hand); o.held = true; };
      const n = dog.S.neck, ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.085, 8, 36), new THREE.MeshStandardMaterial({ color: D.leash, roughness: 0.6 })); const r = lerp(n[2], n[3], 0.45) + dog.S.len * (dog.S.curl ? 0.55 : 0.75); ring.scale.set(r * 0.95, r * 1.02, r * 1.6); ring.position.set(0, (dog.S.head[0] - n[0]) * 0.38, (dog.S.head[1] - n[1]) * 0.38 - 0.004); ring.rotation.x = Math.PI / 2 - Math.atan2(dog.S.head[0] - n[0], dog.S.head[1] - n[1]) + Math.PI / 2; dog.b.neck.add(ring); dog.small.push(ring);
    }
    level.activities.push({ id: 'dogs', name: 'The dogs on the street', hint: 'On the leash, up and down Commercial Street and out on the pier. Go up to one and click', cap: this.list.length * 2, got: 0 }); level.toys.push(this);
  }
  #far(o, c) { return Math.hypot(o.x - c.x, o.z - c.z); }
  update() {} // they move after their people have: see walk()
  /** After everybody has moved */
  walk(dt) {
    const G = this.game, c = this.cat, H = this.level; for (const o of this.list) {
      const { g, dog, owner, D } = o, on = owner.on, d = this.#far({ x: owner.pos.x, z: owner.pos.z }, c.pos); if (!on || d > 62) { dog.group.visible = o.lead.mesh.visible = false; o.body.on = false; o.fresh = false; continue; }
      const cs = Math.cos(owner.yaw), sn = Math.sin(owner.yaw), go = g.v > 0.12, dc = this.#far(o, c.pos), meets = this.meet?.o === o;
      // Beside its person and a little ahead, now here and now there; toward a cat if there is one
      o.t = (o.t ?? Math.random() * 20) + dt; const small = dog.S.head[0] * D.scale < 0.4, ax = ASIDE + 0.07 * Math.sin(o.t * 0.31), az = (small ? 0.28 : 0.42) + 0.16 * Math.sin(o.t * 0.23 + 1), to = v1.set(owner.pos.x + ax * cs + az * sn, 0, owner.pos.z - ax * sn + az * cs), want = dc < 3.4 && c.pos.y < owner.pos.y + 0.8 && !c.host ? smooth(3.4, 1.6, dc) * 0.3 : 0; v2.set(c.pos.x - to.x, 0, c.pos.z - to.z); const l = v2.length() || 1; o.pull.x = damp(o.pull.x, (v2.x / l) * want, 1.6, dt); o.pull.z = damp(o.pull.z, (v2.z / l) * want, 1.6, dt); to.x += o.pull.x; to.z += o.pull.z;
      const jump = !o.fresh || Math.hypot(to.x - o.x, to.z - o.z) > 2.6; if (jump) { o.x = to.x; o.z = to.z; o.yaw = owner.yaw; o.fresh = true; o.y = owner.pos.y; } let vx = 0, vz = 0; if (!meets && !jump && dt > 0) { const ex = to.x - o.x, ez = to.z - o.z, e = Math.hypot(ex, ez), top = Math.min(2.4, e * 2.6 + (go ? g.v * 0.55 : 0)); if (e > (go ? 0.01 : 0.14) || o.v > 0.12) { const s = Math.min(1, (top * dt) / (e || 1)); vx = (ex * s) / dt; vz = (ez * s) / dt; o.x += ex * s; o.z += ez * s; } }
      // Never into her
      const nx = o.x - c.pos.x, nz = o.z - c.pos.z, near = Math.hypot(nx, nz), room = 0.34 + dog.S.head[1] * D.scale * 0.7; if (!meets && near < room && near > 0.01 && Math.abs(c.pos.y - o.y) < 0.5) { o.x += (nx / near) * (room - near) * Math.min(1, dt * 6); o.z += (nz / near) * (room - near) * Math.min(1, dt * 6); }
      o.v = damp(o.v, Math.hypot(vx, vz), 8, dt); const y = H.physics.ground(o.x, o.z, owner.pos.y + 0.5, 0).y; o.y = jump ? y : damp(o.y, y, 12, dt); const face_ = o.v > 0.25 ? Math.atan2(vx, vz) : meets ? Math.atan2(c.pos.x - o.x, c.pos.z - o.z) : dc < 3 && want > 0.1 ? Math.atan2(c.pos.x - o.x, c.pos.z - o.z) : o.yaw; o.yaw += wrapAngle(face_ - o.yaw) * (1 - Math.exp(-(o.v > 0.25 ? 6 : 3) * dt));
      const P = dog.group.position.set(o.x, o.y, o.z); dog.group.rotation.y = o.yaw; dog.group.visible = true; o.still = o.v > 0.15 ? 0 : o.still + dt; if ((o.moodT -= dt) < 0) { o.moodT = rnd(4, 9); o.mood = Math.random() < 0.45 ? 'sit' : Math.random() < 0.5 ? 'sniff' : 'stand'; } const pose = meets ? (dog.S.nose[1] * D.scale > 0.5 ? 'greet' : 'stand') : o.still > 1.2 && dc > 2.6 ? o.mood : o.still > 3 && dc <= 2.6 && dog.breed !== 'frenchie' ? 'sit' : 'stand', sees = meets || (dc < 5 && G.state !== 'title');
      dog.detail(d < 7.5 + (dog.near ? 1 : 0)); if (d < 20 || (o.skip = !o.skip)) dog.update(d < 20 ? dt : dt * 2, { speed: o.v, pose, look: sees ? (o.eye ||= new V()).copy(meets && this.meet.nose ? this.meet.nose : c.pos).setY(meets && this.meet.nose ? this.meet.nose.y : c.pos.y + 0.45) : null, pant: dog.breed === 'lab' || dog.breed === 'doodle' ? (meets ? 0 : 0.8) : dog.breed === 'terrier' && go ? 0.7 : 0, wag: meets ? 1 : dc < 3.4 ? 0.8 : null });
      const free = this.folk.jam > 0.5 && dc < 0.8; o.body.on = !free && !meets; if (o.body.on) { H.physics.move(o.body, o.x + Math.sin(o.yaw) * 0.04, o.z + Math.cos(o.yaw) * 0.04); o.body.t0 = o.y + 0.9; /* nobody stands on a dog, not even the dog itself */ o.body.b0 = o.y; }
    }
  }
  /** Right before each picture, when the people have their hands where they belong */
  see() { for (const o of this.list) { if (!o.dog.group.visible) continue; const show = o.owner.fresh && o.held; o.lead.mesh.visible = show; if (!show) continue; o.dog.group.updateMatrixWorld(true); const c = o.dog.collar(v2); /* as long as it has to be for the height of the dog, and a little more */ o.long ||= Math.hypot(0.98 - o.dog.S.head[0] * o.D.scale * 0.8, 0.62) + 0.05; if (o.hand.distanceTo(c) > o.long * 1.7) { o.lead.mesh.visible = false; continue; } /* somebody just came back at the other end of the street */ o.lead.draw(o.hand, c, o.y, o.long); } }

  target(p) {
    if (p.host || !p.grounded || this.rest > 0) return null; let best = null, bd = 1.7; for (const o of this.list) { if (!o.dog.group.visible) continue; const d = this.#far(o, p.pos); if (d < bd && Math.abs(p.pos.y - o.y) < 0.6) { bd = d; best = o; } } if (!best) return null; const met = this.game.noted('dg_' + best.D.name.toLowerCase());
    return { pos: (best.head ||= new V()).set(best.x + Math.sin(best.yaw) * 0.2, best.y + best.dog.S.head[0] * best.D.scale * 0.8, best.z + Math.cos(best.yaw) * 0.2), label: met ? `Say hello to ${best.D.name}` : 'Say hello to the dog', range: 1.7, weight: 0.1, act: () => this.#hello(best, p) };
  }
  markers() { const G = this.game; return this.list.filter((o) => o.dog.group.visible && !G.noted('dg_' + o.D.name.toLowerCase())).map((o) => ({ pos: new V(o.x, o.y + 0.9, o.z), label: 'A dog' })); }
  /** She steps up to it, and they touch noses */
  #hello(o, p) {
    const a = Math.atan2(o.x - p.pos.x, o.z - p.pos.z), w = o.owner.pos, s = (w.x - o.x) * Math.cos(a) - (w.z - o.z) * Math.sin(a) > 0 ? -1 : 1; this.meet = { o, t: 0, near: 0 }; o.g.stop = Math.max(o.g.stop, 5); o.g.face = null; /* seen from the side where nobody stands */ this.view = { yaw: a + (s * Math.PI) / 2, pitch: 0.2, dist: 2.3, look: new V().copy(p.pos).setY(p.pos.y + 0.12), fov: 50 }; p.attach(this);
  }
  get exit() { return 'Step back'; }
  control(dt, p, input, mv) {
    const M = this.meet, o = M.o, G = this.game, t = (M.t += dt), n = o.dog.noseAt(v1), m = p.model, c = m.noseWorld(v2), a = Math.atan2(o.x - p.pos.x, o.z - p.pos.z); o.g.stop = Math.max(o.g.stop, 1.2);
    // Nose to nose: as far as it still is, and as high or low as the other one is
    const ex = n.x - Math.sin(a) * 0.045 - c.x, ez = n.z - Math.cos(a) * 0.045 - c.z, e = Math.hypot(ex, ez), go = Math.min(e, Math.min(1.3, e * 5) * dt); if (t > 0.1 && e > 1e-4) { p.pos.x += (ex / e) * go; p.pos.z += (ez / e) * go; } p.pos.y = damp(p.pos.y, this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.3, 0).y, 12, dt); p.yaw += wrapAngle(a - p.yaw) * (1 - Math.exp(-8 * dt)); const step = go / Math.max(dt, 1e-3); p.hostSpeed = step > 0.12 ? step : 0; const close = e < 0.35; p.pose = close ? 'nose' : 'walk'; m.sip = 0; if (close) { m.dip = clamp((m.dip || 0) + (c.y - n.y - 0.01) * 5 * dt, -0.6, 1.5); M.near += dt; } p.gaze = (this.at ||= new V()).copy(n); this.view.look.set((p.pos.x + o.x) / 2, p.pos.y + 0.12, (p.pos.z + o.z) / 2) /* low, so that the two stand above the words */; (M.nose ||= new V()).copy(c);
    if ((M.near > 0.7 || t > 3) && !M.done) { M.done = true; const D = o.D, k = 'dg_' + D.name.toLowerCase(), first = !G.noted(k); sniffs(G.audio, 1, 3); G.particles.hearts(v2.copy(n).setY(n.y + 0.2), 4); p.happy = Math.max(p.happy, 3); const w = o.owner, voice = w.sex === 'f' ? 205 : 118; if (first) { G.note(k); this.earn(2, D.name, v2.copy(n).setY(n.y + 0.4)); this.level.later(0.7, () => { const s = G.audio.murmur(D.says, voice, true) || 2; w.say = s; G.hud.say(`${D.name}\u2019s owner`, D.says, s + 2.6, { portrait: cameo(D.name.toLowerCase()) }); }); if (this.list.every((q) => G.noted('dg_' + q.D.name.toLowerCase()))) this.level.later(6.5, () => { G.audio.gain(6); G.hud.hint('You\u2019ve met all the dogs on Commercial Street and the pier', 5); }); } }
    return !(t > 0.5 && (mv.mag > 0.4 || input.hit('jump') || (t > 1.5 && input.hit('act')))) && t < 5;
  }
  released(p) { p.gaze = null; p.model.dip = p.model.sip = 0; p.hostSpeed = 0; if (this.meet) this.meet.o.moodT = 4; this.meet = null; this.rest = 1; this.level.later(1, () => { this.rest = 0; }); }
}
