import { Listen } from './listen.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Telling } from '../ship/talk.js';
import { D0, D1, DISH, F, PAPER, PULL, STAND, TAFFY, TUB, U0, wrapped } from './candy.js';
import { Person, wear } from './wear.js';

// What one can do in the candy shop: put a paw into the taffy on the machine and see how far it goes, jump into the tub, and ask Theo at the counter, who has something in his lunch for her. Theo is made up.
const V3 = THREE.Vector3, BASE = import.meta.env.BASE_URL + 'town/', PINK = '#ef9db0', o3 = new THREE.Object3D(), a3 = new V3(), b3 = new V3(), c3 = new V3(), d3 = new V3(), UP = new V3(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a);
const cameo = (f) => `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="face-${f}"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${BASE}${f}.avif" width="100" height="120" clip-path="url(#face-${f})"/><ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`;
const HELLO = ['Oh, hi. We get dogs in here all day, but you\u2019re the first cat this week.', 'I can\u2019t give you any fudge, because chocolate makes cats really sick.', 'I\u2019ve got sardines for lunch, though, so I\u2019ll put some down for you by the end of the counter.'];
const ABOUT = [
  ['The machine', ['It pulls the taffy for about fifteen minutes, and every time it folds over, some air gets in.', 'That\u2019s what makes it soft, because when we pour it out it\u2019s hard and clear, like a lollipop.']],
  ['The fudge', ['You boil it in the copper kettle and pour it out on the marble.', 'Then you keep turning it with the paddle until it isn\u2019t shiny anymore. My arms hurt every night in July.']],
  ['Salt water', ['There\u2019s no sea water in it. The story is that a candy shop in Atlantic City got flooded in the 1880s.', 'The owner sold what was left as salt water taffy, as a joke, and people liked the name.']],
];

