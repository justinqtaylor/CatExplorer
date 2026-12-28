import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { patch, shared } from '../world/materials.js';
import { PET, POSES } from '../entities/islander.js';
import { aim, frame } from '../entities/hermit.js';
import { clamp, damp, lerp, smooth } from '../core/util.js';

// Real people for Salt Cay: models with skin, faces, hands and clothes in place of the sculpted ones in entities/islander.js, and with the same outside. Fetched and put in place by folk.js, built by tools/people.

const V = THREE.Vector3, Q = THREE.Quaternion, E = new THREE.Euler(), UP = new V(0, 1, 0), HALF = Math.PI / 2;
const BASE = import.meta.env.BASE_URL + 'photo/people/', LOAD = new GLTFLoader(); export const stock = new Map(), pics = new Map();
/** Who there is, and which pictures they wear. open: one can look into the collar and the sleeves, so the cloth has an inside too. ahead: how far they sit in front of the sculpted one, for arms that would not reach the wheel. */
const crew = (who, more) => ({ head: who + '_head', body: who + '_body', open: true, ...more }), polo = { body_n: 'polo' }, dress = { hair: 'hair', body_n: 'dress' }, straw = { hat_n: 'straw' };
const WHO = { elder: { head: 'elder_head', body: 'elder_body', hat: 'straw' }, sitterA: { head: 'sitterA_head', body: 'sitterA_body', hair: 'hair' }, sitterB: { head: 'sitterB_head', body: 'sitterB_body', hair: 'hair' },
  weaver: crew('weaver', { hat: 'weaver_hat', ...dress, ...straw }), shopper: crew('shopper', polo), keeper: crew('keeper', dress), diver: crew('diver', polo), tender: crew('tender', polo), barman: crew('barman', polo), barlady: crew('barlady', dress), lapman: crew('lapman', { hat: 'lapman_hat', ...polo, ...straw }), cart0: crew('cart0', polo), cart1: crew('cart1', polo), cart1b: crew('cart1b', { hat: 'cart1b_hat', ...dress, ...straw }), cart2: crew('cart2', dress), cart3: crew('cart3', { hat: 'cart3_hat', ...polo, ...straw }), pilot: crew('pilot', { ahead: 0.075 }), fire: crew('fire', { ahead: 0.085 }) };

