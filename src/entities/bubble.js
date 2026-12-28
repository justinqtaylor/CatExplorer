import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';

// A ball of air that holds together, with the cat in the middle of it. She paddles, and it goes where the camera looks. The same one in space (levels/space/walk.js) and under water (levels/beach/dive).

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, UP = new V3(0, 1, 0), a = new V3(), b = new V3(), f = new V3(), r = new V3(), n = new V3(), q = new Q4(), q2 = new Q4(), M = new THREE.Matrix4(), E = new THREE.Euler();
export const WIDE = 0.66, TIGHT = 0.4, HIGH = 0.3; // its radius in the open and squeezed, and how far her middle is above her paws

const WAYS = [0.2, -0.2, 0.4, -0.4, 0.65, -0.65, 0.9];
/** What one sees of it. `env`: GLSL `vec3 around(vec3 v)`, what there is to see that way, for the reflections; `head`: declarations for it. */
export function makeBubble({ env, head = '', uniforms = {}, rim = 1, sun = [0, 1, 0] }) {
  const U = { uT: { value: 0 }, uWob: { value: 0.4 }, uGo: { value: new V3() }, uOn: { value: 1 }, ...uniforms }, mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: `uniform float uT, uWob; uniform vec3 uGo; varying vec3 vN, vP; void main(){ vec3 p = position; float w = sin(p.x*3.1 + uT*2.3)*sin(p.y*2.7 - uT*1.9 + 1.)*sin(p.z*3.3 + uT*2.1 + 2.) + .5*sin(p.y*6. + uT*3.7)*sin(p.x*5. - uT*3.1); p *= 1. + w*.034*uWob; float g = length(uGo); if (g > .001) { vec3 d = uGo/g; float k = dot(p, d); p -= d*k*.10*g; p += (p - d*k)*.05*g; } vec4 m = modelMatrix*vec4(p, 1.); vP = m.xyz; vN = normalize(mat3(modelMatrix)*normal + w*.05*uWob); gl_Position = projectionMatrix*viewMatrix*m; }`,
    fragmentShader: `uniform float uT, uOn; varying vec3 vN, vP; ${head} ${env}
      vec3 film(float x){ return .5 + .5*cos(6.2831853*(x + vec3(0., .33, .67))); }
      void main(){ vec3 v = normalize(vP - cameraPosition), n = normalize(vN); if (!gl_FrontFacing) n = -n; float c = abs(dot(v, n)), e = 1. - c, F = .02 + .98*pow(e, 4.2); vec3 back = around(reflect(v, n)); float flow = n.y*1.2 + .22*sin(n.x*5. + uT*.7) + .18*sin(n.z*7. - uT*.5 + n.y*4.) + e*1.6;
        vec3 col = back*(F*${rim.toFixed(2)} + .015) + film(flow)*(.05 + .30*e*e)*pow(e, 1.3)*(dot(back, vec3(.33)) + .10)*.9; vec3 h = reflect(v, n); float s = max(dot(h, normalize(vec3(${sun.map((k) => k.toFixed(4)).join()}))), 0.); col += vec3(1., .98, .92)*(pow(s, 420.)*3.2 + pow(s, 40.)*.10); float al = clamp(F*.62 + pow(e, 2.2)*.13 + .012, 0., .92); if (!gl_FrontFacing) { col *= .55; al *= .55; }
        gl_FragColor = vec4(col*uOn, al*uOn); }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), mat); mesh.renderOrder = 8; mesh.frustumCulled = false; return { mesh, U };
}

/**
 * Moves her about in it. `far(x, y, z)`: how far it is to the nearest solid thing. `o.pace`: meters a second, slow and with Shift. `o.hold(c, v, dt)`: what keeps her in the area. `o.drag`: how fast it comes to rest.
 * c is the middle of the bubble, v how fast it goes.
 */
export class Floater {
  constructor(game, bubble, far, o) { Object.assign(this, { game, bubble, far, pace: [3.2, 5.6], drag: 1.1, grip: 2.3 }, o); this.c = new V3(); this.v = new V3(); this.Q = new Q4(); this.aim = new Q4(); this.size = WIDE; this.legs = 0; this.t = 0; this.still = 0; this.want = 0; this.focus = new V3(); this.back = 3.6; this.speed = 0; }
  put(c, yaw, pitch = 0.1) { this.c.copy(c); this.v.set(0, 0, 0); this.aim.setFromAxisAngle(UP, yaw); this.Q.copy(this.aim); const R = this.game.rig; R.yaw = yaw + Math.PI; R.pitch = pitch; this.focus.copy(c); this.dist = this.back; this.size = WIDE; this.t = 0; }
  /** Which way the camera looks. */
  static look(rig, out) { const c = Math.cos(rig.pitch); return out.set(-Math.sin(rig.yaw) * c, -Math.sin(rig.pitch), -Math.cos(rig.yaw) * c); }
  steer(dt, input) {
    const { c, v } = this, rig = this.game.rig, m = input.move; this.t += dt; Floater.look(rig, f); a.copy(f).multiplyScalar(m.y); a.x += Math.cos(rig.yaw) * m.x; a.z -= Math.sin(rig.yaw) * m.x; if (input.is('jump')) a.y += 1; if (input.is('stalk')) a.y -= 1; const w = Math.min(1, a.length()); if (w > 0.05) a.normalize(); this.want = w; const fast = input.is('sprint') && w > 0.05, top = this.pace[fast ? 1 : 0] * w; this.fast = fast;
    if (w > 0.05) { b.copy(a).multiplyScalar(top).sub(v); v.addScaledVector(b, 1 - Math.exp(-this.grip * dt)); } else v.multiplyScalar(Math.exp(-this.drag * dt)); this.hold?.(c, v, dt);
    // In small steps, so that nothing is missed. Where it is tight the bubble gets smaller
    let room = 9; const s = Math.max(1, Math.ceil((v.length() * dt) / 0.12)), h = dt / s; for (let i = 0; i < s; i++) {
      c.addScaledVector(v, h); for (let j = 0; j < 3; j++) { const d = this.far(c.x, c.y, c.z); room = Math.min(room, d); const R = TIGHT + 0.03; if (d >= R) break; const e = 0.06; n.set(this.far(c.x + e, c.y, c.z) - this.far(c.x - e, c.y, c.z), this.far(c.x, c.y + e, c.z) - this.far(c.x, c.y - e, c.z), this.far(c.x, c.y, c.z + e) - this.far(c.x, c.y, c.z - e)); if (n.lengthSq() < 1e-8) n.set(0, 1, 0); n.normalize(); c.addScaledVector(n, Math.min(R - d, 0.25)); const k = v.dot(n); if (k < 0) { v.addScaledVector(n, -k * 1.15); if (k < -1.2) this.bump?.(-k); } }
      // It gives a little before it touches
      if (room < WIDE + 0.04) { const d = this.far(c.x, c.y, c.z); if (d < WIDE + 0.04) { const e = 0.08; n.set(this.far(c.x + e, c.y, c.z) - this.far(c.x - e, c.y, c.z), this.far(c.x, c.y + e, c.z) - this.far(c.x, c.y - e, c.z), this.far(c.x, c.y, c.z + e) - this.far(c.x, c.y, c.z - e)); if (n.lengthSq() > 1e-8) v.addScaledVector(n.normalize(), (WIDE + 0.04 - d) * 17 * h); } }
    }
    // It is as big as there is room, and gets smaller a little before it has to
    const now = this.far(c.x, c.y, c.z), l = 0.14; room = Math.min(room, now, this.far(c.x + v.x * l, c.y + v.y * l, c.z + v.z * l)); this.size = clamp(damp(this.size, room, room < this.size ? 10 : 1.8, dt), TIGHT, clamp(now + 0.01, TIGHT, WIDE)); this.speed = v.length(); this.still = this.speed < 0.45 ? this.still + dt : 0; this.#turn(dt, w);
  }
  #turn(dt, w) {
    const { v, t } = this, s = v.length(); f.set(0, 0, 1).applyQuaternion(this.aim); if (s > 0.3) { b.copy(v).divideScalar(s); f.lerp(b, smooth(0.3, 1.4, s)); } f.y = clamp(f.y * (s > 0.3 ? 1 : 0.4), -0.8, 0.8); if (Math.hypot(f.x, f.z) < 0.15) { n.set(0, 0, 1).applyQuaternion(this.Q); f.x += n.x * 0.5; f.z += n.z * 0.5; } f.normalize(); a.crossVectors(UP, f).normalize(); r.crossVectors(f, a); M.makeBasis(a, r, f); q.setFromRotationMatrix(M); this.aim.slerp(q, 1 - Math.exp(-(w > 0.05 ? 3.6 : 1.4) * dt));
    const k = 1 - this.legs * 0.6; q.copy(this.aim).multiply(q2.setFromEuler(E.set((Math.sin(t * 0.53 + 0.8) * 0.10 + Math.sin(t * 0.31) * 0.06) * k, 0, (Math.sin(t * 0.41 + 2) * 0.08) * k))); this.Q.slerp(q, 1 - Math.exp(-6 * dt)); this.legs = damp(this.legs, w > 0.05 ? 1 : 0, w > 0.05 ? 5 : 1.8, dt);
  }
  /** The player object and her body follow. */
  dress(p) { p.pos.copy(this.c).y -= HIGH; p.vel.copy(this.v); p.speed = 0; p.hostSpeed = 0; this.small = this.size < (this.small ? 0.57 : 0.53); p.pose = this.pose || (this.small ? 'sit' : 'float'); // where it is tight she draws herself together
    p.model.paddle = this.legs * (this.fast ? 1.35 : 1); f.set(0, 0, 1).applyQuaternion(this.Q); if (Math.hypot(f.x, f.z) > 0.2) p.yaw = Math.atan2(f.x, f.z); }
  /** After the player has put her where she is: turns her round her middle. */
  settle(dt, p) { const o = p.model.group, k = smooth(WIDE - 0.06, TIGHT + 0.03, this.size); this.mid = damp(this.mid || 0, p.pose === 'sit' ? 0.03 : -0.01, 5, dt); o.quaternion.copy(this.Q); a.set(0, HIGH + 0.04, this.mid).applyQuaternion(this.Q); o.position.copy(this.c).sub(a); if (dt > 0) for (let i = 1; i < 9; i++) { const k = p.model.bones?.['tail' + i]; if (k) k.rotation.y += 0.4 + Math.max(0, WIDE - this.size) * 1.1; } // her tail stays in with her
    const { neck, head } = p.model.bones || {}; if (dt > 0 && neck && head && k > 0) { neck.rotation.x += k * 1.0; head.rotation.x -= k * 0.8; } // and where it is tight she ducks
    const B = this.bubble; B.mesh.position.copy(this.c); B.mesh.scale.setScalar(this.size); B.U.uT.value += dt; B.U.uWob.value = damp(B.U.uWob.value, 0.35 + Math.min(1, this.speed * 0.16) + (this.jolt || 0), 5, dt); this.jolt = damp(this.jolt || 0, 0, 2.2, dt); B.U.uGo.value.copy(this.v).multiplyScalar(0.16).clampLength(0, 1); }
  /** The camera: behind her, wherever there is room, and it may look up as well as down. */
  film(dt, input, set, { least = 0.3, most = [1.8, 7.5], roof = Infinity, look } = {}) {
    const rig = this.game.rig, cam = rig.cam, moved = Math.abs(input.lookX) + Math.abs(input.lookY) > 0; this.idle = moved ? 0 : (this.idle || 0) + dt; rig.yaw -= input.lookX * 0.0023 * set.sens; rig.pitch = clamp(rig.pitch + input.lookY * 0.0019 * set.sens * (set.invert ? -1 : 1), -1.3, 1.35); this.back = clamp(this.back + input.zoom * 0.35, ...most);
    // Steering with the keys alone: the view comes round by itself
    const side = this.idle > 0.8 && this.want > 0.05 ? -input.move.x * 0.85 : 0; this.swing = damp(this.swing || 0, look ? 0 : side, 3, dt); rig.yaw += this.swing * dt; if (look && this.idle > 0.8) { rig.yaw += wrapAngle(look.yaw - rig.yaw) * (1 - Math.exp(-1.6 * dt)); rig.pitch = damp(rig.pitch, look.pitch, 1.6, dt); }
    const T = this.focus; T.x = damp(T.x, this.c.x, 14, dt); T.y = damp(T.y, this.c.y + 0.22 * Math.min(1, this.size / WIDE), 11, dt); T.z = damp(T.z, this.c.z, 14, dt); Floater.look(rig, f).negate(); const max = (look?.dist ?? this.back) * (1 + smooth(3.5, 6, this.speed) * 0.12);
    // Feels its way back from her: every step is as long as the room there is
    const clear = (d) => { let s = 0.15; for (let i = 0; i < 26 && s < max; i++) { const k = this.far(T.x + d.x * s, T.y + d.y * s, T.z + d.z * s) - least * Math.min(1, 0.35 + s * 0.4); if (k < 0.02) return Math.max(0.2, s); s += Math.max(0.05, k * 0.8); } return max; };
    // Where the ground or a rock is in the way it goes over it, or under it, before it comes closer. Each time it tries one more way round
    const tilt = (k, o) => { const p = clamp(rig.pitch + k, -1.35, 1.4), c = Math.cos(p); return o.set(Math.sin(rig.yaw) * c, Math.sin(p), Math.cos(rig.yaw) * c); }, worth = (k, l) => Math.min(l, max * 0.9) / max - Math.abs(k) * 0.55 - Math.abs(k - (this.goal || 0)) * 0.12;
    this.goal ||= 0; this.lift ||= 0; { let best = this.goal, w = worth(best, clear(tilt(best, b))); this.tried = ((this.tried || 0) + 1) % WAYS.length; for (const k of [0, WAYS[this.tried]]) { if (k === this.goal) continue; const o = worth(k, clear(tilt(k, b))); if (o > w + 0.03) { w = o; best = k; } } this.goal = best; } this.lift = damp(this.lift, this.goal, 3.2, dt); const pitch = clamp(rig.pitch + this.lift, -1.35, 1.4); tilt(this.lift, f);
    let free = clear(f); if (f.y > 0 && T.y + f.y * free > roof) free = Math.max(0.6, (roof - T.y) / f.y); r.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw)); let soft = free; for (const s of [-0.22, 0.22]) { b.copy(f).addScaledVector(r, s).normalize(); soft = Math.min(soft, Math.max(free * 0.6, clear(b))); }
    const was = this.dist; this.dist = this.dist === undefined ? soft : soft < this.dist ? Math.max(soft, damp(this.dist, soft, 7, dt)) : damp(this.dist, soft, 1.8, dt); if (free < this.dist) this.dist = damp(this.dist, free, 12, dt);
    // When something comes between them it glides in, it does not leap. Where it would be inside of something itself it goes on to the first free place, and no further
    for (let s = was - 8 * dt; s > this.dist; s -= 0.08) { b.copy(f).multiplyScalar(s).add(T); if (this.far(b.x, b.y, b.z) > 0.16) { this.dist = s; break; } }
    cam.position.copy(T).addScaledVector(f, this.dist); if (cam.position.y > roof) cam.position.y = lerp(cam.position.y, roof, 0.9); 
    // Never in anything solid: out of it on the shortest way
    for (let i = 0; i < 3; i++) { const c = cam.position, d = this.far(c.x, c.y, c.z); if (d >= 0.12) break; const e = 0.08; b.set(this.far(c.x + e, c.y, c.z) - d, this.far(c.x, c.y + e, c.z) - d, this.far(c.x, c.y, c.z + e) - d); if (b.lengthSq() < 1e-8) break; c.addScaledVector(b.normalize(), 0.13 - d); } if (cam.position.y > roof) cam.position.y = roof;
    cam.quaternion.setFromEuler(E.set(-pitch, rig.yaw, 0, 'YXZ')); E.order = 'XYZ'; cam.fov = damp(cam.fov, 57 + smooth(3.2, 5.6, this.speed) * 7 + smooth(1.5, 0.7, this.dist) * 15, 3, dt); // where there is little room, as in the plane, it sees more, and hardly any bubble in front of it
    const near = cam.position.distanceTo(this.c) - this.size, on = this.bubble.U.uOn; on.value = damp(on.value, lerp(0.16, 1, smooth(0.05, 0.75, near)), 7, dt); cam.near = 0.06; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.game.player.model.group.visible = this.dist > 0.55; rig.dist = this.dist; rig.focus.copy(T);
  }
}
