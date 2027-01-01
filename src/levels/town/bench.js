import * as THREE from 'three';
import { damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Gulls } from '../gulls.js';
import { Toy } from '../toy.js';
import { sitting } from './sit.js';
import { Person, wear } from './wear.js';
import { deckAt, onPier, pierAt, WALK } from './wharf.js';

// The benches in front of Town Hall and out on the pier. People have always sat here and looked at everybody who walks by. Who is on the bench makes room for a cat, and has one hand free.

const V3 = THREE.Vector3, PI = Math.PI, a3 = new V3(), b3 = new V3(), c3 = new V3(), SEAT = 0.455, CANVAS = '#e9e4d8', WHITE = '#ece6d8';
/** [bench in level.benches, who and where: [figure, clothes, meters along the bench, what is in the hand, on which side there is room: 1 left, -1 right]], rank: how soon they stay at home on a slow machine */
const SITS = [
  { b: 12, rank: 1, who: [['m7', { cloth: 'palms', hat: '#e2cfa0', band: '#3a5a4a', legs: '#7a8a9a', shoe: '#8a5a3a' }, 0.75, 'cup', 1], ['m3', { top: '#e7c35a', legs: '#4f6f86', shoe: CANVAS }, 0.02, 'cup', -1]] },
  { b: 13, rank: 2, who: [['w5', { top: '#3f7f86', hair: '#d2d2d0', legs: WHITE, shoe: '#a8845a' }, -0.5, 'phone', 1]] },
  { b: 16, rank: 1, who: [['w4', { cloth: 'patches', legs: '#6f86a6', shoe: '#c04a3c' }, -1.35, 'cup', 1]] },
  { b: 17, rank: 2, who: [['m8', { cloth: 'shells', legs: '#d8cdb2', shoe: '#22252a' }, 0.5, null, 1], ['m6', { top: '#4f8f8a', legs: '#33405a', shoe: CANVAS }, -0.16, 'phone', -1]] },
  { b: 10, rank: 3, who: [['w6', { top: '#c86f8a', hat: '#e6d3a6', band: '#2f4a6a', legs: WHITE, shoe: '#7a5236' }, 0.3, 'phone', -1]] },
  { b: 20, rank: 2, who: [['w1', { cloth: 'dots', legs: '#9db4c9', shoe: '#b98a5a' }, 0.55, 'cup', 1], ['m1', { top: '#b9c7a6', print: 'ptown', hat: '#2f4a72', band: '#2f4a72', legs: '#c9b48c', shoe: '#8a8f94' }, -0.16, 'cup', -1]] },
  { b: 2, rank: 1, who: [['w7', { cloth: 'breton', hair: '#6a3a2a', legs: '#c9a24a', shoe: CANVAS }, 0.44, 'cup', -1]] },
  { b: 5, rank: 2, who: [['m5', { top: '#5a7a9a', legs: '#d8cdb2', shoe: '#7a4a32' }, -0.42, null, 1]] },
];
/** Where the gulls of the harbor stand. On the posts beside the road [meters out on the pier], at the very end of the pier [meters out, to the side], and on the sand beside it */
const POSTS = [56.7, 83.4, 110.1, 163.5, 225.8, 270.3], FAR = [[375, -3.4], [378.5, 2.6], [381, 4.6], [376.5, 0.2], [387, 1.5]], SAND = [[70, -24], [73, -27.5], [76.5, -25], [68, -31], [82, -29], [79, -33]];

