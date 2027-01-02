import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU } from '../../../core/util.js';
import { Beast } from './beasts.js';
import { Glow } from './deeplife.js';
import { edge } from './ground.js';
import { FISH, floorAt, SWARM, WRECK } from './deep.js';
import { GLSL, U } from './water.js';

// The fish without a light. An anglerfish does not make the light of its lamp itself: it comes from tiny bacteria that live in there, and it picks them up from the water. This one has none.
// Some distance away a cloud of them drifts about and glows. It likes the orb and goes along with it, as long as nobody is in a hurry. When the lamp burns again the fish goes home, and looks back to see whether she is coming. It lives under the wreck (tern3.js).
// Notes: al0 she has met it, al its lamp is lit, al2 she has seen where it lives.

const V3 = THREE.Vector3, a = new V3(), b = new V3(), BLUE = [0.16, 0.80, 1.0], SIZE = 1.15, KEEPS = 7.5;
const spot = ([x, o], h) => { const z = edge(x) - o; return new V3(x, floorAt(x, z) + h, z); };

class Swarm {
  constructor(scene, Q) {
    const n = Q ? 420 : 200, R = rng(12), A = new Float32Array(n * 4), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) A.set([R(), R(), R(), R()], i * 4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.BufferAttribute(A, 4)); this.p = new V3(); this.v = new V3(); this.to = new V3();
    this.u = { uC: { value: this.p }, uTo: { value: this.to }, uGo: { value: this.v }, uWide: { value: 1.6 }, uGive: { value: 0 }, uLum: { value: 1 }, uH: { value: 900 } }; this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, ...this.u }, vertexShader: `attribute vec4 aR; uniform vec3 uC, uTo, uGo; uniform float uWide, uGive, uH; varying float vA; varying vec3 vUW; ${GLSL}
      void main(){ float t = uwT*(.35 + .5*aR.w), w = aR.x*6.2832 + t, c = aR.y*2. - 1., s = sqrt(1. - c*c), r = uWide*(.25 + .75*pow(aR.z, .6)); vec3 q = vec3(cos(w)*s, c*.75, sin(w)*s)*r + .16*sin(vec3(aR.w*40., aR.x*50., aR.y*60.) + uwT*vec3(.9, 1.1, .8)); vec3 p = uC + q - uGo*(.10 + .45*aR.z); float k = smoothstep(aR.w*.62, aR.w*.62 + .38, uGive); p = mix(p, uTo + q*.02, k) + vec3(0., sin(k*3.14)*.35*(aR.x - .3), 0.); vUW = p; vec4 m = viewMatrix*vec4(p, 1.); float l = -m.z; gl_Position = projectionMatrix*m; gl_PointSize = clamp((.014 + .020*aR.z*aR.w)*uH/max(l, .3), 2., 26.); vA = (.35 + .65*pow(.5 + .5*sin(uwT*(1. + aR.x*1.5) + aR.w*40.), 3.))*(1. - .75*k); }`,
      fragmentShader: `varying float vA; varying vec3 vUW; uniform float uLum; ${GLSL} void main(){ float d = length(gl_PointCoord*2. - 1.); if (d > 1.) discard; vec3 c = vec3(.12,.72,1.)*pow(1. - d, 2.)*1.3 + vec3(.6,1.,1.)*smoothstep(.34, .0, d); gl_FragColor = vec4(c*vA*uLum*exp(-vec3(.108,.040,.0265)*length(vUW - cameraPosition)*.9), 1.); }` })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); this.glow = new Glow(scene, [0.030, 0.19, 0.28], 3.2, 0.5, 0);
  }
}