// ---- Loading
const rest = () => new Promise((ok) => setTimeout(ok, 60)); // one picture at a time goes to the graphics card, with some frames between
async function get(name) { const r = await fetch(BASE + name, { priority: 'low' }); if (!r.ok) throw new Error(`${name} (${r.status})`); return r; }
let line = Promise.resolve();
async function picture(name, color, renderer) {
  const b = await createImageBitmap(await (await get(name + '.avif')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new THREE.Texture(b); t.flipY = false; t.wrapS = THREE.RepeatWrapping; if (/straw|hat/.test(name)) t.repeat.x = 4; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  await (line = line.catch(() => {}).then(() => { renderer.initTexture(t); return rest(); })); return t;
}
/** Everything that one of them needs. */
export async function fetchOne(who, renderer) {
  const W = WHO[who], pic = (n, c) => { const k = n + (n === 'hair' ? '' : c ? '_c' : '_n'); if (!pics.has(k)) pics.set(k, picture(k, c, renderer)); return pics.get(k); }, kinds = ['head', 'body', 'hat', 'hair'].filter((k) => W[k]);
  const [g, ...T] = await Promise.all([get((W.model || who) + '.bin').then((r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then((b) => LOAD.parseAsync(b, '')), ...kinds.flatMap((k) => [pic(W[k], k !== 'hair'), k === 'hair' ? null : pic(W[k + '_n'] || W[k], false)])]); stock.set(who, { scene: g.scene, notes: g.asset.extras, pics: Object.fromEntries(kinds.map((k, i) => [k, [T[i * 2], T[i * 2 + 1]]])) });
}
/** The real one for an Islander, in the pose and mood that one is in now. */
export function person(i) { const p = new Person(i.env, i.L, i.mood); p.stroke = i.stroke; p.splash = i.splash || 0; return p; }

// ---- Skin and cloth
/** The small picture holds the relief in red and green and the roughness in blue. The color of a vertex says how much of the sky it sees. Skin (smoother than any cloth, rougher than an eye) lets a little red light through where the sun just grazes it. */
const flesh = (m) => patch(m, { fragReplace: {
  color_fragment: 'float sky = clamp(vColor.a, .02, 1.);\n#ifdef DOUBLE_SIDED\nif (!gl_FrontFacing) sky *= .3;\n#endif\ndiffuseColor.rgb *= mix(.80, 1., sky);',
  normal_fragment_maps: 'vec4 pN = texture2D(normalMap, vNormalMapUv); vec3 mN = vec3(pN.xy*2. - 1., 0.); mN.xy *= normalScale; mN.z = sqrt(max(.05, 1. - dot(mN.xy, mN.xy))); normal = normalize(tbn*mN); roughnessFactor = clamp(roughness*pN.b, .05, 1.); float skin = smoothstep(.76, .66, pN.b)*step(.2, pN.b);' },
frag: { lights_fragment_begin: `
#if NUM_DIR_LIGHTS > 0
  { float g = dot(nonPerturbedNormal, directLight.direction); reflectedLight.directDiffuse += directLight.color*diffuseColor.rgb*skin*smoothstep(-.3, .12, g)*smoothstep(.6, .05, g)*vec3(.055, .018, .008); }
#endif`, aomap_fragment: 'reflectedLight.indirectDiffuse *= mix(vec3(1.), pow(vec3(sky), vec3(1.) - .25*diffuseColor.rgb*skin), .95); reflectedLight.indirectSpecular *= sky*sky;' }, key: 'people-flesh' });
/** Hair: ribbons with strands. The picture holds how light a strand is, which way it faces, how deep it lies and where there is only air; the vertices bring the color. Two streaks of light run across the strands, and the loose ends move with the wind. */
const strands = (m) => patch(m, { uniforms: { uTime: shared.uTime }, vertHead: 'uniform float uTime;', vertReplace: { begin_vertex: 'vec3 transformed = position; { vec3 q = position*24.; transformed += (sin(uTime*2.3 + q.y + q.x)*vec3(1., .1, .3) + sin(uTime*5.1 + q.z*2. + q.x*3.)*vec3(.3, .1, .5) + vec3(-.5, .1, -.2)*sin(uTime*.7))*float(skinIndex.y)*.00055; }' },
  fragReplace: {
    map_fragment: 'vec4 hA = texture2D(map, vMapUv); float mip = max(0., .5*log2(max(dot(dFdx(vMapUv), dFdx(vMapUv)), dot(dFdy(vMapUv), dFdy(vMapUv)))*1048576.)); diffuseColor.a = hA.a*(1. + mip*.3); vec3 tone = vColor.rgb*vColor.rgb; float sky = clamp(vColor.a, .05, 1.); diffuseColor.rgb = tone*(.30 + 1.15*hA.r)*mix(.45, 1., hA.b)*mix(.55, 1., sky);',
    color_fragment: '', normal_fragment_begin: 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; vec3 along; { vec3 p1 = dFdx(vViewPosition), p2 = dFdy(vViewPosition); vec2 u1 = dFdx(vMapUv), u2 = dFdy(vMapUv); along = p2*u1.x - p1*u2.x; float l = length(along); along = l > 1e-12 ? along/l : vec3(0., 1., 0.); vec3 q = cross(along, normal); normal = normalize(normal + q/max(length(q), .05)*(hA.g - .5)*1.3); }' },
  frag: { lights_fragment_begin: `
#if NUM_DIR_LIGHTS > 0
  { vec3 h = normalize(directLight.direction + geometryViewDir), n = nonPerturbedNormal; float g = smoothstep(-.35, .55, dot(n, directLight.direction)), s1 = dot(normalize(along + n*((hA.r - .5)*.22 + .06)), h), s2 = dot(normalize(along + n*((hA.r - .5)*.30 - .10)), h);
  reflectedLight.directSpecular += directLight.color*g*mix(.35, 1., hA.b)*(pow(max(0., 1. - s1*s1), 60.)*vec3(.040) + pow(max(0., 1. - s2*s2), 14.)*tone*.55); float back = pow(max(0., dot(-directLight.direction, geometryViewDir)), 6.); reflectedLight.directDiffuse += directLight.color*tone*(back*.35 + .06*g); }
#endif`, aomap_fragment: 'reflectedLight.indirectDiffuse *= sky*mix(.6, 1., hA.b); reflectedLight.indirectSpecular *= sky*sky*.4;' }, key: 'people-hair' });
const made = new Map();
function material(kind, pics, env, open) { const [map, normalMap] = pics, key = map.uuid; if (!made.has(key)) made.set(key, kind === 'hair' ? strands(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .62, side: THREE.DoubleSide, alphaTest: .42, envMap: env, envMapIntensity: .3 })) : flesh(new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(1, -1), vertexColors: true, roughness: 1, envMap: env, envMapIntensity: 0.42, side: open ? THREE.DoubleSide : THREE.FrontSide, shadowSide: THREE.BackSide }))); return made.get(key); }

const v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V(), q1 = new Q(), q2 = new Q(), q3 = new Q(), m1 = new THREE.Matrix4(), KEYS = Object.keys(POSES.rest), TURNS = ['rz', 'ry', 'lz', 'ly'];
/** Where these arms differ from the sculpted ones: hands on the knob of the stick. REST: how much the resting fingers are bent already. */
const MINE = { rest: { R: [-0.034, 0.772, 0.296], L: [0.032, 0.797, 0.292], rf: [0.36, 0.3, 0.1], lf: [0.34, 0.3, 0.1] }, tell: { L: [-0.022, 0.774, 0.3], lf: [0.4, 0.35, 0.1] }, greet: { L: [-0.022, 0.774, 0.3], lf: [0.4, 0.35, 0.1] }, pet: { R: [-0.022, 0.774, 0.3], rf: [0.4, 0.35, 0.1], lz: [0.85, -0.22, 0.55], ly: [0.16, 1, 0.2] } };
const FAN = [0.12, 0.03, -0.05, -0.13];

/** The two on the sea wall sit on its edge: one hand on the wall, the other in the lap or on the cat; the older one rests her arm on her knee. Whoever rides along in a cart has the hands in the lap, and those with a wheel far away lean towards it. */
const EDGE = { sitterA: { sit: { lean: 0.1, bend: 0.05, R: [-0.232, 0.462, 0.045], L: [0.108, 0.572, 0.178], rz: [-0.3, -0.12, 0.95], ry: [-0.06, 1, 0.16], lz: [-0.42, -0.1, 0.9], ly: [-0.06, 1, 0.14], rf: [0.1, 0.12, 0.3], lf: [0.3, 0.26, 0.15], head: [0.02, 0, 0.03], smile: 0.4 }, pet: { lean: 0.09, bend: 0.05, R: [-0.232, 0.462, 0.045], rz: [-0.3, -0.12, 0.95], ry: [-0.06, 1, 0.16], lz: [0.97, -0.2, -0.06], ly: [0.12, 0.55, -0.83], rf: [0.1, 0.12, 0.3], lf: [0.2, 0.15, 0.35], smile: 0.8 } },
  sitterB: { sit: { lean: 0.2, bend: 0.1, R: [-0.088, 0.535, 0.275], L: [0.078, 0.572, 0.165], rz: [0.3, -0.42, 0.86], ry: [0.05, 0.9, 0.42], lz: [-0.62, -0.06, 0.78], ly: [-0.05, 1, 0.1], rf: [0.42, 0.3, 0.1], lf: [0.34, 0.3, 0.1], head: [0.0, 0.05, 0.05], smile: 0.35 } },
  pilot: { drive: { lean: 0.2, bend: 0.06 }, hail: { lean: 0.2, bend: 0.03 } }, fire: { drive: { lean: 0.16, bend: 0.05 } },
  cart1b: { sit: { R: [-0.082, 0.592, 0.232], L: [0.078, 0.592, 0.226], rz: [0.52, -0.12, 0.85], ry: [0.06, 1, 0.1], lz: [-0.52, -0.12, 0.85], ly: [-0.06, 1, 0.1], rf: [0.34, 0.3, 0.12], lf: [0.3, 0.26, 0.12] } } };
const REST = [0.32, 0.45, 0.28], SHIELD = aim([0.25, 0.95, 0.1], [0.75, 0, -0.65]);

const SETS = {}, sets = (who) => (SETS[who] ||= Object.fromEntries(Object.entries(POSES).map(([n, p]) => { const q = { ...p, ...((who === 'elder' ? MINE : EDGE[who]) || {})[n] }; q.Rq = aim(q.rz, q.ry); q.Lq = aim(q.lz, q.ly); return [n, q]; })));

export class Person {
  constructor(env, look, pose = 'sit') {
    const L = (this.L = { size: 1.12, ...look }), S = stock.get(L.who), K = (this.K = S.notes.k || 0.39 / 0.4446), man = (this.man = new THREE.Group()), fig = (this.fig = clone(S.scene)); this.set = sets(L.who); this.edge = L.who === 'sitterA' ? -1 : L.who === 'sitterB' ? 1 : 0; this.splash = 0; this.laugh = 0; this.glance = 4 + Math.random() * 8; // K: the models are in real metres, the seat of an islander is at 0.39
    this.group = new THREE.Group(); this.group.scale.setScalar(L.size); this.group.add(man); man.add(fig); man.position.z = WHO[L.who].ahead || 0; fig.scale.setScalar(K); this.t = Math.random() * 20; this.stroke = 0; this.look = { x: 0, y: 0 }; this.eye = { x: 0, y: 0, dx: 0, dy: 0, next: 1 }; this.blink = 2; this.first = true;
    this.near = []; this.far = []; this.keys = []; const B = (this.b = {}); fig.traverse((o) => {
      if (o.isBone || (o.type === 'Object3D' && o.name)) B[o.name] = o; if (!o.isSkinnedMesh) return; const kind = o.material.name; o.material = material(kind, S.pics[kind], env, kind === 'body' && WHO[L.who].open); o.castShadow = o.receiveShadow = true; o.boundingSphere = new THREE.Sphere(new V(0, 0.75, 0.15), 1.1); o.computeBoundingSphere = () => {}; let p = o; while (p && !/^(near|far)/.test(p.name)) p = p.parent; (p?.name.startsWith('far') ? this.far : this.near).push(o); if (o.morphTargetDictionary && o.morphTargetInfluences?.length) { this.keys.push(o); this.dict = o.morphTargetDictionary; } });
    this.spine = ['Pelvis', 'Spine', 'Spine1', 'Spine2'].map((n) => B[n]); this.neck = B.Neck; this.skull = B.Head; this.eyes = [B.REye, B.LEye]; this.shins = [B.R_Calf, B.L_Calf].filter(Boolean); const at = (n) => { fig.updateMatrixWorld(true); const p = new V().setFromMatrixPosition(B[n].matrixWorld); return fig.worldToLocal(p); };
    // Things that were made for the old head find their place on this one
    const e = at('LEye').add(at('REye')).multiplyScalar(0.5), hp = at('Head'); this.head = new THREE.Group(); this.skull.add(this.head); this.head.scale.setScalar(1.1); this.head.position.copy(e).sub(hp).sub(v1.set(0, 0.0135, 0.074).multiplyScalar(1.1)); this.eyeAt = e.sub(hp);
    this.arms = [-1, 1].map((s) => { const n = s < 0 ? 'R' : 'L', b = (k) => `${n}_${k}`, a = at(b('UpperArm')), e = at(b('Forearm')), w = at(b('Hand')), u = e.clone().sub(a), f = w.clone().sub(e), side = u.clone().cross(f).normalize(), N = S.notes[n], [hx, hy, hz] = [0, 3, 6].map((i) => new V().fromArray(N.hand, i)); return { s, n, cl: B[b('Clavicle')], up: B[b('UpperArm')], lo: B[b('Forearm')], tw: B[b('Twist')], hand: B[b('Hand')], L1: u.length(), L2: f.length(), axis: f.clone().normalize(), u0: frame(u.clone().normalize(), side, new Q()).invert(), f0: frame(f.clone().normalize(), side, new Q()).invert(), h0: new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(hx, hy, hz)).invert(), back: hy, reach: a.clone().sub(at(b('Clavicle'))).normalize(), fingers: [0, 1, 2, 3, 4].map((i) => ['', 1, 2].map((j, k) => ({ b: B[b(`Finger${i}${j}`)], ax: new V(...N.bend[i * 3 + k]) }))), at: new V(), q: new Q() }; });
    for (const m of this.far) m.visible = false; if (L.stick) this.#stick(env); const P = this.set[pose] || this.set.sit; this.mood = pose; this.now = {}; for (const key of KEYS) this.now[key] = Array.isArray(P[key]) ? [...P[key]] : P[key]; this.nq = { R: P.Rq.clone(), L: P.Lq.clone() }; this.w = {}; for (const m in POSES) this.w[m] = m === pose ? 1 : 0; this.update(0.001, { mood: pose });
  }

  #stick(env) {
    const A = new V(0, 0.7, 0.366), B = new V(0.012, 0.012, 0.47), l = A.distanceTo(B), g = new THREE.CylinderGeometry(0.0115, 0.0088, l, 14, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + Math.sin(P.getY(i) * 11) * 0.004); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0x35231a, roughness: 0.55, envMap: env, envMapIntensity: 0.4 }), s = new THREE.Mesh(g, m), k = new THREE.Mesh(new THREE.SphereGeometry(0.0215, 18, 12).scale(1.05, 0.8, 1.05), m); k.position.y = l / 2 + 0.006; s.add(k); s.position.copy(A).add(B).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(UP, A.clone().sub(B).normalize()); s.castShadow = k.castShadow = s.receiveShadow = true; this.man.add(s);
  }

  /** Further away: the light figure, no face, and in the end no shadow. */
  detail(d) { const cast = d < 42; if (cast !== this.casts) { this.casts = cast; for (const m of [...this.near, ...this.far]) m.castShadow = cast; } if (this.far.length) { const far = d > (this.low ? 9 : 10.5); if (far !== this.low) { this.low = far; for (const m of this.near) m.visible = !far; for (const m of this.far) m.visible = far; } } }
  /** Where the face is, in world space. */
  facing(out) { this.head.updateWorldMatrix(true, false); return this.head.localToWorld(out.set(0, -0.005, 0.1)); }

  /** Two-bone reach: the wrist ends at A.at (in the space of the model) with the elbow hanging out and down. C and cq: how the chest lies now. */
  #reach(A, C, cq) {
    // the shoulder blade goes a little way with a far reach
    const c = v1.copy(A.cl.position).applyMatrix4(C), want = v2.copy(A.at).sub(c).normalize().applyQuaternion(q1.copy(cq).invert()), lift = clamp(want.dot(A.reach) * 0.1 + Math.max(0, want.y) * 0.2 + Math.max(0, want.z - 0.45) * 0.24, 0, 0.3); v3.copy(A.reach).lerp(want, lift).normalize(); A.cl.quaternion.setFromUnitVectors(A.reach, v3); if (this.hide > 0.01) A.cl.quaternion.premultiply(q2.setFromAxisAngle(v4.set(0, 0, 1), A.s * 0.2 * this.hide)); const sq = q1.copy(cq).multiply(A.cl.quaternion), root = v3.copy(A.up.position).applyQuaternion(sq).add(c);
    const d = v2.copy(A.at).sub(root), len = clamp(d.length(), 0.12, (A.L1 + A.L2) * 0.997); d.normalize(); const cos = (A.L1 * A.L1 + len * len - A.L2 * A.L2) / (2 * A.L1 * len), sin = Math.sqrt(Math.max(0, 1 - cos * cos)), pole = v4.set(A.s * 0.75, -1, -0.35); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const u = d.clone().multiplyScalar(cos).addScaledVector(pole, sin), f = d.clone().multiplyScalar(len).addScaledVector(u, -A.L1).normalize(), n = u.clone().cross(f).normalize(); if (n.lengthSq() < 0.5) n.copy(pole).cross(d).normalize();
    const U = frame(u, n, new Q()).multiply(A.u0), F = frame(f, n, new Q()).multiply(A.f0), H = q3.copy(A.q).multiply(A.h0); A.up.quaternion.copy(sq.invert()).multiply(U); A.lo.quaternion.copy(U.invert()).multiply(F); const h = A.hand.quaternion.copy(F).invert().multiply(H);
    // the turning of the wrist runs along the forearm
    const t = A.axis.x * h.x + A.axis.y * h.y + A.axis.z * h.z, g = 2 * Math.atan2(t, h.w), a = g > Math.PI ? g - 2 * Math.PI : g < -Math.PI ? g + 2 * Math.PI : g; A.tw.quaternion.setFromAxisAngle(A.axis, a * 0.8);
  }
  #fingers(A, [curl, thumb, spread], wave = 0) {
    for (let i = 1; i < 5; i++) { const c = curl * (0.9 + i * 0.06) + wave * Math.sin(this.t * 3.2 - i * 0.55), F = A.fingers[i]; q1.setFromAxisAngle(A.back, A.s * FAN[i - 1] * (spread - 0.35)); F[0].b.quaternion.setFromAxisAngle(F[0].ax, c * 1.15 - REST[0]).premultiply(q1); F[1].b.quaternion.setFromAxisAngle(F[1].ax, c * 1.5 - REST[1]); F[2].b.quaternion.setFromAxisAngle(F[2].ax, c * 1.0 - REST[2]); }
    const T = A.fingers[0]; T[0].b.quaternion.setFromAxisAngle(T[0].ax, thumb * 0.5 - 0.12); T[1].b.quaternion.setFromAxisAngle(T[1].ax, thumb * 0.45); T[2].b.quaternion.setFromAxisAngle(T[2].ax, thumb * 0.5);
  }

  /** s: as in entities/islander.js, plus splash 0..1 for whoever sits on the sea wall. */
  update(dt, s) {
    const want = POSES[s.mood] ? s.mood : 'sit', P = this.set[want], N = this.now, talk = +s.talk || 0, first = this.first; this.first = false; this.t += dt; this.mood = want; const t = this.t, L0 = this.L, [R, L] = this.arms, w = this.w, k = first ? 1 : 1 - Math.exp(-3.6 * dt);
    for (const key of KEYS) { if (TURNS.includes(key)) continue; const g = P[key]; if (Array.isArray(g)) for (let i = 0; i < g.length; i++) N[key][i] += (g[i] - N[key][i]) * k; else N[key] += (g - N[key]) * k; } this.nq.R.slerp(P.Rq, k); this.nq.L.slerp(P.Lq, k); for (const m in w) w[m] = damp(w[m], m === want ? 1 : 0, first ? 999 : 3.6, dt);
    // A wave comes over the wall: away from it, shoulders up, a hand before the face. Then they laugh, and look at each other
    const edge = this.edge, wet = this.splash > 0.35 && this.splash < 0.94, hide = (this.hide = damp(this.hide || 0, wet ? 1 : 0, wet ? 8 : 3, dt)); this.laugh = this.splash > 0.4 ? 1 : Math.max(0, this.laugh - dt * 0.26); const ha = smooth(0, 0.45, this.laugh) * (1 - hide) * (this.splash > 0.94 ? 0 : 1); if (edge && (this.glance -= dt) < -2.6) this.glance = 7 + Math.random() * 13;
    // The spine: a lean from the hips up, a breath, and a little of the turn of the head
    const breath = Math.sin(t * 1.3), [pe, s0, s1, s2] = this.spine, follow = this.look.y * 0.2 * (1 - w.drive - w.hail), lean = N.lean - 0.08; s0.rotation.set(lean * 0.5 + breath * 0.004 - hide * 0.1, follow * 0.3 + hide * 0.12, (s.sway || 0) * 0.5 - hide * 0.07 + (edge ? Math.sin(t * 0.37) * 0.008 : 0)); s1.rotation.set(lean * 0.35 + N.bend * 0.5, follow * 0.35, (s.sway || 0) * 0.5); s2.rotation.set(N.bend * 0.5 - breath * 0.007 + hide * 0.12 + ha * Math.sin(t * 21) * 0.010, follow * 0.35 + hide * 0.1, -N.head[2] * 0.1); s2.scale.setScalar(1 + breath * 0.004);
    const C = (this.C ||= new THREE.Matrix4()).identity(), cq = (this.cq ||= new Q()).identity(); for (const b of [pe, s0, s1, s2]) { b.updateMatrix(); C.multiply(b.matrix); cq.multiply(b.quaternion); }
    // Where to look: the eyes first, then the head, then a little of the shoulders
    const neck = (this.nk ||= new V()).copy(this.neck.position).applyMatrix4(C), eye = (this.ey ||= new V()).copy(neck).add(v1.copy(this.skull.position).add(this.eyeAt).applyQuaternion(cq)); let ty = s.ahead || Math.sin(t * 0.31) * 0.1, tx = 0.02; if (s.cat) { this.fig.updateWorldMatrix(true, false); const p = this.fig.worldToLocal(v1.copy(s.cat)).sub(eye); ty = Math.atan2(p.x, p.z); tx = -Math.atan2(p.y, Math.hypot(p.x, p.z)); if (Math.abs(ty) > 1.9) ty = tx = 0; } else if (edge && (this.glance < 0 || ha > 0.25)) { ty = edge * 1.0; tx = 0.04; } if (edge) { ty = lerp(ty, 0.95, hide); tx = lerp(tx, 0.3, hide); }
    const Y = this.eye, turn = first ? 1 : 1 - Math.exp(-3 * dt), hy = clamp(ty * 0.9 + N.head[1], -1.1, 1.1), hx = clamp(tx * 0.8 + N.head[0], -0.4, 0.27); this.look.y += (hy - this.look.y) * turn; this.look.x += (hx - this.look.x) * turn; if ((Y.next -= dt) < 0) { Y.next = 0.6 + Math.random() * 2; Y.dx = (Math.random() - 0.5) * 0.08; Y.dy = (Math.random() - 0.5) * 0.11; }

    // Hands
    R.at.fromArray(N.R); L.at.fromArray(N.L); R.q.copy(this.nq.R); L.q.copy(this.nq.L); if (s.hands) { R.at.add(s.hands[0]); L.at.add(s.hands[1]); } const wave = w.greet + w.hail + w.wave;
    if (wave > 0.01) { const A = w.wave > 0.01 ? L : R; A.at.x += wave * Math.sin(t * 7.5) * 0.03; A.q.premultiply(q1.setFromAxisAngle(v1.set(0, 0, 1), -Math.sin(t * 7.5) * 0.28 * wave)); }
    if (w.tell > 0.01 && talk) { const g = Math.max(0, Math.sin(t * 1.15)) * talk * w.tell; R.at.x -= g * 0.05; R.at.y += g * 0.115; R.at.z += g * 0.05; R.q.multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), g * -1.35)); R.q.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), g * (0.1 + 0.14 * Math.sin(t * 5.2)))); }
    if (want === 'pet' && w.pet > 0.7) this.stroke += dt / PET; if (w.pet > 0.01 && s.pat) { const u = this.stroke % 1, go = smooth(0, 0.62, u) * (1 - smooth(0.68, 1, u)), up = Math.sin(clamp((u - 0.62) / 0.38) * Math.PI) * 0.06; this.man.updateWorldMatrix(true, false); v2.lerpVectors(s.pat[0], s.pat[1], go); this.man.worldToLocal(v2); v2.y += up + 0.022; if (edge) { v2.x -= 0.03; v2.z -= 0.15 + 0.03 * go; } v2.sub(v1.set(0, 0, 0.085).applyQuaternion(L.q)); L.at.lerp(v2, w.pet); L.at.y += Math.sin(w.pet * Math.PI) * 0.07; }
    if (s.wheel && w.drive + w.hail > 0.01) { const W = s.wheel, on = w.drive + w.hail; for (const A of this.arms) { const free = A === R ? w.hail : 0, a = A.s * 1.2 + W.turn; v2.set(Math.sin(a) * W.r, Math.cos(a) * W.r * Math.cos(W.tilt), Math.cos(a) * W.r * Math.sin(W.tilt)); v1.set(0, 0, 0.075).applyQuaternion(A.q); v2.x += W.at[0]; v2.y += W.at[1]; v2.z += W.at[2] - this.man.position.z; v2.sub(v1); v2.y += 0.012; A.at.lerp(v2, on * (1 - free)); } }
    if (hide > 0.01) { R.at.lerp(v2.set(-0.13, 1.045, 0.2), hide); R.at.y += Math.sin(hide * Math.PI) * 0.03; R.q.slerp(SHIELD, hide); }
    for (const A of this.arms) { A.at.multiplyScalar(1 / this.K); this.#reach(A, C, cq); } this.#fingers(R, N.rf, wave * 0.02 + w.rest * 0.012); this.#fingers(L, N.lf, w.pet * 0.03);

    // Face
    this.blink -= dt; if (this.blink < -0.16) this.blink = 2 + Math.random() * 3.6; const chat = talk ? (Math.abs(Math.sin(t * 8.3)) * 0.6 + Math.abs(Math.sin(t * 12.7 + 1)) * 0.4) * talk : 0, px = this.look.x + breath * 0.008 + chat * 0.02 + (s.nod || 0) - ha * (0.08 + 0.025 * Math.sin(t * 21)), py = this.look.y + Math.sin(t * 0.43) * 0.015, pz = N.head[2] * Math.sign(-this.look.y || 1) + Math.sin(t * 0.6) * 0.018 + (s.sway || 0) * -0.6;
    // what the spine does is taken back by the neck, so that the head stays level
    q1.copy(cq).invert(); this.neck.quaternion.copy(q1).multiply(q2.setFromEuler(E.set(px * 0.42 + lean * 0.4, py * 0.42, pz * 0.4, 'YXZ'))); q2.copy(cq).multiply(this.neck.quaternion).invert(); this.skull.quaternion.copy(q2).multiply(q3.setFromEuler(E.set(px, py, pz, 'YXZ')));
    Y.y = damp(Y.y, clamp(ty - this.look.y + Y.dy, -0.42, 0.42), 16, dt); Y.x = damp(Y.x, clamp(tx - this.look.x + Y.dx, -0.26, 0.34), 16, dt); const shut = this.blink < 0 ? Math.sin(clamp(-this.blink / 0.16) * Math.PI) : 0; this.eyes.forEach((e, i) => e.rotation.set(Y.x + shut * 0.14, Y.y - (i ? 1 : -1) * 0.035, 0));
    const oo = chat * Math.max(0, Math.sin(t * 5.1)) * 0.6, face = { blink: clamp(Math.max(shut, (1 - N.lid) * 0.55 + Math.max(0, Y.x + 0.02) * 0.9 + N.smile * 0.06, hide)), jaw: chat * 0.35 + N.smile * 0.02 + ha * (0.36 + 0.12 * Math.sin(t * 10.5)) + hide * 0.12, smile: Math.max(N.smile * 0.55 * (1 - oo * 0.6), ha * 1.05, hide * 0.35, edge && this.glance < 0 ? 0.7 : 0), brow: N.brow[0] * 0.5 + chat * 0.12 + ha * 0.4, oo, ee: chat * Math.max(0, Math.sin(t * 6.3 + 2)) * 0.4 };
    if (edge) this.shins.forEach((q, i) => { q.rotation.x = -0.05 - 0.045 * Math.sin(t * 0.83 + i * 2.1 + edge) - hide * 0.12; });
    for (const m of this.keys) for (const n in this.dict) if (n in face) m.morphTargetInfluences[this.dict[n]] = face[n];
  }
}
