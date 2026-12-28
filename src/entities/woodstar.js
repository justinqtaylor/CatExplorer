import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp, noise2, smooth, TAU } from '../core/util.js';

// The Bahama woodstar, the hummingbird of these islands: a green back, a white collar, a rust-red belly, and under the bill a purple bib that only shines from certain sides.
// It is drawn twice as big as it really is, or nobody would see it. Its wings beat too fast for any eye, so in flight they are mostly a veil. It looks toward +z.

const V = THREE.Vector3, SIZE = 2, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const GREEN = [0.050, 0.150, 0.045], BRONZE = [0.215, 0.225, 0.055], WHITE = [0.80, 0.77, 0.70], RUST = [0.43, 0.150, 0.040], DUSK = [0.062, 0.052, 0.066], NIGHT = [0.022, 0.018, 0.028];
/** Skin over a grid of points: at(u, v) gives [x, y, z], tone(u, v, normal) its color. */
function skin(nu, nv, at, tone, wrap = true) {
  const P = [], I = [], w = nv + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(...at(i / nu, j / nv)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal, n = new V(), m = new V(); if (wrap) for (let i = 0; i <= nu; i++) { const a = i * w, b = a + nv; n.fromBufferAttribute(N, a).add(m.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); }
  const C = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) C.push(...tone(i / nu, j / nv, n.fromBufferAttribute(N, i * w + j))); g.setAttribute('color', new THREE.Float32BufferAttribute(C, C.length / (P.length / 3))); return g;
}
/** A value between the entries of a list of [where, value, value, ...], softly. */
function along(list, x) { let i = 0; while (i < list.length - 2 && x > list[i + 1][0]) i++; const a = list[i], b = list[i + 1], t = smooth(0, 1, clamp((x - a[0]) / (b[0] - a[0]))); return a.map((v, k) => lerp(v, b[k], t)); }
/** Rows of small feathers, each a little darker at its edge. */
const scales = (u, v, rows, cols) => { const r = u * rows, i = Math.floor(r), f = r - i, c = (v * cols + (i % 2) * 0.5) % 1, e = Math.hypot((c - 0.5) * 1.7, f - 0.15); return 1.12 - 0.42 * smooth(0.55, 0.95, e) + 0.10 * (noise2(i * 7.3 + 2, Math.floor(v * cols + (i % 2) * 0.5) * 3.1 + 5) - 0.5); };

