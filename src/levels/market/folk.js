import * as THREE from 'three';
import { fetchPerson, Stallholder } from '../../entities/stallholder.js';
import { brightAt } from './light.js';
import { stuff } from './matter.js';
import { cell, makeHeart, makeSheep } from './goods.js';
import { peltMaterial, shellInstances } from '../../world/creature.js';
import { noise2 } from '../../core/util.js';

// Who stands at the stalls, and what they hold in their hands. What they say and want is in stalls.js.
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), mesh = (g, m, p, r) => { const o = new THREE.Mesh(g, m); p && o.position.set(...p); r && o.rotation.set(...r); return o; };
export const WHO = ['costel', 'toma', 'ilinca', 'reghina', 'smaranda', 'ion', 'matei'];
export const fetchFolk = (renderer, small) => Promise.all(WHO.map((n) => fetchPerson(n, renderer, small)));

/** Painted glass: one of the eight balls of the picture, or plain */
export function glassBall(r, design, color = 0xffffff) {
  const g = new THREE.SphereGeometry(r, 28, 18), u = g.attributes.uv; if (design != null) for (let i = 0; i < u.count; i++) u.setXY(i, (design % 2) * 0.5 + u.getX(i) * 0.5, 1 - (Math.floor(design / 2) + 1) * 0.25 + u.getY(i) * 0.25);
  const o = new THREE.Group(), m = design != null ? stuff(21, { gloss: 0.93, relief: 0 }) : new THREE.MeshStandardMaterial({ color, roughness: 0.08 }); m.metalness = 0.45; m.envMapIntensity = 2.2; o.add(new THREE.Mesh(g, m)); const c = new THREE.MeshStandardMaterial({ color: 0xc9a04a, roughness: 0.3, metalness: 0.8 }); o.add(mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.24, r * 0.24, 12), c, [0, r * 1.04, 0]), mesh(new THREE.TorusGeometry(r * 0.13, r * 0.03, 6, 14), c, [0, r * 1.26, 0])); return o;
}
const HAND = {
  // a flat iron shovel with a wooden grip
  costel(p) { const o = new THREE.Group(), iron = stuff(15, { color: 0x3a3a3c, gloss: 0.5, scale: 0.6 }), wood = stuff(6, { color: 0x6b4a30, gloss: 0.35, scale: 0.4 }); o.add(mesh(new THREE.CylinderGeometry(0.0115, 0.013, 0.17, 10), wood, [0, 0, 0.0], [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8), iron, [0, 0, 0.18], [Math.PI / 2, 0, 0])); const s = new THREE.CylinderGeometry(0.055, 0.045, 0.02, 20, 1, true, -1.2, 5.6), f = new THREE.CircleGeometry(0.05, 20); f.rotateX(-Math.PI / 2); const b = mesh(s, iron.clone(), [0, 0.0, 0.315]), c = mesh(f, b.material, [0, -0.008, 0.315]); b.material.side = THREE.DoubleSide; o.add(b, c); p.arms[0].hand.add(o); p.tool = o;
    // and a bag of paper, rolled to a point, with chestnuts in it
    const bag = (p.bag = new THREE.Group()), paper = new THREE.MeshStandardMaterial({ color: 0xb89a6c, roughness: 0.9, side: THREE.DoubleSide }), nut = new THREE.MeshStandardMaterial({ color: 0x3a1a0c, roughness: 0.38 }), g = new THREE.CylinderGeometry(0.042, 0.004, 0.16, 22, 6, true), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = (a.getY(i) + 0.075) / 0.15, w = Math.atan2(a.getX(i), a.getZ(i)); a.setY(i, a.getY(i) + k * k * 0.014 * Math.cos(w + 0.6)); a.setX(i, a.getX(i) * (1 + 0.05 * Math.sin(w * 3 + k * 5))); } g.computeVertexNormals(); bag.add(mesh(g, paper)); [[0, 0.052, 0], [0.018, 0.057, 0.008], [-0.016, 0.058, 0.010], [0.004, 0.060, -0.018], [0.002, 0.070, 0.006]].forEach(([x, y, z], i) => bag.add(mesh(new THREE.SphereGeometry(0.0145, 12, 9).scale(1.08, 0.82, 1), nut, [x, y, z], [i, i * 2, i * 0.7]))); p.arms[1].hand.add(bag);
  },
  toma(p) { },
  // two steel needles and the beginning of a mitten
  reghina(p) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xc4c4c8, metalness: 0.9, roughness: 0.25 }), rod = () => { const o = new THREE.Group(); o.add(mesh(new THREE.CylinderGeometry(0.0021, 0.0021, 0.27, 7), steel, [0, 0, 0.055], [Math.PI / 2, 0, 0]), mesh(new THREE.SphereGeometry(0.0045, 8, 6), steel, [0, 0, -0.08])); return o; }; p.tool = rod(); p.ball = rod(); p.arms[0].hand.add(p.tool); p.arms[1].hand.add(p.ball);
    // The knitting itself: a flat tube, ribbed at the end where it began
    const nu = 40, nv = 22, P = [], u = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j / nv, a = (i / nu) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), w = 0.050 + 0.007 * Math.sin(k * 2.6) - 0.004 * (k > 0.8 ? 1 : 0), t = 0.0035 + 0.0105 * Math.sin(Math.min(1, k * 1.25) * 2.5) + (k > 0.72 ? 0.0012 * Math.cos(a * 18) : 0), x = Math.sign(c) * Math.abs(c) ** 0.8 * w; P.push(x + 0.004 * Math.sin(k * 7), -k * 0.165 + 0.030 * k * k + 0.004 * Math.sin(x * 60) * (1 - k), q * t + 0.050 * k * k + 0.006 * Math.sin(k * 6 + x * 30) * k); u.push(i / nu * 0.24, k * 0.17); if (i < nu && j < nv) { const o = j * (nu + 1) + i; I.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); g.computeVertexNormals(); const m = stuff(24, { color: 0xb09a80, gloss: 0, scale: 11, relief: 1.6 }); m.side = THREE.DoubleSide; const w = new THREE.Mesh(g, m); w.position.set(0, 0.002, 0.09); w.rotation.y = Math.PI / 2; p.ball.add(w);
  },
  // a heart of gingerbread, and a small bag of icing to draw on it with
  smaranda(p) {
    const o = (p.ball = makeHeart()); p.arms[1].hand.add(o); const b = (p.tool = new THREE.Group()), cloth = new THREE.MeshStandardMaterial({ color: 0xd8cfbd, roughness: 0.85 }), P = [[0.0005, -0.075], [0.010, -0.070], [0.006, -0.055], [0.016, -0.035], [0.021, -0.012], [0.017, 0.018], [0.008, 0.045]].map(([x, y]) => new THREE.Vector2(x, y)); b.add(mesh(new THREE.LatheGeometry(new THREE.SplineCurve(P).getPoints(24), 18), cloth, null, [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(0.0022, 0.0075, 0.030, 14), new THREE.MeshStandardMaterial({ color: 0xc4c4c8, metalness: 0.9, roughness: 0.28 }), [0, 0, 0.056], [Math.PI / 2, 0, 0])); p.arms[0].hand.add(b);
  },
  // a small cheese, and the cloth he rubs it with
  ion(p) {
    const o = (p.ball = new THREE.Group()), g = new THREE.LatheGeometry([[0.0004, -0.026], [0.066, -0.026], [0.074, -0.021], [0.078, 0], [0.074, 0.021], [0.066, 0.026], [0.0004, 0.026]].map(([x, y]) => new THREE.Vector2(x, y)), 40); const q = g.attributes.position, u = g.attributes.uv, k = cell(8); for (let i = 0; i < q.count; i++) u.setXY(i, k[0] + (0.5 + q.getX(i) / 0.158) * k[2], k[1] + (0.5 + q.getZ(i) / 0.158) * k[2]); o.add(mesh(g, stuff(28, { gloss: 0.42 }))); p.arms[1].hand.add(o);
    const c = new THREE.PlaneGeometry(0.10, 0.12, 18, 18).rotateX(-Math.PI / 2), a = c.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), d = Math.hypot(x, z); const o = Math.max(0, d - 0.032), b = 0.0035 * Math.sin(x * 110 + z * 50) * Math.sin(z * 90 + 1); a.setXYZ(i, x * (1 - o * 5), b - o * 0.9 - 0.35 * o * Math.sin(Math.atan2(z, x) * 5), z * (1 - o * 5)); } c.computeVertexNormals(); const w = stuff(13, { color: 0xcfc6b4, gloss: 0.02, scale: 13, relief: 0.7 }); w.side = THREE.DoubleSide; p.tool = mesh(c, w); p.arms[0].hand.add(p.tool);
  },
  // a sheep that is nearly done, and a short knife
  matei(p) { p.sheep = [false, true].map((k) => { const o = makeSheep(k); o.scale.setScalar(1.25); p.arms[1].hand.add(o); return o; }); const o = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: 0xb4b4b8, metalness: 0.85, roughness: 0.3 }); o.add(mesh(new THREE.CapsuleGeometry(0.0095, 0.085, 5, 10).scale(0.8, 1, 1.15), stuff(6, { color: 0x6a4426, gloss: 0.5, scale: 0.4 }), [0, 0, -0.015], [Math.PI / 2, 0, 0]), mesh(new THREE.BoxGeometry(0.0016, 0.013, 0.06), iron, [0, 0.001, 0.063])); p.arms[0].hand.add(o); p.tool = o; },
  // a ball half painted, and a fine brush
  ilinca(p) { const b = (p.ball = glassBall(0.036, 2)); p.arms[1].hand.add(b); const o = new THREE.Group(); o.add(mesh(new THREE.CylinderGeometry(0.0028, 0.0036, 0.15, 8), stuff(6, { color: 0x7a2416, gloss: 0.8 }), [0, 0, -0.03], [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(0.0034, 0.003, 0.02, 8), new THREE.MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.9, roughness: 0.3 }), [0, 0, 0.055], [Math.PI / 2, 0, 0]), mesh(new THREE.ConeGeometry(0.0028, 0.018, 8), new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.8 }), [0, 0, 0.073], [Math.PI / 2, 0, 0])); p.arms[0].hand.add(o); p.tool = o; }
};
/** Puts a thing into the palm: `along` is where it points between the fingers, in the hand's own frame (thumb side, back, fingers) */
function hold(p, i, o, at, way) { const A = p.arms[i], I = Q.copy(A.h0).invert(); o.position.set(...at).applyQuaternion(I); o.quaternion.copy(I).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...way))); }

