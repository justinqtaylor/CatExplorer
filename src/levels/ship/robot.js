import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Follower, flat } from '../../entities/follower.js';
import { footing } from '../../entities/stance.js';
import { shared } from '../../world/materials.js';
import BIN from './data/robot.bin?url';
import COLOR from './data/robotc.avif?url';
import ORM from './data/roboto.avif?url';
import RELIEF from './data/robotn.avif?url';

// Lint, the small machine that cleans the air ducts of the Kittiwake: a crawler on two tracks with a brush in front, a camera on a neck that stretches, and two feelers. It is made in tools/ship/robot.py.
// It has no face and says no words. What it feels shows in the cap over its lens, in how high it carries its head, in the feelers and in the lamps round the lens, and it has a few tones.
// This file does not need the ship: it goes with the cat into every level, like the other buddies. How it follows her is in entities/follower.js, how it is found in lint.js.

const V = THREE.Vector3, tmp = new V(), to = new V(), rnd = (a, b) => a + (b - a) * Math.random(), WARM = new THREE.Color(1, 0.8, 0.54), HALF = 0.1;

// ---- The shape and the pictures, fetched once
const TYPES = { int16: Int16Array, uint16: Uint16Array, uint32: Uint32Array, int8: Int8Array, uint8: Uint8Array };
async function shape() {
  const raw = await new Response((await fetch(BIN)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), B = new Uint8Array(raw, 4 + n);
  const get = ([o, len, w, t], W = w) => { const T = TYPES[t], s = T.BYTES_PER_ELEMENT, out = new T(len * W), b = new Uint8Array(out.buffer); for (let c = 0; c < w; c++) for (let k = 0; k < s; k++) { const from = o + (c * s + k) * len; for (let i = 0; i < len; i++) b[(i * W + c) * s + k] = B[from + i]; } return out; };
  const geo = (p) => { const g = new THREE.BufferGeometry(), set = (k, a, w, norm = false) => g.setAttribute(k, new THREE.BufferAttribute(a, w, norm)); set('position', Float32Array.from(get(p.pos), (v) => v * head.k), 3); set('normal', get(p.nor, 4), 4, true); set('uv', get(p.uv), 2, true); g.setIndex(new THREE.BufferAttribute(get(p.index), 1));
    if (p.bone) { const b = get(p.bone, 4), w = get(p.weight), W = new Uint8Array(w.length * 4); w.forEach((v, i) => { W[i * 4] = v; W[i * 4 + 1] = 255 - v; }); set('skinIndex', b, 4); set('skinWeight', W, 4, true); set('aNext', get(p.next, 4), 4); set('aTurn', get(p.turn, 4), 4, true); } return g; };
  return { head, robot: geo(head.parts.robot), cell: geo(head.parts.cell) };
}
async function picture(u, size, color) { const b = await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(size < 2048 && { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }) }), t = new THREE.Texture(b); t.flipY = false; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
let got = null;
let kit = null;
/** Everything it is made of. Call this before the first Body */
export const load = () => (got ||= (async () => { const S = shared.low ? 1024 : 2048, [g, c, o, n] = await Promise.all([shape(), picture(COLOR, S, true), picture(ORM, 1024), picture(RELIEF, S)]); kit = { ...g, c, o, n }; })());

