import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { HOLD, LAMP } from './tern.js';

// The tractor beam and the two arms. There is only one button for both: what is far away is pulled closer, what is near is taken hold of or batted, and what is held is let go again.

const V = THREE.Vector3, a = new V(), b = new V(), d = new V(), f = new V(), UP = new V(0, 1, 0), NEAR = 4.9, REACH = 14, LONG = 70;
const VS = /* glsl */`varying vec2 vU; varying vec3 vN, vP; void main(){ vU = uv; vN = normalize(mat3(modelMatrix)*normal); vP = (modelMatrix*vec4(position, 1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`;
const FS = /* glsl */`varying vec2 vU; varying vec3 vN, vP; uniform float uT, uOn, uLong; float h(float x){ return fract(sin(x*91.7)*4373.1); }
void main(){ float e = abs(dot(normalize(cameraPosition - vP), normalize(vN))), soft = e*e, s = vU.y*uLong, r = 0.; for (int i = 0; i < 3; i++) { float k = s*(.55 + float(i)*.4) + uT*(2.2 + float(i)), c = floor(k); r += smoothstep(.30, .0, abs(fract(k) - .5))*h(c + float(i)*17.)*.5; }
  float v = soft*(.16 + .55*r)*smoothstep(0., .03, vU.y)*(1. - .35*vU.y); gl_FragColor = vec4(vec3(.62, .86, 1.)*v*uOn, 1.); }`;