/** Lambskin along the edges of a vest or a collar: short locks of real hair on the shape that is there. The figure comes in packed numbers, the hair needs metres, so the shape is unpacked first */
function fluff(p, len = 0.013, tone = [1, 1, 1], layers = 14) {
  const root = p.fig; root.updateMatrixWorld(true); p.fur = []; for (const o of p.near) {
    if (o.material.name !== 'fleece' && o.userData.kind !== 'fleece') continue; const M = root.matrixWorld.clone().invert().multiply(o.skeleton.bones[0].matrixWorld).multiply(o.skeleton.boneInverses[0]), G = o.geometry, A = G.attributes, k = A.position.count, P = new Float32Array(k * 3), N = new Float32Array(k * 3), C = new Float32Array(k * 3), L = new Float32Array(k * 3), W = new Float32Array(k * 4), n = new THREE.Vector3(), w = new THREE.Vector3(), flat = new THREE.Matrix3().getNormalMatrix(M);
    for (let i = 0; i < k; i++) { V.fromBufferAttribute(A.position, i).applyMatrix4(M).toArray(P, i * 3); n.fromBufferAttribute(A.normal, i).applyMatrix3(flat).normalize().toArray(N, i * 3); const a = noise2(V.x * 60 + V.z * 38 + 7, V.y * 60 + 3) * 14, b = noise2(V.x * 45 + 31, V.y * 45 + V.z * 52 + 9) * 0.9; w.set(Math.cos(a), Math.sin(a) - 0.35, Math.sin(a * 1.7)); w.addScaledVector(n, -w.dot(n)).normalize().multiplyScalar(len * (0.45 + b)).toArray(L, i * 3); const s = 0.90 + 0.22 * noise2(V.x * 90, V.y * 90 + V.z * 70); for (let j = 0; j < 3; j++) C[i * 3 + j] = A.color ? A.color.getComponent(i, j) * s * tone[j] : 0.6; W.set([len * (0.7 + 0.5 * b), 0, 0.35 + 0.65 * (A.color?.itemSize > 3 ? A.color.getW(i) : 1), 0], i * 4); }
    const g = new THREE.BufferGeometry(); for (const [q, a, z] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['lay', L, 3], ['pelt', W, 4]]) g.setAttribute(q, new THREE.BufferAttribute(a, z)); g.setAttribute('skinIndex', A.skinIndex); g.setAttribute('skinWeight', A.skinWeight); g.setIndex(G.index); g.boundingSphere = o.boundingSphere;
    const f = new THREE.SkinnedMesh(shellInstances(g, layers), peltMaterial({ tint: true, layered: true, cell: 0.0019, sheen: 0.03, glow: 0.3 })); f.bind(o.skeleton, M.clone().invert()); f.boundingSphere = o.boundingSphere; f.computeBoundingSphere = () => {}; f.renderOrder = -1; o.add(f); p.fur.push(f);
  }
}