let made = null;
function parts() {
  if (made) return made; const coat = (metalness, roughness, more) => new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness, ...more }), M = { coat: coat(0.32, 0.46), dull: coat(0, 0.7, { side: THREE.DoubleSide }), bib: new THREE.MeshStandardMaterial({ color: new THREE.Color(0.62, 0.02, 0.36), metalness: 0.82, roughness: 0.30, emissive: new THREE.Color(0.10, 0, 0.055) }), black: new THREE.MeshStandardMaterial({ color: 0x0b0a0c, roughness: 0.16 }), veil: coat(0, 0.8, { transparent: true, depthWrite: false, side: THREE.DoubleSide }) };
  const S = [[-0.0250, 0.0012, 0.0008], [-0.0215, 0.0010, 0.0042], [-0.0130, -0.0002, 0.0082], [-0.0030, -0.0012, 0.0106], [0.0060, -0.0002, 0.0101], [0.0125, 0.0022, 0.0080], [0.0170, 0.0038, 0.0062], [0.0200, 0.0044, 0.0030]];
  const body = skin(44, 40, (u, v) => { const z = lerp(-0.025, 0.020, u), [, y, r] = along(S, z), a = v * TAU; return [Math.sin(a) * r * 0.94, y - Math.cos(a) * r, z]; }, (u, v, n) => { const z = lerp(-0.025, 0.020, u), side = n.y + 0.10 * Math.sin(u * 40 + v * 30), low = mix(WHITE, RUST, smooth(0.0070, 0.0035, z)), k = scales(u, v, 17, 20); return mix(low, mix(GREEN, BRONZE, smooth(0.2, 0.95, noise2(u * 9, v * 11 + 3)) * 0.75), smooth(-0.30, 0.02, side)).map((c) => c * k); });
  // The head: a ball that runs out into the bill
  const skull = (a, e, k = 1) => { const x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e), f = smooth(0.62, 1, z); return [x * 0.0076 * k * (1 - f * 0.45), 0.0015 + y * 0.0077 * k * (1 - f * 0.45) - f * 0.0006, 0.0058 + z * (0.0088 + f * 0.0032) * k]; };
  const head = skin(30, 44, (u, v) => skull(v * TAU, lerp(-1.5708, 1.5708, u)), (u, v, n) => { const a = v * TAU, e = lerp(-1.5708, 1.5708, u), front = Math.cos(a) * Math.cos(e), spot = smooth(0.17, 0.09, Math.hypot(Math.abs(a > Math.PI ? TAU - a : a) - 1.74, e - 0.16)), k = scales(u, v, 13, 22), low = mix(WHITE, DUSK, smooth(0.35, 0.75, front) * 0.6); return mix(mix(low, mix(GREEN, BRONZE, 0.35 + 0.4 * front), smooth(-0.16, 0.02, e + 0.10 * (1 - front))), WHITE, spot).map((c) => c * k); });
  const bib = skin(16, 26, (u, v) => { const a = (v - 0.5) * 3.0, e = lerp(-1.25, -0.08 - 0.10 * Math.abs(v - 0.5), u), p = skull(a, e, 1.045), d = 0.00022 * Math.sin(u * 60) * Math.sin(v * 80); return [p[0] + p[0] * d * 90, p[1] - d, p[2]]; }, () => [1, 1, 1], false); bib.deleteAttribute('color');
  const bill = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.0008, 0.0160], [0, 0.0009, 0.0230], [0, 0.0002, 0.0325]].map((p) => new V(...p))), 14, 0.00085, 8); { const A = bill.attributes.position; for (let i = 0; i < A.count; i++) { const k = lerp(1.25, 0.45, clamp((A.getZ(i) - 0.016) / 0.0165)); A.setX(i, A.getX(i) * k); } }
  const eyes = mergeGeometries([1, -1].map((s) => new THREE.SphereGeometry(0.00205, 14, 10).translate(s * 0.00655, 0.0030, 0.0088)));
  const feet = mergeGeometries([1, -1].flatMap((s) => [new THREE.CylinderGeometry(0.00042, 0.00042, 0.0075, 5).rotateX(0.3).translate(s * 0.0026, -0.0118, 0.0008), new THREE.CylinderGeometry(0.0005, 0.0003, 0.0045, 5).rotateX(1.5708).translate(s * 0.0026, -0.0152, 0.0016)]));
  // A forked tail, the outer feathers the longest
  const tail = mergeGeometries([-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => { const l = 0.015 + Math.abs(i) * 0.0045, a = i * 0.075, w = 0.0024; return skin(8, 4, (u, v) => { const x = (v - 0.5) * 2 * w * (0.55 + 0.75 * Math.sin(Math.min(1, u * 1.08) * 2.6)), z = -u * l; return [Math.cos(a) * x + Math.sin(a) * z, -Math.abs(i) * 0.00022 - 0.0006 * Math.abs(v - 0.5), Math.cos(a) * z - Math.sin(a) * x]; }, (u, v) => (Math.abs(i) > 1 && (v - 0.5) * Math.sign(i) < 0.05 ? mix(RUST, NIGHT, smooth(0.55, 0.8, u)) : NIGHT), false); }));
  // One wing as it stands still for a moment, and the veil of all the others
  const wing = skin(18, 9, (u, v) => { const r = 0.002 + u * 0.043, lead = 0.0035 + 0.004 * Math.sin(u * 2.2) - 0.013 * u * u, c = 0.0125 * Math.pow(Math.sin(Math.min(1, 0.22 + u * 0.80) * Math.PI), 0.55) * (1 - 0.16 * ((u * 9) % 1)); return [r, 0.0012 * Math.sin(v * 3) - 0.003 * u * u, lead - v * c]; }, (u, v) => [...DUSK.map((c) => c * (1.5 - v * 0.5) * (0.8 + 0.4 * ((u * 9) % 1))), 0.55], false);
  const veil = skin(10, 40, (u, v) => { const a = lerp(-1.15, 1.05, v), r = 0.004 + u * 0.0405; return [Math.cos(a) * r, 0.0028 * Math.sin(a * 2) * u, Math.sin(a) * r]; }, (u, v) => { const e = Math.abs(v - 0.5) * 2; return [0.11, 0.097, 0.108, (0.16 + 0.34 * e ** 4) * smooth(0, 0.35, u) * (1 - smooth(0.82, 1, u) * 0.75)]; }, false);
  const shut = mergeGeometries([1, -1].map((s) => skin(16, 10, (u, v) => { const z = lerp(0.0075, -0.0335, u), c = 0.0078 * Math.sin(Math.min(1, 0.18 + u * 0.75) * Math.PI) ** 0.7, y = 0.0062 - u * 0.0052 - v * c * 0.8 + 0.001, x = lerp(0.0078, 0.0022, smooth(0.25, 1, u)) + Math.sin(v * 2.4) * 0.0032 * (1 - u * 0.6); return [s * x, y, z]; }, (u, v) => mix(mix(GREEN, BRONZE, 0.4), DUSK, smooth(0.05, 0.3, u + v * 0.12)).map((c) => c * (0.85 + 0.45 * Math.abs(((v * 5 + u * 1.5) % 1) - 0.5))), false)));
  return (made = { M, body, head, bib, bill, eyes, feet, tail, wing, veil, shut });
}

