import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { CAT_SCALE } from '../../../entities/catModel.js';
import { makeDonkey } from '../../../entities/island.js';
import { site } from '../sites.js';
import { V, WIND, Wild, flat, patch, rnd, toward } from './base.js';

// The place where the donkeys roll. For as long as anybody can remember they have lain down on the same bare spot, and by now the ground there is as fine as flour. One of them is at it, and the dust can be seen from far away.
// It is made for a cat as well. She lies on her back and rocks from side to side, each time a little further, until she goes right round.

export const BATHS = ['dust0', 'dust1', 'dust2'];
const tmp = new V(), POWDER = [0.86, 0.78, 0.64], FAT = 0.115, TURNS = 3, PULL = 17, PUSH = 6.4, DRAG = 0.42, LEGS = ['bl', 'fl', 'br', 'fr'];
let soft = null; const puffTex = () => { if (soft) return soft; const N = 96, D = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, r = Math.hypot(u, v), n = noise2(x * 0.07 + 3, y * 0.07) * 0.6 + noise2(x * 0.16, y * 0.16 + 9) * 0.4, k = (y * N + x) * 4; D[k] = D[k + 1] = D[k + 2] = 255; D[k + 3] = 255 * clamp(smooth(1, 0.1, r + (n - 0.5) * 0.55) * (0.55 + 0.6 * n)); } soft = new THREE.DataTexture(D, N, N); soft.magFilter = soft.minFilter = THREE.LinearFilter; soft.needsUpdate = true; return soft; };
/** Clouds of dust that rise, grow, and go away with the wind. */
class Cloud {
  constructor(scene, n = 18) { this.list = Array.from({ length: n }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color: new THREE.Color(...POWDER), transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; scene.add(m); return { m, t: 9, life: 1, v: new V() }; }); this.next = 0; }
  puff(x, y, z, size = 1, strong = 1) { const p = this.list[(this.next = (this.next + 1) % this.list.length)]; p.t = 0; p.life = rnd(2.6, 4.4) * (0.5 + 0.6 * size); p.size = size * rnd(0.8, 1.2); p.a = 0.42 * strong; p.v.set(WIND.x * rnd(0.6, 1.5) + rnd(-0.3, 0.3), rnd(0.35, 0.85) * (0.6 + size * 0.75), WIND.z * rnd(0.6, 1.5) + rnd(-0.3, 0.3)); p.m.position.set(x + rnd(-0.25, 0.25), y + 0.1, z + rnd(-0.25, 0.25)); p.m.material.rotation = rnd(0, 6); p.m.visible = true; }
  update(dt) { for (const p of this.list) { if (!p.m.visible) continue; p.t += dt; const u = p.t / p.life; if (u >= 1) { p.m.visible = false; continue; } p.m.position.addScaledVector(p.v, dt); p.v.y *= Math.exp(-0.35 * dt); p.m.scale.setScalar(p.size * (0.5 + 2.1 * u ** 0.7)); p.m.material.opacity = p.a * smooth(0, 0.08, u) * (1 - u) ** 1.4; } }
  hide() { for (const p of this.list) p.m.visible = false; }
}

