import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, damp, rng, smooth } from '../../core/util.js';

// What the buddies come across on board (company.js), and what becomes of it: a tin of tea and the pot on the bar, a locker with a bent door, and a harmonica. All of it in meters.

const V = THREE.Vector3, PI = Math.PI;
const mat = (color, roughness = 0.6, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.55, ...more });
const add = (to, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.userData.noWall = true; to.add(o); return o; };
/** A picture that is drawn when it is needed */
function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const tube = (P, r, n = 20, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new V(...p))), n, r, k);

/** A flat tin with a lid, and a loop of string to carry it by. It stands on y = 0, and LOOP is how high the string goes */
export const LOOP = 0.142;
export function tin() {
  const g = new THREE.Group(), green = mat(0x23402f, 0.42, 0.35), gold = mat(0x9a7a3c, 0.38, 0.7); add(g, new RoundedBoxGeometry(0.08, 0.078, 0.052, 3, 0.007), green, 0, 0.039); add(g, new RoundedBoxGeometry(0.084, 0.019, 0.056, 3, 0.006), green, 0, 0.0855); add(g, new RoundedBoxGeometry(0.0845, 0.0035, 0.0565, 2, 0.0015), gold, 0, 0.0765);
  const label = paint(320, 280, (x, w, h) => {
    x.fillStyle = '#23402f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a88a4a'; x.lineWidth = 5; x.strokeRect(12, 12, w - 24, h - 24); x.fillStyle = '#e9dfc4'; x.beginPath(); x.ellipse(w / 2, 104, 104, 66, 0, 0, 7); x.fill(); x.lineWidth = 3; x.beginPath(); x.ellipse(w / 2, 104, 95, 57, 0, 0, 7); x.stroke(); x.fillStyle = '#23402f'; x.textAlign = 'center'; x.font = '700 72px Georgia, serif'; x.fillText('TEA', w / 2, 129);
    x.save(); x.translate(w / 2, 222); x.rotate(-0.035); x.fillStyle = '#efe9da'; x.fillRect(-142, -27, 284, 54); x.fillStyle = 'rgba(120,105,80,.16)'; x.fillRect(-142, 20, 284, 7); x.fillStyle = '#2a3350'; x.font = 'italic 600 38px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'; x.fillText('for the arrival', 0, 12); x.restore();
  }), face = new THREE.PlaneGeometry(0.068, 0.0595), m = mat(0xffffff, 0.6, 0, { map: label }); add(g, face, m, 0, 0.0385, 0.0264); add(g, face, m, 0, 0.0385, -0.0264).rotation.y = PI;
  g.shade = foot(0.038, 0.024, 0.05); g.add(g.shade); const P = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * PI; P.push([Math.cos(a) * 0.030, 0.09 + Math.sin(a) * (LOOP - 0.09), 0]); } add(g, tube(P, 0.0024, 24, 6), mat(0xa8895a, 0.95)); g.name = 'tin'; return g;
}

/** Dark blue enamel, for a whole table */
export function teapot() {
  const g = new THREE.Group(), blue = mat(0x1d3547, 0.3, 0, { envMapIntensity: 0.7 }), rim = mat(0x17191c, 0.35, 0.2), L = (P, n = 40) => new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), n);
  add(g, L([[0, 0], [0.058, 0], [0.064, 0.004], [0.079, 0.03], [0.084, 0.055], [0.079, 0.085], [0.062, 0.112], [0.05, 0.121], [0.047, 0.122]]), blue); add(g, new THREE.TorusGeometry(0.05, 0.0028, 8, 40), rim, 0, 0.1215).rotation.x = PI / 2; add(g, L([[0.049, 0.122], [0.045, 0.13], [0.028, 0.139], [0.009, 0.143], [0, 0.1435]]), blue); add(g, new THREE.SphereGeometry(0.0115, 16, 12), rim, 0, 0.153);
  const s = tube([[0.066, 0.036, 0], [0.098, 0.05, 0], [0.114, 0.084, 0], [0.138, 0.117, 0]], 1, 18, 14), p = s.attributes.position, c = new THREE.CatmullRomCurve3([[0.066, 0.036, 0], [0.098, 0.05, 0], [0.114, 0.084, 0], [0.138, 0.117, 0]].map((q) => new V(...q))), q = new V(), v = new V(); for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 15) / 18; c.getPointAt(u, q); v.fromBufferAttribute(p, i).sub(q).multiplyScalar(0.021 - 0.0125 * u).add(q); p.setXYZ(i, v.x, v.y, v.z); } s.computeVertexNormals(); add(g, s, mat(0x1d3547, 0.3, 0, { envMapIntensity: 0.7, side: THREE.DoubleSide }));
  add(g, tube([[-0.058, 0.106, 0], [-0.1, 0.112, 0], [-0.122, 0.078, 0], [-0.104, 0.04, 0], [-0.077, 0.03, 0]], 0.0062, 26, 10), rim); g.shade = foot(0.052, 0.052, 0.075); g.add(g.shade); g.name = 'teapot'; g.spout = new V(0.139, 0.119, 0); return g;
}