export class Benches extends Toy {
  exit = 'Hop down';
  constructor(level) { super(level, 'bench'); level.activities.push({ id: 'bench', name: 'The benches', hint: 'In front of Town Hall and out on the pier, people sit and look at everybody. There is room beside them', cap: 12, got: 0 }); level.toys.push(this); this.rest = 0; }
  join(crowd) {
    const L = this.level, ph = L.physics, cup = this.#cup(), phone = this.#phone(); this.all = []; SITS.forEach(({ b, who, rank }, n) => {
      const q = L.benches[b]; if (!q) return; const made = who.map(([fig, w, u, has, room]) => {
        const p = crowd.add(new Person(crowd, fig, wear(fig, w), 0.97 + ((this.all.length * 37) % 7) * 0.01)), c = Math.cos(q.yaw), s = Math.sin(q.yaw), d = -0.03; p.pos.set(q.x + u * c + d * s, 0, q.z - u * s + d * c); const low = b < 10 ? WALK : L.heightAt(p.pos.x + s * 0.5, p.pos.z + c * 0.5), high = q.y - 0.46 + SEAT - low; /* the ground is not level, and the feet are in front of the bench */ p.pos.y = low; p.yaw = p.home = q.yaw + room * -0.06; p.rank = rank; p.play('rest', true); p.idle = 2 + ((this.all.length * 1.7) % 5); sitting(p, high, { knees: 0.08 + (fig[0] === 'm' ? 0.08 : 0), feet: [0.16 - (this.all.length % 3) * 0.12, (this.all.length % 2) * 0.14 - 0.04], back: -0.05 });
        p.body = ph.addCylinder({ x: p.pos.x, z: p.pos.z, r: 0.17, top: q.y + 0.75, bottom: q.y - 0.46, tag: 'nocam' }); p.body.soft = true; const e = { p, n, q, u, room, high, spot: new V3(q.x + (u + room * 0.53) * c, q.y + 0.005, q.z - (u + room * 0.53) * s), pet: 0, near: 0, bite: 3 + this.all.length * 1.9, has };
        // `free`: the hand on the cat's side, `full`: the other one
        const near = room > 0 ? 'L' : 'R', away = room > 0 ? 'R' : 'L', k = room, arm = (s) => ({ at: new V3(s * 0.13, 0.6, 0.27), z: new V3(-s * 0.45, -0.25, 0.85), y: new V3(s * 0.1, 1, 0.2), out: 0.7 }); p.arms = { [near]: (e.free = arm(k)), [away]: (e.full = arm(-k)) }; p.reach = { L: 1, R: 1 }; e.side = -k;
        if (has) { const g = (has === 'cup' ? cup : phone).clone(); g.traverse((o) => { o.userData.noWall = true; }); L.scene.add(g); e.g = g; if (has === 'cup') Object.assign(e.full, { at: new V3(-k * 0.13, 0.69, 0.3), z: new V3(k * 0.45, 0.1, 0.9), y: new V3(-k * 0.9, 0.15, 0.35), out: 0.5 }); else Object.assign(e.full, { at: new V3(-k * 0.05, 0.82, 0.3), z: new V3(k * 0.42, 0.62, 0.66), y: new V3(-k * 0.5, -0.5, 0.7), out: 0.45 }); p.after = () => this.#holds(e); } this.all.push(e); return e;
      }); if (made.length > 1) { made[0].pal = made[1]; made[1].pal = made[0]; }
    });
  }
  #mesh(g, m) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; }
  /** A paper cup with a lid and a sleeve of cardboard */
  #cup() { const g = new THREE.Group(), lathe = (l) => new THREE.LatheGeometry(l.map(([x, y]) => new THREE.Vector2(x, y)), 22), mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }); g.add(this.#mesh(lathe([[0, -0.055], [0.027, -0.055], [0.036, 0.05]]), mat('#f2efe6')), this.#mesh(lathe([[0.0305, -0.028], [0.0355, 0.026]]), mat('#a9804f')), this.#mesh(lathe([[0.039, 0.048], [0.039, 0.056], [0.035, 0.058], [0.0335, 0.068], [0.03, 0.068], [0.029, 0.063], [0, 0.063]]), mat('#f7f5ef'))); return g; }
  #phone() { const g = new THREE.Group(), b = this.#mesh(new THREE.BoxGeometry(0.071, 0.146, 0.009), new THREE.MeshStandardMaterial({ color: '#25272c', roughness: 0.5 })), s = this.#mesh(new THREE.PlaneGeometry(0.064, 0.137), new THREE.MeshStandardMaterial({ color: '#39434f', roughness: 0.25 })); s.position.z = 0.0048; s.castShadow = false; g.add(b, s); return g; }
  /** What is in a hand goes along with it */
  #holds(e) {
    const { p, g, side } = e, bone = side > 0 ? 9 : 13; if (e.has === 'cup') { p.on_(bone, -side * 0.012, -0.085, 0.045, g.position); g.rotation.set(0, p.yaw, 0); g.rotateX(-0.5 * e.near); return; }
    p.on_(bone, 0, -0.1, 0.03, g.position); p.lips(b3); b3.y += 0.06; g.lookAt(b3);
  }
  #pets(e, dt) {
    const p = e.p, A = e.free, on = this.on === e && this.t > 1.5, k = (e.pet = damp(e.pet, on ? 1 : 0, 3.2, dt)), s = e.room, t = (e.t = k > 0.02 ? (e.t || 0) + dt : 0), u = 0.5 - 0.5 * Math.cos(t * 2.5), back = Math.sin(t * 2.5) < 0 ? 1 : 0; e.lift = damp(e.lift || 0, back, 7, dt);
    const z = -0.16 + 0.3 * (1 - u); A.at.set(s * 0.13, 0.6, 0.27).lerp(c3.set(s * 0.44, (e.high + 0.3 + e.lift * 0.05) / p.tall, 0.02 + z * 0.35), k); A.at.x += s * k * z * -0.25; A.z.set(-s * 0.45, -0.25, 0.85).lerp(c3.set(s * 0.75, -0.12, 0.62), k); A.y.set(s * 0.1, 1, 0.2).lerp(c3.set(s * 0.05, 1, 0.15), k); this.stroke = on && back < 1;
  }
  update(dt) {
    const c = this.cat, G = this.game; if (this.rest > 0) this.rest -= dt; const q = G.settings.quality, top = { high: 3, medium: 2, low: 1 }[q] ?? 3; for (const e of this.all) {
      const p = e.p, d = Math.hypot(p.pos.x - c.pos.x, p.pos.z - c.pos.z), on = p.rank <= top && d < 130; if (p.on !== on || e.was !== on) { e.was = p.on = on; p.body.on = on; } if (e.g) e.g.visible = on && d < 60; if (!on || (d > 60 && !p.fresh)) continue;
      if ((p.idle -= dt) < 0) { p.idle = 4 + Math.random() * 6; p.play(['rest', 'wait', 'look'][Math.floor(Math.random() * 3)]); } if ((e.chat = (e.chat ?? 1 + e.n * 1.7) - dt) < 0) { e.chat = 5 + Math.random() * 8; e.says = e.pal && !(e.pal.says > 0) ? 1.4 + Math.random() * 2.4 : 0; } e.says = Math.max(0, (e.says || 0) - dt);
      const mine = this.on === e; p.look = mine || (d < 3.4 && G.state === 'play' && !(c.host === this)) ? (p.eye_ ||= new V3()).copy(c.pos).setY(c.pos.y + 0.25) : e.pal && (e.says > 0 || e.pal.says > 0) && e.pal.p.fresh ? e.pal.p.lips((p.eye2 ||= new V3())) : e.has === 'phone' && p.fresh ? (p.eye2 ||= new V3()).copy(e.g.position) : null; p.talk = e.says > 0 && e.near < 0.3 ? 1 : 0;
      if (e.has === 'cup') { if ((e.bite -= dt) < 0) { e.bite = 9 + Math.random() * 14; e.sip = 1.9; } e.sip = Math.max(0, (e.sip || 0) - dt); e.near = damp(e.near, e.sip > 0 && !(e.says > 0) ? 1 : 0, 4, dt); if (p.fresh) { p.lips(b3); const s = Math.sin(p.yaw), k = Math.cos(p.yaw), dx = b3.x - p.pos.x, dz = b3.z - p.pos.z; e.full.at.set(e.side * 0.13, 0.69, 0.3).lerp(c3.set(dx * k - dz * s + e.side * 0.03, b3.y - p.pos.y - 0.075, dx * s + dz * k + 0.1), e.near); } }
      this.#pets(e, dt); p.tick(dt, 0);
    }
  }
  markers() { const a = this.activity; return a && a.got < a.cap ? this.all.filter((e) => e.p.on && !this.game.noted('bn_' + e.n)).map((e) => ({ pos: e.spot.clone().setY(e.spot.y + 0.3), label: 'Room on the bench' })) : []; }
  target(p) {
    if (p.host || !p.grounded || p.model.held || this.rest > 0) return null; let b = null, bd = 1.35; for (const e of this.all) { if (!e.p.on) continue; const d = Math.hypot(e.spot.x - p.pos.x, e.spot.z - p.pos.z); if (d < bd && Math.abs(e.spot.y - p.pos.y) < 0.9) { bd = d; b = e; } }
    return b && { pos: a3.copy(b.spot).setY(b.spot.y + 0.15).clone(), label: 'Sit with them', range: 2.2, weight: 0.1, act: () => this.#up(p, b) };
  }
  /** She faces whoever sits there, and her tail lies on the free side, round her to the front: behind her is the back of the bench */
  #up(p, e) { this.on = e; this.curlTo = -e.room; this.t = 0; this.from = p.pos.clone(); const look = e.spot.clone().lerp(e.p.pos.clone().setY(e.spot.y), 0.35).setY(e.spot.y + 0.34), ph = this.level.physics, free = (k) => { const a = e.q.yaw + e.room * k; for (let d = 0.75; d < 2.7; d += 0.15) if (ph.solid(look.x + Math.sin(a) * d, look.y + d * 0.24, look.z + Math.cos(a) * d, 0.22, true)) return false; return true; }; /* no tree and no post in the way */ this.view = { yaw: e.q.yaw + e.room * ([0.1, 0.5, -0.3, 0.85, -0.7].find(free) ?? 0.1), pitch: 0.24, dist: 2.4, look, fov: 48 }; p.attach(this); this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const e = this.on, was = this.t, t = (this.t += dt), u = smooth(0, 0.5, t), G = this.game, yaw = e.q.yaw - e.room * 0.8; p.pos.lerpVectors(this.from, e.spot, u); p.pos.y += Math.sin(u * PI) * 0.3; p.yaw = dampAngle(p.yaw, t < 0.35 ? Math.atan2(e.spot.x - this.from.x, e.spot.z - this.from.z) : yaw, 8, dt); p.pose = t < 0.5 ? 'rise' : t < 1.1 ? 'stand' : 'loaf'; p.hostSpeed = 0; p.happy = Math.max(p.happy || 0, t > 1.5 ? 1 : 0); p.model.purr = damp(p.model.purr || 0, t > 2.2 ? 1 : 0, 2, dt);
    if (was < 0.5 && t >= 0.5) G.audio.land?.(0.3); if (was < 3.4 && t >= 3.4) { const up = a3.copy(p.pos).setY(p.pos.y + 0.5); G.particles.hearts(up, 3); if (!G.noted('bn_' + e.n)) { G.note('bn_' + e.n); this.earn(2, 'A spot on the bench', up); } }
    if ((t > 0.9 && input.hit('jump')) || (t > 1.2 && (mv.mag > 0.5 || input.hit('act')))) { const a = e.q.yaw; p.yaw += wrapAngle(a - p.yaw) * 0.5; p.vel.set(Math.sin(a) * 2, 2.3, Math.cos(a) * 2); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.rest = 0.8; this.on = null; }
}

/** The gulls of the harbor */
export function harborGulls(level, low) {
  const list = [], H = level.heightAt, add = (x, y, z, r, i, more) => { if (!low || i % 2 === 0) list.push({ at: new V3(x, y, z), r, kind: [undefined, 'herring', 'herring', 'herring', 'black'][(i * 2 + r) % 5], ...more }); };
  POSTS.forEach((s, i) => { const q = pierAt(s, -4.35); add(q.x, WALK + 0.915, q.z, i, 0, { stays: true }); }); FAR.forEach(([s, o], i) => { const q = pierAt(s, o); add(q.x, deckAt(s, o), q.z, 6, i); }); SAND.forEach(([s, o], i) => { let q = pierAt(s, o); while (s > 30 && H(q.x, q.z) < 0.42) q = pierAt((s -= 1), o); add(q.x, H(q.x, q.z), q.z, 7, i); });
  const g = new Gulls(level, list, { note: 'gp_', sea: 0.2, out: [6, 10], ground: (x, z, o) => { const [s, e] = onPier(x, z); return s > 24 && s < 392 && Math.abs(e) < 11 ? deckAt(s, e) : o.r === 6 ? WALK : Math.max(0.2, H(x, z)); } }); return g;
}

