import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, damp, dampAngle, rng, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK, P, depth } from './plan.js';
import { place } from './furnish.js';
import { shade } from './keeps.js';
import { Lizard } from './marble.js';

// Two more things for company, and both of them need Lint: a small door in the shaft that opens only for somebody who asks, and something that ticks behind a console on the bridge, where only the lizard fits in and somebody has to hold a lamp.
// They are scenes like those in company.js, and are put on its list, so that there is never more than one of them. Nothing here is needed, and nobody says that it is there.
// co_stars the lamp behind the small door is on, co_sky the girl has said something about it. co_watch Lint has the wristwatch round its neck, co_wrist the captain wears it again.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), v = new V(), w = new V(), X = new V(), m4 = new THREE.Matrix4(), q1 = new Q(), q2 = new Q(), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), to = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
/** Has this moment of a scene just come? */
const now = (s, t, at) => t >= at && t - s.dt < at;
const Y = DECK.bridge.y, up = (p) => Math.abs(p.pos.y - Y) < 0.3 && p.grounded && p.speed < 4.5;
const SAY = { stars: 'The stars in the shaft are back! They hung them up when I was little, because I was scared of the lift.', wrist: 'My watch! It\u2019s been gone for three years. And it\u2019s still going.' };
/** The same on the evening after the light */
const LATE = { stars: 'The stars are on again in the shaft. I\u2019m glad. It\u2019s so dark tonight.', wrist: 'That\u2019s my watch. It\u2019s still going. Thank you.' };
/** Nobody is talking or about to call, no story is being told, and she is not against the clock. While a scene runs, only what would end it */
const cases = (L) => L.case || [L.inquiry, L.when], quiet = (L, runs) => { const W = L.when, c = L.captain; return !(L.asking || W?.run || W?.air?.length || [...cases(L), L.lint].some((q) => q?.on || q?.has || q?.tell?.on) || c?.phase || c?.line?.length || L.farewell?.on || L.parting) && (runs || (!W?.tries && L.crew.free)); };
/** Does she stand in front of it, as the camera sees it? */
const hides = (p, c, q) => { const l = flat(c, q); return flat(p.pos, c) < l && Math.abs(Math.sin(to(c, p.pos) - to(c, q))) * flat(c, p.pos) < 0.19; };
/** Is there nothing in between? The curtain, the table with the chart. What is longer than that is the wall and the window */
const clear = (L, c, q) => { const near = L.physics.colliders.filter((k) => k.on && k.type !== 'cyl' && k.hx < 1.5 && k.t0 > Y + 0.1 && k.b0 < Y + 2 && flat(k, q) < 5); for (let i = 1; i < 28; i++) { v.lerpVectors(c, q, i / 30); for (const k of near) { const x = v.x - k.x, z = v.z - k.z; if (v.y > k.b0 && v.y < k.t0 && Math.abs(x * k.cos - z * k.sin) < k.hx && Math.abs(x * k.sin + z * k.cos) < k.hz) return false; } } return true; };
const mat = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.55, ...more });
/** A soft round spot as a picture */
const glow = (stops, r, y = 32) => { const c = document.createElement('canvas'), x = ((c.width = c.height = 64), c.getContext('2d')), g = x.createRadialGradient(32, y, 0, 32, y, r); for (const [k, q] of stops) g.addColorStop(k, q); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
const add = (on, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.userData.noWall = true; on.add(o); return o; };

// ---------------------------------------------------------------- the small door

// Where it is on the wall of the top gallery, on the way from the lift to the bridge: so far out from the wall, so far along it
const BOX = { side: 3, w: 0.46, h: 0.42, d: 0.16, y: 0.15 }, wall = (out, along = 0, y = 0) => { const p = place([BOX.side, P.shaft.in - out, along], 'bridge', y); return new V(p.x, p.y, p.z); }, OUT = wall(1).sub(wall(0)).normalize(), SIDE = new V().crossVectors(UP, OUT);
const POST = wall(0.84), FACE = wall(BOX.d, 0, BOX.y + BOX.h / 2), LAMP = { y: 0.128, z: 0.082 }, WIDE = 2.86;
/** Round the hole in the middle: the places by which one gets there */
const RING = [1, 2, 4, 5].map((i) => { const p = place([i, 2.8, 0], 'bridge'); return new V(p.x, p.y, p.z); });
/** The stars on the wall. Each piece of wall is drawn once more, and only the light on it: where a line from the lamp goes through one of its holes. uSky: how far the lamp has turned */
const STARS = {
  vertexShader: 'varying vec3 vP, vN; void main(){ vP = (modelMatrix*vec4(position, 1.)).xyz; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }',
  fragmentShader: /* glsl */`uniform vec3 uAt, uOut, uSide; uniform float uK, uSky; varying vec3 vP, vN;
vec4 rnd4(vec2 p){ vec4 q = fract(vec4(p.xyxy)*vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw)*q.zywx); }
void main(){
  vec3 d = vP - uAt; float l = length(d); d /= l; float o = dot(d, uOut), face = dot(normalize(vN), -d); if (o < .04 || face < .02) discard;
  // Out through the open door, and no further than that
  vec2 g = vec2(dot(d, uSide), d.y)*${(BOX.d - LAMP.z).toFixed(4)}/o; float gate = smoothstep(${(BOX.w / 2).toFixed(3)}, ${(BOX.w / 2 - 0.035).toFixed(3)}, abs(g.x))*smoothstep(${(BOX.h - LAMP.y).toFixed(3)}, ${(BOX.h - LAMP.y - 0.05).toFixed(3)}, g.y)*smoothstep(${(-LAMP.y).toFixed(3)}, ${(-LAMP.y + 0.03).toFixed(3)}, g.y); if (gate <= 0.) discard;
  float s = sin(uSky), c = cos(uSky); vec3 q = vec3(c*d.x - s*d.z, d.y, s*d.x + c*d.z); const float B = .155; float e = asin(clamp(q.y, -1., 1.))/B, j = floor(e), k = cos((j + .5)*B), n = max(3., floor(6.2832*k/.165)), u = (atan(q.z, q.x)/6.2832 + .5)*n, i = mod(floor(u), n); vec4 r = rnd4(vec2(i + 3., j + 41.));
  vec2 f = vec2((fract(u) - .5)*6.2832*k/n, (fract(e) - .5)*B); float big = step(.82, r.w), size = big > .5 ? .028 : mix(.0050, .0130, r.z*r.z), M = big > .5 ? .062 : .032; f -= (r.xy - .5)*(B - 2.*M);
  float R = length(f), px = max(fwidth(e)*B, .0008)*.8, m = smoothstep(px, -px, R - size);
  // Some have five points. t: how far round from the nearest one
  if (big > .5) { float t = abs(mod(atan(f.x, f.y) + r.z*1.6 + .62832, 1.25664) - .62832); m = smoothstep(px, -px, dot(R*vec2(cos(t), sin(t)) - vec2(size, 0.), vec2(.3505, .9366))); } float h = smoothstep(M, 0., R); m += .20*h*h;
  vec3 tint = r.x < .3 ? vec3(.62, .80, 1.25) : r.x < .55 ? vec3(1.25, .92, .50) : vec3(1.10, 1.02, .88); gl_FragColor = vec4(tint*m*gate*uK*smoothstep(.02, .3, face)*(.45 + .75/(1. + l*.18)), 1.); }`,
};

/** A flat steel box on the wall with a door that has no handle, only a small round eye, and in it a lamp for a child's room: a ball with holes in it that turns */
class Door {
  constructor(L) {
    const g = (this.group = new THREE.Group()), { w: W, h: H, d: D } = BOX, T = 0.012, steel = mat(0x7d8a86, 0.5, 0.25), rim = mat(0x4a5250, 0.5, 0.4), inn = (this.inn = mat(0x2a2d30, 0.85, 0, { emissive: new THREE.Color(1, 0.62, 0.30), emissiveIntensity: 0, envMapIntensity: 0.2 })), box = (w_, h, d, x, y, z, m = steel, on = g) => add(on, new THREE.BoxGeometry(w_, h, d), m, x, y, z); this.level = L; g.position.copy(wall(0, 0, BOX.y)); g.rotation.y = Math.atan2(OUT.x, OUT.z);
    box(W, T, D, 0, T / 2, D / 2); box(W, T, D, 0, H - T / 2, D / 2); for (const s of [-1, 1]) { box(T, H - 2 * T, D, s * (W / 2 - T / 2), H / 2, D / 2); box(0.002, H - 2 * T, D - 0.004, s * (W / 2 - T - 0.001), H / 2, D / 2 - 0.004, inn); } box(W - 2 * T, H - 2 * T, 0.004, 0, H / 2, 0.006, inn); for (const y of [T + 0.001, H - T - 0.001]) box(W - 2 * T, 0.002, D - 0.004, 0, y, D / 2 - 0.004, inn);
    // The door, hinged on the far side as she comes from the lift. Three slots at the bottom, and the eye at the top
    const d = (this.door = new THREE.Group()); d.position.set(W / 2, 0, D); g.add(d); add(d, new RoundedBoxGeometry(W - 0.004, H - 0.004, 0.016, 3, 0.005), steel, -W / 2, H / 2, 0.008); for (const y of [0.07, 0.095, 0.12]) add(d, new RoundedBoxGeometry(0.16, 0.009, 0.003, 2, 0.0012), rim, -W / 2, y, 0.0162); for (const y of [0.07, H - 0.07]) add(d, new THREE.CylinderGeometry(0.008, 0.008, 0.055, 12), rim, 0.002, y, 0.008); for (const x of [0.03, W - 0.03]) for (const y of [0.03, H - 0.03]) add(d, new THREE.CylinderGeometry(0.006, 0.006, 0.003, 10).rotateX(PI / 2), rim, -x, y, 0.017);
    const eye = [-W / 2, H * 0.70]; add(d, new THREE.TorusGeometry(0.019, 0.004, 10, 28), rim, eye[0], eye[1], 0.017); this.eye = add(d, new THREE.SphereGeometry(0.0165, 18, 12).scale(1, 1, 0.45), new THREE.MeshBasicMaterial({ color: 0x090706 }), eye[0], eye[1], 0.017);
    // Brighter close to the lamp than in the corners
    inn.emissiveMap = glow([[0, '#fff'], [0.35, '#b9b9b9'], [1, '#3c3c3c']], 46, 38);
    // The lamp
    const c = document.createElement('canvas'), x = ((c.width = 512), (c.height = 256), c.getContext('2d')), R = rng(8); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 150; i++) { const y = Math.acos(1 - 2 * R()) / PI, r = 1.2 + R() * R() * 4; x.fillStyle = R() < 0.5 ? '#ffe2b0' : '#dfeaff'; x.beginPath(); x.ellipse(R() * 512, y * 256, r / Math.max(0.3, Math.sin(y * PI)), r, 0, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.skin = mat(0x1b2745, 0.4, 0.1, { emissiveMap: t, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0 }); this.ball = add(g, new THREE.SphereGeometry(0.056, 36, 24), this.skin, 0, LAMP.y, LAMP.z); add(g, new THREE.CylinderGeometry(0.036, 0.044, 0.02, 28), rim, 0, T + 0.01, LAMP.z); add(g, new THREE.TorusGeometry(0.063, 0.0035, 8, 40, PI).rotateZ(PI), rim, 0, LAMP.y, LAMP.z); add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.05, 10), rim, 0, T + 0.035, LAMP.z);
    const foot = shade(W / 2, H / 2, 0.16, 0.6); foot.position.set(0, H / 2, 0.003); g.add(foot); const low = shade(W / 2, D / 2, 0.2, 0.42); low.rotation.x = -PI / 2; low.position.set(0, -BOX.y + 0.004, D / 2); g.add(low); L.scene.add(g); L.physics.addBox({ x: wall(D / 2).x, z: wall(D / 2).z, hx: W / 2, hz: D / 2, yaw: g.rotation.y, bottom: Y + BOX.y, top: Y + BOX.y + H, tag: 'nocam' });
    this.at = g.localToWorld(new V(0, LAMP.y, LAMP.z)); this.U = { uAt: { value: this.at }, uOut: { value: OUT }, uSide: { value: SIDE }, uK: { value: 0 }, uSky: { value: 0 } }; this.a = this.want = this.k = this.led = this.wake = 0; this.on = false; this.t = 0; this.sky = [];
    const m = new THREE.ShaderMaterial({ ...STARS, uniforms: this.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), B = new THREE.Box3(); for (const o of L.picture.parts) if (o.userData.area === 'shaft' && o.name.startsWith('room')) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); B.copy(o.geometry.boundingBox).applyMatrix4(o.matrix); if (B.max.y < Y - 1) continue; const k = new THREE.Mesh(o.geometry, m); k.matrixAutoUpdate = false; k.matrix.copy(o.matrix); k.userData.noWall = true; k.renderOrder = 3; k.visible = false; L.scene.add(k); this.sky.push(k); }
  }
  /** As it was when she left */
  open(now) { this.on = true; this.want = WIDE; if (now) { this.a = WIDE; this.k = 1; this.wake = 9; } }
  /** Is somebody standing where the door comes round? */
  blocked(q) { const x = v.copy(q).sub(this.group.position).dot(SIDE) - BOX.w / 2, z = v.dot(OUT) - BOX.d; return Math.hypot(x, z) < BOX.w + 0.22 && z < BOX.w + 0.22 && Math.abs(q.y - Y) < 1; }
  update(dt, cam) {
    const near = Math.abs(cam.y - Y) < 9; this.group.visible = near; this.t += dt; this.a = damp(this.a, this.want, 2.4, dt); this.door.rotation.y = this.a;
    // It flickers twice before it is on, as an old lamp does
    if (this.on && this.wake < 9) this.wake += dt; const t = this.wake, f = t < 0.12 ? 0 : t < 0.2 ? 0.5 : t < 0.5 ? 0.04 : t < 0.6 ? 0.7 : t < 0.85 ? 0.1 : smooth(0.6, 2.2, t); this.k = this.on ? (t < 9 ? f : 1) : 0; this.inn.emissiveIntensity = 0.5 * this.k; this.skin.emissiveIntensity = 3.2 * this.k; this.ball.rotation.y = this.U.uSky.value = -this.t * 0.045; this.eye.material.color.setRGB(0.03 + 2.2 * this.led, 0.024 + 0.95 * this.led, 0.02 + 0.12 * this.led);
    this.U.uK.value = 0.95 * this.k * smooth(1.2, 2.4, this.a); const see = this.k > 0.01 && near && depth(cam.x, cam.z) < 9; for (const o of this.sky) o.visible = see;
  }
}

