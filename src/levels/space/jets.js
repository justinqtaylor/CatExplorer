import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';

// The robot out here. It needs no air: it leaves the shuttle through a small hatch of its own and flies beside the bubble on four small thrusters, one at each corner of its tracks.
// It flies the way such things do. It works out how fast it should be going, and as long as that is far enough from how fast it is going, it lets gas out on the side it wants to get away from, in short puffs. In between it only drifts. So it goes a little too far every time, and slowly comes back.
// It keeps clear of everything, also of the line from the camera to her, and where there is no room beside the bubble it comes along behind.

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), a = new V(), b = new V(), n = new V(), u = new V(), e = new V(), q = new Q(), E = new THREE.Euler(0, 0, 0, 'YXZ'), rnd = (x, y) => x + (y - x) * Math.random(), AXES = ['x', 'y', 'z'];
/** The hatch, on the flat side of the shuttle, in the shuttle's own measures. The way out is +x. MID: the middle of the robot over its feet. LENS: its lamp, on the bone of its head. BACK: the red lamp behind */
const HATCH = new V(1.196, -0.19, 0.16), WIDE = 0.2, MID = new V(0, 0.125, 0.02), LENS = new V(0, 0, 0.05), BACK = new V(-0.027, 0.079, -0.158), GIRTH = 0.27;
/** The thrusters: where they sit, and which way each of the nozzles points */
const PODS = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => ({ x, z, at: new V(x * 0.146, 0.112, z > 0 ? 0.095 : -0.118) }));
/** Where it would like to be, seen from the bubble: x to her left, y up, and how much it minds */
const PLACES = [[1, 0.12, 0], [-1, 0.12, 0], [0.78, 0.72, 0.25], [-0.78, 0.72, 0.25], [0.7, -0.7, 0.45], [-0.7, -0.7, 0.45], [0, 1.05, 0.8]];

