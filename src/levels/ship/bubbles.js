import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { deckAt, where } from './plan.js';
import { place } from './furnish.js';
import { LOOK, ROOM } from './matter.js';
import { LIGHT, RAIL } from './light.js';
import { PROBES } from './picture.js';

// A soap bubble machine on the low table in front of the round window: a tin of soap water, a wire ring and a small fan behind it. She pushes the button, and it blows.
// Under way the bubbles are small and sink to the floor. While the engines rest they stay where they drift, in every size, and at the third push the fan runs slowly and makes one that is bigger than she is. That one she can slip into, and it carries her until it bursts.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), MOST = 30, BIG = 0.70, RIDE = 11;
export const CARD = { id: 'bubbles', name: 'Soap bubbles', hint: 'In the commons, on the low table in front of the round window. Push the button while the engines rest, and then once or twice more', cap: 10, got: 0, again: true };

// The skin is thinner than the light is long, so every thickness has a color of its own. One sees the room in it twice: upright on the side toward the eye, and upside down on the far one
const BALL = /* glsl */`attribute vec4 aBall, aWave; attribute vec3 aAxis; varying vec3 vP, vN, vC; varying vec2 vR;
float high(vec3 d){ float c = dot(d, aAxis); return 1. + aWave.x*(1.5*c*c - .5) + aWave.y*sin(d.x*3.1 + aWave.z)*sin(d.y*2.8 - aWave.z*.7)*sin(d.z*2.9 + 1.); }
void main(){ vec3 d = normalize(position), t = normalize(abs(d.y) < .9 ? cross(d, vec3(0., 1., 0.)) : cross(d, vec3(1., 0., 0.))), s = cross(d, t), p = d*high(d), p1 = normalize(d + t*.06), p2 = normalize(d + s*.06); p1 *= high(p1); p2 *= high(p2); vec3 n = normalize(cross(p1 - p, p2 - p)); vN = dot(n, d) < 0. ? -n : n; vP = aBall.xyz + p*aBall.w; vC = aBall.xyz; vR = vec2(aBall.w, aWave.w); gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const SKIN = /* glsl */`uniform samplerCube uCube; uniform float uCubeK, uMain, uTime; uniform vec3 uProbe; uniform vec4 uRoom; ${ROOM}
varying vec3 vP, vN, vC; varying vec2 vR;
vec3 film(float nv, float thick){ float way = 2.66*thick*sqrt(max(0., 1. - (1. - nv*nv)/1.77)); return .5 - .5*cos(6.2832*way/vec3(640., 535., 445.)); }
void main(){ vec3 v = normalize(vP - cameraPosition), n = normalize(vN); float nv = clamp(-dot(v, n), 0., 1.), t = uTime*.25 + vR.y;
  vec3 q = n*2.3; q += vec3(sin(q.y*1.7 + t), sin(q.z*1.9 - t*.8), sin(q.x*1.5 + t*.6))*.7; float thick = 330. + 170.*sin(q.x*1.3 + q.y*.9 + t*.5) + 90.*sin(q.y*3.1 - q.z*2.3 + t) + 40.*sin(q.z*7. + q.x*5.);
  vec3 far = vP + v*2.*vR.x*nv, m = normalize(far - vC), a = room(vP, reflect(v, n), .05), b = room(far, reflect(v, -m), .05), c1 = film(nv, thick), c2 = film(nv, thick*.8 + 60.); float f = .075 + .80*pow(1. - nv, 3.2), rim = pow(1. - nv, 5.);
  vec3 on = (a*c1 + b*c2*.75)*f*1.7 + (c1*.6 + .4)*(rim*.16 + .012); gl_FragColor = vec4(on*uMain, .05 + .16*rim); }`;

export class Bubbles extends Toy {
  constructor(level) {
    super(level, 'bubbles'); const G = this.game, at = place([0, 10.36, 0.62], 'commons', 0.36), g = (this.box = new THREE.Group()), M = (color, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), mint = M(0x7fb8a4, 0.35), cream = M(0xe6dcc2, 0.5), wire = M(0xb9b6ac, 0.3, 0.35), red = M(0xc23a22, 0.4), rubber = M(0x23272b, 0.9), soap = M(0x9fd0dc, 0.08);
    const add = (geo, m, x, y, z, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.noWall = true; to.add(o); return o; };
    add(new THREE.CylinderGeometry(0.098, 0.104, 0.012, 36), rubber, 0, 0.006, 0); add(new THREE.LatheGeometry([[0.0, 0], [0.086, 0], [0.092, 0.006], [0.092, 0.052], [0.096, 0.058], [0.090, 0.060], [0.084, 0.055]].map(([x, y]) => new THREE.Vector2(x, y)), 40), mint, 0, 0.012, 0); add(new THREE.CylinderGeometry(0.0925, 0.0925, 0.012, 40, 1, true), cream, 0, 0.044, 0); add(new THREE.CircleGeometry(0.085, 32).rotateX(-Math.PI / 2), soap, 0, 0.066, 0); // the soap water stays down there by itself, as it does in a wet sponge
    add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.075, 8), wire, 0, 0.10, -0.045); const cage = add(new THREE.TorusGeometry(0.046, 0.0055, 8, 32), cream, 0, 0.178, -0.045); cage.name = 'cage'; for (const a of [0.5, 2.6, 4.7]) { const s = add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.044, 5), wire, Math.cos(a) * 0.022, 0.178 + Math.sin(a) * 0.022, -0.045); s.rotation.z = a - Math.PI / 2; }
    this.fan = new THREE.Group(); this.fan.position.set(0, 0.178, -0.040); g.add(this.fan); add(new THREE.SphereGeometry(0.010, 14, 10), red, 0, 0, 0.003, this.fan); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.017, 14).scale(1, 0.72, 1).translate(0.023, 0, 0), new THREE.MeshStandardMaterial({ color: 0xe08a2c, roughness: 0.45, side: THREE.DoubleSide })); b.rotation.order = 'ZXY'; b.rotation.z = (i * Math.PI) / 2; b.rotateX(0.55); b.userData.noWall = true; this.fan.add(b); }
    add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.085, 7), wire, 0, 0.105, 0.026); add(new THREE.TorusGeometry(0.036, 0.0032, 8, 34), wire, 0, 0.180, 0.026); this.film = add(new THREE.CircleGeometry(0.034, 28), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.22, roughness: 0.03, side: THREE.DoubleSide, depthWrite: false }), 0, 0.180, 0.026); this.film.renderOrder = 3;
    this.knob = add(new THREE.CylinderGeometry(0.019, 0.021, 0.016, 24).rotateX(Math.PI / 2), red, 0, 0.040, 0.099);
    g.position.set(at.x, at.y, at.z); g.rotation.y = at.yaw + Math.PI + 0.35; g.scale.setScalar(1.25); level.scene.add(g); g.updateMatrixWorld(true); level.physics.addCylinder({ x: at.x, z: at.z, r: 0.12, top: at.y + 0.09, bottom: at.y, tag: 'nocam' }); this.pos = new V(at.x, at.y + 0.16, at.z); this.ring = g.localToWorld(new V(0, 0.180, 0.030)); this.out = new V(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y));
    this.list = []; this.jobs = []; this.press = 0; this.turn = 0; this.runs = 0; this.popped = 0; this.n = { first: G.noted('bub1'), ten: G.noted('bub10'), big: G.noted('bubbig') }; level.drift.on.drift.push(() => { this.runs = 0; this.popped = 0; });
    const q = PROBES.commons[0], geo = new THREE.IcosahedronGeometry(1, 9), I = (this.geo = new THREE.InstancedBufferGeometry()); I.attributes = { ...geo.attributes }; I.index = geo.index; for (const [k, n] of [['aBall', 4], ['aWave', 4], ['aAxis', 3]]) I.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage)); I.instanceCount = 0;
    this.mesh = new THREE.Mesh(I, new THREE.ShaderMaterial({ uniforms: { ...LIGHT, ...RAIL, ...LOOK, uCube: q.cube, uCubeK: q.k, uProbe: { value: q.at }, uRoom: { value: q.room }, uTime: level.shared.uTime }, vertexShader: BALL, fragmentShader: SKIN, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.mesh.frustumCulled = false; this.mesh.userData.noWall = true; this.mesh.visible = false; this.mesh.renderOrder = 5; level.scene.add(this.mesh);
  }
  get air() { const D = this.level.drift; return D.phase === 'drift' && D.weight < 0.5; }
  /** Nobody begins with it while the story needs her */
  get free() { const L = this.level; return !L.asking && !L.parting && !L.farewell?.on; }
  #push(p) {
    const A = this.game.audio; p.swat(); this.press = 1; A.tick?.(0.9); const big = this.air && ++this.runs % 3 === 0, secs = big ? 3.4 : this.air ? 2.6 : 1.6; this.blows = secs + 0.5; this.slow = big; A.from(this.pos, () => A.hiss({ f0: big ? 420 : 620, f1: big ? 380 : 560, t: secs, g: 0.035, q: 1.6 }));
    if (big) { this.jobs.push({ t: 0.35, r: BIG, big: true }); return; } const n = this.air ? 7 : 4; for (let i = 0; i < n; i++) this.jobs.push({ t: 0.25 + (i * (secs - 0.4)) / n, r: this.air ? [0.05, 0.11, 0.035, 0.17, 0.07, 0.24, 0.045][i] * (0.85 + Math.random() * 0.35) : 0.022 + Math.random() * 0.022 });
  }
  /** One of them begins at the ring and grows there until it lets go */
  #blow(o) { if (this.list.length >= MOST - 1) { const k = this.list.find((b) => !b.big && !b.grows); if (k) this.#bursts(k); else return; } const a = Math.random() * 6.28; this.list.push({ pos: this.ring.clone(), v: new V(), r: 0.01, to: o.r, big: o.big, grows: o.big ? 3.0 : 0.16 + o.r * 1.6, t: 0, life: o.big ? 60 : 22 + Math.random() * 40, a2: 0, a3: 0, ph: Math.random() * 9, axis: new V(Math.sin(a), Math.random() - 0.5, Math.cos(a)).normalize(), q: Math.random() * 30 }); }
  #bursts(b, hers) {
    const A = this.game.audio, P = this.game.particles, k = this.list.indexOf(b); if (k < 0) return; this.list.splice(k, 1); const r = b.r, n = Math.round(5 + r * 34), g = -2.5 * this.level.drift.weight; for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, s = Math.sqrt(1 - y * y), a = i * 2.4; P.emit({ x: b.pos.x + Math.cos(a) * s * r, y: b.pos.y + y * r, z: b.pos.z + Math.sin(a) * s * r, vx: Math.cos(a) * s * 0.35, vy: y * 0.35, vz: Math.sin(a) * s * 0.35, g, drag: 2.6, life: 0.3 + Math.random() * 0.35, size: 0.012 + r * 0.03, r: 0.8, gr: 0.92, b: 1, a: 0.7 }); }
    if (deckAt(this.cat.pos.y + 0.3) === deckAt(b.pos.y)) A.from(b.pos, () => { A.tone({ f: 1500 - 1000 * Math.min(1, r / 0.5), f1: 500 - 300 * Math.min(1, r / 0.5), t: 0.05, g: 0.05 }); A.hiss({ f0: 3200, t: 0.03, g: 0.03, q: 0.7 }); }); if (this.in === b) this.in = null; if (!hers) return;
    const G = this.game; this.cat.happy = 1.5; if (!this.n.first) { this.n.first = true; G.note('bub1'); this.earn(2, 'Pop', b.pos.clone()); } if (!this.air) return; this.popped++; if (this.popped === 10 && !this.n.ten) { this.n.ten = true; G.note('bub10'); this.earn(4, 'Ten bubbles', b.pos.clone()); const C = this.level.crew, s = C.sofa; if (s && !C.grave) C.remark('sofa', 'One of your bubbles popped on my page.'); } else if (this.popped > 1) G.hud.pop(0, `${this.popped}`, b.pos);
  }
  target(p) {
    const D = this.level.drift, fly = p.host === D.paddler; if (p.host && !fly) return null; let best = null, m = fly ? 1.5 : 1.1; if (!this.in) for (const b of this.list) { if (b.grows > 0) continue; const d = (fly ? D.paddler.c : v.copy(p.pos).setY(p.pos.y + 0.35)).distanceTo(b.pos) - b.r - (b.big ? 0.5 : 0); if (d < m && (fly || Math.abs(b.pos.y - p.pos.y - 0.4) < 0.6)) { m = d; best = b; } }
    const near = this.free && !this.in && !(this.blows > 0.5) && Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z) < 1.5 && Math.abs(this.pos.y - p.pos.y - (fly ? 0.3 : 0.2)) < (fly ? 0.9 : 0.6); // next to the machine the button comes first, except when the big one hangs there
    if (near && !best?.big) return { pos: this.pos, label: 'Push the button of the bubble machine', range: 1.6, weight: -0.7, act: () => this.#push(p) };
    if (best && fly) return { pos: best.pos, label: best.big ? 'Slip into the big bubble' : 'Pop the bubble', range: 1.5 + best.r + 0.6, weight: best.big ? -1.5 : 0.05, act: () => { best.asked = best.big; D.paddler.goal = { at: best.pos, t: 4, near: 0, on: () => this.list.includes(best) && !this.in }; } };
    return best && !fly ? { pos: best.pos, label: 'Pop the bubble', range: 1.2, weight: 0, act: () => { p.swat(); this.#bursts(best, true); } } : null;
  }
  update(dt) {
    const L = this.level, D = L.drift, G = this.game; this.press = damp(this.press, 0, 7, dt); this.knob.position.z = 0.099 - this.press * 0.007; this.blows = Math.max(0, (this.blows || 0) - dt); this.turn = damp(this.turn, this.blows > 0.3 ? (this.slow ? 6 : 26) : 0, 4, dt); this.fan.rotation.z += this.turn * dt; if (G.state !== 'play') return;
    for (const j of this.jobs) if ((j.t -= dt) <= 0) this.#blow(j); if (this.jobs.length) this.jobs = this.jobs.filter((j) => j.t > 0); this.film.visible = !this.list.some((b) => b.grows > 0); const N = this.list; if (!N.length) { if (this.mesh.visible) { this.mesh.visible = false; this.geo.instanceCount = 0; } return; }
    const p = this.cat, pd = D.paddler, fly = p.host === pd, ph = L.physics, t = L.time, g = D.weight, here = deckAt(p.pos.y + 0.3) === deckAt(this.pos.y); if (!here && deckAt(G.camera.position.y) !== deckAt(this.pos.y) && g > 0.9) { N.length = 0; this.in = null; this.jobs.length = 0; return; } if (fly) pd.mouth(w); else if (here) p.front(w, 0.34).setY(p.pos.y + 0.42);
    for (const b of [...N]) {
      b.t += dt; b.ph += dt * (b.big ? 1.1 : 1.6); if (b.grows > 0) { b.grows -= dt; b.r += (b.to - b.r) * (1 - Math.exp((-dt * 3.2) / Math.max(0.12, b.grows + 0.1))); const up = b.big ? 0.94 : this.air ? 0.78 : 0.45; u.copy(this.out).multiplyScalar(Math.sqrt(1 - up * up)).setY(up); b.pos.copy(this.ring).addScaledVector(u, b.r * 0.98); if (b.grows <= 0) { b.r = b.to; b.a2 = 0.10; b.a3 = 0.05; const s = b.big ? 0.16 : this.air ? 0.3 + Math.random() * 0.45 : 0.5; b.v.copy(u).multiplyScalar(s); b.v.x += (Math.random() - 0.5) * 0.5 * (b.big ? 0.2 : 1); b.v.z += (Math.random() - 0.5) * 0.5 * (b.big ? 0.2 : 1); b.v.y += b.big ? 0.05 : Math.random() * 0.2; } continue; }
      if (b.t > b.life) { this.#bursts(b); continue; } const s = b.q + t * 0.3; b.v.multiplyScalar(Math.exp(-(0.35 + g * 1.2) * dt)); b.v.x += Math.sin(s * 1.3 + b.pos.z) * 0.035 * dt; b.v.z += Math.cos(s * 1.1 + b.pos.x) * 0.035 * dt; b.v.y += (Math.sin(s + b.q) * 0.02 - g * 0.12 * (1 + b.r * 7)) * dt; b.a2 = damp(b.a2, 0.012 * Math.sin(b.ph * 2), 1.1, dt); b.a3 = damp(b.a3, 0.02, 0.9, dt);
      b.pos.addScaledVector(b.v, dt); let deep = 0, down = false; ph.touch(b.pos.x, b.pos.y, b.pos.z, b.r, (x, y, z, d) => { const k = b.r - d; if (k > deep) { deep = k; u.set(x, y, z); down = y > 0.7; } }); if (!where(b.pos.x, b.pos.y, b.pos.z)) { this.#bursts(b); continue; }
      if (deep > 0) { if (g > 0.5 && down) { this.#bursts(b); continue; } b.pos.addScaledVector(u, Math.min(deep, 0.05)); const k = b.v.dot(u); if (k < 0) b.v.addScaledVector(u, -k * 1.7); if (k < -0.12) { b.a2 += 0.06; if (!b.big && Math.random() < 0.12) { this.#bursts(b); continue; } } }
      if (b.big && g > 0.3) { this.#bursts(b); continue; } if (this.#meets(b)) { this.#bursts(b); continue; } if (!here || this.in === b) continue;
      /* her nose, and the rest of her */ const nose = w.distanceTo(b.pos), body = (fly ? v.copy(pd.c) : v.copy(p.pos).setY(p.pos.y + 0.3)).distanceTo(b.pos); if (b.big && fly) { if (nose < b.r + 0.02 || body < b.r + 0.26) { if (b.asked || pd.v.length() < 0.8) this.#enters(b, pd); else this.#bursts(b, true); } } else if (nose < b.r + 0.045 || body < b.r + 0.21) this.#bursts(b, true);
    }
    if (g < 0.5) this.#pairs(dt); if (this.in) this.#carries(dt, p, pd, fly); this.#draw();
  }
  /** Somebody of the crew, or one of her buddies, in its way? */
  #meets(b) { const L = this.level; for (const s of L.crew.list) { if (s.away || s.deck !== 'commons') continue; const f = s.f, y = b.pos.y - f.pos.y - (f.rise || 0); if (y < (f.sit != null ? f.sit + 0.85 : 1.75) + b.r * 0.6 && y > -b.r && Math.hypot(f.pos.x - b.pos.x, f.pos.z - b.pos.z) < b.r * 0.9 + 0.17) { if (!b.big) return true; v.set(b.pos.x - f.pos.x, 0, b.pos.z - f.pos.z).normalize(); b.v.addScaledVector(v, 0.02); b.pos.addScaledVector(v, 0.004); return false; } } for (const o of this.game.buddies.pack) if (o.group?.visible && v.copy(o.pos).setY(o.pos.y + 0.24).distanceTo(b.pos) < b.r + (b.big ? -0.1 : 0.16)) return !b.big; return false; }
  /** Two that touch sometimes become one. The others push each other away */
  #pairs(dt) {
    const N = this.list; for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = N[i], b = N[j]; if (a.grows > 0 || b.grows > 0) continue; u.copy(b.pos).sub(a.pos); const l = u.length(), D = a.r + b.r; if (l > D || l < 1e-4) continue; u.divideScalar(l); if (!a.big && !b.big && D < 0.34 && Math.random() < dt * 1.5) { const A = a.r ** 3, B = b.r ** 3, r = Math.cbrt(A + B); a.pos.multiplyScalar(A).addScaledVector(b.pos, B).divideScalar(A + B); a.v.multiplyScalar(A).addScaledVector(b.v, B).divideScalar(A + B); a.axis.copy(u); a.r = r; a.a2 = 0.22; a.life = Math.max(a.life, a.t + 15); N.splice(j, 1); j--; continue; }
      const k = (D - l) * 0.5; a.pos.addScaledVector(u, -k * 0.3); b.pos.addScaledVector(u, k * 0.3); a.v.addScaledVector(u, -k * 2 * dt * 8); b.v.addScaledVector(u, k * 2 * dt * 8); }
  }
  /** Slowly, or asked for: the skin closes behind her */
  #enters(b, pd) { this.in = b; b.in = 0; b.a2 = 0.14; b.axis.copy(pd.v).add(v.set(0, 0.01, 0)).normalize(); b.v.addScaledVector(pd.v, 0.25); pd.goal = null; const A = this.game.audio; A.from(b.pos, () => { A.tone({ f: 260, f1: 430, t: 0.22, g: 0.05, wet: 1 }); A.hiss({ f0: 900, f1: 1400, t: 0.16, g: 0.02, q: 1.4 }); }); }
  #carries(dt, p, pd, fly) {
    const b = this.in, G = this.game; if (!fly || this.level.drift.phase !== 'drift' || G.input.hit('jump')) { this.#bursts(b, false); return; } b.in += dt; if (b.in > 2.2 && !this.n.big) { this.n.big = true; G.note('bubbig'); this.earn(4, 'Inside the big one', b.pos.clone()); }
    /* it goes where she paddles, only slower, and she hangs in the middle of it */ const k = smooth(0, 1.2, b.in); u.copy(pd.v).sub(b.v); b.v.addScaledVector(u, 1 - Math.exp(-0.9 * dt)); if (b.v.length() > 0.6) b.v.setLength(0.6); if (b.in < 6) b.v.y += (deckAt(b.pos.y).y + 1.45 - b.pos.y) * 0.10 * dt; u.copy(b.pos).sub(pd.c).multiplyScalar(2.6 * k); u.y += 0.0; pd.v.lerp(u.add(b.v), 1 - Math.exp(-5 * k * dt)); p.happy = 1; if (b.in > RIDE - 1.6) b.a3 = damp(b.a3, 0.09, 2, dt); if (b.in > RIDE) { b.life = 0; this.#bursts(b, false); }
  }
  #draw() { const A = this.geo.attributes, N = this.list; N.forEach((b, i) => { A.aBall.setXYZW(i, b.pos.x, b.pos.y, b.pos.z, b.r); A.aWave.setXYZW(i, b.a2 * Math.cos(b.ph * (b.big ? 1.5 : 3)), b.a3, b.ph, b.q); A.aAxis.setXYZ(i, b.axis.x, b.axis.y, b.axis.z); }); this.geo.instanceCount = N.length; this.mesh.visible = N.length > 0; A.aBall.needsUpdate = A.aWave.needsUpdate = A.aAxis.needsUpdate = true; }
  markers() { return [this.level.lead(this.pos, 'The bubble machine on the low table')]; }
}