// ---- Its paint, its lens, its lamps
const NOISE = 'float lh(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); } float ln(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(mix(lh(i), lh(i + vec3(1,0,0)), f.x), mix(lh(i + vec3(0,1,0)), lh(i + vec3(1,1,0)), f.x), f.y), mix(mix(lh(i + vec3(0,0,1)), lh(i + vec3(1,0,1)), f.x), mix(lh(i + vec3(0,1,1)), lh(i + vec3(1,1,1)), f.x), f.y), f.z); }';
/** The tracks: every link goes on to the place of the next one. And the dust of three years, on everything that looks up */
function paint(G, env, U, tracks) {
  const m = new THREE.MeshStandardMaterial({ map: G.c, aoMap: G.o, roughnessMap: G.o, metalnessMap: G.o, normalMap: G.n, normalScale: new THREE.Vector2(1, -1), roughness: 1, metalness: 1, ...(env && { envMap: env, envMapIntensity: 0.6 }) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = (tracks ? 'attribute vec4 aNext, aTurn; uniform vec2 uRoll;\n' : '') + 'varying vec3 vLintRest; varying float vLintTop, vLintDeep; uniform vec4 uWall;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvLintDeep = max(0., -(dot(uWall.xyz, (modelMatrix*vec4(transformed, 1.)).xyz) + uWall.w));').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${tracks ? 'float go = position.x > 0. ? uRoll.x : uRoll.y; objectNormal += aTurn.xyz*go;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvLintRest = position; vLintTop = objectNormal.y;\n${tracks ? `transformed += aNext.xyz*(go*${G.head.k.toExponential(6)});` : ''}`);
    s.fragmentShader = `uniform float uLintDust; varying vec3 vLintRest; varying float vLintTop, vLintDeep;\n${NOISE}\n` + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat dn = ln(vLintRest*70.)*.6 + ln(vLintRest*260.)*.4, dust = clamp(uLintDust*(smoothstep(-.35, .85, vLintTop)*1.25 + .12) - .55*(1. - uLintDust) - (dn - .5)*.9*(1.15 - uLintDust), 0., 1.)*step(.001, uLintDust); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .30, .26)*(.72 + .5*dn), dust*.9);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .97, dust);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - dust;').replace('#include <opaque_fragment>', 'outgoingLight *= exp(-vLintDeep*3.2);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'lint' + tracks; return m;
}
/** The lens is flat glass with depth behind it: the rings of the barrel, a second glass, and the hole in the middle, which gets wide or narrow */
function lens(env, U) {
  const m = new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.05, metalness: 0, ...(env && { envMap: env, envMapIntensity: 1.2 }) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vLintP, vLintE;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvLintP = position; vLintE = position - (inverse(modelViewMatrix)*vec4(0., 0., 0., 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vLintP, vLintE; uniform float uLintLamp, uLintWide;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 e = normalize(vLintE); vec2 k = e.xy/max(.25, -e.z); vec2 a = vLintP.xy + k*.006, b = vLintP.xy + k*.013, c = vLintP.xy + k*.021; float ra = length(a), rb = length(b), rc = length(c);
      vec3 col = vec3(.016, .018, .022)*(.55 + .45*smoothstep(-.4, .4, sin(ra*1500.))); col = mix(col, vec3(.05, .055, .07), smoothstep(.0008, 0., abs(ra - .0215)));
      if (rb < .0165) { float t = rb/.0165; col = mix(vec3(.030, .055, .085), vec3(.075, .035, .10), t)*(.5 + .8*smoothstep(.02, -.02, b.y)); col += vec3(.10, .11, .13)*smoothstep(.0007, 0., abs(rb - .0158)); float w = mix(.0045, .0105, uLintWide); col = mix(col, vec3(.002), smoothstep(w + .0006, w, rc)); col += vec3(.05, .06, .075)*smoothstep(.0006, 0., abs(rc - w)); }
      diffuseColor.rgb = col;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1., .78, .5)*uLintLamp*(.30*smoothstep(.0014, 0., abs(length(vLintP.xy + k*.004) - .0205)) + .5*smoothstep(.0030, .0, length(b - vec2(-.006, .007))) + .22*smoothstep(.0019, 0., length(b - vec2(.0065, -.0055))));`);
  };
  m.customProgramCacheKey = () => 'lintlens'; return m;
}
/** Twelve small lamps behind frosted glass */
const lamps = (U) => new THREE.ShaderMaterial({ uniforms: { ...U, uColor: { value: WARM } }, vertexShader: 'varying vec3 vLintP; void main(){ vLintP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec3 vLintP; uniform float uLintLamp, uLintDay; uniform vec3 uColor; void main(){ float a = atan(vLintP.y, vLintP.x)*12./6.28318, d = .62 + .38*pow(.5 + .5*cos(a*6.28318), 2.), r = smoothstep(.0045, .001, abs(length(vLintP.xy) - .0335)); vec3 off = vec3(.50, .47, .40)*uLintDay*(.75 + .25*d); gl_FragColor = vec4(off + uColor*uLintLamp*(.5 + 1.6*d*r), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
const lathe = (P, n) => { const g = new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(r, z)), n); g.rotateX(Math.PI / 2); return g; };

/** Its battery, round its own middle, with a loop of cloth at the top */
export function battery(env, U) { const m = new THREE.Mesh(kit.cell, paint(kit, env, U || { uLintDust: { value: 0.3 }, uWall: { value: new THREE.Vector4(0, 0, 0, 1) } }, false)); m.castShadow = m.receiveShadow = true; m.userData.noWall = true; return m; }

/** The machine itself. It stands at y = 0 and looks along +z. Whoever has it says how it feels, see set(), and calls update() with how fast it goes */
export class Body {
  constructor({ env } = {}) {
    const G = kit, H = G.head; this.G = G; this.group = new THREE.Group(); this.U = { uRoll: { value: new THREE.Vector2() }, uLintDust: { value: 0 }, uLintLamp: { value: 0 }, uLintWide: { value: 0.6 }, uLintDay: { value: 0.35 }, uWall: { value: new THREE.Vector4(0, 0, 0, 1) } }; /* uWall: the wall it stands behind, in an air duct. The deeper in there, the darker */
    const B = (this.b = {}), all = H.bones.map(([n, u, x, y, z]) => { const b = new THREE.Bone(), p = u < 0 ? [0, 0, 0] : H.bones[u].slice(2); b.name = n; b.position.set(x - p[0], y - p[1], z - p[2]); b.home = b.position.clone(); B[n] = b; return b; }); H.bones.forEach(([, u], i) => (u < 0 ? this.group : all[u]).add(all[i]));
    this.mesh = new THREE.SkinnedMesh(G.robot, paint(G, env, this.U, true)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new V(0, 0.13, 0.03), 0.42); this.group.add(this.mesh); this.group.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(all)); B.head.rotation.order = 'YXZ';
    this.cell = battery(env, this.U); this.cell.position.set(0, 0.143 - 0.06, -0.0545); B.body.add(this.cell);
    B.head.add((this.glass = new THREE.Mesh(lathe([[0.0258, 0.04], [0.0225, 0.0428], [0.015, 0.0452], [0.007, 0.0462], [0, 0.0464]], 40), lens(env, this.U))), (this.ring = new THREE.Mesh(lathe([[0.0378, 0.044], [0.0335, 0.0452], [0.029, 0.044]], 48), lamps(this.U))));
    this.feel = ['l', 'r'].map((k, i) => ({ s: i ? -1 : 1, b: [0, 1, 2, 3, 4, 5].map((j) => B['f' + j + k]), x: 0, z: 0, vx: 0, vz: 0 })); this.wheels = H.wheels.map(([n, r]) => [n, r]); this.roll = [0, 0]; this.brush = 0; this.lean = 0; this.v = 0; this.t = rnd(0, 50); this.look = { yaw: 0, pitch: 0, tilt: 0 };
    this.now = { cap: 0, high: 0, nod: 0, lid: 0, lamp: 0, fx: 0, fz: 0 }; this.want = { cap: 1, high: 0, nod: 0, lid: 0, lamp: 1, fx: 0, fz: 0 }; this.speeds = { cap: 14, high: 6, nod: 6, lid: 9, lamp: 7 }; this.cv = 0; this.blink = 0;
  }
  /** cap: 0 shut to 1 up. high: how far the neck is out, in metres, -.03 to .035. nod: the head down, in radians. lid: 0 to 1, of the box for the battery. lamp: 0 to 1. fx, fz: the feelers forward and outward, in radians. */
  set(o) { Object.assign(this.want, o); return this; }
  /** All of it at once, without any movement */
  jump(o) { this.set(o); Object.assign(this.now, this.want); for (const f of this.feel) { f.x = this.want.fx; f.z = this.want.fz; f.vx = f.vz = 0; } return this; }
  get dust() { return this.U.uLintDust.value; } set dust(k) { this.U.uLintDust.value = k; }
  /** v: how fast it drives, forward or back, w: how fast it turns, aim: the place it looks at, in the world, sweep: how fast the brush turns, far: how far away the camera is, turns: how far its head goes round */
  update(dt, { v = 0, w = 0, aim = null, sweep = 0, far = 0, turns = 1.75 } = {}) {
    const { b, now: N, want: W, G, feel } = this, H = G.head; this.t += dt; const t = this.t, acc = dt > 0 ? clamp((v - this.v) / dt, -30, 30) : 0; this.v = v;
    // The tracks and the wheels in them
    [v - w * HALF, v + w * HALF].forEach((s, i) => { const k = 'lr'[i]; let r = this.roll[i] - (s * dt) / H.step; r -= Math.floor(r); this.roll[i] = r; for (const [n, R] of this.wheels) b[n + k].rotation.x = (b[n + k].rotation.x + (s * dt) / R) % (Math.PI * 2); }); this.U.uRoll.value.set(...this.roll);
    this.brush = damp(this.brush, sweep, 6, dt); b.brush.rotation.x = (b.brush.rotation.x - this.brush * dt) % (Math.PI * 2);
    // The cap is on a spring, and now and then it goes down and up again and wipes the lens
    if (this.blink > 0) this.blink -= dt; const cap = this.blink > 0 ? Math.min(W.cap, 0.06) : W.cap; this.cv += ((cap - N.cap) * 260 - this.cv * 22) * dt; N.cap = clamp(N.cap + this.cv * dt, 0, 1.12); if (N.cap === 0 && this.cv < 0) this.cv *= -0.2; for (const k in this.speeds) if (k !== 'cap') N[k] = damp(N[k], W[k], this.speeds[k], dt);
    b.cap.rotation.x = -2.0 * N.cap; b.lid.rotation.x = -1.75 * N.lid; for (let i = 1; i < 4; i++) b['neck' + i].position.y = b['neck' + i].home.y + N.high / 3; this.lean = damp(this.lean, clamp(-acc * 0.012, -0.12, 0.12), 7, dt); b.neck1.rotation.x = b.neck2.rotation.x = this.lean / 2;
    // The head: it turns to what it looks at, as far as the neck lets it
    let yaw = 0, pitch = 0; const L = this.look; if (aim) { b.neck3.updateWorldMatrix(true, false); to.copy(aim); b.neck3.worldToLocal(to); to.y -= 0.028; const d = Math.hypot(to.x, to.z); yaw = Math.atan2(to.x, to.z); if (Math.abs(yaw) > 2.3 && Math.abs(L.yaw) > 1 && yaw * L.yaw < 0) yaw += Math.PI * 2 * Math.sign(L.yaw); /* not all the way round the other side */ if (turns < 2 && Math.abs(yaw) > 2.4) yaw = L.yaw * 0.98; yaw = clamp(yaw, -turns, turns); pitch = clamp(-Math.atan2(to.y, Math.max(d, 0.05)), -0.85, 0.5); } L.yaw = damp(L.yaw, yaw, 6, dt); L.pitch = damp(L.pitch, pitch, 7, dt); L.tilt = damp(L.tilt, W.tilt || 0, 7, dt); b.head.rotation.set(L.pitch + N.nod - this.lean * 0.5, L.yaw, L.tilt);
    // The feelers sway: they lag behind when it drives off, and swing on when it stops
    for (const f of feel) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { f.vx += ((W.fx + Math.sin(t * 1.3 + f.s) * 0.012 - f.x) * 120 - f.vx * 5 - acc * 0.22) * h; f.vz += ((W.fz + Math.sin(t * 1.7 + f.s * 2) * 0.01 - f.z) * 120 - f.vz * 5 + w * f.s * 1.2) * h; f.x += f.vx * h; f.z += f.vz * h; } f.x = clamp(f.x, -0.3, 0.3); f.z = clamp(f.z, -0.2, 0.25); f.b.forEach((q, i) => { const k = 0.5 + i * 0.2; q.rotation.set(f.x * k, 0, -f.s * f.z * k); }); }
    this.U.uLintLamp.value = N.lamp; this.U.uLintWide.value = damp(this.U.uLintWide.value, W.wide ?? 0.6, 5, dt); const part = G.head.parts.robot; G.robot.setDrawRange(0, far > 5 ? part.far : far > 2.6 ? part.mid : Infinity);
  }
  dispose() { this.mesh.material.dispose(); this.mesh.skeleton.dispose(); this.cell.material.dispose(); }
}

// ---- What it sounds like: a small motor, a few tones, and air out of the nozzles
/** Two tones for hello, one that goes up for a question, one that goes down when something is wrong */
export function tones(A, kind, g = 1) {
  const say = (f, f1, t, delay, k = 1) => { A.tone({ f, f1, t, g: 0.055 * g * k, type: 'triangle', delay, wet: 0.4, a: 0.02 }); A.tone({ f: f * 2.01, f1: f1 * 2.01, t: t * 0.8, g: 0.012 * g * k, type: 'sine', delay, a: 0.02 }); }, k = rnd(0.97, 1.03);
  if (kind === 'hello') { say(494 * k, 498 * k, 0.16, 0); say(740 * k, 748 * k, 0.24, 0.17); } else if (kind === 'yes') { say(622 * k, 622 * k, 0.1, 0); say(622 * k, 640 * k, 0.14, 0.13); } else if (kind === 'ask') say(520 * k, 780 * k, 0.26, 0); else if (kind === 'no') { say(466 * k, 440 * k, 0.16, 0); say(370 * k, 330 * k, 0.3, 0.17); } else if (kind === 'glad') { say(494 * k, 500 * k, 0.1, 0); say(622 * k, 630 * k, 0.1, 0.11); say(740 * k, 760 * k, 0.1, 0.22); say(988 * k, 1000 * k, 0.26, 0.33); } else if (kind === 'low') say(330 * k, 300 * k, 0.4, 0, 0.7);
}
/** The motor: one sound for the whole game, which dies down by itself when nobody asks for it any more, on the pause screen for example */
let motor = null;
function hum(A, v, g) {
  const c = A.ctx; if (!c || c.state !== 'running') return; if (!motor || motor.c !== c) { const f = c.createBiquadFilter(), n = c.createGain(), o = [1, 1.503].map((k) => { const q = c.createOscillator(); q.type = 'sawtooth'; q.k = k; q.connect(f); q.start(); return q; }); f.type = 'lowpass'; f.Q.value = 0.8; n.gain.value = 0; f.connect(n); n.connect(A.master); motor = { c, f, n, o }; }
  const t = c.currentTime, f = 58 + Math.min(v, 7) * 22; for (const o of motor.o) o.frequency.setTargetAtTime(f * o.k, t, 0.08); motor.f.frequency.setTargetAtTime(240 + Math.min(v, 7) * 110, t, 0.08); const G = motor.n.gain; G.cancelScheduledValues(t); G.setTargetAtTime(g, t, 0.06); G.setTargetAtTime(0, t + 0.2, 0.06);
}

/** Lint, once it goes with the cat */
export class Robot extends Follower {
  constructor(game) {
    const body = new Body({ env: game.level.env }); super(game, body.group, [0.085, 0.1, 0.1, { sink: 0, up: 0.2, reach: 0.004 }], { size: 0.55, r: 0.17, high: 0.25, gap: [1.05, 0.62, 0.8, 1.7], girth: 0.5, paw: [0.1, 0.045, 0.05, 0.05], air: 'hop' });
    this.body = body; this.shares = true; this.turn = 0; this.next = 3; this.fear = 0; this.was = null; this.aim = new V(); this.glance = 0; this.blinks = 4; body.jump({ cap: 1, lamp: 0.8 }); import('./ashore.js').then((m) => m.ashore(game.level)); // what it does in the other levels
  }
  say(kind, g = 1) { const c = this.game.camera.position; tones(this.game.audio, kind, g * smooth(16, 1.5, c.distanceTo(this.group.position))); this.pulse = 0.5; }
  hello(g) { this.say('hello', 0.4 + g * 0.6); }
  /** M: it answers with two tones, puts its head up and gives a small hop */
  answer(d) { this.say(this.fear > 0 ? 'low' : 'hello', smooth(30, 3, d)); if (this.fear > 0) return; this.play = { kind: 'glad', t: 0 }; }
  /** A loud noise: the cap goes down and the head comes in until it is quiet */
  startle(loud = 1) { if (!this.on || !this.group.visible) return; if (this.fear <= 0) this.say('low', 0.6); this.fear = Math.max(this.fear, 1 + loud * 1.2); }
  shade(out) { const g = this.group; if (!g.visible || flat(g.position, this.game.camera.position) > 12) return; g.updateMatrixWorld(true); for (const z of [0.085, -0.085]) { tmp.set(0, 0.075, z).applyMatrix4(g.matrixWorld); out.add(tmp.x, tmp.y, tmp.z, 0.1); } }

  /** Over steps. Tracks this short don't climb a stair: it takes every step with a jet of air, and doesn't drive through an edge or half off one. Whoever moves it says where it would stand on open ground, and that stays so wherever there is no edge. Gives back whether it's in the air */
  #steps(dt, v) {
    const g = this.group, p = g.position, ph = this.game.level.physics, d = v < -0.02 ? -1 : 1, s = Math.sin(g.rotation.y) * d, c = Math.cos(g.rotation.y) * d; if (this.Y === undefined || Math.abs(this.Y - p.y) > 0.9 || !dt) { this.Y = p.y; this.vy = 0; this.base = null; } const Y = this.Y, far = 0.145 + Math.min(0.45, Math.abs(v) * 0.15); let edge = false, under = -1e9, side = 1e9, top = -1e9, deep = 0, n = 0, sum = 0, along = 0, across = 0; const at = [];
    for (const k of [-0.08, 0.08]) { let last = null, best = -1e9; for (let o = -0.14; o <= far; o += 0.047) { const x = p.x + s * o + c * k, z = p.z + c * o - s * k, y = ph.ground(x, z, Y + 0.4).y, up = y - Y; if (up > 0.065 && (ph.things ? ph.ceiling(x, z, Y + 0.02) < y : ![0.07, 0.15, 0.23].some((h) => ph.solid(x, Y + h, z, 0.01, true)))) { last = null; continue; } /* it goes in below that */ if (last !== null && Math.abs(y - last) > 0.065) edge = true; last = y; if (y > top) top = y; if (o < 0.15) { if (o < 0.14 && y > best) best = y; const h = footing(this.game.level, x, z, Y + 0.4), e = h - Y; at.push(o, k, h); n++; sum += e; along += o * e; across += k * e; } } under = Math.max(under, best); side = Math.min(side, best); }
    // On open ground it lies on both tracks at once. The tilt that all the others get comes a little late, and on a short steep piece one end of it would be in the sand and the rest in the air
    if (!edge && Math.abs(across) > 0.036 && Math.abs(footing(this.game.level, p.x, p.z, Y + 0.4) - Y - sum / n) > 0.03) edge = true; /* one track on a board, the other beside it */
    if (!edge && !this.job && n === 14) { const X = -Math.atan(along / 0.124) * d, Z = Math.atan(across / 0.0896) * d, was = this.lies ||= this.flat > 0.2 ? { x: X, z: Z } : { x: g.rotation.x, z: g.rotation.z }; was.x = damp(was.x, X, 30, dt); was.z = damp(was.z, Z, 30, dt); g.rotation.x = was.x; g.rotation.z = was.z; p.y = Y + sum / n; } else this.lies = null;
    const rx = Math.tan(g.rotation.x) * d, rz = Math.tan(g.rotation.z) * d; for (let i = 0; i < at.length; i += 3) deep = Math.max(deep, at[i + 2] - (p.y - rx * at[i] + rz * at[i + 1]));
    const go = Math.abs(v) * dt * 1.3, open = !edge && !(this.flat > 0.1), to = edge ? Math.max(top, Math.min(p.y, top + 0.02)) : p.y + (deep > 0.02 ? deep - 0.01 : 0); if (!edge && this.base !== null && this.Y > to) this.Y = Math.max(to, this.Y + clamp(to - this.base, -go, 0)); /* downhill the ground falls away under it, and that's no jump: otherwise one hop would never end before the bottom */ this.base = edge ? null : to; if (this.Y < to) { this.vy = 0; this.Y = to - this.Y < 0.04 + go ? to : Math.min(to, this.Y + 2.8 * dt + go); } else if (this.Y > to) { if (this.Y - to < 0.02 + (open ? go : 0)) { this.Y = to; this.vy = 0; } else { this.vy += 13 * dt; this.Y = Math.max(to, this.Y - this.vy * dt); if (this.Y === to) this.vy = 0; } }
    p.y = this.Y; const air = edge ? this.Y - under > 0.03 || (Math.abs(v) > 0.6 && this.Y - side > 0.06) /* only one of its tracks touches anything */ : this.Y - to > 0.03 || (this.vy > 0.4); this.flat = damp(this.flat || 0, edge || air ? 1 : 0, 14, dt); if (this.flat > 0.01) { g.rotation.x *= 1 - this.flat; g.rotation.z *= 1 - this.flat; let sunk = 0; const x = Math.tan(g.rotation.x) * d, z = Math.tan(g.rotation.z) * d; for (let i = 0; i < at.length; i += 3) if (Math.abs(at[i]) < 0.11) sunk = Math.max(sunk, at[i + 2] - (p.y - x * at[i] + z * at[i + 1])); if (sunk > 0.012) p.y += sunk - 0.01; /* no corner in the step it comes from, while it's still levelling out */ } return air;
  }
  /** pose: stand, sit, sleep, hop. All the rest comes from how it has really moved since the last picture, so the tracks never slip */
  show(dt, { pose = 'stand', look = null, mood = null, sweep = 0 }) {
    const G = this.game, g = this.group, B = this.body, p = g.position, cam = G.camera.position, far = cam.distanceTo(p); let v = 0, w = 0, side = 0; if (this.fear > 0) this.fear -= dt;
    if (this.was && dt > 0) { const dx = p.x - this.was.x, dz = p.z - this.was.z, l = Math.hypot(dx, dz); if (l < 0.6) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); v = (dx * s + dz * c) / dt; side = (dx * c - dz * s) / dt; } else this.Y = undefined; /* it has turned up somewhere else, and doesn't come up out of the ground there */ }
    // Tracks do not go sideways: when it is pushed aside it turns that way, and back again
    const slide = Math.abs(side) > 0.12 && pose !== this.air ? clamp(Math.atan2(side, Math.abs(v) + 0.05), -1.2, 1.2) * (v < -0.05 ? -1 : 1) : 0; this.turn = damp(this.turn, slide, 8, dt); g.rotation.y = this.yaw + this.turn; v = v * Math.cos(this.turn) + side * Math.sin(this.turn); if (this.was && dt > 0) w = clamp(wrapAngle(g.rotation.y - this.was.w) / dt, -9, 9); (this.was ||= {}).x = p.x; this.was.z = p.z; this.was.w = g.rotation.y;
    // In the air: jets of air out of the nozzles
    if (pose === this.air) this.Y = undefined; const hop = pose === this.air || this.#steps(dt, v); if (hop && !this.flies) { this.flies = true; if (far < 14) G.audio.hiss({ f0: 2600, f1: 900, t: 0.24, g: 0.08 * smooth(14, 2, far), q: 0.7 }); } if (!hop && this.flies) { this.flies = false; if (far < 14) { G.audio.tone({ f: 150, f1: 80, t: 0.08, g: 0.07 * smooth(14, 2, far), type: 'triangle' }); G.audio.hiss({ f0: 1500, f1: 700, t: 0.05, g: 0.04 * smooth(14, 2, far) }); } } if (hop && far < 9 && (this.jet = (this.jet || 0) - dt) < 0) { this.jet = 0.03; for (const s of [1, -1]) { tmp.set(s * 0.06, 0.03, rnd(-0.12, 0.1)).applyMatrix4(g.matrixWorld); G.particles.emit({ x: tmp.x, y: tmp.y, z: tmp.z, vx: rnd(-0.2, 0.2), vy: -1.1, vz: rnd(-0.2, 0.2), drag: 4, life: 0.3, size: 0.05, grow: 0.35, r: 0.82, gr: 0.86, b: 0.9, a: 0.16 }); } }
    const sleep = pose === 'sleep', scared = this.fear > 0, quick = Math.abs(v) > 2.5; this.dose = sleep ? Math.min(1, (this.dose || 0) + dt * 0.5) : 0; let lamp = sleep ? 0.10 + 0.08 * Math.sin(B.t * 1.4) : 0.75; if (this.pulse > 0) { this.pulse -= dt; lamp = 1.5; }
    B.set({ cap: 1, high: 0, nod: 0, fx: 0, fz: 0, tilt: 0, wide: 0.6, lid: 0, lamp }); if (pose === 'sit') B.set({ high: -0.008, cap: 0.9 }); if (sleep) B.set({ cap: 0.12, high: -0.03, nod: 0.22, fx: 0.14, fz: 0.08 }); if (quick) B.set({ high: -0.012, fx: -0.05, cap: 1 }); if (hop) B.set({ high: 0.02, fx: -0.05, fz: 0.05, cap: 1.05, wide: 1 }); if (mood) B.set(mood); if (scared) B.set({ cap: 0.18, high: -0.03, nod: 0.15, fx: 0.15, fz: 0.1, lamp: 0.35, wide: 1 });
    if ((this.blinks -= dt) < 0) { this.blinks = rnd(4, 10); if (!sleep && !scared) B.blink = Math.random() < 0.3 ? 0.4 : 0.2; }
    B.update(dt, { v, w, aim: sleep ? null : look, sweep: sweep || (Math.abs(v) > 0.2 ? clamp(v * 9, -30, 30) : 0), far }); g.visible = g.visible && (far > 0.32 || G.state !== 'play');
    const loud = Math.min(1, (Math.abs(v) + Math.abs(w) * HALF) / 1.2); if (loud > 0.04 && far < 12) hum(G.audio, Math.max(Math.abs(v), Math.abs(w) * HALF * 2), 0.02 * loud * smooth(12, 1, far));
  }
  /** Once round her in a circle, with the brush on the floor. Only where there's room for it all the way, and only as long as she stays where she is */
  circle() { return this.#lap(0.95) || this.#lap(0.78); }
  #lap(wide) {
    const p = this.game.player, c = p.pos.clone(), y = this.pos.y, a0 = Math.atan2(this.x - c.x, this.z - c.z), r0 = Math.hypot(this.x - c.x, this.z - c.z), s = Math.random() < 0.5 ? 1 : -1, N = 28, way = []; if (p.host || !p.grounded || r0 > 1.6 || Math.abs(c.y - y) > 0.25) return false;
    for (let i = 1; i <= N; i++) { const u = i / N, a = a0 + s * u * Math.PI * 2, r = r0 + (wide - r0) * smooth(0, 0.18, u) * smooth(1, 0.9, u), q = new V(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r), g = this.footing(q.x, q.z, way.at(-1)?.y ?? y, 0.12); if (g === null || !this.free(q.x, q.z)) return false; q.y = g; way.push(q); }
    const how = { speed: 0, look: new V(), mood: { cap: 1, high: 0 }, sweep: 0 }; let i = 0, v = 0, lost = 0, t = 0, rest = 0; this.say('yes', 0.5);
    this.roam((dt) => {
      if (flat(p.pos, c) > 0.35 || lost > 0.4) return null; t += dt; const end = i >= N; v = damp(v, end ? 0 : 1.05 * smooth(-1, 4, N - i), 5, dt); if (!end) { const q = way[i]; lost = this.walk(q, v, dt) ? 0 : lost + dt; if (flat(this.pos, q) < 0.12) i++; } else { this.yaw = dampAngle(this.yaw, Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 5, dt); if ((rest += dt) > 0.9) { this.say('hello', 0.5); return null; } }
      const f = Math.sin(t * 1.6) > -0.2 || end; how.speed = v; how.sweep = -26 * clamp(v * 2); how.mood.high = f ? 0.014 : -0.01; how.look.set(...(f ? [p.pos.x, p.pos.y + 0.36, p.pos.z] : [this.pos.x + Math.sin(this.yaw) * 0.45, this.pos.y, this.pos.z + Math.cos(this.yaw) * 0.45])); if (v > 0.4 && Math.random() < dt * 5) this.#fluff(); return how;
    }, 3); return true;
  }
  /** What the brush stirs up */
  #fluff() { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), o = rnd(-0.07, 0.07); this.game.particles.emit({ x: this.x + s * 0.2 + c * o, y: this.pos.y + 0.02, z: this.z + c * 0.2 - s * o, vx: s * 0.35, vy: 0.12, vz: c * 0.35, drag: 2.5, life: 0.7, size: 0.05, grow: 0.12, r: 0.6, gr: 0.57, b: 0.52, a: 0.1 }); }
  /** While she stands: it looks about, sweeps the floor in front of it, stretches its neck, and dozes when she does */
  idle(dt, d, nap, how, play) {
    if (this.still <= 0.35) { how.mood = null; return; } const P = this.play; how.pose = (nap && this.still > 2.5) || this.still > 40 ? 'sleep' : 'stand'; how.lying = false; if (how.pose === 'sleep') { this.play = null; return; } if (play && this.lap && !P && this.still > 0.9 && (this.asks = (this.asks || 0) - dt) < 0) { this.asks = 1.5; if (this.circle()) { this.lap = false; return; } }
    if (!P) { if (play && d < 6 && this.still > 1.2 && (this.next -= dt) < 0) { const k = ['about', 'about', 'sweep', 'sweep', 'stretch', 'cock', 'lap', 'lap'][(Math.random() * 8) | 0]; if (k === 'lap') { this.next = rnd(4, 9); this.circle(); return; } this.play = { kind: k, t: 0, a: Math.random() < 0.5 ? 1 : -1, for: { about: 3.4, sweep: 2.8, stretch: 2, cock: 1.6 }[k] }; if (k === 'cock') this.say('ask', 0.35); } return; }
    P.t += dt; const u = P.t / (P.for || 1.1); if (u >= 1) { this.play = null; this.next = rnd(3, 8); return; } const e = smooth(0, 0.2, u) * smooth(1, 0.8, u);
    if (P.kind === 'glad') { how.mood = { high: 0.03, cap: 1.08, fx: -0.05, fz: 0.04, tilt: Math.sin(P.t * 9) * 0.12, wide: 1, lamp: 1.3 }; const h = clamp(P.t / 0.34); how.up = Math.sin(h * Math.PI) * 0.09; }
    if (P.kind === 'about') { const a = this.yaw + Math.sin(u * Math.PI * 2) * 1.15 * P.a; how.look = this.aim.set(this.x + Math.sin(a) * 2, this.pos.y + 0.25 + 0.3 * Math.sin(u * 5), this.z + Math.cos(a) * 2); how.mood = { high: 0.012 * e }; }
    if (P.kind === 'sweep') { this.yaw += Math.cos(P.t * 5) * 0.9 * dt * e; how.sweep = -26 * e; how.look = this.aim.set(this.x + Math.sin(this.yaw) * 0.42, this.pos.y, this.z + Math.cos(this.yaw) * 0.42); how.mood = { high: -0.012 * e, cap: 0.86, fx: 0.08 * e }; if (e > 0.6 && Math.random() < dt * 7) this.#fluff(); }
    if (P.kind === 'stretch') how.mood = { high: 0.036 * e, cap: 1.05, fx: -0.06 * e, wide: 1 }; if (P.kind === 'cock') how.mood = { tilt: 0.34 * P.a * e, high: 0.012 * e, wide: 1, lamp: 1 };
  }

  /** Without weight: it has magnets in its tracks and stays on the floor. It drives along below her, and looks up. See floaters() in pals.js */
  cling(level) {
    const { drift, physics } = level, how = { speed: 0, look: new V(), mood: { high: 0.03, cap: 1.05, wide: 1 } }, P = this.pos; let lost = 0, hold = 0, v = 0;
    this.send((dt) => { const c = level.cat.pos, y = P.y; P.y = physics.ground(P.x, P.z, y + 0.3).y; if (level.lift.v && level.lift.aboard(P)) { this.stand.want += P.y - y; this.Y += P.y - y; } /* the floor of the lift takes it along */ if (!drift.floating && (level.cat.grounded || c.y - P.y < 0.5)) return null; how.look.set(c.x, c.y + 0.2, c.z); const d = flat(P, c); hold -= dt; const go = hold < 0 && d > (v > 0.1 ? 0.6 : 1); v = damp(v, go ? clamp((d - 0.5) * 1.6, 0.25, 1.8) : 0, 5, dt); if (v > 0.03 && d > 0.5) { lost = this.walk(c, v, dt) ? 0 : lost + dt; if (lost > 0.6) { hold = 1.5; lost = 0; } } else if (d > 0.3) this.yaw = dampAngle(this.yaw, Math.atan2(c.x - P.x, c.z - P.z), 1.5, dt); how.speed = v; return how; }); this.job.floats = true;
  }
}
/** Its picture for the list of buddies and finds. When it goes live this belongs into index.html, with the others */
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-robot" viewBox="0 0 120 120"><g stroke="#25342e" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"><path d="M36 62 14 20M84 62l22-42" fill="none" stroke="#8b8f8e" stroke-width="3"/><circle cx="14" cy="19" r="5.500" fill="#e0702c"/><circle cx="106" cy="19" r="5.500" fill="#e0702c"/><path d="M12 82q0-14 14-14h8v40H18q-6 0-6-6zM108 82q0-14-14-14h-8v40h16q6 0 6-6z" fill="#3a3a3b"/><path d="M12 84q0-18 16-18h64q16 0 16 18H86l-4 14H38l-4-14z" fill="#7ba592"/><path d="M36 100h48l-4 11H40z" fill="#c69c62"/><path d="M50 56h20v14H50z" fill="#3a3a3b"/><path d="M34 14q26-15 52 0l-4 9q-22-9-44 0z" fill="#7ba592"/><circle cx="60" cy="42" r="26" fill="#3a3a3b"/></g><circle cx="60" cy="42" r="19.500" fill="#ffe3ae"/><circle cx="60" cy="42" r="13" fill="#141b26"/><circle cx="55" cy="37" r="3.600" fill="#dfe9f2"/></symbol></svg>';
import('./mates.js'); // what it does with each of the others
if (!document.getElementById('i-robot')) document.body.insertAdjacentHTML('afterbegin', ICON);