/** What stands on a table is dark underneath */
const foot = (hx, hz, soft) => { const o = shade(hx, hz, soft, 0.7); o.rotation.x = -PI / 2; o.position.y = 0.002; return o; };
/** Fourteen holes, two plates of steel. It is long in x, and the holes are at -z */
export function harmonica() {
  const g = new THREE.Group(), steel = mat(0xd4d7da, 0.3, 0.75, { envMapIntensity: 1.1 }), wood = mat(0x3c140c, 0.6); add(g, new RoundedBoxGeometry(0.138, 0.0095, 0.027, 2, 0.002), wood); for (const s of [-1, 1]) { add(g, new RoundedBoxGeometry(0.134, 0.008, 0.0235, 3, 0.0034), steel, 0, s * 0.0072, 0.0012); for (const e of [-1, 1]) add(g, new THREE.CylinderGeometry(0.0016, 0.0016, 0.0012, 10), steel, e * 0.065, s * 0.0052, -0.0098); }
  add(g, new THREE.PlaneGeometry(0.124, 0.007), new THREE.MeshStandardMaterial({ roughness: 0.7, envMapIntensity: 0.4, map: paint(616, 35, (x, w, h) => { x.fillStyle = '#431a10'; x.fillRect(0, 0, w, h); x.fillStyle = '#0c0605'; for (let i = 0; i < 14; i++) x.fillRect(i * 44 + 8, 4, 28, h - 8); }) }), 0, 0, -0.0138).rotation.y = PI; g.name = 'harmonica'; return g;
}