/** What the door says. It is slow, and much deeper than Lint */
const door = (A, kind) => { const say = (f, f1, t, delay = 0) => { A.tone({ f, f1, t, g: 0.06, type: 'triangle', delay, wet: 0.5, a: 0.03 }); A.tone({ f: f * 3.01, f1: f1 * 3.01, t: t * 0.8, g: 0.008, type: 'square', delay, a: 0.03 }); }; if (kind === 'what') say(147, 156, 0.34); else if (kind === 'no') { say(139, 131, 0.26); say(110, 104, 0.42, 0.3); } else if (kind === 'yes') { say(131, 131, 0.22); say(165, 165, 0.22, 0.26); say(196, 200, 0.5, 0.52); } else say(123, 121, 0.12); };

/** Lint has come across a door that is no use to anybody but another machine */
const talk = {
  id: 'co_stars', who: 'robot', far: 5.5, leash: 6, rest: 40,
  ready(C, p, R) {
    const L = C.level, at = v.set(R.x, R.pos.y, R.z).clone(); if (C.game.noted('co_stars') || !up(p) || depth(p.pos.x, p.pos.z) > P.shaft.in || flat(p.pos, POST) > 3 || flat(p.pos, POST) < 0.5 || flat(at, POST) > 3 || Math.abs(at.y - Y) > 0.3 || R.flies || !C.calm(40) || !quiet(L) || L.lift.to || L.nooks.door.blocked(p.pos) || hides(p, C.game.camera.position, FACE)) return null; const k = C.route(this, R, at, POST, RING); return k && Object.assign(k, { pos: FACE.clone().setY(Y) }); /* a second one who is along does not sit down in front of it */
  },
  *play(s, { way }, C) {
    const { robot: R, p } = s, f = R.f, A = s.A, L = C.level, D = L.nooks.door, high = FACE.clone().setY(FACE.y + 0.08), sky = wall(5.6, -0.6, 2.2); let eye = FACE, led = 0, think = 0; s.each = (dt) => { C.guard(s); if (!quiet(L, true)) s.quit = true; L.crew.quiet = Math.max(L.crew.quiet, 2); s.see(eye); D.led = damp(D.led, think ? led * (0.35 + 0.65 * Math.max(0, Math.sin(L.time * think)) ** 2) : led, 9, dt); }; s.ends.push(() => { D.led = 0; if (!C.game.noted('co_stars')) D.want = 0; });
    const faces = () => { R.yaw = dampAngle(R.yaw, to(R.pos, FACE), 7, s.dt); }, waits = function* (secs, o) { yield* s.wait(secs, (t) => { faces(); R.is(typeof o === 'function' ? o(t) : o); }); };
    f.say('ask', 0.6); yield* s.wait(0.8, (t) => { R.turn(FACE, 4); R.is({ look: FACE, mood: { tilt: 0.28 * smooth(0.1, 0.4, t), high: 0.015 } }); }); if (!(yield* C.goes(s, R, way, 1.3, { look: FACE, near: 0.05 }))) return; yield* waits(0.5, { look: high });
    // Hello? It takes a while, and then a light comes on
    f.say('hello', 0.9); yield* waits(1.5, { look: high, mood: { high: 0.03, fx: 0.06 } }); led = 1; door(A, 'what'); yield* waits(0.9, { look: high, mood: { high: 0.03, wide: 1, lamp: 1.2 } }); f.say('ask', 0.9); yield* waits(0.9, (t) => ({ look: high, mood: { high: 0.02, nod: 0.14 * Math.max(0, Math.sin(t * 9)) } }));
    // It thinks it over
    think = 3.2; yield* waits(2.1, (t) => ({ look: high, mood: { high: 0.02, tilt: 0.26 * Math.sin(t * 1.9) } })); think = 0; door(A, 'no'); yield* waits(1.2, (t) => ({ look: t < 0.5 ? high : FACE, mood: { cap: t < 0.45 ? 1 : 0.5, high: t < 0.45 ? 0.01 : -0.024, tilt: 0 } })); f.say('low', 0.7);
    // It looks round at her. Then it tries once more, from closer by, and says a good deal
    yield* s.wait(1.2, () => { R.is({ look: s.herEye, mood: { cap: 0.7, high: -0.01 } }); }); const close = wall(0.76); yield* s.go(R, close, 0.4, { look: high, near: 0.02, secs: 1.2 }); for (const [k, d] of [['yes', 0.5], ['hello', 0.6], ['ask', 0.55], ['yes', 0.5]]) { f.say(k, 0.75); yield* waits(d, (t) => ({ look: high, mood: { high: 0.03, fx: 0.08, tilt: 0.12 * Math.sin(t * 11), nod: 0.10 * Math.max(0, Math.sin(t * 14)) } })); }
    think = 5; let tick = 0; yield* waits(2.0, () => { if ((tick -= s.dt) < 0) { tick = 0.42; door(A, 'hm'); } return { look: high, mood: { high: 0.03, wide: 1 } }; });
    // All right
    think = 0; door(A, 'yes'); yield* waits(0.9, { look: high, mood: { high: 0.035, cap: 1.08, wide: 1 } }); /* it waits until nobody is in its way */ for (let t = 0; t < 6 && D.blocked(p.pos); t += s.dt) { faces(); R.is({ look: s.herEye, mood: { high: 0.03 } }); yield; } if (D.blocked(p.pos)) return; A.thud(); D.want = WIDE; A.creak(); const back = wall(0.98); yield* s.all(s.with(s.wait(1.5), () => {}), (function* () { const a = R.pos.clone(); yield* s.wait(1.5, (t, u) => { if (f.footing(back.x, back.z, a.y) !== null) R.pos.lerpVectors(a, back, smooth(0, 0.35, u)); faces(); R.is({ look: FACE, mood: { high: t < 0.6 ? 0 : 0.025, lamp: 1.4 } }); }); })()); eye = D.at;
    D.on = true; for (const k of [0.12, 0.5]) A.tone({ f: 2100, f1: 1900, t: 0.03, g: 0.03, delay: k }); yield* waits(1.1, { look: D.at, mood: { high: 0.03, wide: 1 } }); C.won(2, 'A lamp full of stars', D.at); led = 0; [587, 740, 880, 1175].forEach((f_, i) => A.tone({ f: f_, t: 1.4, g: 0.016, wet: 1, a: 0.05, delay: i * 0.22 }));
    // They are all over the wall on the other side, and they move
    eye = sky; yield* s.wait(4.2, (t) => { R.yaw = dampAngle(R.yaw, to(R.pos, sky), 2.6, s.dt); w.copy(sky).addScaledVector(SIDE, 1.5 * Math.sin(t * 0.9)); R.is({ look: w, mood: { high: 0.03, cap: 1.08, wide: 1, tilt: 0.16 * Math.sin(t * 1.3) } }); }); f.say('glad', 0.7); yield* s.wait(0.34, (t, u) => R.is({ pose: 'hop', free: true, up: Math.sin(u * PI) * 0.08, look: s.herEye, mood: { high: 0.03, wide: 1, lamp: 1.3 } })); yield* s.wait(1, () => R.is({ look: s.herEye, mood: { high: 0.02 } }));
  },
};