export function makeFolk(level) {
  const M = level.world.mark, S = level.scene, out = {}, /* near: how much closer to the counter than their mark, so that the hands get there with bent elbows */ put = (n, mark, extra, near = 0) => { const p = (out[n] = new Stallholder(n, extra)), m = M[mark]; p.group.position.set(m.x + Math.sin(m.yaw) * near, m.y, m.z + Math.cos(m.yaw) * near); p.group.rotation.y = m.yaw; S.add(p.group); HAND[n](p); return p; };
  put('costel', 'roaster', (t, p, k) => { const a = t * 1.25, w = k * (0.55 + 0.45 * Math.sin(t * 0.23)); p.arms[0].at.x += Math.cos(a) * 0.075 * w; p.arms[0].at.z += Math.sin(a) * 0.055 * w; p.arms[1].at.y += Math.sin(t * 0.7) * 0.01; });
  put('toma', 'potter', (t, p, k) => { const u = (t * 0.16) % 1, y = Math.sin(u * Math.PI) ** 0.8; for (const A of p.arms) { A.at.y += y * 0.07 * k; A.at.x += A.s * 0.012 * y * k; } p.calf[0].rotation.x = -0.1 + Math.sin(t * 2.1) * 0.16 * k; });
  put('ilinca', 'seller', (t, p, k) => { const w = k * (Math.sin(t * 0.37) > -0.4 ? 1 : 0); p.arms[0].at.x += Math.sin(t * 2.3) * 0.008 * w; p.arms[0].at.y += Math.sin(t * 3.1) * 0.006 * w; p.arms[1].q.multiply(Q.setFromAxisAngle(V.set(0, 0, 1), Math.sin(t * 0.5) * 0.12 * k)); });
  put('reghina', 'reghina', (t, p, k) => { const a = t * 5.4, w = k * (Math.sin(t * 0.31) > -0.75 ? 1 : 0.1); p.arms[0].at.x += Math.cos(a) * 0.010 * w; p.arms[0].at.y += Math.sin(a) * 0.009 * w; p.arms[0].q.multiply(Q.setFromAxisAngle(V.set(1, 0, 0), Math.sin(a) * 0.10 * w)); p.arms[1].at.y += Math.sin(a + 2.2) * 0.004 * w; });
  put('smaranda', 'smaranda', (t, p, k, dt) => { const b = p.busy, S = (p.sp ||= { a: 0, s: 0 }); S.a += ((b?.apart || 0) - S.a) * Math.min(1, dt * 14); S.s += ((b?.spin ? 1 : 0) - S.s) * Math.min(1, dt * 6); for (const A of p.arms) { const h = (b?.spin || 0) + (A.s > 0 ? 0 : Math.PI * 0.8); A.at.x += A.s * S.a * 0.085 + Math.cos(h) * 0.018 * S.s; A.at.y += S.a * 0.03 + Math.sin(h) * 0.016 * S.s + (k ? Math.sin(t * 0.9 + A.s) * 0.004 : 0); } if (k) { const w = Math.sin(t * 0.41) > -0.5 ? k : 0; p.arms[0].at.x += Math.sin(t * 1.9) * 0.010 * w; p.arms[0].at.z += Math.cos(t * 1.3) * 0.008 * w; } if (p.ball) p.ball.visible = p.tool.visible = p.now.bend < 0.07; }, 0.17);
  put('ion', 'ion', (t, p, k) => { const w = k * (Math.sin(t * 0.33) > -0.6 ? 1 : 0.15); p.arms[0].at.x += Math.cos(t * 2.1) * 0.022 * w; p.arms[0].at.z += Math.sin(t * 2.1) * 0.016 * w; }, 0.14);
  put('matei', 'matei', (t, p, k) => { const u = (t * 0.55) % 1, c = Math.sin(t * 0.21) > -0.55 ? k : 0, y = u < 0.7 ? u / 0.7 : 1 - (u - 0.7) / 0.3; p.arms[0].at.z += (y - 0.5) * 0.045 * c; p.arms[0].at.x += (0.5 - y) * 0.022 * c; p.arms[1].q.multiply(Q.setFromAxisAngle(V.set(0, 0, 1), Math.sin(t * 0.43) * 0.25 * k)); const w = !!level.game.noted?.('woolly'); p.sheep?.forEach((o, i) => (o.visible = !!i === w)); }, 0.16);
  hold(out.reghina, 0, out.reghina.tool, [0.012, -0.022, 0.085], [-0.15, 0.95, 0]); hold(out.reghina, 1, out.reghina.ball, [-0.012, -0.022, 0.085], [-0.15, -0.95, 0]); hold(out.matei, 0, out.matei.tool, [0.004, -0.030, 0.085], [0.15, 1.05, 0.2]); for (const o of out.matei.sheep) hold(out.matei, 1, o, [0.0, -0.034, 0.090], [0, -0.25, Math.PI]);
  hold(out.costel, 0, out.costel.tool, [0.0, -0.032, 0.085], [0.25, 1.15, 0]); hold(out.costel, 1, out.costel.bag, [-0.026, -0.036, 0.075], [0, 0, Math.PI / 2]); hold(out.smaranda, 1, out.smaranda.ball, [0.0, -0.030, 0.164], [Math.PI / 2, 0, 0]); hold(out.smaranda, 0, out.smaranda.tool, [0.014, -0.034, 0.100], [0.5, 0.55, 0]); hold(out.ion, 1, out.ion.ball, [-0.005, -0.058, 0.105], [0, 0, 0]); hold(out.ion, 0, out.ion.tool, [0, -0.032, 0.095], [0, 0, 0]); hold(out.ilinca, 1, out.ilinca.ball, [-0.0, -0.05, 0.095], [0, 0, 0]); hold(out.ilinca, 0, out.ilinca.tool, [0.02, -0.03, 0.105], [0.5, 0.55, 0]); if (level.photo) { fluff(out.costel); fluff(out.ion, 0.017, [0.55, 0.47, 0.40]); } return out;
}