/** Soft shade round something that stands on the floor or against a wall, because the light of the room was worked out without it. hx, hz: half of its foot, soft: how far the shade goes */
export function shade(hx, hz, soft, k) {
  const X = hx + soft, Z = hz + soft, m = new THREE.ShaderMaterial({ uniforms: { uH: { value: new THREE.Vector4(hx, hz, soft, k) } }, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec2 vP; uniform vec4 uH; void main(){ float d = length(max(abs(vP) - uH.xy + min(.02, uH.z*.1), 0.)), k = pow(max(0., 1. - d/uH.z), 2.2)*uH.w; gl_FragColor = vec4(vec3(1. - k*vec3(.95, .97, 1.)), 1.); }' }), o = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z * 2), m); o.renderOrder = 2; o.userData.noWall = true; return o;
}

const W = 0.5, H = 1.78, D = 0.46, DW = 0.462, DH = 1.62, FOOT = 0.09;
/** One locker, as there must have been a whole row of them once. It looks toward +z. The door is hinged on its left, and its lower corner is bent out so far that it has jammed */
export class Locker {
  constructor() {
    const g = (this.group = new THREE.Group()), t = 0.016, out = mat(0x66706c, 0.55, 0.25), inn = mat(0x23272a, 0.8, 0.1, { envMapIntensity: 0.3 }), box = (w, h, d, x, y, z, m = out) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z); g.name = 'locker'; this.a = 0; this.w = 0; this.shake = 0; this.dents = 0; this.t = 0;
    for (const s of [-1, 1]) box(t, H, D, s * (W / 2 - t / 2), H / 2, 0); box(W, t, D, 0, H - t / 2, 0); box(W, FOOT, D - 0.03, 0, FOOT / 2, -0.015, mat(0x1d2022, 0.8)); box(W, 0.02, D, 0, FOOT - 0.004, 0); box(W, H - FOOT - DH - 0.012, 0.018, 0, (H + FOOT + DH) / 2, D / 2 - 0.009); const L = W - 2 * t, y0 = FOOT + 0.006, h = H - y0 - t;
    for (const s of [-1, 1]) box(0.004, h, D - 0.03, s * (L / 2 - 0.002), y0 + h / 2, -0.012, inn); box(L, h, 0.004, 0, y0 + h / 2, -D / 2 + 0.01, inn); box(L, 0.004, D - 0.03, 0, y0 + 0.004, -0.012, inn); box(L, 0.004, D - 0.03, 0, H - t - 0.003, -0.012, inn); this.shelf = 1.36; box(L, 0.014, D - 0.08, 0, this.shelf - 0.007, -0.03, mat(0x4b5350, 0.6, 0.2, { envMapIntensity: 0.35 })); add(g, tube([[0, 1.3, -0.2], [0, 1.27, -0.17], [0, 1.245, -0.155], [0, 1.262, -0.135]], 0.004, 14, 6), mat(0x9a9da0, 0.35, 0.9)); this.things = new THREE.Group(); g.add(this.things);
    const face = this.#face(), plain = mat(0x66706c, 0.55, 0.25, { side: THREE.DoubleSide }), door = (this.door = new THREE.Group()), q = new THREE.BoxGeometry(DW, DH, 0.018, 14, 34, 1).translate(DW / 2, DH / 2, 0.009); door.position.set(-DW / 2, FOOT + 0.006, D / 2 - 0.012); this.sheet = add(door, q, [plain, plain, plain, plain, new THREE.MeshStandardMaterial({ map: face, roughness: 0.55, metalness: 0.2, envMapIntensity: 0.55 }), plain]); this.flat = q.attributes.position.array.slice(); this.lever = add(door, new RoundedBoxGeometry(0.022, 0.12, 0.024, 2, 0.006), mat(0x2b2e31, 0.4, 0.5), DW - 0.05, 0.86, 0.03); g.add(door); this.#bend();
    const floor = shade(W / 2, D / 2, 0.42, 0.72), wall = shade(W / 2, H / 2, 0.3, 0.5); floor.rotation.x = -PI / 2; floor.position.y = 0.004; wall.position.set(0, H / 2, -D / 2 - 0.005); g.add(floor, wall);
  }
  #face() {
    const R = rng(41), r = (a, b) => a + (b - a) * R(); return paint(420, 1472, (x, w, h) => {
      x.fillStyle = '#87918d'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '40,46,46' : '190,198,192'},${r(0.01, 0.035)})`; x.beginPath(); x.ellipse(r(0, w), r(0, h), r(15, 90), r(15, 90), 0, 0, 7); x.fill(); }
      for (const y0 of [120, h - 330]) for (let i = 0; i < 6; i++) { const y = y0 + i * 32; x.fillStyle = '#15191a'; x.beginPath(); x.roundRect(w / 2 - 105, y, 210, 11, 5); x.fill(); x.fillStyle = 'rgba(215,222,216,.5)'; x.fillRect(w / 2 - 102, y + 12, 204, 2.5); }
      x.fillStyle = '#e4e0d2'; x.fillRect(w / 2 - 62, 370, 124, 50); x.fillStyle = '#31363a'; x.textAlign = 'center'; x.font = '700 40px Arial, Helvetica, sans-serif'; x.fillText('26', w / 2, 410); x.fillStyle = 'rgba(225,222,208,.35)'; x.save(); x.translate(150, 560); x.rotate(0.12); x.fillRect(-62, -40, 124, 80); x.restore();
      for (let i = 0; i < 46; i++) { const y = r(h * 0.5, h * 0.98), l = r(8, 95), a = r(-0.5, 0.5); x.strokeStyle = R() < 0.6 ? `rgba(38,43,44,${r(0.18, 0.5)})` : `rgba(206,212,206,${r(0.2, 0.5)})`; x.lineWidth = r(0.8, 2.6); const px = r(0, w); x.beginPath(); x.moveTo(px, y); x.lineTo(px + Math.cos(a) * l, y + Math.sin(a) * l); x.stroke(); }
      x.strokeStyle = 'rgba(30,34,35,.55)'; x.lineWidth = 7; x.strokeRect(3, 3, w - 6, h - 6); x.strokeStyle = 'rgba(200,206,200,.35)'; x.lineWidth = 2; x.strokeRect(9, 9, w - 18, h - 18); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(70,52,38,${r(0.12, 0.4)})`; x.beginPath(); x.ellipse(w - r(0, 26), h - r(0, 420) ** 1.02, r(1, 7), r(1, 9), 0, 0, 7); x.fill(); }
    });
  }
  /** The sheet of the door: the corner that sticks out, and a dent for everybody who ran into it */
  #bend() { const P = this.sheet.geometry.attributes.position, F = this.flat, n = this.dents; for (let i = 0; i < P.count; i++) { const x = F[i * 3] / DW, y = F[i * 3 + 1] / DH; P.setZ(i, F[i * 3 + 2] + (0.1 + 0.012 * n) * smooth(0.25, 1.05, x) * smooth(0.5, 0, y) - 0.02 * Math.exp(-(((x - 0.5) / 0.26) ** 2 + ((y - 0.5) / 0.1) ** 2)) - 0.014 * n * Math.exp(-(((x - 0.55) / 0.3) ** 2 + ((y - 0.24) / 0.09) ** 2))); } P.needsUpdate = true; this.sheet.geometry.computeVertexNormals(); }
  hit() { this.shake = 1; this.dents++; this.#bend(); }
  /** now: it has been open for a while */
  open(now) { this.is = true; if (now) { this.a = STOP; this.dents = 3; this.#bend(); } else this.w = 8; }
  /** Closed as before, if nobody has got it open */
  mend() { if (this.is || !this.dents) return; this.dents = 0; this.#bend(); }
  /** Gives back how hard the door has just hit its stop */
  update(dt) {
    this.t += dt; this.shake = damp(this.shake, 0, 5, dt); let k = 0; if (this.is && (this.w || this.a < STOP - 0.3)) { this.w += (5 - this.w * 0.9) * dt; this.a += this.w * dt; if (this.a > STOP) { this.a = STOP; k = this.w; this.w = k > 0.7 ? -k * 0.17 : 0; } } this.door.rotation.y = -(this.a + (this.is ? 0 : 0.028 * this.shake * Math.abs(Math.sin(this.t * 34)))); this.group.rotation.z = 0.006 * this.shake * Math.sin(this.t * 29); this.things.visible = this.a > 0.02; return clamp(k / 6);
  }
}
/** How far it opens, and the measures that company.js needs */
const STOP = 1.9; export const LOCKER = { w: W, h: H, d: D, stop: STOP, door: DW };