// ---------------------------------------------------------------- behind the console

// The hole is in the back of the console to the left of the captain, low down, where a cable must have gone through once. x along the back, out from it, y up
const DESK = [[0, 8.0, 2.75], (48 * PI) / 180, 0.38], back = (() => { const p = place(DESK[0], 'bridge'), s = Math.sin(DESK[1]), c = Math.cos(DESK[1]); return (out, x = 0, y = 0) => new V(p.x + c * x + s * (DESK[2] + out), p.y + y, p.z - s * x + c * (DESK[2] + out)); })(), AWAY = back(1).sub(back(0)).normalize(), HX = -0.3, HY = 0.132, HR = 0.030, at = (out, x = 0, y = 0) => back(out, HX + x, y), HOLE = at(0.002, 0, HY);
/** How he lies there: with his belly away from `n`, looking to `on` */
const lies = (n, on) => new Q().setFromRotationMatrix(m4.makeBasis(X.crossVectors(n, on), n, on)), CLIMB = lies(AWAY, UP), IN = lies(UP, AWAY.clone().negate()), OUTWARD = lies(UP, AWAY);
/** How far his mouth is from the middle of him, and the end of the strap from the middle of the watch. And how much wider the strap is on her sleeve */
const MOUTH = 0.088, STRAP = 0.062, WIDER = 1.07;