const part = (g, c, m) => { const k = g.attributes.position.count, l = new Float32Array(k * 3), C = new THREE.Color(c); for (let i = 0; i < k; i++) C.toArray(l, i * 3); g.setAttribute('color', new THREE.BufferAttribute(l, 3)); return (m ? g.applyMatrix4(m) : g).toNonIndexed(); }, M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new V(x, y, z), new Q().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(1, 1, 1)), H = Math.PI / 2;
const solid = (l, more) => { const m = new THREE.Mesh(mergeGeometries(l), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, ...more })); m.castShadow = m.receiveShadow = true; m.userData.noWall = true; return m; };
/** Four grey blocks on brackets, with the same kind of nozzles as those on the shuttle, only smaller */
function pods() {
  const l = [], cone = (x, y, z, rx, rz) => l.push(part(new THREE.CylinderGeometry(0.0045, 0.0095, 0.017, 14, 1, true), 0x3b3a37, M(x, y, z, rx, 0, rz)), part(new THREE.CircleGeometry(0.0085, 14), 0x0b0b0b, M(x, y, z, rx, 0, rz).multiply(M(0, -0.004, 0, H)))); for (const { x, z, at: p } of PODS) { l.push(part(new THREE.BoxGeometry(0.022, 0.022, 0.030), 0xa9a69b, M(p.x, p.y, p.z)), part(new THREE.BoxGeometry(0.034, 0.005, 0.018), 0x55544f, M(p.x - x * 0.022, p.y + 0.003, p.z))); cone(p.x + x * 0.018, p.y, p.z, 0, x * H); cone(p.x, p.y + 0.018, p.z, Math.PI, 0); cone(p.x, p.y - 0.018, p.z, 0, 0); cone(p.x, p.y, p.z + z * 0.022, -z * H, 0); }
  return solid(l, { metalness: 0.35, roughness: 0.5, side: THREE.DoubleSide });
}
/** A soft round light, always turned to the camera */
let dot = null; const glow = (c, s) => { if (!dot) { const k = document.createElement('canvas'), x = k.getContext('2d'); k.width = k.height = 64; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.14, 'rgba(255,255,255,.5)'); g.addColorStop(0.45, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); dot = new THREE.CanvasTexture(k); } const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); o.scale.setScalar(s); o.userData.noWall = true; return o; };
/** The hatch: a frame, a lid on a hinge, and behind it a short round tunnel, which is only drawn on a flat disk */
function hatch() {
  const o = new THREE.Group(), l = [part(new THREE.LatheGeometry([[0.196, -0.02], [0.196, 0.026], [0.204, 0.034], [0.224, 0.034], [0.234, 0.024], [0.238, -0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 56), 0xb9b09c, M(0, 0, 0, H))]; for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2 + 0.13; l.push(part(new THREE.SphereGeometry(0.0062, 10, 6), 0x6d6a62, M(Math.cos(t) * 0.214, Math.sin(t) * 0.214, 0.034))); }
  for (const y of [-0.05, 0.05]) l.push(part(new THREE.CylinderGeometry(0.011, 0.011, 0.045, 14), 0x55544f, M(-0.226, y, 0.043))); o.add(solid(l));
  const lid = (o.lid = new THREE.Group()), d = [part(new THREE.CylinderGeometry(0.200, 0.206, 0.018, 56), 0xc9c0ab, M(0.226, 0, 0.002, H)), part(new THREE.CylinderGeometry(0.150, 0.158, 0.008, 48), 0xbdb49f, M(0.226, 0, 0.014, H)), part(new THREE.CylinderGeometry(0.186, 0.186, 0.010, 48), 0x2c2b29, M(0.226, 0, -0.011, H)), part(new THREE.CapsuleGeometry(0.0085, 0.10, 6, 12), 0xc79a2e, M(0.330, 0, 0.040)), part(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 10), 0x55544f, M(0.330, 0.05, 0.026, H)), part(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 10), 0x55544f, M(0.330, -0.05, 0.026, H)), part(new THREE.BoxGeometry(0.07, 0.075, 0.010), 0x8d897d, M(0.030, 0, 0.012))]; lid.add(solid(d)); lid.position.set(-0.226, 0, 0.043); o.add(lid);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.197, 48), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vP, vE; void main(){ vP = position; vE = position - (inverse(modelViewMatrix)*vec4(0., 0., 0., 1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vP, vE; void main(){ vec3 d = normalize(vE); vec2 o = vP.xy; float A = max(dot(d.xy, d.xy), 1e-6), B = dot(o, d.xy), C = dot(o, o) - .197*.197, t = (-B + sqrt(max(B*B - A*C, 0.)))/A, f = .42/max(-d.z, 1e-3); vec3 p = vec3(o, 0.) + d*min(t, f), c; if (t < f) { float z = -p.z, rib = smoothstep(.012, .004, abs(fract(z/.105)*.105 - .052)); c = mix(vec3(.105, .098, .085), vec3(.045, .043, .040), rib)*(.35 + .65*smoothstep(-.2, .2, -p.y)); c *= exp(-z*3.2); } else { float r = length(p.xy); c = vec3(.050, .046, .040)*(.5 + .5*smoothstep(.150, .146, r)); c += vec3(1., .55, .18)*(.9*smoothstep(.013, .009, length(p.xy - vec2(.0, .165))) + .06*smoothstep(.16, .0, length(p.xy - vec2(.0, .165)))); } gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); hole.position.z = 0.004; hole.userData.noWall = true; o.add(hole); o.position.copy(HATCH); o.rotation.y = H; return o;
}

export class Jets {
  constructor(company) {
    this.company = company; this.walk = company.walk; this.level = company.level; this.game = company.game; this.p = new V(); this.v = new V(); this.q = new Q(); this.look = new V(); this.goal = new V(); this.fire = { x: 0, y: 0, z: 0, w: 0 }; this.hold = { x: 0, y: 0, z: 0, w: 0 }; this.rest = { x: 0, y: 0, z: 0, w: 0 }; this.trail = []; this.cost = PLACES.map(() => 0); this.st = 'in'; this.t = 0; this.lid = 0; this.open = 0; this.i = 0; this.side = 0; this.busy = 0;
    this.hatch = hatch(); this.level.tern.outside.add(this.hatch); this.pods = pods(); this.shine = glow(0xffd9a0, 0.3); this.shine.position.copy(LENS); this.tail = glow(0xff3520, 0.12); this.tail.position.copy(BACK); this.level.tern.outside.add(this.pods, this.shine, this.tail); this.#dress(false);
  }
  /** Its thrusters and its lights are made beforehand. It puts them on as soon as there is a robot */
  fit() { const o = this.game.robot; if (!o || this.for === o) return; this.for = o; const B = o.body; B.group.add(this.pods, this.tail); B.b.head.add(this.shine); }
  #dress(on) { this.pods.visible = this.shine.visible = this.tail.visible = on; }
  get out() { return this.st !== 'in'; }
  /** She goes outside, and it is dark. It comes after her a moment later */
  start() { this.fit(); this.st = 'in'; this.wait = 0.7; this.lid = this.open = 0; this.lamp = 0; this.#lid(0); }
  end() { this.st = 'in'; this.lid = this.open = 0; this.#lid(0); const o = this.game.robot; this.lit = false; this.#dress(false); this.#cabin(); if (o) { o.group.visible = false; o.group.rotation.set(0, 0, 0); o.was = null; o.Y = undefined; if (o.on) o.join(0.9); } }
  /** Somebody in the bubble looks at it: it looks back and says hello with its lamp */
  greet(at) { this.live = null; this.hers = false; this.look.copy(at); this.at = 2.6; this.glad = 1.3; }
  /** M: nobody can hear it in here, so it answers with its lamp */
  answer() { if (this.st === 'fly') this.glad = 1.3; }
  #lid(dt) { this.open = damp(this.open, this.lid, 5, dt); this.hatch.lid.rotation.y = -2.0 * this.open; }
  /** A place in front of the hatch, s meters from it */
  #front(s, to) { return this.level.tern.world(a.set(HATCH.x + s, HATCH.y, HATCH.z), to); }
  #outward() { return this.level.tern.group.rotation.y + H; }

  update(dt) {
    const o = this.game.robot, T = this.level.tern, W = this.walk; this.#lid(dt); if (!o) return; o.bye = o.far = o.loose = false; o.job = o.play = null; o.gone = 0; this.t += dt; if (!o.on) { if (this.st !== 'in') { this.game.particles.sparkle(this.p, 8, undefined, 0.3); this.#leave(); } return; }
    if (this.st === 'in') { if (!W.home && (this.wait -= dt) < 0) { this.fit(); this.st = 'out'; this.s = -0.26; this.lid = 1; this.yaw = this.#outward(); this.w = 0; this.fresh = true; } }
    if (this.st === 'out') { if (this.open > 0.72) this.s += 0.62 * dt; this.#front(this.s, this.p); this.yaw = this.#outward(); this.pitch = this.roll = 0; if (this.s > 0.55) { this.st = 'fly'; this.#front(1, this.v).sub(this.#front(0, b)).multiplyScalar(0.62); this.Y = this.yaw; this.trail.length = 0; this.away = 0; } }
    else if (this.st === 'back') { this.s -= 0.55 * dt; this.#front(this.s, this.p); this.yaw = dampAngle(this.yaw, this.#outward() + Math.PI, 5, dt); this.pitch = damp(this.pitch, 0, 5, dt); this.roll = damp(this.roll, 0, 5, dt); if (this.s < -0.28) { this.#leave(0.3); return; } }
    else if (this.st === 'fly') this.#fly(dt); if (this.st === 'in') return; if (this.st === 'fly' && this.lid && this.p.distanceTo(this.#front(0, b)) > 0.75 && !W.home) this.lid = 0; this.#show(o, dt);
    // The small lamp of the cabin goes along with it: one light more would mean new shaders for everything out here
    const L = T.warm, on = this.st === 'fly' || this.s > 0.12; if (!on && !this.lit) L.intensity = damp(L.intensity, 0, 5, dt); else { this.lit = true; this.lamp = damp(this.lamp, on ? 1 : 0, 3, dt); L.position.copy(T.local(this.beam, b)); L.distance = 4.2; L.intensity = 0.8 * this.lamp * (0.4 + 0.6 * o.body.now.lamp); }
  }
  #leave(wait = 0.8) { const o = this.game.robot; this.st = 'in'; this.wait = wait; this.lid = 0; this.lit = false; this.lamp = 0; o.group.visible = false; this.#dress(false); this.#cabin(); }
  /** The lamp back in its place in the cabin */
  #cabin() { const L = this.level.tern.warm; L.position.set(0, 0.55, 0.3); L.intensity = 0.9; L.distance = 3.4; }

  /** How much room there is at p, and in n the way that leads away from whatever is nearest */
  #room(p) { return this.walk.clear(p, n) - GIRTH; }
  /** The place number i beside the bubble */
  #spot(i, to) { const [x, y] = PLACES[i], F = this.walk.float, r = F.size + 0.68, s = Math.sin(this.Y), c = Math.cos(this.Y), back = this.back; return to.set(F.c.x + c * x * r - s * back, F.c.y + y * r, F.c.z - s * x * r - c * back); }
  /** How far p is from the line between the camera and what there is to see, and in n the way from the line to it. 9: it is behind the camera */
  #off(p, cam, eye) { b.copy(eye).sub(cam); n.copy(p).sub(cam); const s = n.dot(b) / (b.lengthSq() || 1); if (s < -0.05) return 9; return n.addScaledVector(b, -clamp(s, 0, 1)).length(); }
  #sees(p, to) { for (let i = 1; i < 8; i++) if (this.#room(b.copy(p).lerp(to, i / 8)) < -0.06) return false; return true; }

  #fly(dt) {
    const W = this.walk, G = this.game, F = W.float, c = F.c, cam = G.camera.position, { p, v, fire, hold, rest } = this, home = W.home || W.busy; a.set(0, 0, 1).applyQuaternion(F.Q); const eye = home ? null : W.eye; if (eye) { n.copy(eye).sub(c); if (Math.hypot(n.x, n.z) > 0.2) a.copy(n); } this.Y = dampAngle(this.Y, Math.atan2(a.x, a.z), eye ? 3 : 1.7, dt); const D = cam.distanceTo(c); this.back = damp(this.back ?? 0, eye ? 0.95 : lerp(-0.15, 0.55, smooth(2.2, 5, D)), 2.5, dt); /* there is something to see: behind her, and out of the picture's middle */
    // Which side: the one with the most room, and no change without a reason. One place is looked at with every picture
    const now = eye && this.eyed !== (W.does ? 2 : 1); this.eyed = eye ? (W.does ? 2 : 1) : 0; for (let j = now ? PLACES.length : 1; j > 0; j--) { const i = (this.i = (this.i + 1) % PLACES.length); this.#spot(i, e); let k = PLACES[i][2] + (0.55 - clamp(this.#room(e), -0.3, 0.55)) * 6 + p.distanceTo(e) * 0.16; for (const o of this.level.adrift.list) if (!o.stuck) k += Math.max(0, o.r + 0.6 - o.pos.distanceTo(e)) * 3; if (eye) k += Math.max(0, 1.8 - this.#off(e, cam, eye)) * 3; this.cost[i] = k; } if (now) this.kept = 0; this.kept = (this.kept || 0) - dt; if (this.kept < 0) { let m = this.side; for (let j = 0; j < PLACES.length; j++) if (this.cost[j] < this.cost[m] - 0.35) m = j; if (m !== this.side) { this.side = m; this.kept = eye ? 0.7 : 1.6; } }
    // The way she came, for places where one can only go behind her
    const T = this.trail; if (!T.length || T[T.length - 1].distanceTo(c) > 0.45) { T.push(c.clone()); if (T.length > 90) T.shift(); }
    let far = 0; if (home) { this.#front(0.95, this.goal); if ((this.peek = (this.peek || 0) - dt) < 0) { this.peek = 0.25; this.blind = !this.#sees(p, this.goal); } } else { this.#spot(this.side, this.goal); if ((this.peek = (this.peek || 0) - dt) < 0) { this.peek = 0.25; const full = this.#room(this.goal) < 0; this.blind = full || !this.#sees(p, this.goal); } }
    if (this.blind) { /* along behind her, and never into the bubble. On the way home as well, as long as something is in between */ let m = T.length - 1; while (m > 0 && !(T[m].distanceTo(p) < 1.3)) m--; if (T[m].distanceTo(p) > 1.3) { m = 0; for (let j = 1; j < T.length; j++) if (T[j].distanceTo(p) < T[m].distanceTo(p)) m = j; } while (m < T.length - 1 && T[m].distanceTo(p) < 0.5) m++; if (T[m].distanceTo(c) < F.size + 0.5) this.goal.copy(p); else this.goal.copy(T[m]); }
    e.copy(this.goal).sub(p); far = e.length(); const top = home ? 3.4 : 7.5; u.copy(home || this.blind ? a.set(0, 0, 0) : F.v).addScaledVector(e.clampLength(0, 5), far < 5 ? 1.15 : 1.5).clampLength(0, top);
    // Away from what is solid, from what drifts about, from the bubble, from the camera, and out of the picture's middle
    const keep = (d, w, s) => { if (d < w) { u.addScaledVector(n, (w - d) * s); const i = u.dot(n), want = d < w * 0.4 ? 0.15 : -0.6 * (d / w); if (i < want) u.addScaledVector(n, want - i); } }; let gap = 1; if (!(home && this.p.distanceTo(this.#front(0.5, b)) < 1.2)) { gap = this.#room(p); keep(gap, 0.4, 3); if (gap < 0) { p.addScaledVector(n, Math.min(-gap, 1.5 * dt)); const i = v.dot(n); if (i < 0) v.addScaledVector(n, -i); } }
    for (const o of this.level.adrift.list) { if (o.stuck) continue; n.copy(p).sub(o.pos); const m = n.length(); if (m > o.r + 1.3 || m < 1e-3) continue; n.divideScalar(m); const s = m - o.r - GIRTH, close = o.vel.dot(n) - v.dot(n); keep(s, 0.35 + clamp(close, 0, 3) * 0.3, 3); if (s < 0) { p.addScaledVector(n, -s); if (close > 0) { v.addScaledVector(n, close * 0.7); o.vel.addScaledVector(n, (-close * 0.25) / Math.max(1, o.heavy)); } } }
    n.copy(p).sub(F.line(p, a)); { const m = n.length() || 1e-3; n.divideScalar(m); const s = m - F.size - GIRTH; keep(s, 0.22, 4); if (s < 0) { p.addScaledVector(n, -s); const i = v.dot(n) - F.v.dot(n); if (i < 0) v.addScaledVector(n, -i); } this.gap = s; }
    // Not across her way while she is flying: it would end up between her and whatever she flies to
    if (F.speed > 0.6 && !home) { a.copy(F.v).divideScalar(F.speed); n.copy(p).sub(c); const s = n.dot(a); if (s > 0 && s < 3) { n.addScaledVector(a, -s); let m = n.length(); if (m < 0.05) { n.set(a.z, 0, -a.x); m = n.length() || 1; } n.divideScalar(m); keep(m - F.size - GIRTH, 0.3, 5 * smooth(3, 1.6, s)); } }
    // And if it is squeezed in after all, the wall comes first, and it slips out at the side
    { const g = this.#room(p); if (g < 0 && this.gap < 0.05 && !(home && gap === 1)) { p.addScaledVector(n, -g); a.copy(p).sub(F.line(p, b)).addScaledVector(n, -a.dot(n)); if (a.lengthSq() < 0.01) a.crossVectors(n, UP); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); p.addScaledVector(a, 3.2 * dt); const i = v.dot(a); if (i < 2) v.addScaledVector(a, 2 - i); } }
    n.copy(p).sub(cam); { const m = n.length() || 1e-3; n.divideScalar(m); keep(m - GIRTH, 0.75, 5); } a.copy(c).sub(cam); { const l = a.length(), s = clamp(b.copy(p).sub(cam).dot(a) / (l * l || 1), 0, 1); if (s > 0.02 && s < 0.98) { n.copy(p).sub(cam).addScaledVector(a, -s); const m = n.length(); if (m > 1e-3) { n.divideScalar(m); keep(m - GIRTH, 0.12 + F.size * s, 5); } } }
    if (eye) { const m = this.#off(p, cam, eye); if (m > 1e-3 && m < 9) { n.divideScalar(m); keep(m - GIRTH, this.blind ? 0.3 : 0.55, 5); } n.copy(p).sub(eye); const l = n.length() || 1e-3; n.divideScalar(l); keep(l - GIRTH, 1.0, 3); }
    // The thrusters. Each of the three directions of its own is either on or off
    q.copy(this.q).invert(); e.copy(u).sub(v); const big = e.length(), A = lerp(1.7, 8, smooth(0.4, 3, big)); e.applyQuaternion(q); for (const x of AXES) { const m = Math.abs(e[x]), s = Math.sign(e[x]); rest[x] -= dt; if (!fire[x]) { if (m > (rest[x] > 0 ? 0.42 : 0.15) + this.busy * 0.22) { fire[x] = s; hold[x] = 0.08; this.puffs = (this.puffs || 0) + 1; this.#hear(); } } else { hold[x] -= dt; if (hold[x] < 0 && (s !== fire[x] || m < 0.03)) { fire[x] = 0; rest[x] = rnd(0.25, 0.5); } } }
    this.busy = damp(this.busy, fire.x || fire.y || fire.z ? 1 : 0, 0.7, dt); /* where it is tight it does not blow all the time */ a.set(fire.x, fire.y, fire.z).multiplyScalar(A * dt); for (const x of AXES) if (Math.abs(a[x]) > Math.abs(e[x]) && hold[x] < 0) a[x] = e[x]; v.add(a.applyQuaternion(this.q)); p.addScaledVector(v, dt);
    { const want = home ? this.#outward() + Math.PI : this.Y + (PLACES[this.side][0] > 0 ? -0.3 : 0.3) * (1 - smooth(0.6, 2, F.speed)), d = wrapAngle(want - this.yaw), r = clamp(d * 1.5, -2, 2) - this.w, m = Math.abs(r); rest.w -= dt; if (!fire.w) { if (m > (rest.w > 0 ? 0.6 : 0.24)) { fire.w = Math.sign(r); hold.w = 0.07; } } else { hold.w -= dt; if (hold.w < 0 && (Math.sign(r) !== fire.w || m < 0.05)) { fire.w = 0; rest.w = rnd(0.3, 0.6); } } this.w += fire.w * 3.4 * dt; this.yaw = wrapAngle(this.yaw + this.w * dt); if (home && p.distanceTo(this.#front(0.95, b)) < 0.18 && v.length() < 0.4 && Math.abs(d) < 0.3) { this.st = 'back'; this.s = this.level.tern.local(p, b).x - HATCH.x; this.lid = 1; } else if (home && p.distanceTo(this.#front(0.95, b)) < 2.5) this.lid = 1; }
    a.copy(v).applyQuaternion(q); const t = this.t; this.pitch = damp(this.pitch, clamp(-a.y * 0.10 + fire.z * 0.10, -0.35, 0.35) + Math.sin(t * 0.47) * 0.07, 2.2, dt); this.roll = damp(this.roll, clamp(-a.x * 0.09, -0.35, 0.35) + Math.sin(t * 0.36 + 1) * 0.09, 2.2, dt);
    // It has got lost, or is stuck somewhere behind the ship: it turns up again from behind the camera, where nobody sees it come
    this.away = !home && (far > 15 || (far > 2.2 && v.length() < 0.3) || (this.blind && p.distanceTo(c) > 6)) ? this.away + dt : 0; if (this.away > 3) { G.camera.getWorldDirection(a); n.copy(p).sub(cam); const m = n.length(); if (m > 14 || n.dot(a) < m * 0.5) { for (const s of [1, -1, 0]) { b.set(a.z, 0, -a.x).normalize().multiplyScalar(s * 0.8).add(cam).addScaledVector(a, -1.4); e.copy(b); if (this.#room(e) > 0.1) { p.copy(e); v.copy(F.v); T.length = 0; this.away = 0; break; } } } }
  }
  /** There is no sound out here. Only when the gas hits the skin of the bubble one hears it in there, very softly */
  #hear() { if (this.gap < 0.75 && this.game.state === 'play') this.game.audio.hiss({ f0: 460, f1: 230, t: 0.11, g: 0.016 * smooth(0.75, 0.1, this.gap), q: 0.6 }); }

  #show(o, dt) {
    const G = this.game, B = o.body, g = o.group, F = this.walk.float, cam = G.camera.position; E.set(this.pitch, this.yaw, this.roll + (this.glad > 0 ? Math.sin(this.glad * 11) * 0.22 * smooth(0, 0.3, this.glad) : 0)); this.q.setFromEuler(E); g.quaternion.copy(this.q); g.position.copy(MID).applyQuaternion(this.q).negate().add(this.p); const far = cam.distanceTo(this.p); g.visible = far > 0.42; this.#dress(true);
    // What it looks at: her, her orb or the ball of yarn, the way they go, the ship, or something that drifts by
    if ((this.at = (this.at || 0) - dt) < 0) { this.at = rnd(1.6, 4.5); const r = Math.random(), C = this.walk.company; this.live = C.sees('ball') && r < 0.7 ? 'ball' : C.sees('orb') && r < 0.35 ? 'orb' : null; this.hers = !this.live && r < 0.6; if (!this.hers && !this.live) { let best = null, d = 9; for (const k of this.level.adrift.list) { const l = k.pos.distanceTo(this.p); if (l < d) { d = l; best = k; } } if (best && r < 0.82) this.look.copy(best.pos); else this.look.copy(this.p).add(a.set(rnd(-0.8, 0.8), rnd(-0.5, 0.4), 1).applyQuaternion(this.q).multiplyScalar(5)); } } if (this.st !== 'fly') this.look.copy(this.p).add(a.set(0, 0, 4).applyQuaternion(this.q)); else if (this.live) { const s = this.walk.company.sees(this.live); if (s) this.look.copy(s); } else if (this.hers) { this.look.copy(G.player.pos); this.look.y += 0.3; }
    const out = this.st === 'fly' ? 1 : smooth(-0.1, 0.35, this.s); let lamp = 0.95; if (this.glad > 0) { this.glad -= dt; lamp = Math.sin(this.glad * 14) > 0 ? 1.7 : 0.25; } B.set({ cap: 1, high: lerp(-0.03, this.hers ? 0.018 : 0.006, out), nod: 0, fx: lerp(0.28, -0.03, out), fz: lerp(-0.12, 0.05, out), tilt: this.glad > 0 ? Math.sin(this.glad * 9) * 0.2 : 0, wide: this.hers ? 0.9 : 0.6, lid: 0, lamp }); if (this.fresh) { this.fresh = false; B.jump({ cap: 1, high: -0.03, fx: 0.28, fz: -0.12 }); } if ((o.blinks -= dt) < 0) { o.blinks = rnd(4, 10); B.blink = 0.2; }
    B.update(dt, { v: 0, w: 0, aim: this.look, far }); g.updateMatrixWorld(true); o.pos.copy(g.position); o.yaw = this.yaw; o.low = undefined;
    // The lights: the ring around the lens is brighter the more it looks this way, and the red one behind blinks
    this.shine.getWorldPosition(a); this.beam = (this.beam || new V()).set(0, 0, 0.22).applyQuaternion(B.b.head.getWorldQuaternion(q)).add(a); b.copy(this.beam).sub(a).normalize(); const face = Math.max(0, b.dot(n.copy(cam).sub(a).normalize())); this.shine.material.opacity = B.now.lamp * (0.10 + 0.75 * face * face); this.shine.scale.setScalar(0.2 + clamp(far * 0.02, 0, 0.3)); this.tail.material.opacity = (this.t % 1.7) < 0.12 ? 1 : 0.05; this.tail.scale.setScalar(0.09 + clamp(far * 0.012, 0, 0.25));
    if (this.st === 'fly') this.#puff(g, dt);
  }
  /** The gas goes the opposite way: out of the nozzles that point there. It spreads quickly, for nothing holds it together */
  #puff(g, dt) {
    const f = this.fire, P = this.game.particles, m = Math.min(8, Math.round(dt * 330)), out = (k, x, y, z) => { for (let i = 0; i < m; i++) { const u = Math.random(), s = rnd(0.9, 2.5); b.set(x + rnd(-0.15, 0.15), y + rnd(-0.15, 0.15), z + rnd(-0.15, 0.15)).applyQuaternion(this.q).multiplyScalar(s).add(this.v); /* spread over the time since the last picture, so that it's one jet and not a row of dots */ a.set(k.at.x + x * 0.028, k.at.y + y * 0.028, k.at.z + z * 0.034).applyMatrix4(g.matrixWorld).addScaledVector(b, u * dt).addScaledVector(this.v, -u * dt); P.emit({ x: a.x, y: a.y, z: a.z, vx: b.x, vy: b.y, vz: b.z, life: rnd(0.07, 0.22), size: 0.02 + u * dt, grow: 0.95, r: 0.86, gr: 0.93, b: 1, a: 0.085 }); } };
    for (const k of PODS) { if (f.x && k.x === -f.x) out(k, k.x, 0, 0); if (f.y) out(k, 0, -f.y, 0); if (f.z && k.z === -f.z) out(k, 0, 0, k.z); if (f.w && !f.x && k.x === -f.w * k.z) out(k, k.x, 0, 0); }
  }
}
