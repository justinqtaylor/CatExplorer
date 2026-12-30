import * as THREE from 'three';
import { damp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DEN } from './ball.js';
import { POOLS, ROOMS, groundAt, inPool } from './cave.js';
import { toGroup } from './cavebake.js';
import { GLSL_GLOWS, glows } from './crystals.js';

// A round, clear crystal that lies in the violet chamber. She can push it. From there it's downhill to the great hall, and where the daylight falls through it, it throws colored spots all over the walls, which turn when it rolls.

const V = THREE.Vector3, v = new V(), w = new V(), g = new V(), n = new V(), o = new V(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), SIZE = 0.27, START = [-36.2, -10.6], POOL = Object.values(POOLS);

const n4 = new THREE.Vector4();
/** From how much light on it spots begin to show, and when they are all there. In the violet chamber there's just enough to see a few. */
const BRIGHT = [1.2, 2.5];

const material = (views) => new THREE.ShaderMaterial({ fog: false, uniforms: { ...glows, uRoom: views.nook, uTurn: { value: new THREE.Matrix3() }, uIn: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector4() } },
  vertexShader: 'varying vec3 vP, vN; uniform mat4 uAt; void main(){ vP = (uAt*vec4(position, 1.)).xyz; vN = mat3(uAt)*normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  fragmentShader: `varying vec3 vP, vN; uniform samplerCube uRoom; uniform mat3 uTurn; uniform vec4 uIn, uWay; ${GLSL_GLOWS}
    vec3 thru(vec3 n, vec3 v, float k){ vec3 d = refract(-v, n, k), p = normalize(n + d*2.*max(dot(-d, n), 0.)), o = refract(d, -p, 1./k); return dot(o, o) < .1 ? reflect(d, -p) : o; }
    void main(){ vec3 n = normalize(vN), v = normalize(uSee - vP); float f = max(dot(n, v), 0.), fr = .04 + .96*pow(1. - f, 5.);
      /* the way of the light through a ball of glass: in, straight on, and out on the far side, a little different for every color. So one sees the chamber upside down in it */ vec3 a = thru(n, v, .667), b = thru(n, v, .658), e = thru(n, v, .646), c = vec3(textureLod(uRoom, a, 0.).r, textureLod(uRoom, b, 0.).g, textureLod(uRoom, e, 0.).b)*vec3(.96,.94,1.);
      /* a few veils and a crack hang inside, and shift as one goes around */ vec3 t = refract(-v, n, .66), l = normalize(uWay.xyz + 1e-4), into = uIn.rgb; float chord = 2.*max(dot(-t, n), 0.), veil = 0., crack = 0.; for (int i = 1; i < 5; i++) { vec3 q = uTurn*(n + t*chord*(float(i)*.2)); float x = texture2D(uNoise, q.xy*.23 + q.z*.19).g, y = texture2D(uNoise, q.zx*.16 + q.y*.14).r; veil += smoothstep(.60, .85, x)*.25; crack += smoothstep(.022, .0, abs(y - .47))*smoothstep(.45, .62, x)*.35; } c = c*(1. - .35*veil) + into*(.035*veil + .055*crack);
      /* the light comes together on the far side */ c += into*uWay.w*(2.6*pow(max(dot(normalize(n + t*chord), -l), 0.), 60.) + .30*pow(max(dot(normalize(n + t*chord), -l), 0.), 6.));
      vec3 r = reflect(-v, n); c = c*(1. - fr) + textureLod(uRoom, r, .5).rgb*(fr + .04) + into*uWay.w*4.*pow(max(dot(r, l), 0.), 120.) + glowAt(vP, n, .3)*.10; gl_FragColor = vec4(dim(c, vP), 1.); }` });

export class Lens extends Toy {
  constructor(cavern) {
    super(cavern.level, 'caverns'); this.inside = true; this.c = cavern; const low = this.level.things.low; this.pos = new V(); this.vel = new V(); this.turn = new THREE.Quaternion(); this.k = 0; this.lit = 0; this.see = 0; this.u = null;
    const m = material(cavern.views); this.at = m.uniforms.uAt = { value: new THREE.Matrix4() }; this.mesh = new THREE.Mesh(new THREE.SphereGeometry(SIZE, low ? 20 : 40, low ? 14 : 28), m); this.mesh.name = 'lens'; this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false; this.c.live.add(this.mesh); this.#back(); this.#draw();
  }
  #back() { const [x, z] = START; this.pos.set(x, groundAt(x, z) + SIZE, z); this.vel.set(0, 0, 0); this.old = null; }
  target(p) { const h = this.c.here; if (!this.c.in || !h || Math.hypot(h.x - this.pos.x, h.z - this.pos.z) > 1.15 || Math.abs(h.y - this.pos.y) > 0.9) return null; return { pos: this.#world((this.spot ||= new V())), label: 'Give it a push', range: 1.6, act: () => { p.swat(); this.#toward(p, g); this.vel.addScaledVector(g, 3.4); this.game.audio.tone({ f: 1240, f1: 1236, t: 0.5, g: 0.03, wet: 1, a: 0.002 }); } }; }
  #world(out) { return this.level.frame.here(DEN.from(this.pos.x, this.pos.y, this.pos.z, v), out); }
  /** From her to the ball, on the map. */
  #toward(p, out) { const h = this.c.here; return out.set(this.pos.x - h.x, 0, this.pos.z - h.z).normalize(); }
  /** Whoever walks into it pushes it along. */
  #push(x, y, z, r) { const P = this.pos, dx = P.x - x, dz = P.z - z, d = Math.hypot(dx, dz), m = SIZE + r; if (d > m || d < 1e-3 || Math.abs(y - P.y) > 0.8) return; const k = (m - d) / d; P.x += dx * k; P.z += dz * k; return [dx / d, dz / d]; }

  update(dt) {
    const C = this.c, H = C.rock, h = C.here, P = this.pos; if (!C.in || !h) { this.k = 0; glows.uSpotK.value = 0; this.was = null; if (this.away !== undefined && (this.away += dt) > 20) { this.#back(); this.#draw(); this.away = undefined; } return; } this.away = 0; const steps = Math.max(1, Math.ceil(dt / 0.012)), s = dt / steps, before = o.copy(P).clone();
    { const was = (this.was ||= h.clone()), sp = dt > 0 ? Math.min(9, Math.hypot(h.x - was.x, h.z - was.z) / dt) : 0; was.copy(h); const e = this.#push(h.x, h.y, h.z, 0.27); if (e) { const into = this.vel.x * e[0] + this.vel.z * e[1], want = sp * 1.12 + 0.2; if (into < want) { this.vel.x += e[0] * (want - into); this.vel.z += e[1] * (want - into); } } for (const b of this.game.buddies?.pack || []) { DEN.to(this.level.frame.ball(b.pos.x, b.pos.y, b.pos.z, v), w); const f = this.#push(w.x, w.y + 0.2, w.z, 0.16); if (f) { this.vel.x += f[0] * 0.5; this.vel.z += f[1] * 0.5; } } }
    let ground = false; for (let i = 0; i < steps; i++) {
      this.vel.y -= 14 * s; P.addScaledVector(this.vel, s); /* the rock, wherever it is */ for (let j = 0; j < 2; j++) { const d = H.at(P.x, P.y, P.z) + SIZE; if (d <= 0) break; H.slope(P.x, P.y, P.z, n); const l = n.length() || 1; n.multiplyScalar(-1 / l); P.addScaledVector(n, Math.min(d, 0.12)); const into = this.vel.dot(n); if (into < 0) { if (into < -1.2 && n.y < 0.9) this.#knock(-into); this.vel.addScaledVector(n, -into * (into < -1.5 ? 1.35 : 1)); } if (n.y > 0.5) ground = true; }
      /* it doesn't go into the water: the edge is a little higher */ for (const p of POOL) if (Math.hypot(P.x - p.x, P.z - p.z) < 11) { const k = inPool(p, P.x, P.z); if (k < 1.1) { const e = 0.05; n.set(inPool(p, P.x + e, P.z) - k, 0, inPool(p, P.x, P.z + e) - k).normalize(); P.addScaledVector(n, (1.1 - k) * 1.5); const into = this.vel.dot(n); if (into < 0) this.vel.addScaledVector(n, -into * 1.3); } }
      if (P.x > 15) { this.vel.x = -Math.abs(this.vel.x) * 0.6; P.x = 15; }
    }
    if (ground) { const f = Math.exp(-dt * 0.55); this.vel.x *= f; this.vel.z *= f; if (Math.hypot(this.vel.x, this.vel.z) < 0.10) { this.vel.x *= 0.9; this.vel.z *= 0.9; } } { const l = Math.hypot(this.vel.x, this.vel.z); if (l > 7) this.vel.multiplyScalar(7 / l); }
    /* stones and crystals stop it, as they stop her */ { const f = this.level.frame, a = f.here(DEN.from(P.x, P.y - SIZE, P.z, v), (this.a ||= new V())), x = a.x, z = a.z; if (this.level.things.resolve) { this.level.things.resolve(a, SIZE * 0.9, SIZE * 2, 0.1); if (Math.hypot(a.x - x, a.z - z) > 1e-4) { const b = DEN.to(f.ball(a.x, a.y, a.z, v), w); n.set(b.x - P.x, 0, b.z - P.z); const l = n.length(); if (l > 1e-5 && l < 0.6) { n.multiplyScalar(1 / l); P.x = b.x; P.z = b.z; const into = this.vel.dot(n); if (into < 0) { if (into < -0.8) this.#knock(-into); this.vel.addScaledVector(n, -into * 1.4); } } } } }
    /* held fast between her and the rock: then it stops her */ { const p = this.cat, dx = h.x - P.x, dz = h.z - P.z, d = Math.hypot(dx, dz), k = SIZE + 0.25 - d; if (k > 0 && d > 1e-3 && !p.host && h.y - 0.3 < P.y + SIZE * 0.7 && h.y > P.y - 0.8) { const f = this.level.frame, m = Math.min(k, 0.1) / d; f.here(DEN.from(h.x, h.y, h.z, v), v); f.here(DEN.from(h.x + dx * m, h.y, h.z + dz * m, w), w); w.sub(v).setY(0); p.pos.x += w.x; p.pos.z += w.z; w.normalize(); const into = p.vel.x * w.x + p.vel.z * w.z; if (into < 0) { p.vel.x -= w.x * into; p.vel.z -= w.z * into; } } }
    if (P.y < 1 || H.at(P.x, P.y, P.z) > 0.2) this.#back(); /* never lost */
    /* it rolls */ g.subVectors(P, before); const l = Math.hypot(g.x, g.z); if (l > 1e-5) { n.set(g.z / l, 0, -g.x / l); this.turn.premultiply(q.setFromAxisAngle(n, l / SIZE)); this.rolled = (this.rolled || 0) + l; if (this.rolled > 0.5 && ground) { this.rolled = 0; const A = this.game.audio; A.from(this.#world(w), () => A.hiss({ f0: 380 + l / dt * 40, f1: 300, t: 0.10, g: Math.min(0.06, 0.012 * (l / dt)), q: 1.4 })); } }
    this.#light(dt, l > 1e-5); this.#draw();
  }
  #knock(k) { if (this.level.time - (this.hit || 0) < 0.25) return; this.hit = this.level.time; const A = this.game.audio, a = Math.min(1, k / 5); A.from(this.#world(w), () => { A.tone({ f: 1240, f1: 1236, t: 0.8, g: 0.05 * a, wet: 1, a: 0.002 }); A.tone({ f: 3380, t: 0.25, g: 0.02 * a, wet: 1, a: 0.002 }); }); }
  /** How much light falls on it, and what it does with that. */
  #light(dt, moves) {
    const P = this.pos, U = this.mesh.material.uniforms; if (moves || !this.u) { this.u = this.c.lit(P.x, P.y + 0.1, P.z); const [r, g1, b] = this.u.light; this.lum = r * 0.5 + g1 * 0.4 + b * 0.1; const room = Object.entries(ROOMS).reduce((a, e) => (Math.hypot((e[1].x - P.x) / e[1].a, (e[1].z - P.z) / e[1].b) < Math.hypot((a[1].x - P.x) / a[1].a, (a[1].z - P.z) / a[1].b) ? e : a))[0]; U.uRoom.value = this.c.views[room].value; } const { light, way } = this.u, k = 1 - Math.exp(-dt * 4); U.uIn.value.lerp(n4.set(...light, 0), k); U.uWay.value.lerp(n4.set(...way), k);
    this.k = damp(this.k, smooth(BRIGHT[0], BRIGHT[1], this.lum), 2, dt); glows.uSpotK.value = this.k * (1 - (this.c.hid || 0)); /* not through the rock */ toGroup(P.x, P.y, P.z, v); glows.uSpot.value.set(v.x, v.y, v.z, 0); if (this.k > 0.6 && !this.game.noted('lens')) { if ((this.see += dt) > 1.2) { this.game.note('lens'); this.earn(5, 'Colors on every wall', this.cat.pos); } }
  }
  #draw() { const P = this.pos; toGroup(P.x, P.y, P.z, v); m4.compose(v, this.turn, w.set(1, 1, 1)); this.mesh.matrix.copy(m4); this.at.value.copy(m4); this.mesh.material.uniforms.uTurn.value.setFromMatrix4(m4).transpose(); glows.uSpotM.value.copy(this.mesh.material.uniforms.uTurn.value); }
}