/** A steel wristwatch, three hands, a brown strap. It lies on y = 0 and its dial looks up, twelve is at -z. loop: the strap closed, open: flat */
function watch() {
  const g = new THREE.Group(), steel = mat(0xb9bcc0, 0.28, 0.85), skin = mat(0x7d4a28, 0.7), dark = mat(0x141414, 0.5), c = document.createElement('canvas'), x = ((c.width = c.height = 256), c.getContext('2d')); x.fillStyle = '#ece4cf'; x.fillRect(0, 0, 256, 256); x.translate(128, 128); x.strokeStyle = x.fillStyle = '#22242a'; for (let i = 0; i < 60; i++) { x.save(); x.rotate((i * PI) / 30); x.lineWidth = i % 5 ? 1.6 : 5; x.beginPath(); x.moveTo(0, -118); x.lineTo(0, i % 5 ? -111 : -102); x.stroke(); x.restore(); } x.font = '700 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 1; i < 13; i++) x.fillText(i, Math.sin((i * PI) / 6) * 82, 2 - Math.cos((i * PI) / 6) * 82); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  add(g, new THREE.CylinderGeometry(0.0185, 0.0175, 0.0075, 36), steel, 0, 0.0045); add(g, new THREE.TorusGeometry(0.0172, 0.0016, 10, 40).rotateX(PI / 2), steel, 0, 0.0083); add(g, new THREE.CircleGeometry(0.0168, 36).rotateX(-PI / 2), mat(0xffffff, 0.55, 0, { map: t }), 0, 0.0086); add(g, new THREE.CylinderGeometry(0.0024, 0.0024, 0.004, 12).rotateZ(PI / 2), steel, 0.0202, 0.0046);
  const hand = (l, b, y, m) => { const o = new THREE.Group(); add(o, new THREE.BoxGeometry(b, 0.0004, l), m, 0, y, -l / 2 + 0.002); g.add(o); return o; }; g.hands = [hand(0.0095, 0.0019, 0.0091, dark), hand(0.0143, 0.0014, 0.0095, dark), hand(0.0150, 0.0006, 0.0099, mat(0xb02a1c, 0.5))];
  // The strap: a flat band along a line, once lying there and once round something
  const band = (n, line) => { const P_ = [], I = []; for (let i = 0; i <= n; i++) { const [y, z, ny, nz, b] = line(i / n); for (const [sx, k] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) P_.push(sx * b, y + ny * 0.0017 * k, z + nz * 0.0017 * k); if (i < n) for (let j = 0; j < 4; j++) { const a = i * 4 + j, e = i * 4 + ((j + 1) % 4); I.push(a, a + 4, e, e, a + 4, e + 4); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); G.setIndex(I); const N = G.toNonIndexed(); N.computeVertexNormals(); return N; }, half = (u) => 0.0092 - 0.0014 * u; skin.side = THREE.DoubleSide;
  g.open = new THREE.Group(); for (const s of [-1, 1]) add(g.open, band(14, (u) => [0.0035 - 0.002 * smooth(0, 0.3, u) + 0.004 * Math.sin(u * 3), s * (0.0165 + 0.046 * u), 1, 0, half(u)]), skin); g.loop = new THREE.Group(); const r = (g.r = 0.031); add(g.loop, band(48, (u) => { const a = 0.52 + u * (2 * PI - 1.04); return [Math.cos(a) * r - r + 0.0045, Math.sin(a) * r, Math.cos(a), Math.sin(a), half(0.4)]; }), skin); add(g.loop, new RoundedBoxGeometry(0.021, 0.0035, 0.012, 2, 0.001), steel, 0, 0.0045 - 2 * r - 0.0022, 0); g.add(g.open, g.loop); g.loop.visible = false; g.name = 'watch'; return g;
}

/** The light that Lint holds into the hole: a faint beam, and a round spot where it arrives */
class Beam {
  constructor(L) {
    this.U = { uK: { value: 0 }, uHole: { value: new V() } }; const m = { uniforms: this.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }; this.k = this.want = 0; this.aim = new V(); this.n = new V(); this.r = 0.1;
    this.spot = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.ShaderMaterial({ ...m, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec2 vP; uniform float uK; uniform vec3 uHole; void main(){ float r = length(vP), h = uHole.z > 0. ? smoothstep(.97, 1.03, length(vP - uHole.xy)/uHole.z) : 1.; gl_FragColor = vec4(vec3(1., .78, .48)*uK*h*(.13*smoothstep(1., .45, r) + .09*smoothstep(.7, 0., r)), 1.); }' }));
    this.ray = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.14, 1, 28, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ ...m, vertexShader: 'varying float vH, vA; void main(){ vH = position.y; vec4 p = modelViewMatrix*vec4(position, 1.); vA = abs(dot(normalize(normalMatrix*normal), normalize(p.xyz))); gl_Position = projectionMatrix*p; }', fragmentShader: 'varying float vH, vA; uniform float uK; void main(){ gl_FragColor = vec4(vec3(1., .80, .50)*uK*.075*vA*vA*mix(1.7, 0., vH), 1.); }' })); for (const o of [this.spot, this.ray]) { o.visible = false; o.renderOrder = 5; o.userData.noWall = true; L.scene.add(o); }
  }
  /** Onto a place on something that looks toward n */
  on(q, n, r = 0.1) { this.want = 1; this.aim.copy(q); this.n.copy(n); this.r = r; }
  off() { this.want = 0; }
  update(dt, R) { this.k = damp(this.k, R ? this.want : 0, 8, dt); const on = this.k > 0.01 && !!R; this.spot.visible = this.ray.visible = on; if (!on) return; this.U.uK.value = this.k; const e = R.body.b.head.localToWorld(v.set(0, 0.01, 0.05)); this.spot.position.copy(this.aim).addScaledVector(this.n, 0.004); this.spot.quaternion.setFromUnitVectors(w.set(0, 0, 1), this.n); this.spot.scale.setScalar(this.r); this.spot.updateMatrixWorld(); this.spot.worldToLocal(this.U.uHole.value.copy(HOLE)).z = this.n.y > 0.5 ? 0 : HR / this.r; /* on the wall it leaves the hole dark */ this.ray.position.copy(e); w.copy(this.aim).sub(e); const l = w.length(); this.ray.quaternion.setFromUnitVectors(UP, w.divideScalar(l)); this.ray.scale.set(this.r * 0.9, l, this.r * 0.9); }
}