/** A soft strand between two points, thick in the middle or thin all over */
class Strand {
  constructor(scene, mat, n = 20, m = 7) { this.n = n; this.m = m; const g = (this.g = new THREE.BufferGeometry()), N = (n + 1) * m, ix = []; this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.q, 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; ix.push(a, b, c, b, d, c); } g.setIndex(ix); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.noWall = true; scene.add(this.mesh); }
  /** sag: how far the middle hangs; r0 at the ends, r1 in the middle; low(x, z): nothing goes below that */
  draw(A, B, sag, r0, r1, low) {
    const { n, m, p, q } = this, dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l; let py = 0; for (let i = 0; i <= n; i++) { const t = i / n, k = 4 * t * (1 - t), x = A.x + dx * t, z = A.z + dz * t; let y = A.y + (B.y - A.y) * t - sag * k; if (low !== undefined) y = Math.max(y, low); const r = r0 + (r1 - r0) * Math.sqrt(k), sl = i ? (y - py) / (l / n) : (B.y - A.y - 4 * sag) / l, h = Math.hypot(1, sl); py = y; /* across: the side vector and what stands upright on the strand */ const ux = (-sl * dx) / l / h, uy = 1 / h, uz = (-sl * dz) / l / h; for (let j = 0; j < m; j++) { const a = (j / m) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = (i * m + j) * 3, nx = sx * c + ux * s, ny = uy * s, nz = sz * c + uz * s; q[e] = nx; q[e + 1] = ny; q[e + 2] = nz; p[e] = x + nx * r; p[e + 1] = y + ny * r; p[e + 2] = z + nz * r; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}

export class CandyShop extends Toy {
  constructor(level) {
    super(level, 'candy'); level.activities.push({ id: 'candy', name: 'The candy shop', hint: 'The cream house on the corner beside Town Hall', cap: 12, got: 0 }); level.toys.push(this); this.g = level.candy; this.tell = new Telling(level); this.ear = new Listen(level, this.tell); const [c, e] = this.g.f.right, [a, b] = this.g.f.out; this.dir = { L: Math.atan2(-c, -e), R: Math.atan2(c, e), F: Math.atan2(a, b), B: Math.atan2(-a, -b) }; this.mid = this.at(0, F + 0.4, 4.8); this.rest = 0; this.turn = 0; this.air = 0; this.#machine(); this.#tub(); this.#dish();
  }
  at(u, y, d, out = new V3()) { return this.g.at(u, y, d, out); }
  join(crowd) {
    const add = (fig, w, u, d, dir, tall = 1) => { const p = crowd.add(new Person(crowd, fig, wear(fig, w), tall)); this.at(u, F, d, p.pos); p.yaw = p.home = this.dir[dir]; p.rank = 1; p.play('rest', true); p.body = this.level.physics.addCylinder({ x: p.pos.x, z: p.pos.z, r: 0.16, top: p.pos.y + 1.7 * tall, bottom: p.pos.y, tag: 'nocam' }); p.body.soft = true; return p; };
    this.T = add('m2', { top: '#b23a33', legs: '#e6dfc8', shoe: '#efe9da' }, ...STAND, 'L'); this.all = [this.T, add('w3', { top: '#e9e5da', print: 'ptown', hat: '#8fa6b8', legs: '#4a5f7d', shoe: '#cfd2d4' }, -3.35, 5.0, 'L'), add('k3', { cloth: 'dots', legs: '#8aa2bd', shoe: '#c04a3c' }, -3.45, 4.25, 'L', 0.92)]; this.all[1].home += 0.25;
  }

  // ---- The machine: two arms that turn against each other, and the taffy between their pins ----
  #machine() {
    const S = this.level.scene, steel = new THREE.MeshStandardMaterial({ color: 0xc3c8ca, roughness: 0.34, metalness: 0.2 }), soft = (this.soft = new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.28 })), bar = (r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), steel); m.castShadow = m.receiveShadow = true; m.userData.noWall = true; S.add(m); return m; }; this.arms = [0, 1].map((i) => ({ i, arm: bar(0.02), hub: bar(0.05), pins: [bar(0.014), bar(0.014)] })); this.ropes = [0, 1].map(() => new Strand(S, soft, 18, 8)); this.pull = new Strand(S, soft, 40, 7); this.pull.mesh.visible = false; this.pins = [new V3(), new V3(), new V3(), new V3()]; this.machineAt = this.at(PULL.u, PULL.y, PULL.d); this.reach = this.at(-1.95, F + 0.6, 0.95); this.#spin();
  }
  #bar(m, A, B) { m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.y = A.distanceTo(B); m.quaternion.setFromUnitVectors(UP, d3.copy(B).sub(A).normalize()); }
  #spin() {
    const { u, y, back } = PULL, R = 0.27; for (const A of this.arms) { const e = A.i ? 1 : -1, t = this.turn * -e + (A.i ? 0.9 : 0), cu = u + e * 0.15, x = Math.cos(t) * R, v = Math.sin(t) * R, d = back - 0.05 - A.i * 0.05; this.#bar(A.hub, this.at(cu, y, back, a3), this.at(cu, y, d - 0.03, b3)); this.#bar(A.arm, this.at(cu - x, y - v, d, a3), this.at(cu + x, y + v, d, b3)); A.pins.forEach((p, k) => { const s = k ? 1 : -1; this.#bar(p, this.at(cu + x * s, y + v * s, d, a3), this.at(cu + x * s, y + v * s, 0.4, b3)); this.at(cu + x * s, y + v * s, 0.6 + k * 0.08, this.pins[A.i * 2 + k]); }); }
    [[0, 2], [1, 3]].forEach(([a, b], i) => { const A = this.pins[a], B = this.pins[b], l = A.distanceTo(B); this.ropes[i].draw(A, B, clamp(0.34 - l * 0.4, 0.015, 0.3), 0.042, clamp(0.034 / Math.sqrt(l + 0.25), 0.02, 0.07)); });
  }
  /** Where her paw is, more or less */
  #paw(p, out) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); return out.set(p.pos.x + s * 0.3 + c * 0.07, p.pos.y + (p.speed > 0.3 ? 0.07 + Math.abs(Math.sin(this.level.time * 7)) * 0.05 : 0.05), p.pos.z + c * 0.3 - s * 0.07); }
  #stick(p) { this.reachIn = 0.16; p.yaw = Math.atan2(this.machineAt.x - p.pos.x, this.machineAt.z - p.pos.z); p.swat(); }
  #pulling(dt, p) {
    const S = this.stuck, G = this.game, A = this.pins[1], B = this.#paw(p, c3); if (S.off === undefined) {
      const l = A.distanceTo(B), v = (l - S.l) / Math.max(dt, 1e-3); S.v = damp(S.v, v, 6, dt); S.l = l; S.most = Math.max(S.most, l); S.t += dt; if (S.t < 0.1) S.v = 0; if (Math.floor(l * 1.6) > S.note) { S.note = Math.floor(l * 1.6); G.audio.tone({ f: 180 + S.note * 32, f1: 215 + S.note * 34, t: 0.16, g: 0.05, type: 'triangle', wet: 0.2 }); }
      this.pull.draw(A, B, clamp(l * 0.11 + Math.sin(this.level.time * 3) * 0.02 * l, 0.02, 1.1), 0.032, clamp(0.052 / (1 + l * 0.42), 0.0125, 0.045), Math.min(B.y, this.g.base + F) - 0.035 + (l > 2 ? 0.045 : 0));
      if (l > 11 || (l > 1.6 && S.v > 6.4) || (l > 5.6 && S.v > 2.4) || p.host || S.t > 60) { S.off = 0; S.mid = A.clone().lerp(B, 0.5).setY(Math.max(this.g.base + F + 0.05, Math.min(A.y, B.y))); this.#snap(p, S.most); }
      return;
    }
    // It has torn: both halves shrink back
    S.off += dt * 2.6; if (S.off >= 1) { this.pull.mesh.visible = false; this.stuck = null; this.rest = 0.6; return; } this.pull.draw(A, a3.lerpVectors(S.mid, A, S.off * S.off), 0.3 * (1 - S.off), 0.03, 0.008 + 0.02 * S.off, this.g.base + F + 0.01);
  }
  #snap(p, l) { const G = this.game, ft = Math.round(l * 3.281); G.audio.tone({ f: 620, f1: 170, t: 0.12, g: 0.14, type: 'triangle' }); G.audio.lap(); if (l > 2.4 && !G.noted('fu_pull')) { G.note('fu_pull'); this.earn(4, `${ft} feet of taffy`, d3.copy(p.pos).setY(p.pos.y + 0.8)); p.happy = Math.max(p.happy, 3); } else if (l > 1.5) G.hud.hint(`${ft} feet of taffy`, 2.6); }

  // ---- The tub ----
  #tub() { const N = 170, m = (this.loose = new THREE.InstancedMesh(wrapped(), PAPER(), N)), c = new THREE.Color(); m.userData.noWall = true; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = true; this.bits = Array.from({ length: N }, (_, i) => { m.setColorAt(i, c.set(TAFFY[(i * 7) % 20][1])); return { v: new V3(), p: new V3(), r: new V3(), w: new V3(), go: false }; }); this.level.scene.add(m); this.fill(); }
  fill() { const R = rng(5); this.bits.forEach((b) => { const r = Math.sqrt(R()) * 0.45, a = R() * 6.283; b.u = TUB.u + Math.sin(a) * r; b.d = TUB.d + Math.cos(a) * r; b.y = F + 0.6 + (1 - (r / 0.47) ** 2) * 0.07 + R() * 0.02; b.r.set(R() * 6, R() * 6, R() - 0.5); b.go = false; b.out = false; b.v.set(0, 0, 0); }); this.moved = true; }
  #burst(p) { const G = this.game; let n = 0; for (const b of this.bits) { if (b.out || Math.random() < 0.55) continue; const a = Math.random() * 6.283, s = rnd(0.7, 2.3); b.v.set(Math.sin(a) * s, rnd(1.6, 3.8), Math.cos(a) * s); b.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); b.go = b.out = true; if (++n > 58) break; } G.audio.rustle(0.35); G.audio.land(0.5); if (!G.noted('fu_tub')) { G.note('fu_tub'); this.earn(3, 'Into the taffy', d3.copy(p.pos).setY(p.pos.y + 0.8)); } p.happy = Math.max(p.happy, 2.5); }
  /** u, y, d are the place of each one in the shop; v.x along u, v.z along d */
  #bits(dt) {
    let any = this.moved; const c = this.c, G = this.game; for (const b of this.bits) {
      if (!b.go) { if (b.out && this.kick > 0.8 && Math.abs(c.y - F) < 0.4) { const du = b.u - c.u, dd = b.d - c.d, l = Math.hypot(du, dd); if (l < 0.24) { b.go = true; b.v.set((du / (l + 0.01)) * this.kick * 0.5 + this.ku * 0.4, rnd(0.3, 1.1), (dd / (l + 0.01)) * this.kick * 0.5 + this.kd * 0.4); b.w.set(rnd(-8, 8), rnd(-8, 8), 0); if ((this.click || 0) <= 0) { this.click = 0.09; G.audio.tick(0.5); } } } if (!b.go) continue; }
      any = true; b.v.y -= 11 * dt; b.u += b.v.x * dt; b.y += b.v.y * dt; b.d += b.v.z * dt; b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt; const wide = b.d > 3.2 && b.d < 7.3 ? 2.8 : b.d < 2.85 ? 3.15 : 4.4; if (b.u > wide) { b.u = wide; b.v.x *= -0.4; } if (b.u < U0 + 0.68) { b.u = U0 + 0.68; b.v.x *= -0.4; } if (b.d < D0 + 0.05 && Math.abs(b.u) > 0.7) { b.d = D0 + 0.05; b.v.z *= -0.4; } if (b.d > D1 - 0.65) { b.d = D1 - 0.65; b.v.z *= -0.4; } b.d = Math.max(b.d, D0 + 0.05); const e = Math.hypot(b.u - TUB.u, b.d - TUB.d), low = e < 0.47 ? F + 0.6 : F + 0.021; if (e > 0.47 && e < 0.56 && b.y < F + 0.66) { b.u = TUB.u + ((b.u - TUB.u) / e) * 0.57; b.d = TUB.d + ((b.d - TUB.d) / e) * 0.57; }
      if (b.y < low) { b.y = low; b.v.y = Math.abs(b.v.y) > 0.9 ? -b.v.y * 0.36 : 0; b.v.x *= 0.72; b.v.z *= 0.72; b.w.multiplyScalar(0.6); if (Math.hypot(b.v.x, b.v.z) < 0.08 && !b.v.y) { b.go = false; b.r.x = 0; b.r.z = 0; if (e < 0.47) b.out = false; } }
    }
    this.click = (this.click || 0) - dt; if (!any) return; this.moved = false; this.bits.forEach((b, i) => { this.at(b.u, b.y, b.d, o3.position); o3.rotation.set(b.r.x, b.r.y, b.r.z); o3.scale.setScalar(1.3); o3.updateMatrix(); this.loose.setMatrixAt(i, o3.matrix); }); this.loose.instanceMatrix.needsUpdate = true;
  }

  // ---- A sardine ----
  #dish() { const S = this.level.scene, G = (this.plate = new THREE.Group()), add = (g, c, r = 0.4) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: r, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.userData.noWall = true; G.add(m); return m; }; add(new THREE.LatheGeometry([[0, 0.004], [0.075, 0.004], [0.115, 0.02], [0.12, 0.022], [0.08, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 26), '#f2f3ee', 0.25); const ring = add(new THREE.TorusGeometry(0.106, 0.003, 6, 26), '#4f7fa8'); ring.rotation.x = Math.PI / 2; ring.position.y = 0.0185; this.fish = [0, 1].map((i) => { const b = new THREE.SphereGeometry(1, 14, 8); b.scale(0.075, 0.014, 0.019); const m = add(b, i ? '#93a4ae' : '#a9b8bf', 0.25), t = add(new THREE.CircleGeometry(0.02, 3), '#7d8e98', 0.35); t.rotation.x = -Math.PI / 2; t.position.set(0.086, 0.0, 0); G.remove(t); m.add(t); t.scale.setScalar(1); m.position.set(0, 0.022, i * 0.044 - 0.022); m.rotation.y = i * 0.25 - 0.1; return m; }); this.at(DISH[0], F + 0.002, DISH[1], G.position); G.rotation.y = this.g.yaw + 0.4; S.add(G); G.visible = this.game.noted('fu_hi'); if (this.game.noted('fu_fish')) this.fish.forEach((m) => (m.visible = false)); }
  get hungry() { return this.plate.visible && this.fish[0].visible; }
  #eat(p) { this.meal = { t: 0 }; const a = Math.atan2(this.plate.position.x - p.pos.x, this.plate.position.z - p.pos.z); this.view = { yaw: a + 2.2, pitch: 0.24, dist: 2, look: new V3().copy(this.plate.position).setY(p.pos.y + 0.24), fov: 50 }; p.attach(this); }
  get exit() { return 'Step back'; }
  control(dt, p, input, mv) {
    const M = this.meal, t = (M.t += dt), m = p.model, n = m.noseWorld(c3), P = this.plate.position, a = Math.atan2(P.x - p.pos.x, P.z - p.pos.z), ex = P.x - Math.sin(a) * 0.02 - n.x, ez = P.z - Math.cos(a) * 0.02 - n.z, e = Math.hypot(ex, ez), go = Math.min(e, Math.min(1, e * 5) * dt); if (t > 0.1 && e > 1e-4) { p.pos.x += (ex / e) * go; p.pos.z += (ez / e) * go; } p.yaw += wrapAngle(a - p.yaw) * (1 - Math.exp(-8 * dt)); const step = go / Math.max(dt, 1e-3); p.hostSpeed = step > 0.14 ? step : 0; const close = e < 0.2; p.pose = close ? 'nose' : 'walk'; m.sip = 0; if (close) { M.near = (M.near || 0) + dt; m.dip = clamp((m.dip || 0) + (n.y - P.y - 0.055 - Math.max(0, Math.sin(M.near * 9)) * 0.02) * 6 * dt, -0.6, 1.8); } p.gaze = P;
    if (M.near > 0.7 && (M.lap = (M.lap || 0) - dt) < 0) { M.lap = 0.42; this.game.audio.lap(); } this.fish.forEach((f, i) => { const k = clamp(1 - ((M.near || 0) - 0.8 - i * 1.4) / 1.3); f.visible = k > 0.03; f.scale.set(k, 0.6 + k * 0.4, 0.6 + k * 0.4); }); if (M.near > 3.7) { const G = this.game; if (!G.noted('fu_fish')) { G.note('fu_fish'); this.earn(5, 'Theo\u2019s lunch', d3.copy(P).setY(P.y + 0.7)); G.particles.hearts(d3, 4); p.happy = Math.max(p.happy, 4); } M.done = true; }
    return !M.done && !(t > 0.5 && (mv.mag > 0.4 || input.hit('jump')));
  }
  released(p) { p.gaze = null; p.model.dip = p.model.sip = 0; p.hostSpeed = 0; if (!this.meal?.done) this.fish.forEach((f) => { f.visible = true; f.scale.setScalar(1); }); const done = this.meal?.done; this.meal = null; this.rest = 0.8; if (done && !this.thanked) { this.thanked = true; this.level.later(0.8, () => { this.said = this.game.audio.murmur('You ate both, so I guess I\u2019m getting a sandwich.', 128, true) || 2; this.game.hud.say('Theo', 'You ate both, so I guess I\u2019m getting a sandwich.', this.said + 2.4, { portrait: cameo('theo') }); }); } }

  update(dt) {
    const G = this.game, p = this.cat, near = Math.hypot(p.pos.x - this.mid.x, p.pos.z - this.mid.z), T = this.tell, far = Math.hypot(p.pos.x - this.T.pos.x, p.pos.z - this.T.pos.z); this.rest -= dt; if (T.on && (far > 3.4 || (p.host && !this.ear.held))) T.stop(); T.update(dt, this.ear.input); const on = near < 38; for (const a of this.all) { a.on = on; a.body.on = on && !(this.level.folk.jam > 0.5); } if (!on) { if (near > 60 && this.bits.some((b) => b.out)) { this.fill(); } if (!this.stuck) return; }
    const [u, d] = this.g.of(p.pos.x, p.pos.z); this.ku = this.c ? (u - this.c.u) / Math.max(dt, 1e-3) : 0; this.kd = this.c ? (d - this.c.d) / Math.max(dt, 1e-3) : 0; this.c = { u, d, y: p.pos.y - this.g.base }; this.kick = Math.min(6, Math.hypot(this.ku, this.kd)); const inside = this.level.indoors(p.pos) && near < 7.5;
    this.turn += dt * 1.9; if (near < 26 || this.stuck) this.#spin(); if (this.reachIn > 0 && (this.reachIn -= dt) <= 0) { this.stuck = { t: 0, l: 0.5, v: 0, note: 0, most: 0 }; this.pull.mesh.visible = true; G.audio.lap(); } if (this.stuck) this.#pulling(dt, p); this.said = Math.max(0, (this.said || 0) - dt);
    this.all.forEach((a, i) => { if ((a.idle_ = (a.idle_ || i) - dt) < 0) { a.idle_ = 4 + Math.random() * 5; a.play(i ? ['rest', 'look', 'wait'][Math.floor(Math.random() * 3)] : T.on ? 'talk' : ['rest', 'wait', 'look'][Math.floor(Math.random() * 3)]); } const da = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z), sees = inside && da < (i ? 1.8 : 4); a.look = sees ? (a.eye_ ||= new V3()).copy(p.pos).setY(p.pos.y + 0.3) : null; let turn = a.home; if (!i && sees) { const w = wrapAngle(Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) - a.home); turn = a.home + clamp(w, -0.9, 0.9); } a.yaw = dampAngle(a.yaw, turn, 3, dt); a.talk = !i && ((T.on && T.word > 0) || this.said > 0) ? 1 : 0; a.tick(dt, 0); });
    if (near > 14) return; const over = Math.hypot(u - TUB.u, d - TUB.d) < TUB.r; if (!p.grounded) this.air += dt; else { if (this.air > 0.22 && over && Math.abs(this.c.y - TUB.y) < 0.12 && !p.host) this.#burst(p); this.air = 0; } this.#bits(dt);
  }

  // ---- To click ----
  #open() { const G = this.game, met = G.noted('fu_hi'), S = { voice: 128, who: () => 'Theo', face: () => cameo('theo'), left: () => { this.rest = 0.5; } }, list = met ? [{ ask: 'What do you want to know?', answers: [...ABOUT.map(([label, say]) => ({ label, then: () => [...say] })), { label: 'Nothing', then: () => ['Okay, but be careful by the machine.'] }] }] : HELLO; this.tell.begin(list, { ...S, end: () => { if (!met) { G.note('fu_hi'); this.plate.visible = true; G.audio.jingle(); } this.rest = 0.5; } }); this.ear.hold(this.T.pos); }
  target(p) {
    const T = this.tell, G = this.game; if (p.host) return null; if (T.on) return { pos: p.pos, label: null, range: 9, weight: -9, act: () => T.click() }; if (!this.c || this.rest > 0 || this.reachIn > 0 || !this.level.indoors(p.pos) || p.pos.distanceTo(this.mid) > 8) return null;
    const dt = Math.hypot(this.c.u - TUB.u, this.c.d - TUB.d), tub = dt < 1.7 && this.c.y < F + 0.3 ? { pos: (this.top ||= this.at(TUB.u, F + 0.72, TUB.d)), label: 'Jump into the taffy', range: 1.7, weight: 0.3, pounce: true, act: () => {} } : null; if (this.stuck) return tub;
    if (this.hungry && p.pos.distanceTo(this.plate.position) < 1.2) return { pos: this.plate.position, label: 'Eat the sardines', range: 1.2, weight: -0.2, act: () => this.#eat(p) }; if (Math.hypot(p.pos.x - this.reach.x, p.pos.z - this.reach.z) < 1.0) return { pos: this.reach, label: 'Put a paw in the taffy', range: 1, weight: 0.1, act: () => this.#stick(p) };
    if (Math.hypot(p.pos.x - this.T.pos.x, p.pos.z - this.T.pos.z) < 2.1 && this.c.u < 3) return { pos: (this.lip ||= new V3()).copy(this.T.pos).setY(this.T.pos.y + 1.2), label: G.noted('fu_hi') ? 'Talk to Theo' : 'Say hello', range: 2.1, weight: 0.05, act: () => this.#open() }; return tub;
  }
  markers() { const G = this.game; return ['fu_pull', 'fu_tub', 'fu_fish'].every((k) => G.noted(k)) ? [] : [{ pos: this.at(0, F + 2.9, 0), label: 'The candy shop' }]; }
}