export class Woodstar {
  constructor() {
    const { M, ...G } = parts(), mesh = (g, m, to, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; to.add(o); return o; }, bone = (to, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); to.add(o); return o; };
    this.group = new THREE.Group(); this.inner = bone(this.group, 0, 0, 0); this.inner.scale.setScalar(SIZE); this.body = bone(this.inner, 0, 0, 0); mesh(G.body, M.coat, this.body); this.tail = bone(this.body, 0, 0.0008, -0.0225); mesh(G.tail, M.dull, this.tail); this.shut = mesh(G.shut, M.dull, this.body); this.feet = mesh(G.feet, M.black, this.inner, false);
    this.neck = bone(this.body, 0, 0.0052, 0.0165); mesh(G.head, M.coat, this.neck); mesh(G.bib, M.bib, this.neck, false); mesh(G.bill, M.black, this.neck); mesh(G.eyes, M.black, this.neck, false);
    this.beat = bone(this.inner, 0, 0.0055, 0.0035); this.wings = [1, -1].map((s) => { const w = bone(this.beat, s * 0.0055, 0, 0); w.scale.x = s; w.rotation.order = 'YXZ'; return { s, w, still: mesh(G.wing, M.veil, w, false), veil: mesh(G.veil, M.veil, w, false) }; }); this.sit = 0; this.lift = 0.7; this.turn = 0; this.nod = 0;
  }
  /** Where the tip of the bill is, counted from the middle of the bird, when it hangs in the air and looks straight ahead. */
  static bill = { y: 0.019 * SIZE, z: 0.040 * SIZE };
  /** `sit`: on a perch, wings shut. `v`: how fast it flies. `turn`, `nod`: the head. */
  pose(dt, { sit = false, v = 0, turn = 0, nod = 0 } = {}) {
    this.sit = damp(this.sit, sit ? 1 : 0, sit ? 9 : 24, dt); const up = this.sit, fast = smooth(1, 5, v); this.lift = damp(this.lift, sit ? 0.62 : lerp(0.78, 0.12, fast), 9, dt); this.turn = damp(this.turn, turn, 16, dt); this.nod = damp(this.nod, nod, 12, dt); this.body.rotation.x = -this.lift; this.neck.rotation.set(this.lift * (sit ? 0.95 : 0.97) + this.nod, this.turn, 0, 'YXZ'); this.tail.rotation.x = sit ? -0.12 : lerp(-0.35 + 0.18 * Math.sin(performance.now() * 0.009), 0.05, fast); this.tail.scale.x = damp(this.tail.scale.x, sit ? 0.42 : lerp(1.25, 0.6, fast), 8, dt);
    this.shut.visible = this.feet.visible = up > 0.5; this.beat.visible = !this.shut.visible; this.beat.rotation.x = lerp(0.10, 0.85, fast); if (this.beat.visible) for (const k of this.wings) { const a = Math.random() * TAU, s = Math.sin(a); k.w.rotation.set(0, 0, 0.10); k.still.rotation.set(0, -s * 1.05, 0.12 * Math.cos(a * 2)); k.still.rotation.x = Math.cos(a) > 0 ? 0.35 : -0.35; }
  }
}