/** Something ticks in there. It is too narrow for one of them and too dark for the other */
const ticks = {
  id: 'co_watch', who: 'anole', far: 4, leash: 8, rest: 40,
  ready(C, p, A) {
    const G = C.game, L = C.level, R = G.robot; if (G.noted('co_watch') || !up(p) || !R || !C.free('robot') || R.flies || flat(p.pos, HOLE) > 2.1 || flat(p.pos, HOLE) < 0.55 || w.copy(p.pos).sub(HOLE).dot(AWAY) < 0.25 || !C.calm(45) || !quiet(L) || Math.abs(R.pos.y - Y) > 0.3 || flat(R.pos, HOLE) > 3.2 || A.unseen(HOLE)) return null;
    const c = G.camera.position; if (w.copy(c).sub(HOLE).dot(AWAY) < 0.35 || hides(p, c, HOLE) || !clear(L, c, HOLE)) return null; /* on the side where she sees less of it, so that it is not in front of the hole */ const k = Math.sign(w.copy(c).sub(HOLE).dot(X.copy(at(0, 1)).sub(at(0)))) || 1; for (const j of [-k, k]) { const q = at(0.47, j * 0.30); if (R.footing(q.x, q.z, Y) !== null && flat(q, p.pos) > 0.42 && R.open(R.pos, q)) return { pos: HOLE.clone(), post: q, j }; } return null;
  },
  *play(s, { post, j }, C) {
    const G = C.game, L = C.level, N = L.nooks, W = N.watch, A = s.A, Z = new Lizard(s, C), a = Z.A, two = new s.constructor(G, ['robot'], function* () {}), R = two.robot, f = R.f, foot = at(0.19), sill = HY - HR + 0.006; f.leash = 6; f.apart = 1.4; s.mate = f; let eye = HOLE, loud = 0.35, beat = 0.5;
    s.each = (dt) => { two.dt = dt; C.guard(s); G.audio.hark(); if (!quiet(L, true) || !f.on || !f.group.visible || f.fear > 0 || f.job !== R.job) s.quit = true; L.crew.quiet = Math.max(L.crew.quiet, 2); Z.each(); s.see(eye); if (loud && (beat -= dt) < 0) { beat += 0.5; N.tick(loud); } }; s.ends.push(() => { two.over = true; N.beam.off(); if (!G.noted('co_watch')) N.hide(); else if (N.at === 'free') N.wear(); });
    const small = () => a.group.position, holds = (look = HOLE, o = {}) => { R.yaw = dampAngle(R.yaw, to(R.pos, look), 6, s.dt); R.is({ look, ...o }); }, both = (g, h) => s.with(g, () => { eye = Z.off || Z.gone ? eye : HOLE; h?.(); });
    // Both of them have heard it
    let t0 = 0; f.say('ask', 0.5); yield* both(Z.stays(1.5, (t) => ({ tilt: 0.35, look: 0.8 * Math.sign(wrapAngle(to(C.cat.pos, HOLE) - C.cat.yaw)) * smooth(0, 0.2, t), nod: t > 0.9 ? Math.max(0, Math.sin((t - 0.9) * 12)) : 0 })), () => { t0 += s.dt; R.turn(HOLE, 4); R.is({ look: HOLE, mood: { tilt: 0.28 * smooth(0.2, 0.6, t0), fx: 0.1 } }); });
    let there = false, down = false; yield* s.all((function* () { there = yield* two.go(R, post, 1.2, { look: HOLE, near: 0.05, secs: 5 }); yield* s.wait(0.6, () => holds()); })(), (function* () { if (!(yield* Z.down(foot))) return; down = yield* Z.runs(foot, 1.6, 0.04); })()); if (!there || !down) return; yield* both(Z.stands(0.5, () => ({ tilt: 0.5 }), to(foot, HOLE)), () => holds());
    // He looks in, and it is black in there
    yield* both(Z.moves(at(0.02, 0, 0.05), CLIMB, 0.22), () => holds()); yield* both(Z.holds(1.1, (t) => ({ cling: 1, tilt: 0.3, look: 0.4 * Math.sin(t * 5), dark: 0.4 + 0.5 * smooth(0.2, 0.9, t) })), () => holds()); const turn = new Q().setFromAxisAngle(UP, to(foot, post)), side = at(0.17, j * 0.03); yield* both(Z.moves(side, turn, 0.3), () => holds()); a.pos.copy(side); a.yaw = to(foot, post); a.v = 0; a.n.copy(UP); yield* both(Z.stands(1, (t) => ({ tilt: 0.5, dark: 0.7, nod: t > 0.35 ? Math.max(0, Math.sin((t - 0.35) * 10)) : 0 })), () => holds(small(), { mood: { tilt: -0.2, high: 0.01 } }));
    // So it holds the lamp
    f.say('yes', 0.7); N.beam.on(HOLE, AWAY, 0.105); N.lit = 1; const shines = { mood: { lamp: 1.6, high: -0.024, wide: 0.1 } }; yield* both(Z.stands(1.1, (t) => ({ tilt: t < 0.5 ? 0.4 : -0.1, dark: 0.7 - 0.4 * smooth(0.2, 0.9, t) }), to(side, HOLE)), () => holds(HOLE, shines)); yield* both(Z.moves(at(0.02, 0, 0.06), CLIMB, 0.24), () => holds(HOLE, shines)); A.hiss({ f0: 1500, f1: 900, t: 0.2, g: 0.03, q: 0.8 }); yield* both(Z.moves(at(0.08, 0, sill), IN, 0.28), () => holds(HOLE, shines)); yield* both(Z.moves(at(-0.16, 0, sill), IN, 0.6), () => holds(HOLE, shines)); Z.gone = at(0.2);
    // It gets louder: he must have found it
    yield* s.wait(3.6, (t) => { loud = 0.35 + 0.35 * smooth(1.2, 2.8, t); for (const k of [0.3, 0.5, 1.0, 1.15]) if (now(s, t, k)) A.hiss({ f0: 1900, f1: 2500, t: 0.07, g: 0.032, q: 2.4 }); if (now(s, t, 1.9)) A.tone({ f: 1900, f1: 1700, t: 0.08, g: 0.03, a: 0.002 }); if (now(s, t, 2.3)) A.hiss({ f0: 700, f1: 900, t: 0.8, g: 0.04, q: 2 }); v.copy(HOLE).addScaledVector(X.copy(at(0, 1)).sub(at(0)), 0.012 * Math.sin(t * 2.1)); N.beam.on(v, AWAY, 0.105); holds(HOLE, { mood: { ...shines.mood, tilt: t > 1.6 && t < 3 ? 0.22 : 0 } }); }); loud = 1;
    // Out he comes, tail first, and he does not let go of it
    N.show(); const drags = () => { const g = a.group; W.position.set(0, 0, MOUTH + STRAP).applyQuaternion(g.quaternion).add(g.position); W.position.y = Math.max(W.position.y - 0.012, Y + 0.002); W.quaternion.setFromAxisAngle(UP, Math.atan2(-AWAY.x, -AWAY.z)); }, pull = (g) => both(g, () => { drags(); holds(HOLE, shines); }); Z.f.q.copy(IN); s.put({ p: at(-0.16, 0, sill), q: IN }, { cling: 0.7 }); for (const [o, secs] of [[-0.07, 0.4], [-0.055, 0.3], [0.03, 0.45], [0.045, 0.25]]) yield* pull(Z.moves(at(o, 0, sill), IN, secs, { gape: 0.8 }));
    eye = W.position; const land = { p: at(0.27), q: IN }, clack = { a: 0 }; yield* pull(s.fly(() => land, 0.36, 0.03)); W.position.copy(at(0.27 - MOUTH - STRAP, 0, 0.002)); L.sound.tap(); Z.gone = false; Z.off = true; a.pos.copy(land.p); a.yaw = to(land.p, HOLE); a.v = 0; a.n.copy(UP); clack.a = 1;
    N.beam.on(v.copy(W.position), UP, 0.085); const looks = (o = {}) => holds(W.position, { mood: { lamp: 1.4, high: -0.012, wide: 0.1, ...o } }); yield* both(Z.stands(1.5, (t) => ({ tilt: -0.4, look: Math.sin(t * 5) * 0.4, dark: 0.3 }), to(land.p, W.position)), () => looks({ tilt: 0.2 })); C.won(1, 'A wristwatch', W.position); L.log.began('ship:watch'); G.hud.hint('A wristwatch, out of the wall. It\u2019s still going', 5); f.say('hello', 0.6); yield* both(Z.stands(1, (t) => ({ tilt: 0.4, nod: Math.max(0, Math.sin(t * 10)) }), to(land.p, post)), () => looks());
    // It is as heavy as he is. Up on Lint's back with it, and round its neck
    N.beam.off(); N.lit = 0; loud = 0.5; yield* both(Z.stands(0.3, () => ({ tilt: -0.8, gape: 0.7 }), to(land.p, W.position)), () => looks()); const B = f.body, bed = () => s.on(B.b.body, [0, 0.108, -0.10], 0), bites = () => { W.position.set(0, 0.006, MOUTH + 0.03).applyQuaternion(a.group.quaternion).add(a.group.position); W.quaternion.slerp(q1.copy(a.group.quaternion), 0.3); }; yield* s.with(s.fly(bed, 0.44, 0.12), () => { bites(); R.is({ look: small(), mood: { high: -0.02 } }); }); yield* s.with(s.stay(bed, 0.8, (t) => ({ cling: 0.8, gape: 0.7, tilt: 0.2 + 0.2 * Math.sin(t * 9) })), () => { bites(); R.is({ mood: { high: 0.03 } }); }); N.wear(); L.sound.tap(); yield* s.with(s.stay(bed, 1, (t) => ({ cling: 0.6, nod: Math.max(0, Math.sin(t * 9)) })), () => R.is({ look: R.ahead(0.2).setY(R.pos.y + 0.05), mood: { high: 0.03, tilt: 0.2 } }));
    f.say('glad', 0.7); if (flat(f.pos, C.cat.pos) < 1.5) { yield* s.with(s.fly(() => s.her(), 0.4, 0.14), () => R.is({ look: s.herEye, mood: { high: 0.03, wide: 1 } })); a.ride(); Z.off = false; } else { const k = R.ahead(0, -j * 0.34); yield* s.with(s.fly(() => ({ p: k, q: q2.setFromAxisAngle(UP, to(k, C.cat.pos)) }), 0.34, 0.06), () => R.is({ look: small() })); a.pos.copy(k); a.yaw = to(k, C.cat.pos); a.v = 0; a.n.copy(UP); yield* s.with(Z.home(), () => R.is({ look: small() })); }
  },
};