export class DustBath extends Wild {
  constructor(level, i) { const S = site(BATHS[i]); super(level, 'dust', S.x, S.z, 230); this.i = i; this.mark = [{ pos: this.at.clone().setY(this.at.y + 1.2), label: 'A place where donkeys roll' }]; }
  has() { return this.game.noted('db' + this.i); }
  markers() { return this.mark; }
  make() {
    const L = this.level, { x, z } = this.at; patch(L, x, z, 2.5, (r, a, X, Z) => { const n = noise2(X * 2.6, Z * 2.6), m = noise2(X * 11, Z * 11), ring = Math.exp(-(((r - 0.74) / 0.10) ** 2)), v = 0.92 + 0.14 * m - 0.22 * ring * n; return [0.70 * v, 0.61 * v, 0.475 * v, smooth(1, 0.62, r + (n - 0.5) * 0.25) * 0.88]; }, { rings: 26, around: 64, squash: 0.8, yaw: this.i });
    const a = (this.a = Object.assign(makeDonkey([2, 0, 4][this.i]), { pos: new V(x, this.at.y, z), yaw: rnd(0, TAU), v: 0, r: 0.42, roll: 0, side: 1, bray: 0 })); L.scene.add(a.group); this.dust = new Cloud(L.scene);
  }
  get donkeys() { return this.level.town.folk.donkeys; }
  wake() { const a = this.a; a.group.visible = true; a.pos.copy(this.at); a.roll = 0; a.v = 0; this.#go('down'); const o = this.donkeys.foals.others; if (!o.includes(a)) o.push(a); }
  sleep() { this.a.group.visible = false; this.dust.hide(); const o = this.donkeys.foals.others, i = o.indexOf(this.a); if (i >= 0) o.splice(i, 1); }
  #go(s) { this.state = s; this.t = 0; if (s === 'stand') this.long = rnd(9, 16); if (s === 'roll') { this.long = rnd(7, 10); this.a.side = Math.random() < 0.5 ? 1 : -1; } }
  #free() { return this.state === 'stand' || this.state === 'aside' ? flat(this.a.pos, this.at) > 1.5 : false; }
  target(p) { if (p.host || this.rest > 0 || !this.on || !p.grounded || flat(p.pos, this.at) > 1.35 || !this.#free()) return null; return { pos: this.at.clone().setY(this.at.y + 0.1), label: 'Roll in the dust', range: 1.6, weight: 0.3, act: () => this.#lie(p) }; }

  // ---- The cat ----
  #lie(p) { p.attach(this); this.t2 = 0; this.th = 0; this.w = 0; this.turns = 0; this.dusty = false; this.quit = false; this.phase = 'lie'; this.mid = p.pos.clone(); this.cy = p.yaw; this.view = { yaw: this.cy + Math.PI, pitch: 0.42, dist: 2.0, look: this.mid.clone().setY(this.mid.y + 0.15) }; if ((this.told = (this.told || 0) + 1) < 3) this.game.hud.hint('Rock from side to side with A and D, in time, until you go right round', 7); }
  /** Points: the most the first time at each place, a few on every later visit. */
  #pay(first, later, label) { const at = this.mid.clone(); at.y = this.floor(at.x, at.z) + 0.5; this.earn(this.has() ? later : first, label, at); }
  #over(a) { this.phase = 'over'; this.t2 = 0; this.a0 = a; this.a1 = a > Math.PI ? TAU : 0; }
  control(dt, p, input, mv) {
    const t = (this.t2 += dt), M = p.model, m = M.group, side = new V(Math.cos(this.cy), 0, -Math.sin(this.cy)), A = this.game.audio, G = this.game, ground = this.floor(this.mid.x, this.mid.z); m.rotation.order = 'YXZ'; p.yaw = this.cy; p.hostSpeed = 0; p.happy = 1;
    if (this.phase === 'shake') { const u = t; p.pose = 'stand'; p.pos.set(this.mid.x, ground, this.mid.z); m.rotation.z = Math.sin(u * 62) * 0.16 * smooth(0, 0.15, u) * smooth(1.05, 0.75, u); if (Math.random() < dt * 40 && u < 0.9) G.particles.dust(tmp.set(this.mid.x, ground + 0.3, this.mid.z), 2, POWDER); if (u > 0.12 && u - dt <= 0.12) for (let i = 0; i < 3; i++) this.dust.puff(this.mid.x, ground + 0.15, this.mid.z, 0.6, 0.8); if (u > 1.15) { m.rotation.z = 0; return false; } return true; }
    let phi; if (this.phase === 'lie') { phi = Math.PI * smooth(0.25, 1.05, t); p.pose = t < 0.3 ? 'loaf' : 'roll'; if (t > 0.7 && t - dt <= 0.7) { A.thud(); this.dust.puff(this.mid.x, ground, this.mid.z, 0.5); } if (t > 1.1) { this.phase = 'rock'; this.t2 = 0; } }
    // Back onto her feet, over the side that is nearer
    else if (this.phase === 'over') { const u = smooth(0, 0.6, t); phi = lerp(this.a0, this.a1, u); p.pose = u < 0.35 ? 'roll' : u < 0.85 ? 'loaf' : 'stand'; if (t > 0.75) { if (this.quit) { m.rotation.z = 0; p.pos.set(this.mid.x, ground, this.mid.z); return false; } this.phase = 'shake'; this.t2 = 0; } }
    else {
      p.pose = 'roll'; const push = mv.mag > 0.2 ? clamp((mv.x * side.x + mv.z * side.z) * 1.3, -1, 1) : 0, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; const was = this.th; for (let i = 0; i < n; i++) { this.w += (-PULL * Math.sin(this.th) * 0.93 - DRAG * this.w - PUSH * push) * h; this.w = clamp(this.w, -10, 10); this.th += this.w * h; } this.mid.addScaledVector(side, -(this.th - was) * FAT * 0.6); this.#stay();
      if (!this.dusty && Math.abs(this.th) > 1.1) { this.dusty = true; this.#pay(2, 1, 'Dust on her back'); }
      if (Math.abs(this.th) > Math.PI) { this.th -= Math.sign(this.th) * TAU; this.w *= 0.25; this.turns++; for (let i = 0; i < 4; i++) this.dust.puff(this.mid.x, ground, this.mid.z, 0.75); A.hiss({ f0: 500, f1: 260, t: 0.3, g: 0.14, q: 0.6 }); if (this.turns < TURNS) this.#pay(3, 1, ['Right round', 'And again'][this.turns - 1]); else { this.#pay(6, 2, 'Dust in every hair'); if (!this.has()) G.note('db' + this.i); this.#over(Math.PI + this.th); this.donkeys.bray(this.a, 1, 3, 20); A.trill(); } }
      const sp = Math.abs(this.w); if (sp > 1.4 && Math.random() < dt * sp * 5) G.particles.dust(tmp.set(this.mid.x + rnd(-0.15, 0.15), ground + 0.03, this.mid.z + rnd(-0.15, 0.15)), 2, POWDER); if (sp > 3 && Math.random() < dt * 4) this.dust.puff(this.mid.x, ground, this.mid.z, 0.35, 0.7); if ((this.rub = (this.rub || 0) - dt * sp) < 0) { this.rub = 1.5; A.hiss({ f0: 700, f1: 420, t: 0.16, g: 0.05 + sp * 0.006, q: 0.7 }); } phi = Math.PI + this.th;
      if (t > 12 && !this.turns && !this.slow) { this.slow = true; G.hud.hint('Push the way she is already rolling, and let go when she comes back', 5); } if (this.phase === 'rock' && t > 0.3 && (input.hit('jump') || input.hit('act'))) { this.quit = true; this.#over(phi); }
    }
    // She lies on whatever part of her is lowest, a finger deep in the dust, and turns around the middle of her body
    M.rock = Math.sin(phi); M.fold = smooth(0.45, 1.6, Math.abs(phi - Math.PI)); m.rotation.z = phi; const K = this.view.look, mid = M.bones.body.position.y * CAT_SCALE * Math.sin(phi); K.x = damp(K.x, this.mid.x, 3, dt); K.z = damp(K.z, this.mid.z, 3, dt); p.pos.set(this.mid.x + side.x * mid, ground - M.lowest(phi) - 0.012 * smooth(0, 1, Math.abs(Math.sin(phi / 2))), this.mid.z + side.z * mid); return true;
  }
  /** She stays on the soft ground. */
  #stay() { const d = flat(this.mid, this.at); if (d > 1.5) { this.mid.x = this.at.x + ((this.mid.x - this.at.x) / d) * 1.5; this.mid.z = this.at.z + ((this.mid.z - this.at.z) / d) * 1.5; } }
  released(p) { for (const k of [p.model, ...Object.values(this.game.cats || {})]) { k.group.rotation.x = k.group.rotation.z = 0; k.rock = k.fold = 0; } const g = this.floor(p.pos.x, p.pos.z); if (p.pos.y < g) p.pos.y = g; p.hostSpeed = 0; this.rest = 0.8; }

  // ---- The donkey ----
  live(dt, d) {
    const a = this.a, p = this.cat, G = this.game, C = G.camera.position, F = this.donkeys.folk, near = flat(p.pos, a.pos), t = (this.t += dt); this.dust.update(dt); let want = 0, goal = null, lie = 0, eat = false, ears = 0.2, look = near < 14 ? clamp(wrapAngle(toward(a.pos, p.pos) - a.yaw), -1.1, 1.1) : 0, shake = 0, kick = 0, roll = 0; const come = near < (p.host && p.host !== this ? 9 : 4.2) || p.host === this;
    if (d < 22 && !this.said && !p.host && G.state === 'play') { this.said = true; G.hud.hint('A donkey is rolling in the dust', 4); }
    if (this.state === 'stand') { eat = t > 2 && near > 6; const l = flat(a.pos, this.at); if (come) this.#go('aside'); else if (t > this.long && d > 5) { if (l < 0.3) this.#go('down'); else { goal = toward(a.pos, this.at); want = 0.9; } } }
    else if (this.state === 'aside') { const e = (this.stand ||= new V()); if (t - dt <= 0 || !this.stood) { this.stood = true; const w = toward(p.pos, this.at) + rnd(-0.5, 0.5); e.set(this.at.x + Math.sin(w) * 3.1, 0, this.at.z + Math.cos(w) * 3.1); } if (flat(a.pos, e) > 0.3 && t < 9) { goal = toward(a.pos, e); want = 1.7; } ears = 0.8; if (d > 11 && t > 6) { this.stood = false; this.#go('stand'); } }
    else if (this.state === 'down') { lie = 1; if (come) this.#go('up'); else if (t > 2.2) this.#go('roll'); }
    else if (this.state === 'roll') { lie = 1; const u = t / this.long, e = smooth(0, 0.12, u) * smooth(1, 0.88, u); roll = a.side * e * (1.95 + 0.75 * Math.sin(t * 2.9)); kick = e; if (Math.random() < dt * 6 * e) this.dust.puff(a.pos.x, a.pos.y, a.pos.z, rnd(1.1, 1.9)); if (Math.random() < dt * 10 * e && d < 60) G.particles.dust(tmp.copy(a.pos), 3, POWDER); if ((this.rub2 = (this.rub2 || 0) - dt) < 0) { this.rub2 = rnd(0.5, 0.9); G.audio.hiss({ f0: 420, f1: 230, t: 0.35, g: 0.12 * this.ear(a.pos, 45), q: 0.6 }); } if (u >= 1 || (come && e > 0.9)) this.#go(u >= 1 || !come ? 'up' : 'back'); }
    else if (this.state === 'back') { lie = 1; if (t > 0.7) this.#go('up'); }
    else if (this.state === 'up') { if (t > 1.5) this.#go('shake'); }
    else if (this.state === 'shake') { shake = smooth(0, 0.2, t) * smooth(1.5, 1.1, t); ears = -0.5; if (Math.random() < dt * 9 * shake) this.dust.puff(a.pos.x, a.pos.y + 0.6, a.pos.z, rnd(0.8, 1.3), 0.8); if (t - dt <= 0.3 && t > 0.3) for (let i = 0; i < 5; i++) G.audio.hiss({ f0: 300, f1: 200, t: 0.08, g: 0.10 * this.ear(a.pos, 35), q: 0.6, delay: i * 0.12 }); if (t > 1.6) { this.#go(come ? 'aside' : 'stand'); this.stood = false; } }
    a.v = damp(a.v, want, 4, dt); if (goal != null) a.yaw = dampAngle(a.yaw, goal, 1.8, dt); a.roll = damp(a.roll, roll, 7, dt); if (a.v > 0.02 && a.lie < 0.1) F.step(a, dt, 0.45); else a.pos.y = this.floor(a.pos.x, a.pos.z); a.bray = Math.max(0, a.bray - dt); const B = a.bray > 0 ? a.called - a.bray : -1, blow = B >= 0 && this.donkeys.breath(B);
    a.pose(dt, a.v > 0.05 ? a.v : 0, { down: eat, lie, ears: B >= 0 ? -0.4 : ears, yaw: B >= 0 || lie ? 0 : look, raise: B >= 0 ? 1 : 0, jaw: blow ? (blow[2] ? 0.55 : 1) : 0 }); a.detail(C.distanceTo(a.pos));
    // On its back the belly is up, and the legs wave about
    const r = a.roll, over = smooth(0.5, 1.5, Math.abs(r)); if (over > 0.01) for (const [j, n] of LEGS.entries()) { const f = n[0] === 'f', w = Math.sin(t * 6.3 + j * 1.9) * 0.35 * kick; a.b[n].rotation.x = lerp(a.b[n].rotation.x, (f ? -0.55 : 0.35) + w, over); a.b[n + '2'].rotation.x = lerp(a.b[n + '2'].rotation.x, f ? 1.35 + w : -0.9 + w, over); } if (over > 0.01) { a.b.neck.rotation.x += over * 0.62; a.b.head.rotation.x -= over * 0.25; for (const [e, q] of [['el', 1], ['er', -1]]) a.b[e].rotation.set(lerp(a.b[e].rotation.x, -1.15, over), 0, q * -0.25 * over); } const g = a.group, mid = 0.28, low = Math.cos(r) > 0 ? mid * Math.cos(r) + 0.18 * Math.abs(Math.sin(r)) : 0.175 * -Math.cos(r) + 0.18 * Math.abs(Math.sin(r)); g.rotation.set(Math.abs(r) > 0.01 ? 0 : a.lean || 0, a.yaw, r + Math.sin(t * 46) * 0.055 * shake, 'YXZ'); const up = low - Math.cos(r) * mid, sx = Math.sin(r) * mid; g.position.set(a.pos.x + Math.cos(a.yaw) * sx, a.pos.y + (Math.abs(r) > 0.01 ? up : 0), a.pos.z - Math.sin(a.yaw) * sx);
    if (!p.host) F.block(a, p, 0.44, 0.9, lie ? [0.5, 0.1, -0.35] : [0.3, -0.35]);
  }
}
