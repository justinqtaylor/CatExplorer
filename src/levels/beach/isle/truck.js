import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, rng, smooth, wrapAngle } from '../../../core/util.js';
import { makeHen } from '../../../entities/animals.js';
import { makeRooster } from '../../../entities/island.js';
import { cockcrow } from '../roamers.js';
import { site } from '../sites.js';
import { TownKit, boxGeo, surface } from '../town/parts.js';
import { Spot, V, piece, rnd } from './base.js';

// Beside the road from the airport to Taylor's Hill stands a pickup that has not gone anywhere for thirty years. Hens live in it. Next to the wheel somebody once put a rubber horn, the kind that needs no battery, and that still works.
// Every time she presses it somebody else comes out. In the end the rooster wants to know who that is. And whoever keeps still for a while afterwards gets them all back.

export const TRUCK_ACTIVITY = { id: 'truck', name: 'The old truck', hint: 'Beside the road from the airport to Taylor\u2019s Hill', cap: 18 };

const HALF = Math.PI / 2, tmp = new V(), tmp2 = new V(), HINGE = [0.69, 0.905], AJAR = 0.085, ARCH = 0.365, HUB = 0.26, AXLES = [1.35, -1.15];
/** Where she sits, what she presses, and where the birds are at home, all counted from the middle of the truck: +z is its front, +x the side of the driver. */
const SEAT = [0.37, 0.612, -0.02], BULB = [0.09, 1.005, 0.40], PERCH = [[-0.36, 0.50, 0.0, 0.5], [0.05, 0.60, 1.40, 0.3], [-0.34, 0.60, -0.80, 2.4]], BONNET = [0.0, 1.0, 1.25];
/** Sun, salt and thirty years. k: how much of the paint has gone. It goes first below, where the wet sand sits, and on top, where the sun stands. */
const WRECK = `
  vec4 A = tri(vP*.55, w), B = tri(vP*2.3, w), C = tri(vP*9., w); float run = tri(vP*vec3(2.6,.20,2.6), w).g, flat1 = clamp(normalize(vO).y, 0., 1.); float n = A.g*.34+B.g*.30+C.g*.16+run*.20 + smoothstep(.80,.25,vP.y)*.13 + flat1*.05; float r = smoothstep(.70-k*.34, .735-k*.33, n), old = smoothstep(.60-k*.34, .70-k*.34, n)*(1.-r);
  vec3 col = mix(vColor.rgb, vec3(.60,.58,.53), clamp(.16+flat1*.34+(A.r-.5)*.5, 0., .7))*(.88+C.g*.24); col = mix(col, col*vec3(.92,.70,.50), old*.75+smoothstep(.52,.70,run)*.35);
  vec3 rust = mix(vec3(.115,.045,.026), vec3(.275,.128,.062), C.g*.6+B.r*.4); rust = mix(rust, vec3(.070,.036,.028), smoothstep(.48,.70,A.r)*.7); diffuseColor.rgb = mix(col, rust, r); relief = r*(C.g*.0022+B.g*.0012-.0014); sheen = mix(.58, .96, r) + (C.r-.5)*.12;`;