/** It drives up to her chair and puts its neck out */
const gives = {
  id: 'co_wrist', who: 'robot', far: 6, leash: 8, rest: 30,
  ready(C, p, R) {
    const G = C.game, L = C.level, S = C.crew.captain; if (!G.noted('co_watch') || G.noted('co_wrist') || !S || !up(p) || !C.listens(S, 5) || !quiet(L) || R.flies || S.turns || S.puts || Math.abs((S.slide || 0) - (S.railed || 0)) > 0.02 || S.f.group.scale.x < 0.5) return null; const from = v.set(R.x, R.pos.y, R.z).clone(); if (flat(from, S.f.pos) > 4.5 || Math.abs(from.y - Y) > 0.3 || depth(from.x, from.z) < P.shaft.out) return null;
    for (const [x, z] of [[-0.62, 0.62], [-0.72, 0.4], [-0.5, 0.85]]) { const q = S.f.world(new V(x, 0, z)); q.y = R.footing(q.x, q.z, Y); if (q.y === null || flat(q, p.pos) < 0.45) continue; const k = C.route(this, R, from, q, [[-1.3, 0.9], [1.3, 0.9], [-1.2, -0.9], [1.2, -0.9]].map(([a, b]) => S.f.world(new V(a, 0, b)))); if (k) return Object.assign(k, { S, pos: S.f.pos.clone() }); } return null;
  },
  *play(s, { S, way }, C) {
    const { robot: R } = s, f = R.f, L = C.level, N = L.nooks, G = C.game, him = () => w.copy(S.eyes).clone(); let took = false; s.each = () => { C.guard(s); if (!quiet(L, true)) s.quit = true; L.crew.quiet = Math.max(L.crew.quiet, 2); s.see(v.copy(S.eyes).setY(S.eyes.y - 0.2)); }; s.ends.push(() => { S.puts = null; if (G.noted('co_wrist')) N.wrist(); else if (took) N.wear(); });
    const waits = function* (secs, o = {}) { yield* s.wait(secs, (t) => { R.turn(S.f.pos, 5); R.is({ look: him(), ...(typeof o === 'function' ? o(t) : o) }); }); };
    if (!(yield* C.goes(s, R, way, 1.3, { look: him(), near: 0.06 }))) return; f.say('ask', 0.7); C.look(S, f, 9); let beat = 0; yield* waits(1.8, (t) => { if ((beat -= s.dt) < 0) { beat += 0.5; N.tick(0.7); } return { mood: { high: 0.035, tilt: 0.2 * smooth(0.3, 0.7, t), lamp: 0.6 } }; }); for (let t = 0; t < 5 && C.crew.list.some((k) => k.word > 0); t += s.dt) { R.is({ look: him(), mood: { high: 0.035 } }); yield; }
    // She holds out her hand, and it takes a little jet of air to get up there
    const reach = new V(); yield* waits(1.1, () => { S.puts = reach.copy(f.pos).setY(Y + 0.42); return { mood: { high: 0.035, wide: 1 } }; }); L.game.audio.hiss({ f0: 2400, f1: 1100, t: 0.55, g: 0.05, q: 0.7 }); yield* s.wait(0.84, (t, u) => { S.puts = reach; R.is({ pose: 'hop', free: true, up: Math.sin(u * PI) * 0.26, look: him(), mood: { high: 0.035, wide: 1 } }); if (now(s, t, 0.36)) { took = true; N.hand(); L.sound.tap(); } }); G.note('co_wrist');
    const t = S.say(C.crew.grave ? LATE.wrist : SAY.wrist); C.crew.quiet = t + 6; C.crew.next = null; C.look(S, f, t + 1); C.won(1, 'The captain has her watch back', S.eyes); s.good = true; L.log.ended('ship:watch'); if (!C.crew.grave) G.particles.hearts(v.copy(S.eyes).setY(S.eyes.y + 0.25), 2); yield* waits(Math.max(1.4, t * 0.6), () => { S.puts = null; return { mood: { high: 0.02 } }; });
    // And on with it
    yield* waits(1.3, (k) => { S.puts = N.left(reach); if (now(s, k, 0.7)) N.wrist(); return { mood: { high: 0.03 } }; }); S.puts = null; f.say('glad', 0.6); yield* waits(1.2, { mood: { high: 0.03, wide: 1, lamp: 1.2 } });
  },
};