/** A small picture of everybody's face for the speech frame, taken once at the stall */
export function portraits(level) {
  const C = photographer(level), out = {}, eye = new THREE.Vector3(), way = new THREE.Vector3();
  for (const n in level.folk) { const f = level.folk[n]; f.detail(0); f.group.updateMatrixWorld(true); f.group.getWorldDirection(way); f.update(2, { cat: eye.copy(f.group.position).addScaledVector(way, 2).setY(f.group.position.y + (n === 'toma' ? 1.05 : n === 'reghina' ? 1.12 : 1.45)).clone(), glad: 0.75 }); for (let i = 0; i < 40; i++) f.update(0.05, { cat: eye, glad: 0.75 }); f.lips(eye); f.group.getWorldDirection(way); out[n] = C.take(n, eye, way); }
  C.done(); return out;
}
/** take: a portrait of whoever has their lips at `eye` and looks along `way` */
export function photographer(level) {
  const r = level.game.renderer, w = 240, h = 288, t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(12.5, w / h, 0.1, 60), px = new Uint16Array(w * h * 4), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), hide = level.snow.mesh, half = THREE.DataUtils.fromHalfFloat; hide.visible = false;
  return { cam, done() { hide.visible = true; t.dispose(); }, take(n, eye, way) {
    cam.position.copy(eye).addScaledVector(way, 1.62).add(V.set(way.z, 0, -way.x).multiplyScalar(0.28)); cam.position.y += 0.05; eye.y += 0.045; cam.lookAt(eye); cam.updateMatrixWorld();
    const k = 1.75 * (0.2 / Math.max(0.02, brightAt(eye))) ** 0.7; r.setRenderTarget(t); r.clear(); r.render(level.scene, cam); r.readRenderTargetPixels(t, 0, 0, w, h, px); r.setRenderTarget(null); const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, j = 0; j < 4; j++) d.data[o + j] = j > 2 ? 255 : 255 * (1 - Math.exp(-half(px[i + j]) * k * [0.95, 1, 1.18][j])) ** (1 / 2.2); g.putImageData(d, 0, 0);
    return `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="cameo-${n}"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${c.toDataURL('image/jpeg', 0.9)}" x="0" y="0" width="100" height="120" clip-path="url(#cameo-${n})"/><ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`;
  } };
}

/** The red mug that every market hands out for a deposit */
export function mug() { const P = [[0.001, 0.006], [0.030, 0.006], [0.0335, 0.012], [0.0345, 0.088], [0.0365, 0.090], [0.0378, 0.087], [0.0365, 0.020], [0.034, 0.003], [0.030, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), m = new THREE.MeshStandardMaterial({ color: 0x8f1216, roughness: 0.22, side: THREE.DoubleSide }), o = new THREE.Group(); o.add(mesh(new THREE.LatheGeometry(P, 28), m), mesh(new THREE.TorusGeometry(0.024, 0.0052, 8, 20, 3.4), m, [0.034, 0.048, 0], [0, 0, -1.7]), mesh(new THREE.CircleGeometry(0.034, 24), new THREE.MeshStandardMaterial({ color: 0x2a0508, roughness: 0.1 }), [0, 0.078, 0], [-Math.PI / 2, 0, 0])); return o; }