/** A bent sheet of metal: f(u, z) gives a point, u from 0 to 1 and z from the list. */
function sheet(zs, nu, f) { const P = [], U = [], ix = [], n = nu + 1; zs.forEach((z, j) => { for (let i = 0; i <= nu; i++) { const p = f(i / nu, z); P.push(...p); U.push(p[0] * 0.5 + p[1] * 0.5, z * 0.5); if (i && j) { const q = j * n + i, o = q - n; ix.push(o - 1, q - 1, q, o - 1, q, o); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** The same, and close together round a wheel, so that its arch is round. */
const past = (a, b, n, axle) => [...steps(a, b, n).filter((z) => Math.abs(z - axle) > ARCH + 0.01), ...Array.from({ length: 21 }, (_, i) => axle - Math.cos((i / 20) * Math.PI) * ARCH), axle - ARCH - 0.002, axle + ARCH + 0.002].sort((p, q) => p - q);
const arch = (z, low) => AXLES.reduce((m, a) => (Math.abs(z - a) < ARCH ? Math.max(m, HUB + Math.sqrt(Math.max(0, ARCH * ARCH - (z - a) ** 2))) : m), low);
/** One side of the body: flat on top, round at the shoulder, and down to the edge, with a crease along it. */
const flank = (s, zs, { top, wide = 0.18, low = 0.31, out = () => 0.79 }) => sheet(zs, 16, (u, z) => { const X = out(z), Y = top(z), r = 0.045, b = arch(z, low); if (u < 0.2) return [s * (X - wide + (wide - r) * (u / 0.2)), Y, z]; if (u < 0.5) { const a = ((u - 0.2) / 0.3) * HALF; return [s * (X - r + Math.sin(a) * r), Y - r + Math.cos(a) * r, z]; } const t = (u - 0.5) / 0.5, y = Y - r + (b - Y + r) * t; return [s * (X + 0.012 * Math.exp(-(((y - 0.70) / 0.035) ** 2)) - 0.03 * smooth(0.55, 0.3, y)), y, z]; });
/** Seats and the like: a box without a sharp edge anywhere. */
function pillow(w, h, d, r = 0.05) { const g = new THREE.BoxGeometry(w, h, d, 18, 4, 10), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = [P.getX(i), P.getY(i), P.getZ(i)], m = [w / 2 - r, h / 2 - r, d / 2 - r], c = q.map((v, k) => clamp(v, -Math.max(0, m[k]), Math.max(0, m[k]))), e = q.map((v, k) => v - c[k]), l = Math.hypot(...e) || 1; P.setXYZ(i, ...c.map((v, k) => v + (e[k] / l) * Math.min(r, l))); P.setY(i, P.getY(i) - (P.getY(i) > 0 ? 0.018 * Math.exp(-(((q[0] - 0.36) / 0.2) ** 2)) : 0)); } g.computeVertexNormals(); return g; }
/** A tire without air: it stands on its own side wall. */
function tire() { const g = new THREE.TorusGeometry(0.225, 0.085, 14, 40).rotateY(HALF), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = smooth(-0.13, -0.245, y); P.setXYZ(i, P.getX(i) * (0.95 + 0.42 * k), Math.max(y, -0.247 + 0.006 * Math.sin(P.getZ(i) * 30)), P.getZ(i) * (1 + 0.10 * k)); } g.computeVertexNormals(); return g; }

export class Truck extends Spot {
  exit = 'Climb out';
  constructor(level) {
    const S = site('truck'); super(level, 'truck', S.x, S.z); this.k = new TownKit(level.physics, { x: S.x, y: this.at.y, z: S.z, yaw: S.yaw }); this.#body(level); this.#yard(level); const k = this.k;
    this.seat = k.world(...SEAT); this.bulbAt = k.world(...BULB); this.marks = [{ pos: k.world(0, 1.7, 0), label: 'An old truck' }]; this.view = { yaw: S.yaw + 0.52, pitch: 0.34, dist: 2.9, look: k.world(0.14, 1.05, 0.30) }; this.calls = 0; this.t = 0; this.calm = 0;
  }

  // ---------------------------------------------------------------- the truck
  #body(level) {
    const { k } = this, { c, paint, cloth } = level.town.mats, R = rng(41), base = surface('wreck', { side: THREE.DoubleSide }, WRECK); base.shadowSide = THREE.DoubleSide; const W = (hex, r) => { const q = new THREE.Color(hex); return { base, rgba: [q.r, q.g, q.b, r], userData: {} }; };
    const blue = W(0x4f8798, 0.54), worse = W(0x4f8798, 0.74), roof = W(0xd9d5c6, 0.62), bare = W(0x6b5a4a, 1), steel = W(0xb9b6ac, 0.72), dark = paint(0x1a1816, 0.92), hole = paint(0x0a0908, 1), inner = W(0x3f5e68, 0.52), brass = paint(0xa9853f, 2.34), old = cloth(0x6b4634, 0), foam = cloth(0x9c8450, 0);
    // The sides
    const nose = (z) => 0.79 - 0.055 * smooth(1.84, 1.975, z) ** 2, front = (z) => 0.905 - 0.035 * smooth(0.7, 1.96, z) - 0.03 * smooth(1.86, 1.975, z) ** 2; for (const s of [1, -1]) {
      k.add(blue, flank(s, past(0.665, 1.972, 14, AXLES[0]), { top: front, out: nose })); k.add(worse, flank(s, steps(-0.425, -0.112, 4), { top: () => 0.925, wide: 0.06 })); k.add(worse, flank(s, past(-2.10, -0.445, 14, AXLES[1]), { top: () => 0.985, wide: 0.055, low: 0.36 })); for (const a of AXLES) k.add(bare, new THREE.TorusGeometry(ARCH, 0.011, 6, 30, Math.PI).rotateY(HALF), s * 0.772, HUB, a);
      k.add(inner, boxGeo(0.014, 0.385, 1.64), s * 0.733, 0.79, -1.272); k.add(bare, boxGeo(0.19, 0.2, 0.74), s * 0.636, 0.695, AXLES[1]); k.add(dark, boxGeo(0.07, 0.1, 3.75), s * 0.36, 0.315, -0.08);
      // Posts of the cab
      k.beam(blue, [s * 0.728, 0.90, 0.70], [s * 0.635, 1.425, 0.285], 0.05, 0.04); k.beam(blue, [s * 0.755, 0.90, -0.14], [s * 0.648, 1.425, -0.12], 0.045, 0.055); k.beam(blue, [s * 0.745, 0.90, -0.405], [s * 0.640, 1.425, -0.385], 0.05, 0.07); k.beam(blue, [s * 0.655, 1.418, 0.30], [s * 0.655, 1.418, -0.41], 0.035, 0.03);
    }
    k.add(blue, flank(-1, steps(-0.104, 0.657, 8), { top: () => 0.925, wide: 0.06 })); k.add(bare, boxGeo(0.02, 0.022, 0.11), -0.812, 0.80, 0.02); k.add(dark, boxGeo(0.012, 0.58, 0.05), -0.752, 0.61, -0.108); k.beam(blue, [-0.745, 0.93, -0.10], [-0.658, 1.405, -0.09], 0.022, 0.03);
    // Its nose: a grille with one lamp left, and the bumper that hangs on one side
    k.add(blue, sheet(steps(-0.74, 0.74, 22), 8, (u, x) => [x, 0.845 - u * 0.36, 1.972 - 0.055 * smooth(0.60, 0.74, Math.abs(x)) ** 2 - 0.035 * smooth(0.12, 0, u)])); k.add(hole, boxGeo(0.84, 0.215, 0.02), 0, 0.685, 1.972); for (let i = 0; i < 6; i++) k.add(steel, boxGeo(0.83, 0.012, 0.018), 0, 0.605 + i * 0.033, 1.987, 0, 0, i === 3 ? 0.03 : 0); for (const x of [-0.42, 0, 0.42]) k.add(steel, boxGeo(0.016, 0.225, 0.02), x, 0.685, 1.988);
    for (const s of [1, -1]) { k.add(hole, new THREE.CylinderGeometry(0.093, 0.093, 0.02, 28).rotateX(HALF), s * 0.575, 0.69, 1.972); k.add(steel, new THREE.TorusGeometry(0.096, 0.013, 8, 32), s * 0.575, 0.69, 1.982); k.add(paint(0xb8651c, 0.4), boxGeo(0.13, 0.04, 0.02), s * 0.57, 0.545, 1.978); } k.add(paint(0xd3d8d2, 0.10), new THREE.SphereGeometry(0.088, 24, 12).scale(1, 1, 0.36), -0.575, 0.69, 1.972); k.beam(dark, [0.575, 0.69, 1.96], [0.60, 0.60, 2.02], 0.007); k.beam(dark, [0.56, 0.70, 1.96], [0.545, 0.59, 2.025], 0.007);
    k.add(steel, pillow(1.56, 0.115, 0.07, 0.03), 0, 0.435, 2.03, 0, 0, -0.055); k.add(dark, boxGeo(1.3, 0.12, 0.03), 0, 0.42, 1.95); k.add(dark, boxGeo(1.02, 0.36, 0.05), 0, 0.62, 1.86);
    // Under the hood: what is left of the engine
    k.add(bare, boxGeo(0.34, 0.30, 0.62), 0.02, 0.56, 1.28); k.add(dark, new THREE.CylinderGeometry(0.135, 0.135, 0.07, 26), 0.06, 0.755, 1.30); k.add(bare, boxGeo(0.2, 0.18, 0.26), -0.44, 0.60, 1.02); k.add(hole, boxGeo(1.18, 0.02, 1.22), 0, 0.44, 1.30); k.beam(dark, [0.1, 0.72, 1.55], [0.30, 0.66, 1.82], 0.045);
    // The cab
    k.add(inner, boxGeo(1.48, 0.60, 0.018), 0, 0.60, 0.672); k.add(worse, sheet(steps(0.60, 0.688, 3), 12, (u, z) => [(u - 0.5) * 1.42, 0.912 - 0.004 * Math.abs(u - 0.5), z])); k.add(inner, boxGeo(1.50, 0.025, 1.10), 0, 0.31, 0.13); k.add(dark, boxGeo(1.3, 0.012, 0.42), 0, 0.327, 0.42); k.add(blue, boxGeo(1.50, 0.62, 0.016), 0, 0.615, -0.420); k.beam(blue, [-0.66, 1.412, -0.40], [0.66, 1.412, -0.40], 0.035); k.beam(blue, [-0.65, 1.418, 0.292], [0.65, 1.418, 0.292], 0.032);
    k.add(roof, sheet(steps(-0.455, 0.335, 14), 20, (u, z) => { const x = (u - 0.5) * 2, w = (z + 0.06) / 0.395, e = Math.max(Math.abs(x) ** 7, Math.abs(w) ** 9), a = Math.max(0, 1 - Math.abs(x) ** 2.6) * Math.max(0, 1 - Math.abs(w) ** 3); return [x * 0.685, 1.405 + 0.032 * Math.sqrt(Math.max(0, 1 - e)) + 0.042 * a - 0.012 * Math.exp(-(((x - 0.3) / 0.35) ** 2 + ((w + 0.2) / 0.5) ** 2)), z]; }));
    k.add(inner, pillow(1.42, 0.20, 0.17, 0.04), 0, 0.845, 0.575); k.add(dark, pillow(0.40, 0.055, 0.15, 0.025), 0.37, 0.955, 0.555); for (const [x, r] of [[0.29, 0.05], [0.43, 0.05], [0.36, 0.022]]) { k.add(hole, new THREE.CylinderGeometry(r, r, 0.012, 24).rotateX(HALF), x, 0.875, 0.487); k.add(steel, new THREE.TorusGeometry(r, 0.004, 6, 24), x, 0.875, 0.481); } k.add(hole, boxGeo(0.34, 0.11, 0.012), -0.38, 0.85, 0.487);
    k.add(old, pillow(1.34, 0.16, 0.52, 0.055), 0, 0.535, -0.06); k.add(old, pillow(1.34, 0.50, 0.12, 0.05), 0, 0.80, -0.335, -0.13); k.add(dark, boxGeo(1.26, 0.14, 0.44), 0, 0.39, -0.08); for (const [x, y, z, a, b, e, rx] of [[-0.12, 0.608, 0.06, 0.13, 0.012, 0.09, 0], [-0.50, 0.606, -0.12, 0.08, 0.012, 0.11, 0]]) { const g = new THREE.SphereGeometry(1, 20, 12), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = 1 + 0.22 * Math.sin(Math.atan2(P.getZ(i) + P.getY(i), P.getX(i)) * 5 + x * 9); P.setXYZ(i, P.getX(i) * a * q, P.getY(i) * b * q, P.getZ(i) * e * q); } g.computeVertexNormals(); k.add(foam, g, x, y, z, rx); }
    { const m = [0.37, 0.835, 0.335]; k.add(dark, new THREE.TorusGeometry(0.178, 0.0125, 10, 44), ...m, 0.52); for (const s of [-1, 1]) k.beam(dark, [m[0], m[1], m[2]], [m[0] + s * 0.172, m[1] - 0.02, m[2] + 0.012], 0.022, 0.01); k.add(dark, new THREE.CylinderGeometry(0.038, 0.045, 0.04, 20).rotateX(HALF + 0.52), ...m); k.beam(dark, m, [0.37, 0.71, 0.56], 0.04); }
    // The horn: a brass bell, a bent tube, and a wire that has held it to the dashboard ever since
    k.add(brass, new THREE.LatheGeometry([[0.0085, 0], [0.0095, 0.12], [0.013, 0.22], [0.021, 0.30], [0.036, 0.36], [0.060, 0.40], [0.078, 0.418], [0.080, 0.421], [0.074, 0.418], [0.034, 0.362], [0.016, 0.30]].map((q) => new THREE.Vector2(...q)), 36).rotateX(HALF), BULB[0], BULB[1], BULB[2] + 0.07); k.add(brass, new THREE.CylinderGeometry(0.018, 0.018, 0.022, 18).rotateX(HALF), BULB[0], BULB[1], BULB[2] + 0.062); for (const z of [0.53, 0.60]) k.beam(steel, [BULB[0], 0.925, z], [BULB[0], BULB[1], z], 0.012, 0.02);
    this.bulb = piece(new THREE.SphereGeometry(0.047, 26, 18).scale(1, 1, 1.28), new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.62 }), k.group, ...BULB);
    // The bed, its tailgate down, and what lies in it
    k.add(inner, boxGeo(1.46, 0.022, 1.66), 0, 0.592, -1.275); for (let i = -4; i <= 4; i++) k.add(bare, boxGeo(0.045, 0.012, 1.64), i * 0.15, 0.606, -1.275); k.add(worse, boxGeo(1.46, 0.38, 0.018), 0, 0.79, -0.462); k.add(worse, pillow(1.45, 0.034, 0.40, 0.012), 0, 0.588, -2.315, 0.05); for (const s of [-1, 1]) { k.beam(bare, [s * 0.738, 0.93, -2.08], [s * 0.70, 0.60, -2.47], 0.009); k.add(s > 0 ? hole : paint(0x7c1512, 0.34), boxGeo(0.075, 0.17, 0.02), s * 0.752, 0.72, -2.108); k.add(dark, new THREE.CylinderGeometry(0.036, 0.036, 0.5, 12).rotateZ(HALF), s * 0.42, HUB, AXLES[1]); }
    k.add(c.tyre, new THREE.TorusGeometry(0.225, 0.085, 12, 36), 0.34, 0.69, -1.62, HALF, 0, 0.08); k.add(cloth(0xb7a27a, 0), pillow(0.62, 0.05, 0.46, 0.022), PERCH[2][0], 0.626, PERCH[2][2], 0, 0.2);
    // Three wheels. Where the fourth one was, it stands on stones
    for (const [s, a] of [[1, 1], [-1, 0], [-1, 1]]) { const x = s * 0.665, z = AXLES[a]; k.add(c.tyre, tire(), x, HUB, z); k.add(steel, new THREE.CylinderGeometry(0.152, 0.152, 0.11, 30).rotateZ(HALF), x, HUB, z); k.add(bare, new THREE.CylinderGeometry(0.058, 0.066, 0.135, 18).rotateZ(HALF), x, HUB, z); for (let i = 0; i < 8; i++) { const w = (i / 8) * Math.PI * 2; k.add(hole, new THREE.CylinderGeometry(0.018, 0.018, 0.1135, 10).rotateZ(HALF), x, HUB + Math.cos(w) * 0.108, z + Math.sin(w) * 0.108); } }
    k.add(bare, new THREE.CylinderGeometry(0.125, 0.125, 0.09, 28).rotateZ(HALF), 0.62, HUB + 0.02, AXLES[0]); k.add(bare, new THREE.CylinderGeometry(0.04, 0.04, 0.16, 14).rotateZ(HALF), 0.65, HUB + 0.02, AXLES[0]); k.add(dark, new THREE.CylinderGeometry(0.034, 0.034, 1.2, 12).rotateZ(HALF), 0, HUB, AXLES[0]); for (const [x, y, z, w, h, d, r] of [[0.40, 0.045, 1.35, 0.34, 0.13, 0.30, 0.3], [0.41, 0.150, 1.34, 0.27, 0.10, 0.25, -0.2], [0.68, 0.03, 1.02, 0.20, 0.10, 0.16, 0.8]]) k.add(c.coral, pillow(w, h, d, 0.035), x, y, z, 0, r);
    // Solid parts. She can get into the cab through the driver's side and through the windshield that is not there
    const at = 'nocam'; k.solid(1.58, 1.32, 0, 1.32, 0.90, -0.2); k.solid(1.5, 0.95, 0, -0.02, 0.60, -0.2, 0, at); k.solid(1.42, 0.2, 0, 0.57, 0.93, 0.5, 0, at); k.solid(1.4, 0.76, 0, -0.06, 1.44, 1.38, 0, at); k.solid(0.05, 0.92, -0.77, 0.21, 0.93, 0.3, 0, at); for (const s of [1, -1]) { k.solid(0.05, 0.20, s * 0.77, -0.34, 0.93, 0.3, 0, at); k.solid(0.07, 1.66, s * 0.755, -1.27, 0.985, 0.2, 0, at); k.solid(0.05, 0.05, s * 0.65, -0.39, 1.42, 0.9, 0, at); } k.solid(1.5, 0.06, 0, -0.44, 0.985, 0.2, 0, at); k.solid(1.5, 1.66, 0, -1.27, 0.61, -0.2, 0, at); k.solid(1.44, 0.4, 0, -2.31, 0.605, 0.5, 0, at); k.solid(0.72, 0.06, 1.14, 0.575, 0.94, 0.1, 0.222, at);
    k.finish(level.scene); level.fade(k.group, 0, 320);
    // The hood is not quite shut. It has a hinge, for whoever wants to get out from under it
    const lid = new TownKit(null), bend = (x) => 0.034 * (1 - (x / 0.6) ** 2) + 0.006 * Math.exp(-(((Math.abs(x) - 0.3) / 0.03) ** 2)); lid.add(worse, sheet(steps(0, 1.262, 16), 24, (u, z) => { const x = (u - 0.5) * 1.2, e = smooth(0.94, 1, Math.abs(u - 0.5) * 2); return [x, bend(x) - 0.030 * smooth(0.5, 1.262, z) - 0.022 * e - 0.030 * smooth(1.21, 1.262, z) ** 2, z]; })); lid.add(bare, boxGeo(1.10, 0.016, 0.03), 0, -0.052, 1.225); lid.finish(k.group); this.lid = lid.group; this.lid.position.set(0, HINGE[1], HINGE[0]); this.lid.rotation.x = -AJAR;
    // The driver's door stands open and hangs a little
    const d = new TownKit(null); d.add(blue, flank(1, steps(-0.757, 0, 8), { top: () => 0.925, wide: 0.05, out: () => 0.012 })); d.add(inner, boxGeo(0.012, 0.56, 0.72), -0.035, 0.62, -0.378); d.add(bare, boxGeo(0.02, 0.022, 0.11), 0.034, 0.80, -0.64); d.add(dark, boxGeo(0.03, 0.03, 0.24), -0.055, 0.70, -0.40); d.beam(blue, [-0.02, 0.915, -0.745], [-0.10, 1.385, -0.74], 0.022, 0.03); d.beam(blue, [-0.02, 0.915, -0.03], [-0.10, 1.385, -0.40], 0.022, 0.03); d.beam(blue, [-0.10, 1.385, -0.74], [-0.10, 1.385, -0.40], 0.022, 0.03); d.finish(k.group); d.group.position.set(0.79, -0.012, 0.66); d.group.rotation.set(0.018, -1.35, 0, 'YXZ');
    // Straw: a nest in the bed, a little on the bench, and some that hangs out under the hood
    const straw = [], heap = (n, x, y, z, r, high) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, q = r * Math.sqrt(R()), l = 0.07 + R() * 0.12; straw.push(new THREE.BoxGeometry(l, 0.0026, 0.004).rotateZ((R() - 0.5) * 0.7).rotateY(R() * 3.14).translate(x + Math.cos(a) * q, y + high * (q / r) ** 2 + R() * 0.02, z + Math.sin(a) * q)); } }; heap(210, PERCH[2][0], 0.655, PERCH[2][2], 0.20, 0.06); heap(40, PERCH[0][0], 0.62, PERCH[0][2], 0.17, 0); heap(26, 0.1, 0.90, 1.86, 0.16, 0); const m = piece(mergeGeometries(straw), new THREE.MeshStandardMaterial({ color: 0xc2a05a, roughness: 0.92 }), k.group); m.userData.noWall = true; level.fade(m, 0, 60);
    const pts = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI, y = -Math.cos(a); return new THREE.Vector2(Math.sin(a) * 0.0215 * (1 - 0.13 * y), y * 0.028); }), egg = new THREE.LatheGeometry(pts, 22); this.eggs = [[-0.04, 0.02, 0.4], [0.03, 0.03, 1.9], [0.01, -0.04, 3.6], [-0.045, -0.045, 5]].map(([x, z, a], i) => { const e = piece(egg, new THREE.MeshStandardMaterial({ color: [0xd9b48c, 0xe6cba6, 0xcfa87c, 0xead9bd][i], roughness: 0.55 }), k.group, PERCH[2][0] + x, 0.688, PERCH[2][2] + z); e.rotation.set(1.4, a, 0, 'YXZ'); return e; });
  }

  // ---------------------------------------------------------------- the birds
  #yard(level) {
    // Their way leads once round the truck
    const c = new THREE.CatmullRomCurve3([[1.95, 1.6], [1.0, 2.85], [-0.8, 2.85], [-1.7, 1.7], [-1.75, 0], [-1.7, -1.8], [-0.9, -3.05], [0.8, -3.05], [1.75, -1.9], [2.05, -0.2]].map(([x, z]) => new V(x, 0, z)), true, 'centripetal'); this.n = 200; this.ring = c.getSpacedPoints(this.n).map((q) => { const w = this.k.world(q.x, 0, q.z); w.y = level.heightAt(w.x, w.z); return w; }); this.len = c.getLength();
    this.birds = [1, 2, 0, -1].map((tone, i) => { const b = Object.assign(tone < 0 ? makeRooster() : makeHen(tone), { i, cock: tone < 0, pos: new V(), yaw: 0, v: 0, s: 1.2, goal: 1.2, run: 0, stop: 0, ph: i * 2, peck: 0, t: rnd(2, 5), state: tone < 0 ? 'yard' : 'in', fly: null, crow: 0, next: rnd(6, 14), low: 0 }); if (b.state === 'in') this.#sit(b); else this.#place(b); level.scene.add(b.group); return b; });
  }
  #at(s, out) { const u = ((((s / this.len) % 1) + 1) % 1) * this.n, i = Math.floor(u); return out.lerpVectors(this.ring[i], this.ring[(i + 1) % this.n], u - i); }
  #place(b) { this.#at(b.s, b.pos); const e = this.#at(b.s + 0.06, tmp2); b.dir = Math.atan2(e.x - b.pos.x, e.z - b.pos.z); }
  #sit(b) { const [x, y, z, a] = b.on || PERCH[b.i]; b.pos.copy(this.k.world(x, y, z)); b.yaw = this.k.yaw + a; }
  /** The place on their way that is nearest to a point of the truck. */
  #near(x, z) { const w = this.k.world(x, 0, z); let b = 0, d = 1e9; this.ring.forEach((q, i) => { const e = (q.x - w.x) ** 2 + (q.z - w.z) ** 2; if (e < d) { d = e; b = i; } }); return (b / this.n) * this.len; }
  /** Half a jump and half a flight, over as many places as there are in the list. */
  #fly(b, list, then) { b.fly = { list: [b.pos.clone(), ...list], i: 0, t: 0, then }; this.game.audio.rustle(0.3); this.game.particles.dust(b.pos, 7, [0.72, 0.70, 0.66]); }
  #cackle(b, n = 8, k = 1) { const d = this.cat.pos.distanceTo(b.pos), g = (0.11 * k) / (1 + (d * d) / 60), f0 = b.cock ? 0.85 : 1.08 + b.i * 0.05, A = this.game.audio; if (d > 34) return; for (let i = 0; i < n; i++) { const f = rnd(0.94, 1.06) * f0; A.voice({ pitch: [450 * f, 350 * f], form1: [820, 620], form2: [2100, 1800], t: 0.075, g: g * rnd(0.7, 1), delay: i * rnd(0.12, 0.15) }); } if (n > 4) A.voice({ pitch: [560 * f0, 860 * f0, 700 * f0], form1: [900, 1450, 1100], form2: [2300, 2900, 2400], t: 0.36, g: g * 1.3, delay: n * 0.137 }); }
  /** Out of the truck, each by a way of her own. */
  #out(b) {
    const w = (x, y, z) => this.k.world(x, y, z), s = b.i === 0 ? this.#near(1.0, 3) : b.i === 1 ? this.#near(-0.9, 3) : this.#near(-1.8, -1.5), to = this.#at(s, new V()), way = b.i === 0 ? [w(0.0, 1.02, 1.1), to] : b.i === 1 ? [w(0.02, 0.99, 1.98), to] : [w(-0.75, 1.02, -0.95), to]; if (b.i === 1) { b.pos.copy(w(0.05, 0.86, 1.80)); this.kick = 1; } b.state = 'air'; b.low = 0; b.on = null; this.#cackle(b); this.#fly(b, way, () => { b.state = 'yard'; b.s = s; b.goal = s + (b.i % 2 ? -1 : 1) * rnd(0.8, 1.6); b.run = 1.4; b.stop = 0; });
  }
  /** And back in again, when it has been quiet for a while. The one from under the hood sits down on top of it and looks at her. */
  #home(b) { const P = b.i === 1 ? [0.16, 0.962, 1.02, Math.PI - 0.15] : PERCH[b.i], s = this.#near(...(b.i === 0 ? [1.2, 3] : b.i === 1 ? [-0.6, 3] : [-1.8, -0.9])); b.state = 'back'; b.goal = b.s + wrapAngle(((s - b.s) / this.len) * Math.PI * 2) / (Math.PI * 2) * this.len; b.run = 0; b.stop = 0; b.then = () => { const w = (x, y, z) => this.k.world(x, y, z); b.state = 'air'; this.#fly(b, [...(b.i === 0 ? [w(-0.1, 1.02, 1.2)] : b.i === 2 ? [w(-0.755, 0.99, -0.85)] : []), w(P[0], P[1], P[2])], () => { b.state = 'in'; b.on = b.i === 1 ? P : null; this.#sit(b); this.#back(b); }); }; }
  #back(b) { this.game.audio.cluck(); if (this.cat.host !== this) return; this.earn(1, ['She sits down beside you again', 'This one would rather see you', 'Back to her eggs'][b.i], b.pos); if (this.birds.every((q) => q.cock || q.state === 'in') && !this.whole) { this.whole = true; this.earn(3, 'Everybody is at home', this.seat); this.cat.happy = 3; } }

  // ---------------------------------------------------------------- behind the wheel
  markers() { return this.marks; }
  target(p) { if (p.host || this.rest > 0 || !p.grounded || p.model.held) return null; const d = p.pos.distanceTo(this.seat), x = (p.pos.x - this.k.o.x) * Math.cos(this.k.yaw) - (p.pos.z - this.k.o.z) * Math.sin(this.k.yaw); return d < 1.75 && x > -0.2 ? { pos: this.seat, label: 'Climb in behind the wheel', range: 1.9, act: () => this.#climb(p) } : null; }
  #climb(p) { this.from = p.pos.clone(); this.t = 0; this.wait = 0; this.calm = 0; this.whole = false; p.attach(this); this.game.audio.jump(); if (!this.told) { this.told = true; this.earn(2, 'Behind the wheel', this.seat); this.game.hud.hint('There is a rubber horn beside the wheel. Click to press it', 6); } }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.5, t); p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.22; p.yaw = dampAngle(p.yaw, this.k.yaw, 9, dt); p.pose = u < 1 ? 'rise' : 'sit'; p.hostSpeed = 0; p.grounded = true; this.wait -= dt; this.calm += dt; const C = this.birds[3], up = this.birds.find((b) => b.fly) || (C.state === 'hood' ? C : null); p.gaze = up ? tmp.copy(up.pos).setY(up.pos.y + 0.25).clone() : this.calm < 1.2 ? this.bulbAt : null;
    if (t > 0.7 && this.wait <= 0 && input.hit('act')) { this.wait = 0.62; this.calm = 0; p.swat(); this.level.later(0.11, () => this.#honk()); }
    // When it stays quiet they come back, one after the other
    if (this.calm > 5 && C.state === 'yard' && !this.birds.some((b) => b.state === 'back' || b.state === 'air')) { const b = this.birds.find((q) => !q.cock && q.state === 'yard'); if (b) { this.#home(b); this.calm = 2.5; } }
    if (t > 0.8 && (input.hit('jump') || mv.mag > 0.5)) { const y = this.k.yaw + HALF; /* far enough to land past the open door */ p.yaw = y; p.pos.copy(this.k.world(0.62, SEAT[1], 0.08)); p.vel.set(Math.sin(y) * 4.2, 2.1, Math.cos(y) * 4.2); return false; } return true;
  }
  released(p) { this.rest = 0.7; p.gaze = null; p.hostSpeed = 0; const C = this.birds[3]; if (C.state === 'hood') this.#down(C); }
  /** A reed in a brass tube: rough, a little out of tune, and lower at the end. Then the rubber draws breath again. */
  #honk() {
    const A = this.game.audio, f = rnd(0.985, 1.015); this.press = 1; for (const [m, g] of [[1, 0.2], [1.498, 0.07]]) A.voice({ pitch: [252 * f * m, 268 * f * m, 262 * f * m, 214 * f * m], form1: [760, 980, 700], form2: [1900, 2300, 1700], t: 0.42, g, type: 'square' }); A.hiss({ f0: 700, f1: 380, t: 0.3, g: 0.05, q: 2, delay: 0.5 });
    const b = this.birds.find((q) => !q.cock && q.state === 'in' && q.i !== 1) && !this.birds.some((q) => q.i === 0 && q.state === 'in') ? this.birds.find((q) => q.i === 1 && q.state === 'in') || this.birds.find((q) => q.state === 'in') : this.birds.find((q) => q.state === 'in'), C = this.birds[3], first = !this.over;
    if (b) { this.#out(b); if (first) this.earn(2, ['She was here first', 'And one under the hood', 'One more, from the back'][b.i], b.pos); if (!this.birds.some((q) => q.state === 'in') && first) this.level.later(2.2, () => { if (this.cat.host === this && C.state === 'yard') this.#up(C); }); return; }
    if (C.state === 'hood' && !C.fly) { this.calls++; C.crow = 0; C.next = 0.55; } else if (C.state === 'yard' && !C.fly && first) this.#up(C);
  }
  /** Now it is about him. */
  #up(b) { const s = this.#near(0.7, 3); b.state = 'back'; b.goal = b.s + wrapAngle(((s - b.s) / this.len) * Math.PI * 2) / (Math.PI * 2) * this.len; b.run = 9; b.stop = 0; this.calls = 0; b.then = () => { b.run = 0; b.state = 'hood'; this.#fly(b, [this.k.world(...BONNET)], () => { b.turn = this.k.yaw + Math.PI - 0.12; b.next = 0.7; this.calls = Math.max(this.calls, 0); this.sung = 0; }); }; }
  #down(b) { const s = this.#near(-0.9, 3); b.state = 'air'; this.#fly(b, [this.#at(s, new V())], () => { b.state = 'yard'; b.s = b.goal = s; b.next = rnd(20, 40); b.turn = null; }); }

  update(dt) {
    this.rest -= dt; const d = this.far; for (const b of this.birds) b.group.visible = d < 90 && !(b.i === 1 && b.state === 'in' && !b.on); if (d > 90) return; this.greet(11, 'It has not gone anywhere for thirty years. Something is clucking in it');
    this.press = damp(this.press || 0, 0, 7, dt); this.bulb.scale.set(1 - this.press * 0.34, 1 - this.press * 0.34, 1 + this.press * 0.12); this.kick = damp(this.kick || 0, 0, 2.6, dt); this.lid.rotation.x = -AJAR - this.kick * 0.17 * (0.7 + 0.3 * Math.sin(this.level.time * 31)); for (const b of this.birds) this.#bird(b, Math.min(dt, 0.05));
  }
  #bird(b, dt) {
    const p = this.cat, A = this.game.audio, n = b.bones, d = Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z); b.ph += dt * (3 + b.v * 9); b.run = Math.max(0, b.run - dt); b.stop = Math.max(0, b.stop - dt); b.t -= dt; b.crow = Math.max(0, b.crow - dt); let flap = 0, look = 0, pecks = false;
    if (b.fly) {
      const f = b.fly, a = f.list[f.i], c = f.list[f.i + 1], secs = clamp(a.distanceTo(c) / 4.4, 0.42, 1.1), q = clamp((f.t += dt) / secs); b.pos.lerpVectors(a, c, q); b.pos.y += Math.sin(q * Math.PI) * (0.30 + secs * 0.35); b.yaw = dampAngle(b.yaw, Math.atan2(c.x - a.x, c.z - a.z), 14, dt); b.v = 0; flap = 1; n.body.rotation.x = -0.3 + q * 0.4; n.body.rotation.z = Math.sin(b.ph * 9 + this.level.time * 60) * (b.cock ? 0.05 : 0.15); if (!b.cock) { n.neck.rotation.x = 0.45; n.l.rotation.x = n.r.rotation.x = 0.9; }
      if (q >= 1) { f.t = 0; f.i++; this.game.particles.dust(b.pos, 4); if (f.i >= f.list.length - 1) { b.fly = null; n.body.rotation.z = 0; f.then?.(); } else A.rustle(0.2); }
    } else if (b.state === 'in') {
      const on = b.i !== 1 || b.on; b.low = damp(b.low, 1, 3, dt); look = on && d < 3 ? clamp(wrapAngle(Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z) - b.yaw), -1.2, 1.2) * 0.7 : Math.sin(b.ph * 0.23) * 0.6; if (d < 14 && Math.random() < dt * 0.05) this.#cackle(b, 3, on ? 0.7 : 0.45);
    } else if (b.state === 'hood') {
      b.yaw = dampAngle(b.yaw, b.turn ?? b.yaw, 7, dt); b.v = 0; if ((b.next -= dt) < 0) { b.next = rnd(6, 9); b.crow = 2.1; cockcrow(A, 0.75); this.calm = 0; this.sung++; if (!this.over) { if (this.sung === 1) this.earn(2, 'He can do that too', b.pos); else if (this.calls > 2) { this.over = true; this.earn(3, 'He has the last word', b.pos); this.level.later(2.6, () => { if (this.cat.host === this) this.game.hud.hint('Keep still for a while, and they will all come back', 6); }); } } } if (this.over && b.crow <= 0 && this.calls > 2) this.#down(b);
    } else {
      // Round the truck, a few steps at a time, and out of the way of a cat
      if (!p.host && d < (p.speed > 4 ? 3 : 1.4) && b.run < 0.3 && b.state === 'yard') { const e = [2.4, -2.4].map((w) => { const q = this.#at(b.s + w, tmp); return [b.s + w, Math.hypot(q.x - p.pos.x, q.z - p.pos.z)]; }).sort((x, y) => y[1] - x[1])[0]; b.goal = e[0]; b.run = 1.1; b.stop = 0; if (Math.random() < 0.5) this.#cackle(b, 5); }
      if (b.state === 'yard' && !b.run && b.t < 0) { b.t = rnd(3, 8); b.goal = b.s + rnd(-2.4, 2.4); if (this.birds.some((q) => q !== b && q.state === 'yard' && Math.abs(wrapAngle(((q.s - b.goal) / this.len) * Math.PI * 2)) < 0.22)) b.goal = b.s; }
      const to = b.goal - b.s, go = Math.abs(to) > 0.06 && !b.stop; if (go && b.state === 'yard' && !b.run && (b.step = (b.step || 0) - dt) < 0) { b.step = rnd(1.2, 2.6); b.stop = rnd(0.8, 2.4); } b.v = damp(b.v, go ? Math.min(b.run ? 3 : b.state === 'back' ? 1.3 : 0.5, Math.abs(to) * 3 + 0.12) : 0, 8, dt); b.s += Math.sign(to) * Math.min(b.v * dt, Math.abs(to)); this.#place(b); b.pos.y = this.level.heightAt(b.pos.x, b.pos.z); if (b.v > 0.08) b.yaw = dampAngle(b.yaw, b.dir + (to < 0 ? Math.PI : 0), b.run ? 11 : 5, dt); pecks = b.v < 0.08 && !(b.crow > 0) && b.state === 'yard' && Math.sin(b.ph * 0.37 + b.i * 2) > 0.1;
      if (b.state === 'back' && Math.abs(to) < 0.1) { const f = b.then; b.then = null; b.v = 0; f?.(); } if (b.cock && b.state === 'yard' && !p.host && (b.next -= dt) < 0 && b.v < 0.1 && this.game.state === 'play') { b.next = rnd(26, 55); b.crow = 2.1; b.stop = 2.2; cockcrow(A, clamp(14 / (d + 5.6)) * 0.7); }
    }
    if (b.state !== 'in') b.low = damp(b.low, 0, 9, dt); if (b.cock) { if (!b.fly) n.body.rotation.z = 0; b.pose(dt, { v: b.v, crow: b.crow > 0 && b.crow < 1.95 ? 1 : 0, peck: pecks ? 1 : 0, flap }); }
    else if (!b.fly) { const w = Math.min(1, b.v); b.peck = damp(b.peck, pecks ? 1 : 0, 6, dt); const jab = b.peck * (0.75 + 0.55 * Math.max(0, Math.sin(b.ph * 2.6))); n.l.rotation.x = Math.sin(b.ph * 2) * 0.6 * w; n.r.rotation.x = -n.l.rotation.x; n.body.rotation.x = jab * 0.42; n.neck.rotation.x = jab * 0.9 + Math.sin(b.ph * 4) * 0.1 * w + (b.run ? 0.35 : 0); n.neck.rotation.y = b.state === 'in' ? look : b.v < 0.08 && !pecks ? Math.sin(b.ph * 0.5) * 0.7 : 0; }
    b.group.position.copy(b.pos); if (b.i !== 1) b.group.position.y -= 0.105 * b.low; b.group.rotation.y = b.yaw;
  }
}
