import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { damp } from '../../core/util.js';

// Things for twenty.js: what belongs to the suit that the man at the workbench wears in the airlock, and the narrow room behind the wall with the lever in it.

const V = THREE.Vector3, PI = Math.PI;
const std = (color, roughness = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.8, ...o }), PALE = 0xb4b1a7, DARK = 0x3a4146, BLUE = 0x3c5a7c;
const wall = (g) => { g.traverse((o) => { o.userData.noWall = true; }); return g; };

/** How far the window goes round, seen from the middle of the helmet, and a place on the shell. a: how far from straight ahead, f: round that direction */
const edge = (f) => 1 / (Math.abs(Math.cos(f) / 1.04) ** 3 + Math.abs(Math.sin(f) / (Math.sin(f) > 0 ? 0.74 : 0.80)) ** 3) ** (1 / 3), SIZE = [0.150, 0.178, 0.174], LOW = -0.146;
const spot = (a, f, k = 1) => new V(SIZE[0] * Math.sin(a) * Math.cos(f) * k, Math.max(LOW, SIZE[1] * Math.sin(a) * Math.sin(f) * k), SIZE[2] * Math.cos(a) * k);
function skin(from, to, rows, cols, k = 1) {
  const p = [], idx = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const f = (j / cols) * PI * 2, a = from(f) + ((to(f) - from(f)) * i) / rows; p.push(...spot(a, f, k)); if (i < rows && j < cols) { const q = i * (cols + 1) + j, r = q + cols + 1; idx.push(q, r, q + 1, q + 1, r, r + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= rows; i++) { const a = i * (cols + 1), b = a + cols, s = new V().fromBufferAttribute(n, a).add(new V().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, s.x, s.y, s.z); n.setXYZ(b, s.x, s.y, s.z); } return g;
}
/** The helmet: +z is where he looks, and its middle is the middle of his head */
export function helmet() {
  const g = new THREE.Group(), add = (geo, m) => { const o = new THREE.Mesh(geo, m); g.add(o); return o; }, ring = std(0x7d8385, 0.35, { metalness: 0.5 });
  add(skin(edge, () => PI, 24, 60), std(PALE, 0.42, { side: THREE.DoubleSide })); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const f = (i / 48) * PI * 2; return spot(edge(f), f, 1.006); }), true), 120, 0.0075, 8, true), std(DARK, 0.4));
  add(new THREE.TorusGeometry(0.113, 0.017, 12, 44).rotateX(PI / 2).scale(1, 1, 1.12).translate(0, LOW, 0), ring); for (const x of [-1, 1]) { add(new THREE.CylinderGeometry(0.036, 0.040, 0.020, 24).rotateZ(-x * PI / 2).translate(x * 0.150, -0.012, -0.035), std(BLUE, 0.45)); add(new THREE.CylinderGeometry(0.018, 0.018, 0.026, 18).rotateZ(-x * PI / 2).translate(x * 0.152, -0.012, -0.035), ring); }
  const glass = add(skin(() => 0.001, edge, 12, 60, 0.985), std(0xa9c4cf, 0.05, { transparent: true, opacity: 0.11, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 })); glass.renderOrder = 5; g.visible = false; return wall(g);
}
/** The ring round his neck that the helmet locks into, and what he carries on his back. Both in the frame of the body as it stands, with 0 at the place that is given with them */
export function collar() { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.017, 12, 44).rotateX(PI / 2).scale(1, 1, 1.12), std(0x7d8385, 0.35, { metalness: 0.5 })), new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.040, 40, 1, true).scale(1, 1, 1.12).translate(0, -0.024, 0), std(0x4a5054, 0.7, { side: THREE.DoubleSide }))); return wall(g); }
export function pack() {
  const g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }, pale = std(0x9b988e, 0.55), dark = std(DARK, 0.55), hose = std(0x565c5e, 0.6);
  add(new RoundedBoxGeometry(0.33, 0.46, 0.15, 4, 0.035), pale); add(new RoundedBoxGeometry(0.25, 0.17, 0.03, 3, 0.012), dark, 0, 0.09, -0.074); add(new RoundedBoxGeometry(0.25, 0.10, 0.03, 3, 0.012), std(BLUE, 0.5), 0, -0.10, -0.074); for (const x of [-1, 1]) { add(new THREE.CapsuleGeometry(0.036, 0.26, 6, 18), dark, x * 0.178, -0.03, 0.005); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(x * 0.09, 0.20, 0.02), new V(x * 0.10, 0.275, 0.05), new V(x * 0.095, 0.27, 0.13), new V(x * 0.085, 0.235, 0.17)]), 20, 0.012, 8), hose); }
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 16), std(0x8d6a1c, 0.4), 0.0, 0.245, -0.02); return wall(g);
}

