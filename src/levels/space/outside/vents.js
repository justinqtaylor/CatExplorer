import * as THREE from 'three';
import { clamp, damp, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { lump } from '../ice.js';
import { Chips, Jet } from './crystals.js';

// Three frozen outlets. Behind the white tanks runs an orange pipe, and through three outlets on it the ship gets rid of the heat she doesn't need. They have frozen shut. The shuttle doesn't fit in there: between the tanks and the spine there are not even two meters, and behind each tank only one.
// She bats the ice off, one outlet after the other. With the third one the pressure comes back, and the cloud takes her along, out from behind the tanks and into the sun. The shapes are in tools/space/outside.py.

const V = THREE.Vector3, Q = THREE.Quaternion, RAD = Math.PI / 180, v = new V(), w = new V(), n = new V(), UP = new V(0, 1, 0), M = new THREE.Matrix4(), q = new Q(), STILL = { move: { x: 0, y: 0 }, is: () => false, hit: () => false };
/** Which way round the ship (0 is the side with the large round window, 270 the one with the hatch), and how the cloud leaves: it leans over to the middle between two of the large plates */
const AT = [{ az: 300, to: 272 }, { az: 240, to: 266 }, { az: 180, to: 180 }], PIPE = -16.6, LEAN = 0.16;
const at = (az, r, y, out = new V()) => out.set(Math.sin(az * RAD) * r, y, Math.cos(az * RAD) * r);
/** The pipe goes around the corners of the spine */
const ring = (az) => 3.30 + 0.36 * Math.exp(-(((az - 225) / 7.5) ** 2)) + 0.36 * Math.exp(-(((az - 315) / 7.5) ** 2));
/** Where she goes in, for whoever is still in the shuttle: under the gap between two tanks, on the side of the hatch */
const MOUTH = at(300, 6.2, -28.5);
const ASK = ['Tern 2, this is Tomek. Now that you\u2019ve got one of those bubbles, I\u2019ve got a job for you. You have to be small for it.', 'We get rid of our extra heat through three outlets behind the white tanks. They\u2019ve frozen shut, and it\u2019s way too warm in the cabins.', 'The shuttle doesn\u2019t fit in there, and I don\u2019t either. Stop below the tanks, go outside, and go up between them.'];

export class Vents extends Toy {
  constructor(outside) {
    const L = outside.level; super(L, 'vents'); this.o = outside; const G = this.game; this.done = G.noted('o_ice'); L.scene.add(outside.make('vents')); this.chips = new Chips(L); this.lampGeo = new THREE.SphereGeometry(0.030, 16, 12); this.melt = [];
    this.list = AT.map((k, i) => this.#outlet(k, i)); L.solids.push((p, out) => this.far(p, out));
    L.log.add({ id: 'space:vents', main: true, title: 'Three frozen outlets', from: 'Tomek', act: 'vents', about: 'The ship gets rid of her extra heat through three outlets behind the white tanks. They\u2019ve frozen shut, and it\u2019s much too warm on board. Until it\u2019s cooler, Tomek can\u2019t switch the beacon back on, and Tern 2 can\u2019t fly far without it.', begun: () => G.noted('o_ice_ask') || this.n > 0 || (L.leads && !!this.o.walk?.has), done: () => this.done, count: () => [this.n, 3], next: () => this.#next(), marks: () => this.#marks() });
    if (this.done) for (const o of this.list) o.jet.always(0.05);
  }
  get n() { return this.list.filter((o) => o.open).length; }
  get first() { return this.list.find((o) => !o.open); }
  #next() { const W = this.o.walk; if (!W?.on) return 'Fly below the white tanks, on the side with the hatch. Stop there and go outside'; return this.n === 0 ? 'Go up between the two tanks and bat the ice off the first outlet' : 'Follow the orange pipe, behind the next tank. Bat the ice off the outlet there'; }
  #marks() { const o = this.first; if (!o) return []; if (!this.o.walk?.on) return [{ x: MOUTH.x, y: MOUTH.y, z: MOUTH.z, near: 7, label: 'Below the white tanks' }]; return [{ x: o.ice.x, y: o.ice.y, z: o.ice.z, near: 2.4, label: ['The first outlet', 'The second outlet', 'The third outlet'][this.n] }]; }
  #outlet({ az, to }, i) {
    const L = this.level, G = this.game, o = { i, az, to, open: G.noted('o_ice' + i) || this.done, hits: 0, need: [2, 3, 3][i] }, out = at(az, 1, 0), side = new V(out.z, 0, -out.x); o.out = out; o.axis = new V(0, -Math.cos(LEAN), 0).addScaledVector(out, Math.sin(LEAN)); o.neck = at(az, 3.47, PIPE - 0.17); o.mouth = o.neck.clone().addScaledVector(o.axis, 0.62); o.ice = o.mouth.clone().addScaledVector(out, 0.10); o.ice.y += 0.05;
    o.lamp = new THREE.Mesh(this.lampGeo, new THREE.MeshBasicMaterial({ color: 0xff3010 })); o.lamp.position.copy(at(az, 3.45 + 0.11, PIPE + 0.20)).addScaledVector(side, 0.34); o.lamp.userData.noWall = true; L.scene.add(o.lamp); this.o.lamp(at(az, 4.05, PIPE + 0.42), 0xffcf96, 5.5);
    o.jet = new Jet(L, { at: o.mouth, axis: o.axis, free: 8.4, lean: at(to, 1, -0.05) }); o.bits = []; if (!o.open) this.#freeze(o, side);
    L.outside.push({ pos: o.ice, r: 2.3, on: () => !o.open && this.o.free, label: () => (o.hits ? 'Bat it again' : 'Bat the ice'), act: (walk) => this.#bat(o, walk) }); return o;
  }
  /** Ice around the mouth of the outlet: a few lumps that have grown into each other, one long one below, and small ones along the pipe */
  #freeze(o, side) {
    const g = (o.group = new THREE.Group()), S = 40 + o.i * 17, add = (r, a, b, c, sx = 1, sy = 1, sz = 1) => { const m = lump(r, S + o.bits.length * 3); m.position.copy(o.mouth).addScaledVector(side, a).addScaledVector(o.out, c); m.position.y += b; m.quaternion.setFromEuler(new THREE.Euler(o.bits.length * 1.3 + o.i, o.bits.length * 2.1, o.i * 0.8)); m.scale.set(sx, sy, sz); m.userData.noWall = true; g.add(m); o.bits.push({ m, r: r * 0.8 }); return m; };
    add(0.40, 0.02, -0.06, 0.04, 1.05, 1, 1); add(0.30, -0.24, 0.10, 0.10); add(0.28, 0.25, 0.04, 0.06); add(0.25, 0.05, -0.36, 0.05, 1, 1.2, 1); add(0.22, -0.10, 0.02, 0.32); if (o.i > 0) { add(0.24, 0.16, 0.26, 0.20); add(0.20, -0.20, -0.26, 0.16); } if (o.i > 1) add(0.26, -0.02, 0.10, 0.36);
    // What is not worth batting: a crust on the pipe and on the box. It stays for as long as the outlet is shut
    o.crust = []; for (const [a, b, c, r] of [[-0.62, 0.56, -0.06, 0.13], [-0.85, 0.72, -0.12, 0.16], [0.74, 0.70, -0.10, 0.15], [0.40, 0.40, 0.02, 0.12], [-0.28, 0.46, 0.06, 0.14], [1.10, 0.80, -0.16, 0.13]]) { const m = lump(r, S + 50 + o.crust.length); m.position.copy(o.mouth).addScaledVector(side, a).addScaledVector(o.out, c); m.position.y += b; m.scale.set(1.3, 0.7, 1); m.userData.noWall = true; g.add(m); o.crust.push(m); } this.level.scene.add(g);
  }
  /** How far it is to what the ship herself doesn't know about: the pipe, the outlets and the ice on them */
  far(p, out) {
    const y = p.y - PIPE; if (y > 5 || y < -6 || Math.abs(p.x) + Math.abs(p.z) > 14) { out?.set(0, 1, 0); return Math.max(4, Math.abs(y) - 1.6); } let az = Math.atan2(p.x, p.z) / RAD; if (az < 0) az += 360; const h = Math.hypot(p.x, p.z) || 1e-6; az = clamp(az, 170, 309); const rr = ring(az); at(az, rr, PIPE, v); w.copy(p).sub(v); let d = w.length() - 0.11; out?.copy(w).normalize();
    for (const o of this.list) { v.copy(o.neck); v.y += 0.30; w.copy(o.mouth).sub(v); const t = clamp(n.copy(p).sub(v).dot(w) / w.lengthSq(), 0, 1); v.addScaledVector(w, t); n.copy(p).sub(v); let e = n.length() - 0.27; if (e < d) { d = e; out?.copy(n).normalize(); } if (!o.open) { n.copy(p).sub(o.ice); e = n.length() - 0.44; if (e < d) { d = e; out?.copy(n).normalize(); } } } return d;
  }
  /** One paw. She turns to it first, and what she hits pushes her back a little */
  #bat(o, walk) {
    const B = walk.float, p = this.game.player, A = this.game.audio; if (this.hit) return; let t = 0, done = 0; this.hit = o; walk.does = (dt) => {
      t += dt; B.steer(dt, STILL); this.#face(B, o.ice, dt); this.#turn(B, v.copy(o.ice).sub(B.c), 4 * dt); v.copy(o.ice).sub(B.c); const l = v.length(); v.divideScalar(l || 1); const near = 0.44 + B.size; if (t < 0.32) B.v.lerp(w.copy(v).multiplyScalar(clamp((l - near) * 5, 0, 2.4)), 1 - Math.exp(-9 * dt)); if (!(done & 1) && t > 0.16) { done |= 1; p.swat(); }
      if (!(done & 2) && t > 0.34) { done |= 2; B.v.addScaledVector(v, -1.5); B.jolt = 1.3; this.#crack(o, B, A); } return t < (o.open ? 1.5 : 0.62); /* a click too many must not send her home */
    };
  }
  /** Which way she looks: at a place in the world */
  #face(B, pos, dt) { n.copy(pos).sub(B.c).normalize(); v.crossVectors(UP, n).normalize(); w.crossVectors(n, v); q.setFromRotationMatrix(M.makeBasis(v, w, n)); const k = 1 - Math.exp(-9 * dt); B.aim.slerp(q, k); B.Q.slerp(q, k); }
  /** The view comes round to what matters, unless somebody is turning it */
  #turn(B, way, k) { const rig = this.game.rig; if (B.idle < 0.5) return; k = 1 - Math.exp(-k); const yaw = Math.atan2(-way.x, -way.z), pitch = -Math.atan2(way.y, Math.hypot(way.x, way.z)); rig.yaw += Math.atan2(Math.sin(yaw - rig.yaw), Math.cos(yaw - rig.yaw)) * k; rig.pitch += (clamp(pitch, -1.1, 1.1) - rig.pitch) * k; }
  #crack(o, B, A) {
    o.hits++; const L = this.level, last = o.hits >= o.need, away = v.copy(o.ice).sub(B.c).normalize().clone(); A.ice(0.3 + 0.25 * o.hits, last); A.thud(); this.chips.burst(o.ice, w.copy(away).multiplyScalar(0.3).addScaledVector(o.out, 0.35), last ? 90 : 34, last ? 1.5 : 1.0, 0.3);
    const go = last ? o.bits.length : Math.ceil((o.bits.length - 1) / o.need); for (let i = 0; i < go; i++) this.#loose(o, away, B); L.later(0.35, () => { this.hit = null; }); if (last) this.#open(o, B); else o.shake = 0.5; if (!last && this.n === 2 && o.hits === o.need - 1) { o.hum = true; this.game.hud.hint('Something behind it is pushing', 3); }
  }
  /** One piece comes off and is a thing like every other lump of ice from then on */
  #loose(o, away, B) {
    const b = o.bits.pop(), L = this.level; if (!b) return; const m = b.m; m.updateMatrixWorld(true); const rot = m.quaternion.clone(), at_ = m.getWorldPosition(new V()); const k = L.adrift.add(m, { at: at_, r: b.r * 0.8, heavy: 0.4 + b.r * 2, name: 'the lump of ice', ice: true, wide: 9, fixed: () => true /* the beam leaves it alone: it drifts about just where the shuttle waits */ }); this.melt.push({ k, t: 0, s: m.scale.clone() }); m.quaternion.copy(rot); k.vel.randomDirection().multiplyScalar(0.25).addScaledVector(away, 0.25 + Math.random() * 0.4).addScaledVector(o.axis, 0.5 + Math.random() * 0.5).addScaledVector(o.out, 0.15); k.spin.randomDirection().multiplyScalar(0.6 + Math.random()); k.home.addScaledVector(o.axis, 9);
  }
  #open(o, B) {
    const G = this.game, L = this.level, A = G.audio; o.open = true; o.hum = false; G.note('o_ice' + o.i); o.pop = 0.6; const n_ = this.n; this.earn(3, ['The first one\u2019s open', 'The second one\u2019s open', 'That was the last one'][n_ - 1], o.ice); if (n_ < 3) { o.jet.start(0.10, 2.2); A.hiss({ f0: 900, f1: 260, t: 1.6, g: 0.07, q: 0.5, type: 'lowpass' }); L.log.moved('space:vents'); if (n_ === 1) L.radio.say(0.5, ['Tomek', 'That\u2019s one. The orange pipe goes on behind the tank next to you.']); else L.radio.say(0.5, ['Tomek', 'That\u2019s two. Careful with the last one, there\u2019s a lot of pressure behind it.']); } else this.#all(o, B);
  }
  /** All three at once. The cloud lifts her off and takes her along, down through the gap and out into the light */
  #all(last, B) {
    const L = this.level, G = this.game, A = G.audio, walk = this.o.walk; this.done = true; G.note('o_ice'); A.whump(1); G.rig.shake = 0.35; for (const o of this.list) { o.jet.start(1, 17); L.later(24, () => o.jet.always(0.05)); }
    const az = last.az, mid = last.to, way = [B.c.clone(), at(az, 4.75, -20.5), at(az, 5.0, -25.8), at((az + mid) / 2, 8.0, -29.6), at(mid, 12.0, -32.8), at(mid, 15.2, -34.8)], C = new THREE.CatmullRomCurve3(way, false, 'centripetal'), long = C.getLength(); let s = 0, t = 0, patter = 0, home = new V(0, -17, 0);
    walk.does = (dt, p, input) => {
      t += dt; const m = input.move, pace = 5.2 * smooth(0, 1.1, t) * (1 - 0.72 * smooth(long * 0.62, long, s)); s = Math.min(long, s + pace * dt); C.getPointAt(clamp(s / long + 0.02), w); w.sub(B.c); const l = w.length(); w.multiplyScalar(Math.min(1, (pace + 0.6) / Math.max(l, 0.05))); B.v.lerp(w, 1 - Math.exp(-5 * dt)); B.steer(dt, STILL); B.jolt = Math.max(B.jolt || 0, 0.8 * (1 - s / long)); if ((patter -= dt) < 0) { patter = 0.13; A.hiss({ f0: 500 + Math.random() * 500, f1: 260, t: 0.30, g: 0.055 * (1 - 0.6 * (s / long)), q: 0.6, type: 'lowpass' }); if (Math.random() < 0.4) A.tone({ f: 1900 + Math.random() * 1600, t: 0.05, g: 0.010, wet: 0.6 }); }
      // She goes out backwards and keeps looking at where it comes from, so the camera is always on the open side
      this.#turn(B, v.copy(last.ice).lerp(home, smooth(3, 10, s)).sub(B.c), 2.2 * dt); if (s > long * 0.97 || (t > 4.5 && Math.hypot(m.x, m.y) > 0.4) || t > 11) { this.#thanks(); return false; } return true;
    };
  }
  #thanks() {
    const L = this.level, G = this.game; this.earn(6, 'Out into the sun', this.o.walk.float.c); G.audio.gain(5); L.log.ended('space:vents'); L.radio.say(1.6, ['Tomek', 'There it goes, all three of them! I can see it on the camera.'], ['Tomek', 'Thank you. It\u2019ll be a lot cooler in the cabins tonight.'], ...(G.noted('dish') && !G.noted('mat_found') ? [0.6, ['Tomek', 'And the beacon\u2019s back on, so Tern 2 can find her way out there now.'], ['Juno', 'Then fly to Matti, quick!'], () => G.hud.hint('Get back into the shuttle, turn toward the small light and click', 8)] : []), 1.2, [G.noted('din_done') || G.noted('met_renzo') ? 'Renzo' : 'The galley', 'Does that mean I can turn the oven on again?'], ['Tomek', 'Yes, you can.']);
  }
  #ask(dt) { const G = this.game, L = this.level; if (this.asked || this.done || G.noted('o_ice_ask') || !this.o.calm(dt, this, L.leads ? 2 : 11)) return; this.asked = true; L.radio.say(...[...ASK, ...(L.world.open || !G.noted('dish') ? [] : ['Once it\u2019s cooler in here I can switch the beacon back on, and then you can fly to Matti\u2019s light.'])].map((t) => ['Tomek', t]), 0.3, () => { if (this.done) return; G.note('o_ice_ask'); L.log.began('space:vents'); }); }
  update(dt) {
    this.#ask(dt); this.chips.update(dt); for (const o of this.melt) { /* out here a lump of ice slowly turns into nothing */ o.t += dt; const f = 1 - smooth(22, 48, o.t); o.k.mesh.scale.copy(o.s).multiplyScalar(Math.max(f, 0.01)); if (f <= 0.01) { this.level.adrift.drop(o.k); o.k = null; } } if (this.melt.some((o) => !o.k)) this.melt = this.melt.filter((o) => o.k); const W = this.o.walk, ball = W?.on ? W.float : null, T = this.level.time; for (const o of this.list) {
      o.jet.update(dt, ball); const c = o.lamp.material.color; if (o.open) c.setRGB(0.10, 1.3, 0.35); else { const b = 0.5 + 0.5 * Math.sin(T * 3 + o.i); c.setRGB(0.5 + 1.2 * b, 0.05 + 0.08 * b, 0.02); }
      if (o.group) { o.shake = Math.max(0, (o.shake || 0) - dt); const k = o.shake * 0.02 + (o.hum ? 0.006 : 0); o.group.position.set(Math.sin(T * 71) * k, Math.sin(T * 83) * k, Math.sin(T * 97) * k); if (o.hum && (this.leak = (this.leak || 0) - dt) < 0) { this.leak = 0.16; this.chips.burst(o.mouth, v.copy(o.out).multiplyScalar(1.6), 3, 0.7, 0.3); this.game.audio.tone({ f: 70 + Math.random() * 8, t: 0.3, g: 0.05, wet: 0.2 }); } if (o.open) { o.fade = damp(o.fade ?? 1, 0, 0.5, dt); for (const m of o.crust) m.scale.multiplyScalar(Math.exp(-0.45 * dt)); if (o.fade < 0.02) { o.group.removeFromParent(); o.group = null; } } }
    }
  }
  markers() { return this.done ? [] : [{ pos: this.o.walk?.on ? this.first.ice : MOUTH, label: 'The frozen outlets' }]; }
}