export class Lure {
  constructor(deep, T, Q) {
    this.deep = deep; this.dive = deep.dive; this.game = deep.game; this.fish = new Beast(deep.group, T.angler, 'fish', { size: SIZE, range: 6, long: 0.85, cast: false }); this.lamp = new V3(); this.glow = new Glow(deep.group, BLUE, 1.1, 0.045); this.swarm = new Swarm(deep.group, Q); this.t = 0; this.lit = 0; this.arrive();
  }
  get open() { const G = this.game; return G.noted('al0') && !G.noted('al2'); }
  /** What the corner says */
  next() { return this.game.noted('al') ? 'Follow the fish' : this.held ? 'Lead the glow to the fish. It can\u2019t keep up when she\u2019s in a hurry' : 'Find something down here that glows, and bring it to the fish with the orb'; }
  get mark() { return this.held ? { pos: this.fish.p, label: 'The fish without a light' } : null; }
  /** Where everything is when she comes down */
  arrive() {
    const G = this.game, S = this.swarm, f = this.fish; this.held = false; this.give = -1; this.thanks = 0; this.start = spot(FISH, 0.62); this.home = spot(WRECK, 0.8); this.home.x += 3.4; this.home.z += 2.4; this.home.y = floorAt(this.home.x, this.home.z) + 0.75; this.lit = G.noted('al') ? 1 : 0; this.state = !G.noted('al') ? 'dark' : G.noted('al2') ? 'home' : 'lead'; f.p.copy(this.state === 'home' ? this.home : this.start); f.yaw = 0.5; f.pitch = f.roll = f.speed = 0; S.p.copy(spot(SWARM, 2.6)); S.rest = S.p.clone(); S.v.set(0, 0, 0); S.m.visible = this.state === 'dark'; S.u.uGive.value = 0; S.u.uWide.value = 1.5;
  }
  away() { this.held = false; }
  /** She is up in the light again: what followed her does not go there */
  idle() { if (this.held && this.give < 0) this.#lose(false); }
  #lose(say) { const S = this.swarm; this.held = false; this.cool = 2.5; S.rest.copy(S.p); const g = floorAt(S.p.x, S.p.z) + 2; if (S.rest.y > -50 || S.rest.z > edge(S.rest.x) - 5) S.rest.copy(spot(SWARM, 2.6)); else S.rest.y = Math.max(S.rest.y, g); if (say) this.game.hud.hint(this.deep.lit ? 'The glow has fallen behind' : 'The glow can\u2019t find her without the orb', 3.5); }

  update(dt, F, cam) {
    const G = this.game, c = F.c, f = this.fish, S = this.swarm, l = f.p.distanceTo(c), D = this.dive; this.t += dt; S.u.uH.value = innerHeight * G.renderer.getPixelRatio() * 0.95; this.cool = Math.max(0, (this.cool || 0) - dt);
    if (this.state === 'dark') this.#dark(dt, F, l); else if (this.state === 'lead') this.#lead(dt, F, l); else this.#stay(dt, F, l);
    f.beat = 2.4 + f.speed * 5; f.B.value.y = damp(f.B.value.y, 0.25 + Math.min(0.8, f.speed * 0.6), 3, dt); f.draw(dt, cam); f.group.updateMatrixWorld(); this.lamp.set(0, 0.300, 0.385).applyMatrix4(f.group.matrixWorld); this.glow.p.copy(this.lamp); this.glow.a = this.lit * (1.05 + 0.15 * Math.sin(this.t * 1.9) + 0.06 * Math.sin(this.t * 5.3));
  }
  /** It sits there in the dark and waits */
  #dark(dt, F, l) {
    const G = this.game, c = F.c, f = this.fish, S = this.swarm, D = this.dive; f.p.y = damp(f.p.y, this.start.y + 0.06 * Math.sin(this.t * 0.8), 2, dt); f.speed = 0; if (l < 7) f.yaw = dampAngle(f.yaw, Math.atan2(c.x - f.p.x, c.z - f.p.z), 1.2, dt); f.pitch = damp(f.pitch, l < 7 ? clamp(-Math.atan2(c.y - f.p.y, 3), -0.3, 0.3) : 0.05, 1.5, dt); if (l < 2) { a.copy(f.p).sub(c).setY(0).normalize(); f.p.addScaledVector(a, (2 - l) * dt * 2); this.start.x = f.p.x; this.start.z = f.p.z; }
    if (!G.noted('al0') && (this.stir = (this.stir ?? 1) - dt) < 0) { this.stir = 2.2 + Math.random() * 1.6; for (let i = 0; i < 14; i++) { const r = () => Math.random() - 0.5; G.particles.emit({ x: f.p.x + r() * 1.3, y: f.p.y + r() * 0.8, z: f.p.z + r() * 1.3, vx: r() * 0.3, vy: 0.05 + r() * 0.2, vz: r() * 0.3, drag: 1, life: 0.8 + Math.random() * 1.2, size: 0.03 + Math.random() * 0.03, r: 0.12, gr: 0.75, b: 1.0, a: 1 }); } if (l < 24) G.audio.from(f.p, () => G.audio.tone({ f: 130, f1: 95, t: 0.35, g: 0.03 * smooth(24, 4, l), wet: 1, a: 0.04 })); }
    if (!G.noted('al0') && l < 5) { G.note('al0'); G.hud.hint('The lamp on its head has gone out', 4); G.audio.tone({ f: 240, f1: 180, t: 0.5, g: 0.03, wet: 1, a: 0.05 }); D.level.log?.began?.('dq_lure'); }
    const d = S.p.distanceTo(c), o = this.deep.pos; if (this.give < 0) {
      if (!this.held && d < 3.4 && this.deep.lit && !this.cool) { this.held = true; if (!this.told) { this.told = true; G.hud.hint('The glow likes the orb. It comes along, but slowly', 4.5); } G.audio.trill(); }
      if (this.held) { a.copy(o).sub(S.p); const q = a.length(), v = Math.min(3.5, q * 2.2); S.v.lerp(a.multiplyScalar(v / Math.max(q, 0.01)), 1 - Math.exp(-2.4 * dt)); S.p.addScaledVector(S.v, dt); S.u.uWide.value = damp(S.u.uWide.value, 0.85, 1.2, dt); if (q > KEEPS || !this.deep.lit || c.y > -46) this.#lose(true); else if (S.p.distanceTo(f.p) < 3.4 && G.noted('al0')) { this.give = 0; this.held = false; G.audio.sparkle?.(); } }
      else { a.copy(S.rest); a.x += Math.sin(this.t * 0.21) * 1.2; a.z += Math.cos(this.t * 0.17) * 1.2; a.y += 0.4 * Math.sin(this.t * 0.4); S.v.lerp(a.sub(S.p).multiplyScalar(0.5).clampLength(0, 0.8), 1 - Math.exp(-1.5 * dt)); S.p.addScaledVector(S.v, dt); S.u.uWide.value = damp(S.u.uWide.value, 1.5, 0.8, dt); }
      S.glow.p.copy(S.p); S.glow.a = 0.75 + 0.2 * Math.sin(this.t * 1.3); return;
    }
    // All of them stream into its lamp
    this.give += dt / 3.2; S.to.copy(this.lamp); S.u.uGive.value = smooth(0, 1, this.give) ; this.lit = smooth(0.35, 1, this.give); S.glow.p.lerpVectors(S.p, this.lamp, smooth(0.1, 0.8, this.give)); S.glow.a = 0.9 * (1 - smooth(0.5, 1, this.give)); if ((this.ding = (this.ding || 0) - dt) < 0 && this.give < 0.9) { this.ding = 0.16; G.audio.tone({ f: 660 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.floor(this.give * 8)] / 12), t: 0.5, g: 0.022, wet: 1, a: 0.01 }); }
    if (this.give >= 1) { S.m.visible = false; S.glow.a = 0; this.state = 'lead'; this.happy = 3.2; this.lit = 1; G.note('al'); G.player.happy = 3; F.jolt = 1; G.audio.trill(); G.particles.hearts(a.copy(f.p).setY(f.p.y + 0.5), 5); G.fulfill('dlure', 14, 'Its lamp is lit again', f.p); D.level.log?.moved('dq_lure'); }
  }
  /** Home, never further ahead than she can see its light */
  #lead(dt, F, l) {
    const c = F.c, f = this.fish; if (this.happy > 0) { this.happy -= dt; const w = (this.ang = (this.ang ?? Math.atan2(f.p.x - c.x, f.p.z - c.z)) + dt * 1.1); a.set(c.x + Math.sin(w + 0.5) * 2.1, Math.max(c.y + 0.2, floorAt(c.x, c.z) + 1), c.z + Math.cos(w + 0.5) * 2.1); f.swim(dt, a, 2, 2.4); f.pitch = clamp(f.pitch, -0.4, 0.4); return; }
    const d = Math.hypot(this.home.x - f.p.x, this.home.z - f.p.z), wait = l > 7.5; if (wait && l > 4) { this.speedless(dt, c); } else { a.copy(this.home).sub(f.p); const r = Math.max(0.01, a.length()); a.multiplyScalar(Math.min(5, r) / r).add(f.p); a.y = Math.max(floorAt(a.x, a.z), floorAt(f.p.x, f.p.z)) + (d > 4 ? 1.7 : 0.9); f.swim(dt, a, d > 1.5 ? 1.9 + clamp(3.5 - l) * 0.3 : 0.6, 1.6); f.pitch = clamp(f.pitch, -0.45, 0.45); const g = floorAt(f.p.x, f.p.z) + 0.5; if (f.p.y < g) f.p.y = g; }
    if (d < 1.2 && l < 9) { const G = this.game; this.state = 'home'; G.note('al2'); G.particles.hearts(a.copy(f.p).setY(f.p.y + 0.5), 4); G.fulfill('dlure', 6, 'It lives under there', f.p); this.dive.level.log?.ended('dq_lure'); }
  }
  speedless(dt, c) { const f = this.fish; f.speed = damp(f.speed, 0, 2, dt); f.go(dt); f.yaw = dampAngle(f.yaw, Math.atan2(c.x - f.p.x, c.z - f.p.z), 1.6, dt); f.pitch = damp(f.pitch, 0, 2, dt); f.roll = damp(f.roll, 0, 2, dt); f.p.y += Math.sin(this.t * 1.1) * 0.05 * dt; }
  #stay(dt, F, l) { const f = this.fish, h = a.copy(this.home); h.x += Math.sin(this.t * 0.17) * 0.9; h.z += Math.cos(this.t * 0.13) * 0.7; h.y += 0.12 * Math.sin(this.t * 0.5); if (f.p.distanceTo(h) > 0.8 && l > 1.6) { f.swim(dt, h, 0.5, 1); f.pitch = clamp(f.pitch, -0.3, 0.3); } else this.speedless(dt, F.c); if (l < 1.5) { b.copy(f.p).sub(F.c).setY(0).normalize(); f.p.addScaledVector(b, (1.5 - l) * dt * 2); } }
}
