import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { recall } from '../../core/pockets.js';
import { flat } from '../../entities/follower.js';
import { woof } from '../../entities/kevinMoves.js';

// What her friends make of Jake's playing, and the coin she can leave him.
// Kevin cannot keep still when a song begins. The fox pup gets up on Jake's shoulder by way of the little amp. The lizard climbs onto the guitar itself, and nods when Jake taps his foot.
// All three stop when she walks on, and when the fog comes. Each has its own small program: for the two on four legs it is a job (follower.js), for the lizard it is `by` while he is lent (anole.js).

const V = THREE.Vector3, PI = Math.PI, UP = new V(0, 1, 0), tmp = new V(), q0 = new THREE.Quaternion(), rnd = (a, b) => a + (b - a) * Math.random();
/** Where things lie in the case, in its own frame: x along it, z to the front. The heap of bills, and the coin */
const MONEY = [0.235, 0.117, -0.06], COIN = [0.335, 0.121, 0.085], STAND = [0.34, 0.56];
/** The top of the amp, and where one jumps up to it from */
const AMP = [0.72, 0.281, -0.02], FROM = [[0.95, 0.52], [0.7, 0.62], [1.22, 0.2]];

/** An old yellow coin from Romania: fifty lei */
export function lei() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#c79a3e'; g.fillRect(0, 0, S, S); g.strokeStyle = '#8a6420'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 55, 0, 7); g.stroke(); g.strokeStyle = '#ecca78'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.stroke(); g.textAlign = 'center';
  for (const [d, k] of [[1.6, '#6f4d14'], [-1.2, '#f4dc94'], [0, '#a97c2b']]) { g.fillStyle = k; g.font = 'bold 50px Georgia, serif'; g.fillText('50', 64 + d, 68 + d); g.font = 'bold 21px Georgia, serif'; g.fillText('LEI', 64 + d, 92 + d); } for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(70,46,12,${0.04 + (i % 4) * 0.02})`; g.beginPath(); g.arc((i * 53) % S, (i * 89) % S, 2 + (i % 5), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.34, metalness: 0.3 }), rim = new THREE.MeshStandardMaterial({ color: 0xb98c35, roughness: 0.38, metalness: 0.3 }), m = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.0034, 40), [rim, face, face]); m.castShadow = m.receiveShadow = true; m.userData.noWall = true; return m;
}

export class Pals {
  constructor(jake) {
    this.j = jake; this.level = jake.level; this.game = jake.game; this.calm = 0; this.rest = { kevin: 0, pup: 0, anole: 0 }; this.now = {}; this.money = this.inCase(...MONEY); this.caseYaw = Math.atan2(...this.#dir(1, 0));
    this.coin = lei(); this.coin.visible = this.given; this.lay(1); this.level.scene.add(this.coin); this.#hoard();
    // Whoever has had the tin open before the coin could be kept has it all the same
    const P = this.game.pockets; if (!this.given && !P.has('lei') && recall('catexplorer_level_market').some((t) => t.split('.').includes('+uc_coins'))) P.add('lei');
  }
  get given() { return this.game.noted('jk_tip'); }
  get has() { return this.game.pockets.has('lei'); }
  /** A place in the case, out in the world */
  inCase(x, y, z, out = new V()) { out.set(x, y, z).applyMatrix4(this.j.caseM); return this.j.place(out.x, out.y, out.z, out); }
  #dir(x, z) { const a = this.inCase(0, 0, 0), b = this.inCase(x, 0, z); return [b.x - a.x, b.z - a.z]; }
  /** He has had a good day: a small heap of bills, higher in the middle */
  #hoard() { const o = new THREE.Object3D(), n = 15, m = new THREE.InstancedMesh(this.j.bills.geometry, this.j.bills.material, n), c = (this.top = this.inCase(MONEY[0] + 0.012, 0, MONEY[2] + 0.03)), R = (i, k) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5) % 1 + 1) % 1; for (let i = 0; i < n; i++) { const u = i / n, r = (1 - u) * 0.1, a = i * 2.4; o.position.set(c.x + Math.sin(a) * r, this.j.pos.y + 0.09 + u * 0.022, c.z + Math.cos(a) * r); o.rotation.set((R(i, 1) - 0.5) * 0.24, R(i, 2) * 6.3, (R(i, 3) - 0.5) * 0.24); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.castShadow = m.receiveShadow = true; m.userData.noWall = true; m.frustumCulled = false; this.level.scene.add(m); this.heap = m; }

  // ---- The coin
  /** u: 0 has just left her mouth, 1 lies there */
  lay(u, from) { const c = this.coin, to = this.inCase(...COIN, tmp); if (u >= 1 || !from) { c.position.copy(to); c.rotation.set(0.1, this.caseYaw + 0.5, -0.06); return; } const f = clamp(u / 0.3), s = clamp((u - 0.3) / 0.7); c.position.lerpVectors(from, to, f ** 2); c.position.y = lerp(from.y, to.y, f * f) + (s > 0 ? Math.sin(s * PI) * 0.02 * (1 - s) : 0) + 0.018 * (1 - s) * (f < 1 ? 0 : 1); c.rotation.set(0.1 + (1 - s) * 1.15 * Math.cos(s * 26), this.caseYaw + 0.5 + s * 22, (1 - s) * 1.15 * Math.sin(s * 26) - 0.06 * s); }
  target(p) { if (!this.has || p.host || !p.grounded || p.model.held || this.j.rest_ > 0) return null; const d = Math.hypot(this.money.x - p.pos.x, this.money.z - p.pos.z); return d > 1.25 ? null : { pos: this.money, label: 'Leave the old coin', range: 1.25, weight: -0.9, act: () => this.give() }; }
  /** She goes to the case, bends down and lets it drop. After that Jake has something to say */
  give() {
    const p = this.game.player; if (!this.has || !p.grounded || p.host) return false; this.from = p.pos.clone(); this.stand = this.inCase(STAND[0], 0, STAND[1]); this.stand.y = this.level.physics.ground(this.stand.x, this.stand.z, p.pos.y + 0.3).y; this.way = Math.atan2(this.money.x - this.stand.x, this.money.z - this.stand.z); this.t = 0; this.fell = null; this.walk = Math.max(0.35, flat(this.from, this.stand) / 1.5); const c = lei(); c.scale.setScalar(1); p.model.carry(c); c.position.set(0, -0.016, 0.124); c.rotation.set(0.25, 0, 0); this.exit = false; this.view = { yaw: this.caseYaw - PI / 2 - 1.2, pitch: 0.5, dist: 1.5, look: this.inCase(0.28, 0.22, 0.16), fov: 44 }; p.attach(this); this.game.hud.hush(); return true;
  }
  control(dt, p) {
    const t = (this.t += dt), w = this.walk, G = this.game, u = smooth(0, w, t), go = t < w, at = t - w; p.pos.lerpVectors(this.from, this.stand, u); p.hostSpeed = go ? 1.3 : 0; const to = go && flat(p.pos, this.stand) > 0.25 ? Math.atan2(this.stand.x - p.pos.x, this.stand.z - p.pos.z) : this.way; p.yaw = dampAngle(p.yaw, to, 9, dt); p.pose = go ? 'walk' : at < 0.95 ? 'sip' : at < 1.3 ? 'stand' : 'sit'; (p.gaze ||= new V()).copy(at < 1.7 ? this.money : this.j.mid).y += at < 1.7 ? 0 : 0.5;
    if (!this.fell && at > 0.62) { this.fell = p.model.held ? p.model.held.getWorldPosition(new V()) : this.money.clone().setY(this.money.y + 0.15); p.model.carry(null); this.coin.visible = true; this.drop = 0; const A = G.audio; for (const [d, f] of [[0.16, 4300], [0.3, 4150], [0.4, 4380], [0.47, 4220], [0.53, 4300]]) A.tone({ f, t: 0.09, g: 0.03, type: 'triangle', delay: d }); this.#paid(); }
    if (this.fell) { this.drop += dt; this.lay(this.drop / 0.75, this.fell); } return at < 2.1;
  }
  #paid() { const G = this.game, first = !this.given; this.again = !first; G.lose('lei'); G.note('jk_tip'); if (first) this.j.earn(4, 'A tip for Jake', this.money); G.particles.sparkle(this.money, 8, [2.2, 1.6, 0.8], 0.25); }
  released(p) { p.hostSpeed = 0; p.gaze = null; if (p.model.held) p.model.carry(null); this.lay(1); this.view = null; if (this.fell) this.j.thanks(this.again); }

  // ---- The three of them
  get past() { return !!this.level.fog?.past; }
  /** Is this one here, and free? */
  #free(k) { const G = this.game, b = G[k], P = G.buddies.pairs; if (!b?.on || !b.group.visible || P?.now?.names.includes(k) || P?.back || G.orb?.now?.who === k) return false; if (k === 'anole') return b.mode === 'ride' || b.mode === 'bask'; return !b.held && !b.bye && b.gone <= 0 && !(b.fear > 0) && !(b.soaked > 0.6) && (!b.job || (b.loose === true && !['orb', 'press'].includes(b.act?.kind || (b.act ? 'orb' : '')))); }
  update(dt) {
    const G = this.game, j = this.j, p = G.player, d = j.far(p); this.coin.visible = this.heap.visible = d < 60; if (!this.given && !this.fell) this.coin.visible = false; if (G.state !== 'play' || p.host === this) return; for (const k in this.rest) this.rest[k] -= dt; this.calm = p.host || p.speed < 1 ? this.calm + dt : 0; if (!j.plays || this.past || d > 9 || (p.host && p.host.chase)) return;
    if (d < 7.5 && this.rest.kevin < 0 && this.#free('kevin')) { this.rest.kevin = 6; this.kevin(G.kevin); } if (d < 4.5 && this.calm > 2.2 && this.rest.pup < 0 && this.#free('pup')) { this.rest.pup = 9; this.pup(G.pup); } if (this.calm > 1.4 && this.rest.anole < 0 && flat(p.pos, j.pos) < 3.4 && this.#free('anole')) { this.rest.anole = 6; this.lizard(G.anole); }
  }
  /** The first time one of them does it */
  #first(k, label, pos) { const G = this.game, n = 'jk_' + k; if (G.noted(n)) return; G.note(n); this.j.earn(1, label, pos); }
  /** Back to her, on its own feet */
  #home(f) { const p = this.game.player; f.act = null; if (flat(f.pos, p.pos) > 1.5 || p.host) f.dash(p.host && !p.host.chase ? f.beside(p) : null); return null; }

  // ---- Kevin
  /** A place in front of Jake with room for a dog, or null */
  #spot(K, x, z) { const q = this.j.place(x, 0, z), y = K.footing(q.x, q.z, K.pos.y); return y === null ? null : q.setY(y); }
  /** Somewhere to run to: open all the way, not through her, nor into the camera */
  #goal(K, w) {
    const p = this.game.player.pos, c = this.game.camera.position, P = K.pos, clear = (o, b, r) => { const dx = b.x - P.x, dz = b.z - P.z, u = clamp(((o.x - P.x) * dx + (o.z - P.z) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(P.x + dx * u - o.x, P.z + dz * u - o.z) > Math.min(r, flat(P, o) - 0.03); }; let best = null, least = 1e9;
    for (let i = 0; i < 16; i++) { const q = this.#spot(K, rnd(-2.8, 2.7), rnd(1.15, 4.8)); if (!q) continue; const d = flat(P, q), turn = Math.abs(wrapAngle(Math.atan2(q.x - P.x, q.z - P.z) - w)); if (d < 1.6 || d > 4.6 || !clear(p, q, 0.72) || !clear(c, q, 0.7) || !K.open(P, q)) continue; const cost = Math.abs(turn - 1.1) + Math.abs(d - 3) * 0.35 + rnd(0, 0.9); if (cost < least) { least = cost; best = q; } } return best;
  }
  kevin(K) {
    const G = this.game, j = this.j, p = G.player, P = K.pos, A = G.audio, how = {}, see = new V(), ahead = new V(), face = () => see.copy(j.mid).setY(j.mid.y + 0.25); let t = 0, plan = ['ears', 'run', 'spin', 'run', 'bow', 'hop', 'listen'], step = plan.shift(), v = 0, w = K.yaw, legs = 4, to = null, lost = 0, bad = 0, said = 0, quiet = 0, song = j.song, next = 9, seat = null, side = 1, lean = 0;
    const h = (o) => Object.assign(how, { pose: 'stand', speed: 0, look: null, nose: null, paw: null, wag: 1, pant: undefined, cock: undefined, eyes: undefined, jaw: 0, cross: 0, shiver: undefined, up: 0, tilt: 0, lean: 0, lying: false, quiet: false, free: false, then: null }, o), on = () => { step = plan.shift() || 'listen'; t = 0; said = 0; to = seat = null; bad = 0; legs = Math.round(rnd(3, 5)); w = K.yaw; }, turn = (q, dt, k = 8) => { K.yaw = dampAngle(K.yaw, Math.atan2(q.x - P.x, q.z - P.z), k, dt); }, bark = (g) => { woof(A, g * smooth(16, 3, flat(P, p.pos))); K.dog.bark(); j.glance(P, 1.6); };
    K.act = null; K.send((dt) => {
      t += dt; quiet = j.plays ? 0 : quiet + dt; if (this.past || !K.on || j.far(p) > 9.5 || quiet > 9 || K.fear > 0 || (p.host && p.host.chase)) { this.rest.kevin = 4; return this.#home(K); } K.joy = Math.max(K.joy, 1);
      if (j.plays && song !== j.song) { song = j.song; plan = ['ears', 'run', 'spin', 'run', 'bow', 'hop', 'listen']; on(); } else if (quiet > 0 && quiet - dt <= 0) { plan = ['hop', 'listen']; on(); }
      if (step === 'ears') { turn(j.pos, dt); if (!said && t > 0.55) { said = 1; bark(0.8); } if (t > 1.05) { this.#first('kevin', 'Kevin likes this one', P.clone().setY(P.y + 0.6)); on(); } return h({ look: face(), cock: t < 0.5 ? 0.42 : 0, pose: t > 0.72 ? 'bow' : 'stand' }); }
      if (step === 'run') {
        if (!to) { to = legs-- > 0 ? this.#goal(K, w) : null; lost = 0; if (!to) { if (v > 1.2 && legs < 0) { v = damp(v, 0, 9, dt); ahead.set(P.x + Math.sin(w) * 0.5, P.y, P.z + Math.cos(w) * 0.5); K.walk(ahead, v, dt, true); return h({ speed: v, tilt: 0.05 }); } on(); return h({ speed: v }); } }
        const e = wrapAngle(Math.atan2(to.x - P.x, to.z - P.z) - w), s = clamp(e, -7 * dt, 7 * dt); w += s; v = damp(v, 5.9 * (1 - 0.5 * Math.min(1, Math.abs(e) / 2)), 4, dt); lean = damp(lean, -clamp(s / (dt || 1) / 7, -1, 1) * 0.17 * smooth(2, 5, v), 8, dt); ahead.set(P.x + Math.sin(w) * 0.6, P.y, P.z + Math.cos(w) * 0.6); lost = K.walk(ahead, v, dt, true) ? Math.max(0, lost - dt) : lost + dt; if (flat(P, to) < 0.55 || t > 12) to = null; else if (lost > 0.22) { to = null; if (++bad > 3) { on(); return h({}); } } return h({ speed: v, lean, wag: 0.4, jaw: 0.25 }); }
      if (step === 'spin') { if (t < dt * 1.5) side = Math.random() < 0.5 ? 1 : -1; const k = smooth(0, 0.2, t) * smooth(1.5, 1.2, t); K.yaw += side * 9.5 * k * dt; if (!said && t > 0.6) { said = 1; bark(0.6); } if (t > 1.5) on(); return h({ speed: 1.9 * k, lean: -side * 0.12 * k }); }
      if (step === 'bow') { turn(j.pos, dt, 10); if (!said && t > 0.6) { said = 1; bark(0.75); } if (t > 1.5) on(); return h({ pose: t > 0.15 ? 'bow' : 'stand', look: face() }); }
      if (step === 'hop') { j.says('kevin', () => !!K.job && j.plays); turn(j.pos, dt, 8); const n = Math.floor(t / 0.46), u = (t % 0.46) / 0.36; if (said <= n && u > 0.1 && u < 1) { said = n + 1; if (n % 2 === 0) bark(0.6); } if (t > 1.84) { on(); return h({ look: face() }); } return u < 1 ? h({ pose: 'leap', free: true, up: Math.sin(u * PI) * 0.2, look: face(), jaw: u < 0.6 ? 0.4 : 0 }) : h({ look: face() }); }
      // He sits down in the first row, for as long as he can stand it
      if (!seat) { next = rnd(9, 17); for (const [x, z] of [[0.95, 1.75], [0.35, 1.75], [-0.35, 1.9], [0.7, 2.5], [-0.9, 2.2], [0, 2.7]]) { const q = this.#spot(K, x, z); if (q && flat(q, p.pos) > 0.85 && K.free(q.x, q.z) && K.open(P, q)) { seat = q; break; } } seat ||= P.clone(); v = 0; lost = 0; }
      const d = flat(P, seat); if (d > 0.12 && lost < 0.5 && t < 6) { v = damp(v, clamp(d * 2.4, 0.5, 2.6), 6, dt); lost = K.walk(K.round(seat, 0.75, ahead), v, dt, true) ? 0 : lost + dt; next = Math.max(next, t + 7); return h({ speed: v, look: face() }); }
      turn(j.pos, dt, 4); if (j.plays && t > next) { plan = Math.random() < 0.5 ? ['bow', 'run', 'hop', 'listen'] : ['run', 'spin', 'hop', 'listen']; on(); } const k = Math.sin(t * 1.15); return h({ pose: t < 0.3 ? 'stand' : 'sit', look: face(), wag: j.plays ? 0.9 : 0.4, cock: k > 0.35 ? 0.42 : k < -0.35 ? -0.42 : 0, pant: 0.5 });
    });
  }

  // ---- The fox pup
  /** The top of his left shoulder */
  #shoulder(out) { const p = this.j.p; p.on_(7, 0, 0, 0, out); const n = p.on_(4, 0, 0, 0, tmp); return out.lerp(n, 0.3).setY(out.y + SHOULDER); }
  pup(F) {
    const G = this.game, j = this.j, p = G.player, P = F.pos, A = G.audio, how = {}, eye = new V(), from = new V(), up = new V(), amp = j.place(...AMP), flatYaw = j.yaw + 0.3; let t = 0, step = 'go', v = 0, lost = 0, yip = 0, start = null, late = 0, quiet = 0;
    for (const [x, z] of FROM) { const q = j.place(x, 0, z), y = F.footing(q.x, q.z, P.y); if (y !== null) { start = q.setY(y); break; } } if (!start || !j.p) { this.rest.pup = 3; return; }
    const h = (o) => Object.assign(how, { pose: 'stand', speed: 0, look: null, up: 0, tilt: 0, lean: 0, lying: false, free: false, then: null }, o), to = (s) => { step = s; t = 0; from.copy(P); }, turn = (a, dt, k = 9) => { F.yaw = dampAngle(F.yaw, a, k, dt); }, at = (q) => Math.atan2(q.x - P.x, q.z - P.z), leap = (q, secs, high, dt, yaw) => { const u = Math.min(1, t / secs); P.lerpVectors(from, q, u); P.y = lerp(from.y, q.y, u) + Math.sin(u * PI) * high; turn(yaw ?? Math.atan2(q.x - from.x, q.z - from.z), dt, 10); return u >= 1; };
    F.send((dt) => {
      t += dt; quiet = j.plays ? 0 : quiet + dt; const off = this.past || !F.on || j.far(p) > 6.5 || quiet > 9 || (p.host && p.host.chase);
      if (step === 'go') { if (off) return this.#home(F); const d = flat(P, start); v = damp(v, clamp(d * 3, 0.8, 3.4), 7, dt); lost = F.walk(F.round(start, 0.62, eye), v, dt, true) ? 0 : lost + dt; if (d < 0.1) to('look'); else if (lost > 0.6 || t > 7) { this.rest.pup = 8; return this.#home(F); } return h({ speed: v }); }
      if (step === 'look') { turn(at(amp), dt); if (t > 0.55) { to('up'); A.jump?.(); } return h({ pose: t > 0.2 ? 'crouch' : 'stand', look: eye.copy(amp) }); }
      if (step === 'up') { if (leap(amp, 0.36, 0.2, dt)) { P.copy(amp); to('amp'); A.thud?.(0.15); } return h({ pose: 'pounce', free: true }); }
      if (step === 'amp') { P.copy(amp); turn(j.yaw - PI / 2, dt, 7); if (off) { to('down2'); return h({ pose: 'sit', free: true }); } if (!yip && t > 0.45) { yip = 1; F.yip(0.5); } this.#shoulder(up); if (t > 1.15) { to('up2'); A.jump?.(); } return h({ pose: t > 0.6 ? 'crouch' : 'stand', free: true, look: eye.copy(up), tilt: t > 0.6 ? -0.16 : 0, up: t > 0.75 ? Math.abs(Math.sin(t * 15)) * 0.006 : 0 }); }
      if (step === 'up2') { if (leap(this.#shoulder(up), 0.46, 0.16, dt, t > 0.22 ? flatYaw : j.yaw - PI / 2)) { to('sit'); j.glance(j.place(0.55, 1.35, 0.6, eye.clone()), 2.4); this.#first('pup', 'The best seat', up.clone().setY(up.y + 0.25)); j.says('pup', () => step === 'sit' && !!F.job); } return h({ pose: 'pounce', free: true }); }
      if (step === 'sit') {
        P.copy(this.#shoulder(up)); const beat = (j.tap || 0) / 0.2, s = Math.sin(t * 2.1); turn(flatYaw + 0.12 * Math.sin(t * 0.5), dt, 6); late = off ? late + dt : 0; if (late > 0.15 || (off && quiet > 9)) { to('down1'); F.yip(0.4); return h({ pose: 'crouch', free: true }); } if (yip < 2 && t > 0.9) { yip = 2; F.yip(0.5); } const k = t % 11, look = k < 4 ? j.place(1.2, 0.7, 3.4, eye) : k < 7 ? eye.set(p.pos.x, p.pos.y + 0.35, p.pos.z) : k < 9 ? j.place(0.45, 0.95, 0.45, eye) : j.place(-1.6, 0.9, 3, eye); return h({ pose: 'sit', free: true, look, lean: s * 0.045, tilt: beat * 0.05, up: (j.sway || 0) * 0.3 }); }
      if (step === 'down1') { if (leap(amp, 0.4, 0.08, dt)) { P.copy(amp); to('down2'); A.thud?.(0.15); } return h({ pose: 'pounce', free: true }); }
      if (t < 0.25) { P.copy(amp); from.copy(P); turn(at(start), dt, 12); return h({ pose: 'crouch', free: true }); } const u = Math.min(1, (t - 0.25) / 0.34); P.lerpVectors(from, start, u); P.y += Math.sin(u * PI) * 0.1; turn(Math.atan2(start.x - from.x, start.z - from.z), dt, 12); if (u >= 1) { P.copy(start); A.footstep?.('stone', 0.3); this.rest.pup = 5; return this.#home(F); } return h({ pose: 'pounce', free: true });
    });
  }

  // ---- The lizard, up on the shoulder of the guitar
  /** Where he lies on the guitar, and which way: [out of the wood, toward his head]. In the frame of the guitar, which sways */
  #perch(pos, q) { const m = this.j.box.matrix, P = PERCH; pos.set(...P.at).applyMatrix4(m); const n = nn.set(...P.out).transformDirection(m), f = ff.set(...P.head).transformDirection(m); f.addScaledVector(n, -f.dot(n)).normalize(); q.setFromRotationMatrix(mm.makeBasis(ss.crossVectors(n, f), n, f)); return pos; }
  lizard(A) {
    const G = this.game, j = this.j, p = G.player, g = A.group, foot = j.place(0.3, 0, 0.86), from = g.position.clone(), q1 = g.quaternion.clone(), q2 = new THREE.Quaternion(), mark = new V(), knee = new V(); foot.y = this.level.physics.ground(foot.x, foot.z, j.pos.y + 0.3).y; let t = 0, step = A.mode === 'bask' ? 'run' : 'off', quiet = 0, seen = 0, song = null, fan = 0;
    const to = (s) => { step = s; t = 0; from.copy(g.position); q1.copy(g.quaternion); G.audio.hiss({ f0: 2300, f1: 1500, t: 0.07, g: 0.014, q: 0.8 }); }, level = (a) => q2.setFromAxisAngle(UP, a), leap = (dt, h, q, secs, high) => { const u = Math.min(1, t / secs); g.position.lerpVectors(from, q, u); g.position.y += Math.sin(u * PI) * high; g.quaternion.slerpQuaternions(q1, q2, smooth(0, 0.85, u)); g.visible = true; h.cling = 0.3; h.v = 0.5; A.body.pose(dt, h); A.pos.copy(g.position); return u >= 1; }, lap = () => j.p.on_(15, 0, 0, 0, knee).setY(knee.y + 0.075);
    A.lend((dt, h) => {
      t += dt; quiet = j.plays ? 0 : quiet + dt; const off = this.past || flat(p.pos, j.pos) > 4.6 || quiet > 9 || (p.host && p.host.chase), up = step === 'knee' || step === 'hop' || step === 'lie'; if (off && step !== 'off' && !up && step !== 'back') { this.rest.anole = 4; A.by = null; A.down(); return; } if (off && up) to('back');
      if (step === 'back') { level(j.yaw); if (leap(dt, h, foot, 0.42, 0.1)) { this.rest.anole = 4; A.pos.copy(foot); A.n.copy(UP); A.by = null; A.down(); } return; }
      if (step === 'off') { if (flat(from, foot) < 0.55) { to('knee'); return; } if (t <= dt * 1.5) { const d = flat(p.pos, foot) || 1, k = Math.min(0.42, d) / d; mark.set(p.pos.x + (foot.x - p.pos.x) * k, 0, p.pos.z + (foot.z - p.pos.z) * k); mark.y = this.level.physics.ground(mark.x, mark.z, p.pos.y + 0.15).y; } const a = Math.atan2(foot.x - mark.x, foot.z - mark.z); level(a); if (leap(dt, h, mark, 0.34, 0.08)) { A.pos.copy(mark); A.yaw = a; A.v = 0; A.n.copy(UP); step = 'run'; t = 0; } return; }
      if (step === 'run') { const ok = A.walk(foot, clamp(flat(A.pos, foot) * 4, 0.9, 3.2), dt); h.v = A.v; h.look = 0; A.stand(dt, h); if (flat(A.pos, foot) < 0.08 || (!ok && t > 0.8) || t > 4) to('knee'); return; }
      if (step === 'knee') { level(j.yaw + PI - 0.5); if (leap(dt, h, lap(), 0.34, 0.14)) to('wait'); return; }
      if (step === 'wait') { g.position.copy(lap()); g.quaternion.copy(level(j.yaw + PI - 0.5)); h.tilt = 0.4; A.body.pose(dt, h); A.pos.copy(g.position); if (t > 0.5) to('hop'); return; }
      if (step === 'hop') { if (leap(dt, h, this.#perch(knee, q2), 0.3, 0.07)) { step = 'lie'; t = 0; A.v = 0; G.audio.tone({ f: 190, f1: 150, t: 0.12, g: 0.03, type: 'triangle' }); this.#first('anole', 'On the guitar', g.position); j.glance(g.position, 2.2); j.says('anole', () => A.by && A.mode === 'lent'); } return; }
      // He holds on to the wood and lets himself be rocked. When Jake taps his foot he nods, and when a song begins he shows his throat fan
      this.#perch(g.position, g.quaternion); A.pos.copy(g.position); if (j.plays && song !== j.song) { song = j.song; if (t > 0.5) { A.bow(); fan = 0; } } if ((fan += dt) > 15) { fan = rnd(-6, 2); A.bow(); } const show = A.nodT >= 0, lazy = t % 19 < 11; h.v = 0; h.flat = smooth(0.3, 1.2, t); h.cling = PERCH.cling; h.curl = PERCH.curl; h.bend = PERCH.bend; if (!show) h.nod = lazy ? 0 : clamp((j.tap || 0) / 0.2) * 0.85; h.tilt = show ? 0.1 : lazy ? -0.05 : 0.2; h.look = seen = damp(seen, lazy ? 0 : Math.sin(t * 0.9) * 0.7, 3, dt); h.doze = !show && !j.plays && quiet > 3; g.visible = true; A.body.pose(dt, h);
    });
  }
}
const SHOULDER = 0.055;
const PERCH = { at: [0.125, 0.137, 0], out: [0.05, 1, 0], head: [1, 0, 0], cling: 0.8, curl: 0.6, bend: 0 };
const nn = new V(), ff = new V(), ss = new V(), mm = new THREE.Matrix4();