export class Beam {
  constructor(level) {
    this.level = level; this.has = null; this.sees = null; this.on = 0; const g = new THREE.CylinderGeometry(1, 0.32, 1, 40, 1, true); g.translate(0, 0.5, 0); this.u = { uT: { value: 0 }, uOn: { value: 0 }, uLong: { value: 1 } }; this.ray = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.ray.userData.noWall = true; this.ray.frustumCulled = false; this.ray.visible = false; level.scene.add(this.ray); this.light = new THREE.PointLight(0xbfe4ff, 0, 9, 1.6); level.scene.add(this.light);
  }
  /** What a click would do right now */
  get label() { if (this.level.flight.held) return null; const k = this.has; if (k) return k.pulled ? 'Let go' : k.end || 'Let go of it'; const s = this.sees; if (s?.spot) return s.spot.label(); return s ? s.k.verb?.() || (s.near ? (s.k.how === 'bat' ? `Bat ${s.k.name}` : `Take ${s.k.name}`) : `Pull ${s.k.name} closer`) : null; }
  get at() { return this.has?.pos || this.sees?.spot?.pos || this.sees?.k.pos; }
  click(p) {
    const T = this.level.tern, F = this.level.flight, A = this.level.game.audio, k = this.has; if (k) { if (!k.pulled && k.stow) { k.stow(k); return; } this.let(); return; } const s = this.sees; if (s?.spot) { this.sees = null; this.wait = 0.4; s.spot.act(); return; } p.swat();
    if (!s) { const side = (this.side = -(this.side || 1)); T.swat(side, T.world(HOLD, a)); return; } if (s.near && s.k.how === 'bat') { const l = T.local(s.k.pos, a), side = l.x > 0 ? 1 : -1; if (T.swat(side, s.k.pos)) this.blow = { k: s.k, t: 0.24, side }; return; }
    this.has = s.k; s.k.pulled = true; this.t = 0; A.tone({ f: 180, f1: 420, t: 0.5, g: 0.06, wet: 0.6 }); F.level.taken?.(s.k);
  }
  let(quiet) { const k = this.has; if (!k) return; this.has = null; k.held = k.pulled = false; k.dropped?.(k); f.set(0, 0, 1).applyQuaternion(this.level.tern.group.quaternion); k.vel.copy(this.level.flight.vel).addScaledVector(f, 0.5); k.left?.(k); if (!quiet) this.level.game.audio.tone({ f: 420, f1: 180, t: 0.3, g: 0.05, wet: 0.5 }); this.wait = 0.5; }
  /** It is somewhere else now: in the net */
  give() { const k = this.has; if (k) { this.has = null; k.held = k.pulled = false; this.wait = 1.2; } }
  /** What is in the middle of the picture, or nearly */
  #look() {
    const c = this.level.game.camera, L = this.level; f.set(0, 0, -1).applyQuaternion(c.quaternion); let best = null, s = 0; for (const k of L.adrift.list) { if (k.gone || k.fixed?.()) continue; const m = d.copy(k.pos).sub(L.flight.pos).length(), near = m - k.r < NEAR; if (m - k.r > (k.long || LONG)) continue; d.copy(k.pos).sub(c.position); const l = d.length(), u = d.dot(f) / l, wide = Math.atan(k.r / l) + (near ? 0.32 : Math.max(0.11, 1.5 / m)) /* the closer, the less exactly she has to aim */, o = Math.acos(clamp(u, -1, 1)) / wide; if (o > 1) continue; const p = 1.4 - o - m * 0.004 + (this.sees?.k === k ? 0.15 : 0); if (p > s) { s = p; best = { k, near, m }; } }
    let last = null; for (const o of L.spots) { if (!o.on()) continue; if (o.yields && !last) { last = o; continue; } d.copy(o.pos).sub(L.flight.pos); if (d.length() - o.r > o.near) continue; d.copy(o.pos).sub(c.position); const l = d.length(), q = Math.acos(clamp(d.dot(f) / l, -1, 1)) / (Math.atan(o.r / l) + 0.22); if (q > 1) continue; const p = (1.5 - q + (this.sees?.spot === o ? 0.15 : 0)) * (o.faint ? 0.6 : 1); /* what is far away never stands in front of what is near */ if (p > s) { s = p; best = { spot: o }; } }
    /* going outside is possible nearly everywhere, so whatever is within reach comes first */ if (last && (!best || (best.k && best.m > REACH))) { d.copy(last.pos).sub(c.position); const l = d.length(), q = Math.acos(clamp(d.dot(f) / l, -1, 1)) / (Math.atan(last.r / l) + 0.22); if (q <= 1 && 1.5 - q > s) best = { spot: last }; } return best;
  }
  update(dt) {
    const L = this.level, T = L.tern, k = this.has; this.wait = (this.wait || 0) - dt; this.sees = k || this.wait > 0 || L.flight.held ? null : this.#look(); this.u.uT.value += dt; if (this.blow && (this.blow.t -= dt) <= 0) { const { k: o, side } = this.blow; this.blow = null; if (!o.gone && T.local(o.pos, a).length() - o.r < 6.5) { f.set(-side * 0.28, 0.06, 1).applyQuaternion(T.group.quaternion).multiplyScalar(6.5); L.adrift.hit(o, b.set(side * o.r * 0.6, 0, -o.r * 0.4).applyQuaternion(T.group.quaternion).add(o.pos), f); L.batted?.(o); } }
    let on = 0; if (k) {
      if (k.gone) { this.has = null; return; } this.t += dt; const z = Math.max(HOLD.z, 3.15 + k.r); T.world(a.set(HOLD.x, HOLD.y, z), b); d.copy(b).sub(k.pos); const m = d.length();
      if (k.pulled) { on = 1; const want = k.pull ? k.pull(k, m, dt) : clamp(m * 0.9, 0.8, 14); d.divideScalar(m || 1).multiplyScalar(want).add(L.flight.vel); k.vel.lerp(d, 1 - Math.exp(-(2.2 / Math.sqrt(k.heavy)) * dt)); k.spin.multiplyScalar(Math.exp(-0.9 * dt)); if (m < 1.5) T.reach(k.pos, k.r, 0.55); if (m < 0.28 && !k.pull) { k.pulled = false; k.held = true; k.turn = T.group.quaternion.clone().invert().multiply(k.mesh.quaternion); L.game.audio.tick(1); L.game.audio.thud(); k.got?.(k); } if (m > (k.long || LONG) + 20) this.let(); }
      else { k.pos.lerp(b, 1 - Math.exp(-16 * dt)); k.vel.copy(L.flight.vel); k.mesh.quaternion.copy(T.group.quaternion).multiply(k.turn); k.spin.set(0, 0, 0); T.reach(k.pos, k.r, 0.12); } }
    this.on = damp(this.on, on, on ? 9 : 14, dt); this.ray.visible = this.on > 0.01; if (k) this.end = k; if (this.ray.visible && this.end && !this.end.gone) { T.world(LAMP, a); d.copy(this.end.pos).sub(a); const l = d.length(); this.ray.position.copy(a); this.ray.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); const w = this.end.r * 1.15; this.ray.scale.set(w, l, w); this.u.uOn.value = this.on; this.u.uLong.value = l; this.light.position.copy(this.end.pos).addScaledVector(d, -this.end.r - 0.7); this.light.intensity = 4 * this.on; } else this.light.intensity = 0;
  }
}