// ---------------------------------------------------------------- both of them

export class Nooks extends Toy {
  constructor(level, C) {
    super(level, 'nooks'); const G = this.game, L = level, S = L.scene; this.C = C; this.door = new Door(L); this.beam = new Beam(L); this.watch = watch(); this.at = null; this.lit = this.glow = 0; this.k = 1; this.p = new V(); this.q = new Q(); this.a1 = new V(); this.a2 = new V();
    // The hole, with a ring of steel round it
    const g = new THREE.Group(), rim = mat(0x59606a, 0.45, 0.6); g.position.copy(HOLE); g.rotation.y = Math.atan2(AWAY.x, AWAY.z); add(g, new THREE.TorusGeometry(HR + 0.002, 0.0032, 10, 36), rim, 0, 0, 0.0005); this.hole = add(g, new THREE.CircleGeometry(HR + 0.001, 32), new THREE.MeshBasicMaterial({ color: 0x050403, map: glow([[0, '#1a1a1a'], [0.5, '#4a4a4a'], [1, '#fff']], 32) }), 0, 0, 0.0005); S.add(g); // the light falls on the rim, not on what is behind it
    if (G.noted('co_stars')) this.door.open(true); if (G.noted('co_wrist')) this.wrist(true); else if (G.noted('co_watch')) this.wear(true);
    const mark = (q, label) => { const k = L.lead(q, label); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 2, label: k.label }]; }; L.log.add({ id: 'ship:watch', title: 'A wristwatch', from: 'Found on the bridge', about: 'It was behind a console, inside the wall. It\u2019s still going.', quiet: true, begun: () => G.noted('co_watch'), done: () => G.noted('co_wrist'), next: () => 'It can\u2019t have come far. Somebody on the bridge must have lost it', marks: () => mark(place([0, 6.75, 0], 'bridge', 0.3), 'The bridge') });
    // On the list of the others, as soon as there is one
    const join = () => { if (C.Scene) C.list.push(...[talk, ticks, gives].map((o) => ({ ...o, cool: 0 }))); else setTimeout(join, 300); }; join();
  }
  /** As one hears a watch when one is close to it */
  tick(g) { const d = this.game.camera.position.distanceTo(this.at ? this.watch.getWorldPosition(v) : HOLE), k = g * smooth(6, 0.8, d); if (k > 0.02) { this.odd = !this.odd; this.game.audio.hiss({ f0: this.odd ? 5200 : 4600, t: 0.018, g: 0.10 * k, q: 3 }); } }
  // ---- Where the watch is: nowhere yet, in his mouth or on the floor, round Lint's neck, in the captain's hand, on her wrist
  #free() { const o = this.watch; if (o.parent && o.parent !== this.level.scene) { this.level.scene.attach(o); o.scale.setScalar(1); } else if (!o.parent) this.level.scene.add(o); }
  #strap(shut) { const { loop, open } = this.watch, k = this.at === 'wrist' ? WIDER : 1; loop.visible = shut; open.visible = !shut; loop.scale.set(1, k, k); loop.position.y = 0.0045 * (1 - k); }
  show() { this.level.scene.add(this.watch); this.watch.scale.setScalar(1); this.#strap(false); this.at = 'free'; }
  hide() { this.watch.removeFromParent(); this.at = null; }
  #goes(to_, at_once, secs = 0.5) { this.#free(); this.secs = secs; this.from = { p: this.watch.position.clone(), q: this.watch.quaternion.clone() }; this.k = at_once ? 1 : 0; this.at = to_; this.#strap(true); }
  wear(at_once) { this.#goes('neck', at_once); }
  hand() { this.#goes('hand', false, 0.2); }
  wrist(at_once) { if (this.at !== 'wrist') this.#goes('wrist', at_once); }
  /** Her left wrist, out in the world */
  left(out) { return this.C.crew.captain.f.joint('L_Hand', out); }
  /** A place on one of her arms: q the way the hand lies there, as Figure does it for what somebody holds */
  #arm(f, s, x, y, z, p, q) { const c = f.S.arm[s]; q.fromArray(f.G, c.c * 4).multiply(c.palm); p.set(x, y, z).applyQuaternion(q).add(w.fromArray(f.H, c.c * 3)); f.world(p); q.premultiply(q2.setFromAxisAngle(UP, f.yaw)); }
  /** Round her left cuff, with the dial on the inner side, as people wear it who have to read it while they hold something */
  #cuff(f, p, q) { const A = this.a1, y = this.a2, c = f.S.arm.L; f.joint('L_Hand', p); A.copy(p).sub(f.joint('L_Forearm', y)).normalize(); q.fromArray(f.G, c.c * 4).multiply(c.palm).premultiply(q2.setFromAxisAngle(UP, f.yaw)); y.set(0, -1, 0).applyQuaternion(q); y.addScaledVector(A, -y.dot(A)).normalize(); p.addScaledVector(A, -0.012).addScaledVector(y, this.watch.r * WIDER - 0.0045); q.setFromRotationMatrix(m4.makeBasis(A, y, X.crossVectors(A, y))); }
  #watch(dt) {
    const o = this.watch, G = this.game, T = this.at; if (!T) return; const L = this.level, H = ((L.picture.panels?.late ? 1175 : 126) * 60 + L.time) | 0; o.hands[0].rotation.y = (-H / 43200) * 2 * PI; o.hands[1].rotation.y = (-H / 3600) * 2 * PI; o.hands[2].rotation.y = (-H / 60) * 2 * PI; if (T === 'free') return; const p = this.p, q = this.q; let on = true; this.k = Math.min(1, this.k + dt / this.secs);
    if (T === 'neck') { const R = G.robot; on = !!R?.on && R.group.visible; if (on) { const b = R.body.b.neck1; b.updateWorldMatrix(true, false); b.getWorldQuaternion(q); q.multiply(q2.setFromAxisAngle(w.set(1, 0, 0), PI / 2 - 0.42)); p.set(0, 0.012, o.r + 0.001); b.localToWorld(p); } }
    else { const f = this.C.crew.captain?.f; on = !!f && f.group.visible && !f.faint; if (on) { if (T === 'hand') this.#arm(f, 'R', 0.01, -0.035, 0.085, p, q); else this.#cuff(f, p, q); } }
    o.visible = on; if (!on) return; const u = smooth(0, 1, this.k); if (u < 1 && this.from) { o.position.lerpVectors(this.from.p, p, u); o.quaternion.slerpQuaternions(this.from.q, q, u); } else { o.position.copy(p); o.quaternion.copy(q); } if (o.parent !== L.scene) L.scene.add(o);
  }
  update(dt) {
    const G = this.game, L = this.level, C = this.C, p = this.cat, near = Math.abs(p.pos.y - Y) < 9; this.door.update(dt, G.camera.position); this.beam.update(dt, G.robot?.on && G.robot); this.glow = damp(this.glow, this.lit, 6, dt); this.hole.material.color.setRGB(0.004 + 0.045 * this.glow, 0.003 + 0.027 * this.glow, 0.002 + 0.012 * this.glow); if (near || this.at === 'free') this.#watch(dt); else if (this.at) this.watch.visible = false;
    // Somebody in the commons has seen it, too
    if (G.state !== 'play' || !G.noted('co_stars') || G.noted('co_sky') || (this.wait = (this.wait || 0) - dt) > 0) return; this.wait = 0.5; const S = C.crew.juno; if (Math.abs(p.pos.y - DECK.commons.y) > 0.5 || C.now || !C.listens(S, 5) || !quiet(L) || cases(L).some((q) => q?.wants || q?.has)) return; G.note('co_sky'); const t = S.say(C.crew.grave ? LATE.stars : SAY.stars); S.gaze = t + 1; C.crew.quiet = t + 6; C.crew.next = null;
  }
}
/** One line in index.js brings them along */
export function nooks(level) { const C = level.toys.find((t) => t.id === 'company'); if (C) level.toys.push((level.nooks = new Nooks(level, C))); }
