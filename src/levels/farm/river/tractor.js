import * as THREE from 'three';
import { Kit, boxGeo } from '../../../world/kit.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { detail, GLSL_BUMP, patch, shared } from '../../../world/materials.js';
import { bushGeometry, scatter } from '../../../world/plants.js';
import { ground, Thing } from './thing.js';

// An old tractor that has been left standing beside the path, with the bushes growing round it. She can sit at the wheel, and the horn still works.

const V = THREE.Vector3, PI = Math.PI, tmp = new V(), rnd = (lo, hi) => lo + (hi - lo) * Math.random();
/** Where it stands and which way it faces: at whoever comes up the path. In its own measures z is forward and x is left. */
const AT = [129.4, -28.6], YAW = -0.95;
/** Where she sits, and where the horn is: its bulb, and how it is turned */
const SEAT = [0, 1.0, -0.56], BULB = [-0.2, 1.235, 0.06];
/** Radius, half the width and place of the wheels */
const REAR = { r: 0.6, w: 0.14, x: 0.63, y: 0.56, z: -0.62 }, FRONT = { r: 0.33, w: 0.065, x: 0.56, y: 0.29, z: 1.12 };

export class Tractor extends Thing {
  exit = 'Hop down';
  constructor(level) {
    super(level, 'tractor', ...AT); const { M, scene, physics } = level, H = level.heightAt, y = H(...AT) - 0.03, k = new Kit(physics, { x: AT[0], y, z: AT[1], yaw: YAW }), G = rng(61);
    ground(level, ...AT, 5, (x, z, was) => { was[0] *= lerp(1, 1.45, smooth(4.2, 1.6, Math.hypot(x - AT[0], z - AT[1]))); });
    const P = rusty(0x6f776c, 0.47), R = rusty(0x5a564c, 0.5), B = detail(new THREE.MeshStandardMaterial({ color: 0x3a3834, roughness: 0.95 }), { scale: 3.4, amount: 0.6, relief: 1.6 }), box = (m, w, h, d, x, y0, z, rx = 0, ry = 0, rz = 0) => k.add(m, boxGeo(w, h, d), x, y0, z, rx, ry, rz), tube = (m, r, l, x, y0, z, rx = 0, ry = 0, rz = 0, r1 = r) => k.add(m, new THREE.CylinderGeometry(r, r1, l, 14), x, y0, z, rx, ry, rz);

    // Wheels: big ones with lugs behind, small ones in front, one of them turned a little
    for (const s of [-1, 1]) { const f = s < 0 ? 0.16 : 0.1; k.add(B, tire(REAR.r, REAR.w, 0.37), s * REAR.x, REAR.y, REAR.z); k.add(B, lugs(REAR.r, REAR.w), s * REAR.x, REAR.y, REAR.z); k.add(P, rim(0.375, s), s * REAR.x, REAR.y, REAR.z); k.add(B, tire(FRONT.r, FRONT.w, 0.2, true), s * FRONT.x, FRONT.y, FRONT.z, 0, f, 0); k.add(P, rim(0.205, s), s * FRONT.x, FRONT.y, FRONT.z, 0, f, 0); }
    // What carries it all: gearbox and rear axle, engine, front axle
    tube(R, 0.095, 1.06, 0, REAR.y, REAR.z, 0, 0, PI / 2); tube(R, 0.2, 0.26, 0, REAR.y, REAR.z, 0, 0, PI / 2); box(R, 0.28, 0.33, 0.95, 0, 0.64, -0.26); box(R, 0.33, 0.4, 0.09, 0, 0.66, 0.2); box(R, 0.27, 0.36, 0.72, 0, 0.68, 0.6); box(R, 0.22, 0.12, 0.58, 0, 0.46, 0.62); box(R, 0.2, 0.09, 0.62, 0, 0.9, 0.6); for (let i = 0; i < 4; i++) { tube(R, 0.036, 0.1, 0.12, 0.86, 0.4 + i * 0.145, 0, 0, -0.9); tube(R, 0.013, 0.09, -0.12, 0.93, 0.38 + i * 0.145, 0, 0, 0.7); }
    box(R, 0.2, 0.09, 0.5, 0, 0.44, 1.12); box(R, 0.98, 0.07, 0.075, 0, 0.36, FRONT.z); for (const s of [-1, 1]) { tube(R, 0.03, 0.26, s * 0.475, 0.36, FRONT.z); box(R, 0.05, 0.3, 0.05, s * 0.1, 0.56, 1.22); } k.beam(R, [0.2, 0.62, 0.12], [0.44, 0.44, 1.02], 0.028); tube(R, 0.05, 0.12, 0.17, 0.62, 0.12, 0, 0, PI / 2);
    // The exhaust, up past the hood, with its flap; an oil filter on the other side, the fan
    tube(R, 0.042, 0.52, 0.17, 0.82, 0.64, PI / 2); tube(R, 0.028, 0.66, 0.265, 1.14, 0.9); tube(R, 0.028, 0.12, 0.215, 0.82, 0.9, 0, 0, PI / 2); tube(R, 0.044, 0.26, 0.265, 1.2, 0.9); k.add(R, new THREE.CylinderGeometry(0.034, 0.034, 0.008, 12), 0.265, 1.488, 0.885, -0.55); tube(R, 0.066, 0.26, -0.2, 0.7, 0.42); tube(R, 0.03, 0.05, -0.2, 0.855, 0.42); k.add(R, new THREE.TorusGeometry(0.11, 0.014, 6, 20), 0, 0.76, 1.02); for (let i = 0; i < 4; i++) box(R, 0.045, 0.36, 0.008, 0, 0.84, 1.05, 0, 0.35, i * (PI / 4));
    // The hood, and the radiator in its frame
    k.add(P, hood(), 0, 0, 0); k.add(P, frame(), 0, 0, 1.24); box(B, 0.37, 0.62, 0.03, 0, 0.9, 1.25); for (let i = -4; i <= 4; i++) box(P, 0.01, 0.62 - Math.abs(i) * 0.012, 0.014, i * 0.038, 0.89, 1.292); box(P, 0.35, 0.014, 0.016, 0, 0.92, 1.297); tube(R, 0.034, 0.045, 0, 1.31, 1.27); box(R, 0.09, 0.012, 0.018, 0, 1.337, 1.27, 0, 0.5);
    // One of the lamps has come off, its bracket is still there
    for (const s of [-1, 1]) k.beam(R, [s * 0.2, 0.99, 1.2], [s * 0.33, 1.02, 1.2], 0.022); k.add(P, new THREE.SphereGeometry(0.088, 18, 9, 0, TAU, 0, PI / 2), 0.34, 1.07, 1.2, -PI / 2); k.add(M.metal, new THREE.SphereGeometry(0.084, 18, 5, 0, TAU, 0, 0.75), 0.34, 1.07, 1.146, PI / 2); k.add(R, new THREE.TorusGeometry(0.087, 0.008, 6, 20), 0.34, 1.07, 1.202);
    // Where she sits: dashboard, wheel, the seat on its spring, footboards, fenders
    box(P, 0.42, 0.24, 0.03, 0, 1.12, 0.15); for (const [x, r] of [[-0.09, 0.035], [0.08, 0.05]]) k.add(M.metal, new THREE.CylinderGeometry(r, r, 0.012, 18), x, 1.13, 0.128, PI / 2); k.beam(R, [0, 0.98, 0.2], [0, 1.3, -0.1], 0.032); { const a = 0.82, at = [0, 1.31, -0.11]; k.add(B, new THREE.TorusGeometry(0.185, 0.0135, 8, 32), ...at, a); for (let i = 0; i < 3; i++) { const g = boxGeo(0.018, 0.185, 0.008); g.translate(0, 0.0925, 0); g.rotateZ(i * (TAU / 3) + 0.5); k.add(R, g, ...at, a); } k.add(R, new THREE.CylinderGeometry(0.032, 0.032, 0.035, 14), ...at, a + PI / 2); }
    k.add(P, pan(), ...SEAT); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, r = i % 3 ? 0.095 : 0.05; k.add(M.black, new THREE.CircleGeometry(0.011, 10), Math.cos(a) * r, SEAT[1] + 0.009 + (r / 0.21) ** 2 * 0.03, SEAT[2] + Math.sin(a) * r, -PI / 2); } k.beam(R, [0, 0.8, -0.2], [0, 0.965, -0.5], 0.07, 0.016); k.beam(R, [0, 0.965, -0.5], [0, 0.975, -0.62], 0.07, 0.016);
    for (const s of [-1, 1]) { box(P, 0.24, 0.018, 0.44, s * 0.28, 0.46, -0.05); k.beam(R, [s * 0.14, 0.52, -0.16], [s * 0.38, 0.45, -0.16], 0.03); k.add(P, new THREE.CylinderGeometry(0.675, 0.675, 0.3, 26, 1, true, 0.42, 2.2), s * (REAR.x + 0.005), REAR.y, REAR.z, 0, 0, PI / 2); k.add(P, new THREE.RingGeometry(0.36, 0.675, 26, 2, s > 0 ? 0.42 : PI - 2.62, 2.2), s * 0.4855, REAR.y, REAR.z, 0, -s * PI / 2); k.beam(R, [s * 0.2, 0.6, -0.85], [s * 0.24, 0.42, -1.2], 0.03); } for (const [a, b] of [[[0.07, 0.9, -0.06], [0.2, 1.13, -0.15]], [[-0.09, 0.8, -0.1], [-0.12, 1.06, -0.2]]]) { k.beam(R, a, b, 0.014); k.add(B, new THREE.SphereGeometry(0.024, 10, 8), ...b); } box(R, 0.56, 0.03, 0.06, 0, 0.42, -1.2);
    // The horn: a brass trumpet with a rubber ball
    const brass = rusty(0x9c7a34, 0.12, 0.5), [hx, hy, hz] = BULB; k.add(brass, trumpet(), hx, hy, hz); k.beam(R, [hx, hy - 0.01, hz + 0.1], [hx, 1.2, 0.15], 0.018); k.finish(scene); this.g = k.group; this.g.rotation.set(0.012, YAW, 0.028, 'YXZ'); this.g.updateMatrixWorld(true);
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 18, 14).scale(1, 1, 1.28).translate(0, 0, -0.06), B); this.bulb.position.set(hx, hy, hz); this.bulb.castShadow = true; this.g.add(this.bulb); this.squeeze = 0; for (const m of [P, R, brass]) m.side = THREE.DoubleSide; this.g.traverse((m) => { m.userData.noWall = true; }); // the boxes below are enough for the camera

    // What is solid. The camera pays no attention to the thin parts
    k.solid(0.46, 1.2, 0, 0.72, 1.31, -0.1); k.solid(0.34, 1.1, 0, -0.38, 0.86, 0.2); k.cylinder(SEAT[0], SEAT[2], 0.19, SEAT[1], 0.8, 'nocam'); k.cylinder(0.265, 0.9, 0.04, 1.49, 0.8, 'nocam'); k.solid(1.1, 0.12, 0, FRONT.z, 0.42, 0.2, 0, 'nocam'); for (const s of [-1, 1]) { k.solid(0.3, 0.84, s * REAR.x, REAR.z + 0.02, 1.235, -0.2); k.solid(0.28, 1.16, s * REAR.x, REAR.z, 0.92, -0.2); k.solid(0.14, 0.6, s * FRONT.x, FRONT.z, 0.61, -0.2, 0, 'nocam'); }
    // The bushes. None of them behind it and close beside it, that is where the camera is while she sits there and where she gets down
    const leaves = level.leaves; if (leaves) for (const [kind, seed, o, l] of [['thorn', 171, { w: 1.9, h: 1.5 }, [[-2.6, 0.85, 0.82], [2.5, 0.6, 0.55], [-3.1, 0.05, 0.5], [-0.1, 1.95, 0.36]]], ['gorse', 172, { w: 1.6, h: 1.1 }, [[2.35, 1.35, 0.7], [-2.25, 1.75, 0.6], [-3.3, 1.5, 0.75]]]]) scene.add(scatter(bushGeometry(seed, o), leaves[kind], l.map(([x, z, s]) => { const p = k.world(x, 0, z); return { x: p.x, y: H(p.x, p.z) - 0.06, z: p.z, s, ry: G() * TAU, sy: G.range(0.85, 1.15) }; })));
    this.k = k; this.seat = this.g.localToWorld(new V(...SEAT)).add(new V(0, 0.012, 0)); this.horn = this.g.localToWorld(new V(...BULB)); this.mouth = this.g.localToWorld(new V(hx, hy, hz + 0.36)); this.rest = 0; this.honks = 0;
  }
  markers() { return [{ pos: this.seat.clone().setY(this.seat.y + 0.4), label: 'Old tractor' }]; }
  target(p) { if (p.host || !p.grounded || this.rest > 0 || Math.hypot(p.pos.x - this.x, p.pos.z - this.z) > 2.6) return null; return { pos: this.seat, label: 'Hop on the seat', range: 3.4, weight: -0.2, act: () => this.#on(p) }; }
  #on(p) { this.from = p.pos.clone(); this.t = 0; this.wait = 0; const dx = p.pos.x - this.x, dz = p.pos.z - this.z, up = p.pos.y - this.k.o.y, over = up < 0.8 && dx * Math.sin(YAW) + dz * Math.cos(YAW) > 0.8; this.high = over ? 1.55 : Math.max(0.25, 1.02 - Math.max(0, up)); this.bow = over ? 0.55 : 1; /* from the front it goes over the hood */ p.attach(this); this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.5, t); p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.max(0, Math.sin(u * PI)) ** this.bow * this.high; p.yaw = dampAngle(p.yaw, YAW, t < 0.5 ? 7 : 12, dt); p.pose = t < 0.46 ? 'rise' : t < 0.75 ? 'stand' : 'sit'; p.hostSpeed = 0; this.stands = t > 0.5; p.happy = Math.max(p.happy, 0.5); this.wait -= dt;
    if (was < 0.5 && t >= 0.5) { const A = this.game.audio; A.from(this.seat, () => { A.voice({ pitch: [150, 240, 190], form1: [700, 1000, 800], form2: [2100, 2500, 2200], t: 0.4, g: 0.03 }); A.tone({ f: 260, f1: 210, t: 0.12, g: 0.05, type: 'triangle' }); }); } if (was < 1 && t >= 1 && !this.sat) { this.sat = true; this.pay(1, 'At the wheel', p.pos.clone().setY(p.pos.y + 0.6)); }
    if (t < 0.6) return true; this.game.hud.prompt('Honk the horn'); if (input.hit('act') && this.wait <= 0) this.#honk(p);
    // Down on the side where the camera is
    if (input.hit('jump') || mv.mag > 0.5) { const c = this.game.camera.position, side = (c.x - this.x) * Math.cos(YAW) - (c.z - this.z) * Math.sin(YAW) > 0 ? 1 : -1, a = mv.mag > 0.5 ? Math.atan2(mv.x, mv.z) : YAW + side * (PI / 2), v = mv.mag > 0.5 ? 3.2 : 5.2; p.yaw = a; p.vel.set(Math.sin(a) * v, 4.4, Math.cos(a) * v); this.game.audio.jump(); return false; } return true;
  }
  released() { this.rest = 0.7; this.stands = false; }
  /** One short honk, hoarse with age. */
  #honk(p) {
    const G = this.game, A = G.audio; this.wait = 0.55; p.model.swatSide = 1; p.model.startSwat(); this.squeeze = 1; const k = rnd(0.97, 1.03); A.from(this.horn, () => { A.voice({ pitch: [262 * k, 300 * k, 296 * k, 205 * k], form1: [620, 880, 840, 520], form2: [1500, 1850, 1750, 1200], t: 0.36, g: 0.34, type: 'square', delay: 0.07 }); A.voice({ pitch: [266 * k, 306 * k, 299 * k, 200 * k], form1: [1000, 1350, 1250, 800], form2: [2600, 3000, 2800, 2200], t: 0.34, g: 0.12, delay: 0.07 }); A.hiss({ f0: 1500, f1: 700, t: 0.3, g: 0.05, delay: 0.1 }); A.hiss({ f0: 900, f1: 1700, t: 0.22, g: 0.03, delay: 0.5 }); });
    if (!this.honks++) { const f = [Math.sin(YAW), Math.cos(YAW)]; G.particles.burst(16, this.mouth, () => ({ vx: f[0] * rnd(0.6, 1.9) + rnd(-0.25, 0.25), vy: rnd(-0.05, 0.4), vz: f[1] * rnd(0.6, 1.9) + rnd(-0.25, 0.25), drag: 2.4, life: rnd(0.6, 1.2), size: 0.1, grow: 0.35, r: 0.46, gr: 0.38, b: 0.28, a: 0.34 })); this.pay(2, 'Honk!', p.pos.clone().setY(p.pos.y + 0.6)); }
  }
  update(dt) { if (this.rest > 0) this.rest -= dt; if (this.squeeze > 0) { this.squeeze = Math.max(0, this.squeeze - dt * 2.6); const k = Math.sin(clamp((1 - this.squeeze) * 1.3) * PI); this.bulb.scale.set(1 + k * 0.12, 1 - k * 0.42, 1 + k * 0.08); } }
}