// ---------------------------------------------------------------- behind the air vent
/** x along the wall, y up, z into the hold; 0 is the middle of the vent. How far down its floor is, where the lever is hinged, how long it is, and where the small lamp sits */
export const FLOOR = -0.163, HINGE = new V(-0.415, 0.235, -0.98), LONG = 0.27;
const LAMP = new V(-0.425, 0.475, -0.98), HX = 0.243, HY = 0.163;
export class Crawl {
  /** frame: from there to the ship */
  constructor(scene, frame) {
    const U = (this.U = { uTo: { value: frame.clone().invert() }, uLamp: { value: LAMP }, uGlow: { value: new THREE.Color(1, 0.10, 0.05) }, uDay: { value: 1 } }), g = (this.group = new THREE.Group()), tin = (hex) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uTint: { value: new THREE.Color(hex) } }, vertexShader: 'uniform mat4 uTo; varying vec3 vP, vN; void main(){ mat4 M = uTo*modelMatrix; vP = (M*vec4(position, 1.)).xyz; vN = mat3(M)*normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `uniform vec3 uTint, uLamp, uGlow; uniform float uDay; varying vec3 vP, vN;
  float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 n = abs(N); vec2 q = n.x > n.y && n.x > n.z ? vP.zy : n.y > n.z ? vP.xz : vP.xy; float big = ns(q*5.), fine = ns(q*60.), lie = smoothstep(.5, .9, N.y); vec3 c = uTint*(.76 + .30*big + .16*fine); c = mix(c, vec3(.17, .15, .13)*(.8 + .4*fine), lie*smoothstep(.3, .75, big)*.6);
    vec3 l = vec3(clamp(vP.x, -.20, .20), clamp(vP.y, -.13, .13), -.28) - vP; float r = length(l); l /= r; float day = uDay*(max(dot(N, l)*.7 + .3, 0.)*max(l.z, .04)*.40/(.16 + r*r) + .020);
    vec3 m = uLamp + vec3(.06, 0., 0.) - vP; float s = length(m); m /= s; float red = max(dot(N, m)*.65 + .35, 0.)*.034/(.010 + s*s);
    gl_FragColor = vec4(c*(vec3(.93, .97, 1.)*day + uGlow*red), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }), metal = tin(0x9a9d99), dim = tin(0x5b6062), black = tin(0x2b2e31), yellow = tin(0xb8860f), red = tin(0xc2281b), add = (geo, m, x = 0, y = 0, z = 0, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.noWall = true; to.add(o); return o; };
    const X = 0.45, B = FLOOR, T = 0.78, z0 = -0.35, z1 = -2.30, plane = (w, d, rx, ry, x, y, z, m = metal) => { const o = add(new THREE.PlaneGeometry(w, d), m, x, y, z); o.rotation.set(rx, ry, 0); }, long = z0 - z1, mid = (z0 + z1) / 2; plane(X * 2, long, -PI / 2, 0, 0, B, mid); plane(X * 2, long, PI / 2, 0, 0, T, mid, dim); plane(long, T - B, 0, PI / 2, -X, (T + B) / 2, mid); plane(long, T - B, 0, -PI / 2, X, (T + B) / 2, mid); plane(X * 2, T - B, 0, 0, 0, (T + B) / 2, z1, dim);
    const front = new THREE.Shape([[-X, B], [X, B], [X, T], [-X, T]].map((p) => new THREE.Vector2(...p))); front.holes.push(new THREE.Path([[-HX, -HY + 0.0005], [-HX, HY], [HX, HY], [HX, -HY + 0.0005]].map((p) => new THREE.Vector2(...p)))); add(new THREE.ShapeGeometry(front), metal, 0, 0, z0); plane(HX * 2, -z0, -PI / 2, 0, 0, -HY, z0 / 2); plane(HX * 2, -z0, PI / 2, 0, 0, HY, z0 / 2); plane(-z0, HY * 2, 0, PI / 2, -HX, 0, z0 / 2); plane(-z0, HY * 2, 0, -PI / 2, HX, 0, z0 / 2);
    // Ribs, pipes and cables
    for (const z of [-0.62, -1.42, -2.02]) { for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03, T - B, 0.05), dim, s * (X - 0.012), (T + B) / 2, z); add(new THREE.BoxGeometry(X * 2, 0.03, 0.05), dim, 0, T - 0.012, z); }
    for (const [x, y, r, m] of [[0.385, 0.60, 0.034, dim], [0.395, 0.51, 0.022, yellow], [0.40, 0.03, 0.013, black], [0.402, 0.062, 0.011, black], [0.398, -0.005, 0.012, black]]) { add(new THREE.CylinderGeometry(r, r, long, 14).rotateX(PI / 2), m, x, y, mid); if (r > 0.02) for (const z of [-0.80, -1.65]) add(new THREE.CylinderGeometry(r * 1.35, r * 1.35, 0.03, 16).rotateX(PI / 2), black, x, y, z); }
    // The lever and its lamp
    add(new RoundedBoxGeometry(0.02, 0.24, 0.16, 2, 0.008), yellow, -X + 0.011, HINGE.y, HINGE.z); add(new THREE.CylinderGeometry(0.034, 0.034, 0.06, 20).rotateX(PI / 2), black, HINGE.x, HINGE.y, HINGE.z); const L = (this.arm = new THREE.Group()); L.position.copy(HINGE); g.add(L); add(new THREE.CylinderGeometry(0.0105, 0.013, LONG - 0.02, 14).rotateZ(-PI / 2), black, LONG / 2, 0, 0, L); add(new THREE.CapsuleGeometry(0.021, 0.075, 6, 18).rotateX(PI / 2), red, LONG, 0, 0, L); add(new THREE.CylinderGeometry(0.027, 0.032, 0.022, 20).rotateZ(-PI / 2), black, -X + 0.011, LAMP.y, LAMP.z); this.eye = add(new THREE.SphereGeometry(0.022, 16, 12), new THREE.MeshBasicMaterial(), -X + 0.026, LAMP.y, LAMP.z); this.sign();
    g.matrixAutoUpdate = false; g.matrix.copy(frame); g.visible = false; scene.add(g); g.updateMatrixWorld(true); this.pull = this.to = 0; this.free(false); this.move(0);
  }
  /** What stands on the wall next to it */
  sign() { const e = document.createElement('canvas'); e.width = 256; e.height = 96; const x = e.getContext('2d'); x.fillStyle = '#c9a227'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#17191b'; x.fillRect(5, 5, 246, 86); x.fillStyle = '#d9b23a'; x.textAlign = 'center'; x.font = '700 34px Arial, Helvetica, sans-serif'; x.fillText('DOOR', 128, 42); x.fillText('RELEASE', 128, 78); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.064), new THREE.MeshBasicMaterial({ map: t, color: 0x8a7a72 })); m.position.set(-0.4485, 0.345, -1.18); m.rotation.y = PI / 2; m.userData.noWall = true; this.group.add(m); }
  /** The small lamp: red as long as the door is blocked, and then green */
  free(on) { this.U.uGlow.value.setRGB(...(on ? [0.10, 1, 0.22] : [1, 0.10, 0.05])); this.eye.material.color.setRGB(...(on ? [0.3, 3.4, 0.7] : [3.6, 0.35, 0.18])); }
  /** How far down it is, from 0 to 1 */
  move(dt, fast = 9) { this.pull = dt ? damp(this.pull, this.to, fast, dt) : this.to; this.arm.rotation.z = 0.72 - 1.62 * this.pull; }
  /** The grip, in the frame of the vent */
  grip(o) { const a = this.arm.rotation.z; return o.set(HINGE.x + Math.cos(a) * LONG, HINGE.y + Math.sin(a) * LONG, HINGE.z); }
}