/** Paint that has been out in the rain for years: rust where it has come off, more of it farther down. `much` is how much, 0 to 1. */
function rusty(color, much, metalness = 0.1) {
  return patch(new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness }), {
    key: 'rusty', uniforms: { uNoise: shared.uNoise, uRust: { value: much } }, vertHead: 'varying vec3 vDP; varying vec3 vDN;', vert: { begin_vertex: 'vDP = position; vDN = normal;' },
    fragHead: `varying vec3 vDP; varying vec3 vDN; uniform sampler2D uNoise; uniform float uRust; ${GLSL_BUMP}
      vec4 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy)*w.x + texture2D(t, p.xz)*w.y + texture2D(t, p.xy)*w.z; }`,
    frag: {
      color_fragment: `
        vec3 rw = abs(normalize(vDN)); rw = rw*rw*rw*rw; rw /= rw.x+rw.y+rw.z;
        vec4 rA = tri(uNoise, vDP*.9, rw), rB = tri(uNoise, vDP*4.3, rw), rC = tri(uNoise, vDP*17., rw);
        float rN = rA.g*.5 + rB.r*.32 + rC.g*.18 + (uRust - .5) + (.75 - vDP.y)*.10;
        float rust = smoothstep(.465, .55, rN), stain = smoothstep(.30, .5, rN);
        diffuseColor.rgb *= (.78 + rB.g*.45)*mix(vec3(1.), vec3(.74,.54,.38), stain*.85);
        vec3 rc = mix(vec3(.062,.030,.018), vec3(.205,.090,.040), rB.g*.7 + rC.r*.5 - .1);
        diffuseColor.rgb = mix(diffuseColor.rgb, rc, rust);`,
      roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor*(.8 + rB.r*.4), .96, rust);', metalnessmap_fragment: 'metalnessFactor *= 1. - rust*.85;',
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, (rust*(rC.g*1.6 - .9) + rB.g*.5)*.0016);',
    },
  });
}

const v2 = (l) => l.map((p) => new THREE.Vector2(...p));
/** A tire standing upright, its axle along x. `ribs`: with the grooves of a front wheel */
function tire(R, w, r, ribs) { const g = new THREE.LatheGeometry(v2([[r - 0.01, -w * 0.72], [r + 0.02, -w * 0.94], [lerp(r, R, 0.5), -w], [R - 0.05, -w * 0.96], [R - 0.012, -w * 0.72], ...(ribs ? [[R - 0.002, -w * 0.5], [R - 0.014, -w * 0.3], [R - 0.002, -w * 0.16], [R - 0.002, w * 0.16], [R - 0.014, w * 0.3], [R - 0.002, w * 0.5]] : [[R, -w * 0.3], [R, w * 0.3]]), [R - 0.012, w * 0.72], [R - 0.05, w * 0.96], [lerp(r, R, 0.5), w], [r + 0.02, w * 0.94], [r - 0.01, w * 0.72]]), 44); return g.rotateZ(-PI / 2); }
/** The bars of a rear tire, like arrowheads. */
function lugs(R, w) { const l = [], n = 17; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(w * 1.14, 0.07, 0.045).toNonIndexed(); g.rotateY(s * 0.62); g.translate(s * w * 0.47, R + 0.004, 0); g.rotateX(((i + (s > 0 ? 0.5 : 0)) / n) * TAU); l.push(g); } return join(l); }
/** The wheel in it: a dish with a hub and bolts, seen from the side `s` */
function rim(r, s) { const l = [new THREE.LatheGeometry(v2([[0.001, 0.045], [r * 0.2, 0.045], [r * 0.24, 0.012], [r * 0.5, 0.0], [r * 0.72, 0.022], [r * 0.8, 0.06], [r * 0.95, 0.075], [r * 1.02, 0.1]]), 32).toNonIndexed()]; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; l.push(new THREE.CylinderGeometry(r * 0.045, r * 0.045, 0.02, 6).toNonIndexed().translate(Math.cos(a) * r * 0.37, 0.014, Math.sin(a) * r * 0.37)); } return join(l).rotateZ(-s * PI / 2); }
function join(l) { const n = l.reduce((a, g) => a + g.attributes.position.count, 0), o = new THREE.BufferGeometry(); for (const [k, c] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * c); let i = 0; for (const g of l) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, c)); } return o; }
/** A sheet that runs along z, bent over from one side to the other: `at(u, v)` gives a point, u across, v along. */
function sheet(nu, nv, at) { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i) + 0.5, p.getY(i) + 0.5)); g.computeVertexNormals(); return g; }
/** The hood: round on top, narrower toward the front, with a dent or two. */
function hood() { return sheet(26, 14, (t, v) => { const u = 1 - t, w = lerp(0.225, 0.2, v), top = lerp(1.3, 1.265, v), low = lerp(0.98, 0.93, v), a = (u - 0.5) * 2, s = Math.sign(a), q = Math.abs(a), d = (noise2(u * 5 + 3, v * 6 + 8) - 0.5) * 0.016, r = 0.13; if (q > 0.62) return [s * (w + d), lerp(top - r, low, (q - 0.62) / 0.38), lerp(0.14, 1.23, v)]; const f = q / 0.62, c = clamp((f - 0.42) / 0.58) * (PI / 2), flat = (w - r) * clamp(f / 0.42); return [s * (flat + Math.sin(c) * r + d * 0.5), top - r + Math.cos(c) * r - 0.02 * (flat / (w - r)) ** 2 * (1 - Math.sin(c)) + d, lerp(0.14, 1.23, v)]; }); }
/** The frame of the radiator, open in the middle. */
function frame() { const out = (w, lo, hi, r) => [[-w, lo], [w, lo], [w, hi - r], ...Array.from({ length: 7 }, (_, i) => { const a = ((i + 1) / 8) * (PI / 2); return [w - r + Math.cos(a) * r, hi - r + Math.sin(a) * r]; }), [w - r, hi], [r - w, hi], ...Array.from({ length: 7 }, (_, i) => { const a = PI / 2 + ((i + 1) / 8) * (PI / 2); return [r - w + Math.cos(a) * r, hi - r + Math.sin(a) * r]; }), [-w, hi - r]], s = new THREE.Shape(v2(out(0.222, 0.52, 1.29, 0.13))); s.holes.push(new THREE.Path(v2(out(0.172, 0.6, 1.215, 0.09)))); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2, curveSegments: 4 }); }
/** The seat: one piece of sheet metal, pressed into shape, higher at the back. */
function pan() { return sheet(28, 8, (u, v) => { const a = u * TAU, back = 0.5 - 0.5 * Math.sin(a), r = v * (0.205 + 0.02 * Math.abs(Math.cos(a))) * (1 - 0.12 * (1 - back)); return [Math.cos(a) * r, v * v * 0.03 + v ** 5 * 0.105 * (0.25 + back ** 2) - (v > 0.93 ? 0.012 : 0), Math.sin(a) * r]; }); }
/** The horn without its ball, from there to the mouth. */
function trumpet() { return new THREE.LatheGeometry(v2([[0.02, -0.012], [0.024, 0.0], [0.016, 0.015], [0.015, 0.1], [0.018, 0.18], [0.025, 0.24], [0.038, 0.29], [0.058, 0.325], [0.075, 0.34], [0.077, 0.336], [0.056, 0.32], [0.034, 0.28], [0.012, 0.2], [0.001, 0.2]]), 24).rotateX(PI / 2); }
