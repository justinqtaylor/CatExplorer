import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { hz } from '../../core/music.js';
import { sniffs } from '../../entities/kevinMoves.js';
import { Visits } from '../visits.js';
import { turns } from './crew.js';
import { Dig, howl } from './dig.js';
import { DECK } from './plan.js';
import { ROOMS, place } from './furnish.js';
import { LOCKER, LOOP, Locker, harmonica, teapot, tin } from './keeps.js';
import { LIGHTS, Lights } from './lights.js';
import { MARBLE, Marble } from './marble.js';
import photo from './player.jpg';

// Things for company: what only a buddy finds on board. Nobody needs any of it, and nobody is told that it is there. It begins by itself when she comes by with the right one, as in levels/visits.js.
// Whoever finds something carries it himself, until they come to the one it belongs to. That one says a sentence, and from then on it can be seen on board. If he is sent home he takes it along, and he still has it when he comes back: nothing of it can get lost.
// The log knows of it as soon as it has been found, and not before. co_tin the pup has the tin, co_tea there is tea, co_lock the locker is open and Kevin has the harmonica, co_harp the harmonica is where it belongs. The marble (marble.js) and the lights (lights.js) are in files of their own.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), v = new V(), w = new V(), a = new V(), b = new V(), X = new V(), q1 = new Q(), q2 = new Q(), m4 = new THREE.Matrix4(), rnd = (p, q) => p + (q - p) * Math.random(), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), to = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
const on = (at, deck, y = 0) => { const p = place(at, deck, y); return new V(p.x, p.y, p.z); };
/** Where a buddy is, as it is drawn */
const here = (o) => new V(o.x, o.pos.y, o.z);
/** Has this moment of a scene just come? */
const now = (s, t, at) => t >= at && t - s.dt < at;

// The tin lies under the pallet with the blue net, on the side where the open floor is
const PALLET = ROOMS.hold.find((o) => o.id === 'p1'), pallet = (() => { const p = place(PALLET.on, 'hold'), k = p.yaw + (PALLET.turn * PI) / 180, s = Math.sin(k), c = Math.cos(k); return (x, z, y = 0) => new V(p.x + c * x + s * z, p.y + y, p.z - s * x + c * z); })(), GAP = pallet(-0.4, -0.42, 0.03), RIM = pallet(-0.4, -0.66, 0.05), DIG = pallet(-0.4, -0.97), INTO = GAP.clone().sub(DIG).setY(0).normalize(), HERS = pallet(0.05, -0.98), OVER = pallet(-0.27, -0.56, 0.06);
// The locker stands against the wall next to the big rack
const LOCK = [1, 12.34, -2.55], lock = (out, along = 0, y = 0) => on([LOCK[0], LOCK[1] - LOCKER.d / 2 - out, LOCK[2] + along], 'hold', y), LOCK_YAW = place(LOCK, 'hold').yaw + PI, PHOTO = lock(0.12, 0, 0.5);
// The bar: where the pup jumps up, where he puts it down, and where the pot stands
const BAR = DECK.commons.y + 1.004, FLOOR = on([-2, 9.6, 2.45], 'commons'), TOP = on([-2, 9.58, 1.5], 'commons', 1.004), TIN = on([-2, 9.52, 1.27], 'commons', 1.004), POT = on([-2, 9.78, 1.5], 'commons', 1.004), COOK = on([-2, 10.45, 1.5], 'commons');

/** In the middle of the commons */
const HALL = on([0, 8.2, 0], 'commons', 0.3);

/** Places on the open floor by which one gets round the pallet, the bar and the long table */
const ROUND = { pallet: [[-1.35, -1.0], [1.35, -1.0], [-1.35, 1.0], [1.35, 1.0]].map((k) => pallet(...k)), bar: [[8.1, 2.3], [8.1, -2.1], [10.9, 2.3], [10.9, -2.1]].map(([d, x]) => on([-2, d, x], 'commons')), table: [[6.9, 1.5], [8.1, 1.9], [10.2, 1.7], [10.2, -1.95], [8.6, -1.95], [6.9, -1.5]].map(([d, x]) => on([2, d, x], 'commons')) };
/** And round the other long table, where the man with the mug sits after the farewell */
ROUND.table.push(...[[6.8, 1.2], [6.8, -1.2], [7.2, 2.0], [8.6, 2.1], [10.3, 1.9], [10.3, 0.6], [10.3, -0.8], [10.3, -1.9], [8.6, -2.0], [7.2, -1.9]].map(([d, x]) => on([1, d, x], 'commons')));

const SAY = { tea: 'Real tea! We were saving it for the arrival, and then nobody could find it, so I\u2019ll make a pot.', harp: 'That\u2019s my harmonica! That locker\u2019s been stuck for six years.', song: 'I thought I\u2019d have forgotten how. Thank you, both of you.', marble: 'That\u2019s my marble, and I\u2019ve had it since I was four.', lights: { rack: 'That crate isn\u2019t on my list. Our Christmas lights, so that\u2019s where they were! I\u2019ll take them upstairs.', bench: 'Our Christmas lights! I thought they were gone for good, and they still work. I\u2019ll hang them up in the commons.' } };
/** The same on the evening after the light */
const LATE = { tea: 'Real tea. We were saving it for the arrival, but I think we need it tonight.', harp: 'That\u2019s my harmonica. Now I can play something for Matti.', song: 'Matti likes that one. Thank you for bringing it back.', marble: 'My marble! I\u2019ve had it since I was four, and I looked under every single bunk for it.', lights: { rack: 'Our Christmas lights, so that\u2019s where they were. I\u2019ll take them upstairs.', bench: 'Our Christmas lights. I thought they were gone for good, so I\u2019ll hang them up for Juno.' } };

// ---------------------------------------------------------------- in the hold

const inHold = (p) => Math.abs(p.pos.y - DECK.hold.y) < 0.5 && p.grounded && p.speed < 6;
/** The pup smells something */
const find = {
  id: 'co_tin', who: 'pup', far: 8, leash: 9, rest: 30,
  ready(C, p, pup) { if (C.game.noted('co_tin') || !inHold(p) || flat(p.pos, DIG) > 5 || !C.calm(28)) return null; const at = here(pup); return flat(at, DIG) < 6 && flat(p.pos, DIG) > 0.5 && !pup.unseen(DIG) && pup.footing(DIG.x - INTO.x * 0.42, DIG.z - INTO.z * 0.42, DIG.y) !== null /* room to step back with it */ ? C.route(this, pup, at, DIG, ROUND.pallet) : null; },
  *play(s, { way }, C) {
    const { pup, p } = s, A = s.A, T = C.tin, back = to(INTO, new V()), low = RIM.clone().setY(DECK.hold.y + 0.03), lie = (d) => C.lies(T, v.copy(DIG).addScaledVector(INTO, d).setY(DECK.hold.y + 0.03), INTO); s.each = () => { C.guard(s); s.see(w.copy(T.visible ? T.position : pup.pos).setY(pup.pos.y + 0.12)); }; s.ends.push(() => { if (!C.game.noted('co_tin')) T.visible = false; });
    // There is something. Not up there, down here
    const high = pallet(-0.4, -0.6, 0.55); yield* s.wait(0.9, (t) => { pup.turn(RIM, 5); pup.is({ look: t < 0.5 ? high : RIM }); if (now(s, t, 0.25)) sniffs(A, 0.9, 3); }); if (!(yield* C.goes(s, pup, way, 1.7, { look: RIM, near: 0.05 }))) return;
    const face = () => { pup.yaw = dampAngle(pup.yaw, to(DIG, GAP), 9, s.dt); }; yield* s.wait(1.2, (t) => { face(); pup.is({ pose: 'crouch', look: low }); if (now(s, t, 0.3) || now(s, t, 0.85)) sniffs(A, 1, 3); }); pup.f.yip(0.5);
    // Under the net with both front paws
    let n = 0; for (const secs of [1.6]) { yield* s.wait(secs, (t) => { face(); pup.yaw += Math.sin(t * 21) * 0.035; pup.is({ pose: 'crouch', look: low, tilt: 0.1 + 0.05 * Math.sin(t * 27), lean: Math.sin(t * 21) * 0.05 }); if ((n -= s.dt) < 0) { n = 0.15; A.scratch(); C.dust(RIM, 2, back); } }); yield* s.wait(0.5, () => { face(); pup.is({ pose: 'crouch', look: low }); }); sniffs(A, 0.8, 2); }
    // It has hold of the string, but it can't get it out alone. It pulls, whines and looks at her, until she comes and digs along (dig.js)
    T.visible = true; C.loose(T); const from = pup.pos.clone(), D = (C.dig = new Dig(C, pup.f, { at: HERS, over: OVER, view: { yaw: back + 0.25, pitch: 0.72, dist: 1.55, fov: 46, look: pallet(-0.2, -0.78, 0.14) } })), at = (k) => { pup.pos.x = from.x - INTO.x * k; pup.pos.z = from.z - INTO.z * k; face(); }; s.ends.push(() => { if (D.on) p.release(); if (C.dig === D) C.dig = null; });
    let deep = 0.42, t = 0, waits = 0; while (!D.done) {
      if (!D.on && (waits += s.dt) > 60) return; const was = t; t = (t + s.dt) % 4.8; deep = damp(deep, 0.42 - 0.045 * D.n, 12, s.dt); const pulls = D.on || t < 1.5, k = pulls ? 0.045 * (D.on ? 1 : smooth(0, 0.5, t)) + 0.012 * Math.sin(waits * 24 + D.t * 24) : 0; at(k); if (t < was && !D.on) A.hiss({ f0: 500, f1: 700, t: 0.5, g: 0.04, q: 1.2 }); if (was < 1.6 && t >= 1.6 && !D.on) pup.f.whine(0.6);
      pup.is(pulls ? { pose: 'crouch', look: T.position, tilt: -0.08 } : { pose: t < 3.9 ? 'sit' : 'crouch', look: t < 3.9 ? s.herEye : T.position }); lie(deep - k); yield;
    }
    // Then it comes all at once, turns round and lies there so that one can read it
    A.hiss({ f0: 800, f1: 1500, t: 0.3, g: 0.08, q: 1 }); A.clang(); C.dust(RIM, 7, back); const round = new V(); yield* s.wait(0.5, (t, u) => { at(0.045 + 0.33 * smooth(0, 0.8, u)); pup.is({ pose: 'crouch', look: T.position, speed: 1.2 * (1 - u) }); round.copy(INTO).applyAxisAngle(UP, PI * smooth(0.1, 1, u)); C.lies(T, v.copy(DIG).addScaledVector(INTO, lerp(deep, 0.07, smooth(0, 1, u))).setY(DECK.hold.y + 0.03), round); });
    D.shows(T.position.clone(), { yaw: back, pitch: 1.0, dist: 0.62, fov: 38 }, 3.4); for (let t = 0; t < 3.4 && (D.on || t < 1); t += s.dt) { pup.is({ pose: 'sit', look: t < 1.2 || t > 2.4 ? T.position : s.herEye }); yield; }
    // And now he will not give it away again
    yield* s.wait(0.35, () => pup.is({ pose: 'crouch', look: T.position })); C.take(T); C.won(2, 'A tin of tea', T.position); C.level.log.began('ship:tin'); C.game.hud.hint(`The pup wants to carry it himself. Take him up to ${C.cook} in the galley`, 6); pup.f.yip(0.5);
    yield* s.wait(1.5, () => { pup.turn(p.pos, 6); pup.is({ pose: 'sit', look: s.herEye }); });
  },
};

/** Kevin does not like it when a door stays shut */
const door = {
  id: 'co_lock', who: 'kevin', far: 9, leash: 10, rest: 30,
  ready(C, p, K) { if (C.game.noted('co_lock') || !inHold(p) || flat(p.pos, lock(0.6)) > 5 || !C.calm(34)) return null; const at = here(K), near = lock(0.62); return flat(at, near) < 6.5 && flat(p.pos, near) > 0.55 && !K.unseen(near) && [1.4, 2.4, 3.3].every((d) => { const q = lock(d); return K.footing(q.x, q.z, q.y) !== null; }) ? C.route(this, K, at, near) : null; },
  *play(s, { pos: near, way }, C) {
    const { kevin, p } = s, A = s.A, L = C.locker, H = C.harp, eye = lock(0.05, 0, 0.62), slit = lock(0.06, -0.16, 0.16); s.each = () => { C.guard(s); s.see(w.copy(eye).setY(eye.y - 0.1)); }; s.ends.push(() => { L.mend(); if (!C.game.noted('co_lock')) H.visible = false; });
    // Does it smell of something in there?
    yield* s.wait(0.6, () => { kevin.turn(eye, 6); kevin.is({ look: eye, wag: 0.3 }); }); if (!(yield* C.goes(s, kevin, way, 2.2, { look: eye, wag: 0.4, near: 0.07 }))) return;
    yield* s.wait(1.7, (t) => { kevin.turn(slit, 7); kevin.is({ nose: slit, wag: 0.5 }); if (now(s, t, 0.4) || now(s, t, 1)) sniffs(A, 1.1, 4); }); yield* s.wait(0.6, () => kevin.is({ look: eye, cock: 0.42, wag: 0.5 }));
    // Twice for nothing. The third time from as far away as there is room
    for (const [i, far] of [2.0, 2.6, 3.3].entries()) {
      const start = lock(far), clear = () => flat(p.pos, near) > 0.75 && C.beside(p.pos, start, near) > 0.55; if (!(yield* s.go(kevin, start, 3, { near: 0.12, wag: 0.4, secs: 5 }))) return; yield* s.face(kevin, eye, 0.55, { look: eye, wag: 0.8 }); for (let t = 0; !clear(); t += s.dt) { if (t > 6) return; kevin.turn(eye, 5); kevin.is({ look: eye, wag: 0.5 }); yield; } // she stands in the way
      kevin.f.hello(0.8); let speed = 1; const jump = lock(1.25), wall = lock(0.5); for (let t = 0; t < 2.5 && flat(kevin.pos, jump) > 0.14; t += s.dt) { speed = damp(speed, 4.6 + i * 0.9, 6, s.dt); kevin.f.walk(jump, speed, s.dt, true); kevin.is({ speed, look: eye, jaw: 0.3 }); yield; }
      yield* s.leap(kevin, wall, 0.2, 0.16, 'leap', { look: eye }); L.hit(); A.clang(); A.thud(); C.dust(lock(0.1, 0, 1.7), 5, LOCK_YAW); const back = lock(0.86 + 0.1 * i), last = i === 2; if (last) { L.open(); A.creak(); }
      yield* s.wait(0.42, (t, u) => { kevin.pos.lerpVectors(wall, back, u); kevin.is({ speed: 1.2, look: eye }); }); if (last) break; yield* s.wait(0.9, (t) => { kevin.yaw = dampAngle(kevin.yaw, LOCK_YAW + PI, 6, s.dt) + Math.sin(t * 30) * 0.05 * smooth(0.7, 0.3, t); kevin.is({ look: t < 0.55 ? eye : s.herEye, lean: Math.sin(t * 30) * 0.07 * smooth(0.7, 0.3, t), wag: 0.4 }); });
    }
    // Something slides off the shelf
    const p0 = lock(-0.08, 0, L.shelf + 0.01), p1 = lock(0.42, 0.06, 0.013), spin = new THREE.Euler(); H.visible = true; C.loose(H); yield* s.wait(0.62, (t, u) => { const f = Math.min(1, u * 1.12); H.position.lerpVectors(p0, p1, smooth(0, 1, f)); H.position.y = u < 0.88 ? p0.y + (p1.y - p0.y) * f * f : p1.y + 0.05 * Math.sin(((u - 0.88) / 0.12) * PI); H.quaternion.setFromEuler(spin.set(u * 5.2, LOCK_YAW + u * 1.4, 0)); kevin.is({ look: H.position }); }); H.position.copy(p1); H.quaternion.setFromEuler(spin.set(0, LOCK_YAW + 1.4, 0)); C.chord([74, 78], 0.5, 0.5); A.clang();
    // It makes a sound. He has to have that
    yield* s.wait(0.7, () => { kevin.turn(p1, 6); kevin.is({ look: p1, cock: 0.42, wag: 0.7 }); }); const by = p1.clone().sub(kevin.pos).setY(0), d = by.length(); by.multiplyScalar((d - 0.5) / d).add(kevin.pos); yield* s.go(kevin, by, 1.4, { look: p1, wag: 0.8, secs: 2 }); yield* s.wait(0.7, (t) => { kevin.turn(p1, 7); kevin.is({ pose: 'sniff', nose: p1, wag: 0.9 }); if (now(s, t, 0.1)) sniffs(A, 1, 3); });
    C.take(H); C.won(2, 'A harmonica', p1); C.level.log.began('ship:harp'); yield* s.wait(0.5, () => kevin.is({ look: s.herEye, wag: 0.9 })); C.chord([69, 74, 78], 0.9, 0.8); C.game.hud.hint('There\u2019s a photo in the locker, too', 5); yield* s.wait(0.9, () => { kevin.turn(p.pos, 6); kevin.is({ look: s.herEye, cock: 0.42, wag: 0.2 }); }); C.chord([67, 71, 76], 0.7, 0.8); yield* s.wait(0.9, () => { kevin.turn(p.pos, 6); kevin.is({ pose: 'sit', look: s.herEye, wag: 1 }); });
  },
};

// ---------------------------------------------------------------- and to whom it belongs

/** Up onto the bar with it */
const tea = {
  id: 'co_tea', who: 'pup', far: 8, leash: 9, apart: 1.7, rest: 30,
  ready(C, p, pup) { const S = C.crew.renzo, at = here(pup); if (!C.game.noted('co_tin') || C.game.noted('co_tea') || !C.listens(S, 6) || flat(at, FLOOR) > 5.5 || flat(p.pos, FLOOR) < 0.45 || (flat(p.pos, TOP) < 0.7 && p.pos.y > BAR - 0.4) || pup.unseen(TOP) || (C.crew.walker && flat(C.crew.walker.f.pos, FLOOR) < 3.2) /* somebody is about to walk by there */) return null; const k = C.route(this, pup, at, FLOOR, ROUND.bar); return k && Object.assign(k, { pos: TOP.clone(), S }); },
  *play(s, { S, way }, C) {
    const { pup, p } = s, T = C.tin, him = () => a.copy(S.eyes), G = C.game; let down = false; s.each = () => { C.guard(s); s.see(w.copy(S.eyes).lerp(TIN, 0.4)); }; s.ends.push(() => { if (!G.noted('co_tea')) C.take(T); /* over before the cook has seen it */ if (!down && pup.pos.y > BAR - 0.3) C.hops(pup.f, FLOOR); });
    if (!(yield* C.goes(s, pup, way, 2.4, { look: him(), near: 0.06 }))) return; yield* s.face(pup, TOP, 0.35, { look: TOP, pose: 'crouch' }); s.A.jump(); yield* s.leap(pup, TOP, 0.5, 0.3, 'pounce'); C.look(S, pup.f, 7);
    yield* s.wait(0.5, () => { pup.turn(TIN, 8); pup.is({ look: TIN }); }); yield* s.wait(0.55, () => { pup.turn(TIN, 8); pup.is({ pose: 'crouch', look: TIN }); }); C.put(T, TIN, place([-2, 0], 'commons').yaw + PI + 0.25, 0.3); yield* s.wait(0.4, () => pup.is({ pose: 'crouch', look: TIN })); C.level.sound.tap(); pup.f.yip(0.6); yield* s.wait(0.8, () => { pup.turn(S.f.pos, 6); pup.is({ pose: 'sit', look: him() }); });
    for (let t = 0; t < 5 && C.crew.list.some((k) => k.word > 0); t += s.dt) { pup.is({ pose: 'sit', look: him() }); yield; } const t = S.say(C.words.tea); C.crew.quiet = t + 6; C.crew.next = null; C.look(S, pup.f, t + 1); C.won(2, 'Tea for everybody', TIN); C.level.log.ended('ship:tin'); if (!C.crew.grave) G.particles.hearts(v.copy(S.eyes).setY(S.eyes.y + 0.25), 2);
    yield* s.wait(t + 0.4, () => { pup.turn(S.f.pos, 6); pup.is({ pose: 'sit', look: him() }); }); /* he sees how it is made, too */ C.brews(); while (C.brew) { pup.turn(S.f.pos, 6); pup.is({ pose: 'sit', look: C.pot.visible ? C.pot.position : him(), wag: 0.6 }); yield; } yield* s.face(pup, FLOOR, 0.45, { look: FLOOR }); down = true; if (flat(p.pos, FLOOR) < 0.5) { C.hops(pup.f, FLOOR); return; } yield* s.leap(pup, FLOOR, 0.45, 0.12, 'pounce');
  },
};

/** He lays it on the table, next to the mug */
const harp = {
  id: 'co_harp', who: 'kevin', far: 8, leash: 9, rest: 30,
  ready(C, p, K) { const S = C.crew.cup, at = here(K); if (!C.game.noted('co_lock') || C.game.noted('co_harp') || !C.seated || !C.listens(S, 6) || flat(at, S.f.pos) > 5.5 || K.unseen(S.f.pos) || !C.calm(45)) return null; for (const [x, z] of [[-1.02, 0.36], [-0.95, 0.1], [-0.55, -0.72], [0.55, -0.72], [0.95, 0.1], [1.02, 0.36], [0, -0.95]]) { const q = S.f.world(new V(x, 0, z)); q.y = K.footing(q.x, q.z, S.floor); if (q.y === null || flat(q, p.pos) < 0.6) continue; const k = C.route(this, K, at, q, ROUND.table); if (k) return Object.assign(k, { S }); } return null; },
  *play(s, { pos, S, way }, C) {
    if (!C.carries) { C.carries = true; yield* s.wait(0.4, () => {}); } /* out of her pocket, and back into his mouth */
    const { kevin } = s, H = C.harp, him = () => a.copy(S.eyes), spot = C.table(new V()), edge = spot.clone().lerp(v.copy(pos).setY(spot.y), 0.16).setY(spot.y + 0.05); s.ends.push(() => { if (!C.game.noted('co_harp')) C.take(H); }); s.each = () => { C.guard(s); s.see(w.copy(S.eyes).setY(S.eyes.y - 0.15)); };
    if (!(yield* C.goes(s, kevin, way, 2.2, { look: him(), near: 0.07, wag: 0.7 }))) return; C.look(S, kevin.f, 6); yield* s.wait(0.5, () => { kevin.turn(spot, 8); kevin.is({ look: him(), wag: 0.8 }); }); yield* s.wait(0.6, () => { kevin.turn(spot, 8); kevin.is({ nose: edge, wag: 0.6 }); }); C.put(H, spot, S.f.yaw + 0.2, 0.25); yield* s.wait(0.35, () => kevin.is({ nose: edge, wag: 0.6 })); C.level.sound.tap(); yield* s.wait(0.7, () => { kevin.turn(S.f.pos, 6); kevin.is({ pose: 'sit', look: him(), wag: 0.9 }); });
    for (let t = 0; t < 5 && C.crew.list.some((k) => k.word > 0); t += s.dt) { kevin.is({ pose: 'sit', look: him(), wag: 0.8 }); yield; } const t = S.say(C.words.harp); C.crew.quiet = t + 6; C.crew.next = null; C.look(S, kevin.f, t + 1.5); C.won(2, 'The harmonica is back', spot); C.level.log.ended('ship:harp'); C.rest = 90; yield* s.wait(t + 0.7, () => { kevin.turn(S.f.pos, 6); kevin.is({ pose: 'sit', look: him(), wag: 1 }); });
    // He plays at once, the others look up, and on the long notes Kevin joins in
    C.song(); let n = -1, sings = 0; const high = new V(), grave = C.crew.grave; while (C.play_) { const P = C.play_; if (P.at === 'play' && P.n !== n && P.n >= 0) { n = P.n; const [m, beats] = P.tune.notes[n]; if (!grave && beats >= 2) { sings = beats * P.tune.beat * 0.9; howl(s.A, hz(m - 12), sings, 1.1 * smooth(12, 1.5, flat(kevin.pos, s.p.pos))); } } sings -= s.dt; high.set(kevin.pos.x + Math.sin(kevin.yaw) * 0.65, kevin.pos.y + 1.5, kevin.pos.z + Math.cos(kevin.yaw) * 0.65); kevin.turn(S.f.pos, 6); kevin.is({ pose: 'sit', look: sings > 0 ? high : him(), nose: sings > 0 ? high : null, jaw: sings > 0 ? 0.4 : 0, wag: grave ? 0.2 : 0.8 }); yield; }
    yield* s.wait(0.5, () => kevin.is({ pose: 'sit', look: him(), wag: 1 })); const e = S.say(C.words.song); C.crew.quiet = e + 6; C.look(S, kevin.f, e + 1); if (!grave) C.game.particles.hearts(v.copy(S.eyes).setY(S.eyes.y + 0.25), 2); yield* s.wait(e + 0.8, () => { kevin.turn(S.f.pos, 6); kevin.is({ pose: 'sit', look: him(), wag: 1 }); });
  },
};
const VISITS = [find, door, tea, harp, ...MARBLE, ...LIGHTS];

// ---------------------------------------------------------------- the tune

/** [note, beats]. In three, and in D like everything else that sounds here. The second one is for the evening after the light */
const TUNES = [{ beat: 0.45, notes: [[69, 1], [71, 0.5], [69, 0.5], [66, 1], [64, 1], [66, 0.5], [64, 0.5], [62, 1], [66, 1], [69, 1], [71, 1], [74, 2], [71, 1], [69, 1], [71, 0.5], [69, 0.5], [66, 1], [67, 1], [66, 1], [64, 1], [62, 1], [64, 1], [66, 1], [62, 3]] }, { beat: 0.72, notes: [[66, 2], [64, 1], [62, 3], [64, 2], [62, 1], [59, 3], [62, 1], [64, 1], [66, 1], [69, 2], [66, 1], [64, 1.5], [62, 0.5], [64, 1], [62, 3]] }];

export class Company extends Visits {
  constructor(level) {
    super(level, async () => ({ VISITS })); this.id = 'company'; const G = this.game, S = level.scene, L = level.log; this.crew = level.crew; this.bag = new Map(); this.rest = rnd(35, 60); this.air = 0;
    this.tin = tin(); this.harp = harmonica(); this.pot = teapot(); this.locker = new Locker(); S.add(this.tin, this.harp, this.pot, this.locker.group); this.tin.visible = this.harp.visible = this.pot.visible = false; { const g = this.locker.group, q = on(LOCK, 'hold'); g.position.copy(q); g.rotation.y = LOCK_YAW; for (const [n, x, y, turn] of [['novel', -0.12, 0.02, 0.3], ['can', 0.13, 0, 1]]) { const o = level.picture.piece(n, 'hold'); o.matrixAutoUpdate = true; o.position.set(x, this.locker.shelf + y, -0.09); o.rotation.y = turn; this.locker.things.add(o); } { /* the photo on its back wall */ const t = new THREE.TextureLoader().load(photo); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); o.position.set(0.03, 0.66, -LOCKER.d / 2 + 0.018); o.rotation.z = -0.05; o.userData.noWall = true; this.locker.things.add(o); } level.physics.addBox({ x: q.x, z: q.z, hx: LOCKER.w / 2, hz: LOCKER.d / 2, yaw: LOCK_YAW, bottom: q.y, top: q.y + LOCKER.h, tag: 'locker' }); }
    this.wall = level.physics.addCylinder({ x: POT.x, z: POT.z, r: 0.09, bottom: BAR, top: BAR + 0.15, tag: 'nocam' }); this.wall.on = false; this.pot.position.copy(POT); this.pot.rotation.y = place([-2, 0], 'commons').yaw + 0.15;
    this.marble = new Marble(this); this.lights = new Lights(this);
    // As it was when she left
    if (G.noted('co_lock')) this.locker.open(true); if (G.noted('co_tin')) { if (G.noted('co_tea')) { this.#stand(this.tin, TIN, place([-2, 0], 'commons').yaw + PI + 0.25); this.#pot(); } else this.take(this.tin); } if (G.noted('co_lock')) { if (G.noted('co_harp')) this.#stand(this.harp, this.table(v), this.crew.cup.f.yaw + 0.2); else this.take(this.harp); }
    const mark = (at, label) => { const k = level.lead(at, label); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 2, label: k.label }]; }, C = this.crew;
    L.add({ id: 'ship:tin', title: 'A tin of tea', from: 'Found in the hold', about: 'It was under the pallet with the blue net. It says \u201cfor the arrival\u201d on it.', quiet: true, begun: () => G.noted('co_tin'), done: () => G.noted('co_tea'), next: () => `Take the pup up to ${this.cook} in the galley`, marks: () => mark(TOP, 'The bar in the galley') });
    L.add({ id: 'ship:harp', title: 'An old harmonica', from: 'Found in the hold', about: 'It was in a locker, behind a door that was stuck. There\u2019s a photo in there of the man with the mug, and he\u2019s playing it.', quiet: true, begun: () => G.noted('co_lock'), done: () => G.noted('co_harp'), next: () => 'It belongs to the man with the mug. Bring Kevin to him, at the long tables in the commons', marks: () => mark(this.table(new V()), 'The long tables in the commons') });
    L.add({ id: 'ship:marb', title: 'A glass marble', from: 'Found in the galley', about: 'It was under the sink, behind the grille, and the lizard is the only one who fits in there. He carries it in his mouth.', quiet: true, begun: () => G.noted('co_marb'), done: () => G.noted('co_give'), next: () => 'It\u2019s a toy. There can\u2019t be many people on board it belongs to', marks: () => mark(this.marble.lid.position, `${C.juno.name}, next to the door to the shaft`) });
    L.add({ id: 'ship:lights', title: 'Lights for Christmas', from: 'Found in the hold', about: 'They were in a crate on top of a container, under a lot of dust.', quiet: true, begun: () => G.noted('co_crate'), done: () => G.noted('co_lights'), next: () => 'They\u2019re being hung up in the commons', marks: () => mark(HALL, 'The commons') });
  }
  get words() { return this.crew.grave ? LATE : SAY; }
  /** The cook, as she knows him by now, in the middle of a sentence */
  get cook() { return this.crew.renzo.name.replace(/^The /, 'the '); }
  target(p) {
    if (p.host) return null; const D = this.dig, G = this.game, S = this.crew.cup; if (D) return D.done ? null : { pos: D.over, label: 'Dig with the pup', range: 1.5, weight: -0.5, act: () => D.begin(p) };
    if (G.noted('co_lock') && !this.now && flat(p.pos, PHOTO) < 0.9 && Math.abs(p.pos.y - PHOTO.y) < 0.9) return { pos: PHOTO, label: 'Look at the photo', range: 1.3, weight: this.saw ? 0.6 : 0, act: () => { this.saw = true; G.found({ icon: 'letter', title: 'A photo in the locker', text: 'That\u2019s the man with the mug, and he\u2019s playing the harmonica.', art: `<img class="pass" alt="" src="${photo}">` }); } };
    // On the table, next to it: he plays when she asks him to
    if (G.noted('co_harp') && !this.play_ && !this.slide && !this.now && p.pos.y > DECK.commons.y + 0.35 && p.pos.distanceTo(this.harp.position) < 0.85 && this.seated && S.f.held.R && S.word <= 0 && !G.audio.score?.still && this.calm(26)) return { pos: this.harp.position, label: 'Ask for a song', range: 1.1, weight: -0.4 /* before the apple and the mugs around it */, act: () => { p.swat(); this.look(S, p, 1.5); this.#begin(); } }; return null;
  }
  /** Nothing else is going on: no talk, no story, nothing in her mouth, and there is time enough before the engines rest */
  calm(secs) { const L = this.level, G = this.game, D = L.drift; return D.phase === 'way' && D.left > secs && !this.cat.host && !L.dinner.has && !L.inquiry.has && !L.lint.has && !L.parting && !L.still && !L.farewell.on && !(G.pending > 0) && !L.portal?.isOpen && !G.hud.open; }
  /** Can this one be told something now? */
  listens(s, far) { const C = this.crew; return !!s && this.calm(22) && !s.away && s.met && s.near < far && !C.next && !C.list.some((k) => k.word > 0); }
  /** As soon as something else begins, the scene is over */
  guard(s) { const L = this.level, D = L.drift; if (D.phase !== 'way' || (this.cat.host && this.cat.host !== this.dig) || L.parting || L.farewell.on || L.portal?.isOpen || this.game.pending > 0) s.quit = true; }
  /** The way there on open floor, straight or by one or two of the places in `by`. If there is none he does not try again at once */
  route(o, f, from, goal, by = []) {
    if (f.open(from, goal)) return { pos: goal.clone(), way: [goal] }; const len = (l) => l.reduce((m, q, i) => m + (i ? flat(q, l[i - 1]) : 0), 0), ends = by.filter((q) => f.open(q, goal)), first = ends.length ? by.filter((q) => f.open(from, q)) : []; let best = null, bd = 14; for (const q of first) for (const e of ends) { const l = q === e ? [from, q, goal] : [from, q, e, goal], d = len(l); if (d < bd && (q === e || f.open(q, e))) { bd = d; best = l; } } if (!best) { o.cool = 1.5; return null; } return { pos: goal.clone(), way: best.slice(1) };
  }
  *goes(s, who, way, speed, o) { for (const [i, q] of way.entries()) if (!(yield* s.go(who, q, speed, i < way.length - 1 ? { ...o, near: 0.3, secs: 8 } : { ...o, secs: 8 }))) return false; return true; }
  /** Somebody turns to a buddy, for so many seconds */
  look(s, pal, secs) { Object.assign(s, { pal, other: secs, gaze: secs }); }
  /** How far a place is from the straight way between two others */
  beside(q, p0, p1) { const x = p1.x - p0.x, z = p1.z - p0.z, u = clamp(((q.x - p0.x) * x + (q.z - p0.z) * z) / (x * x + z * z || 1)); return Math.hypot(p0.x + x * u - q.x, p0.z + z * u - q.z); }
  dust(at, n, yaw) { for (let i = 0; i < n; i++) { const k = yaw + rnd(-0.8, 0.8), f = rnd(0.15, 0.6); this.game.particles.emit({ x: at.x + rnd(-0.1, 0.1), y: at.y + rnd(0, 0.04), z: at.z + rnd(-0.1, 0.1), vx: Math.sin(k) * f, vy: rnd(0.05, 0.35), vz: Math.cos(k) * f, g: -0.5, drag: 2, life: rnd(0.6, 1.3), size: rnd(0.03, 0.06), grow: 0.12, r: 0.34, gr: 0.33, b: 0.31, a: 0.1 }); } }
  /** From the bar down to the floor by itself, when a scene ends before he is down */
  hops(f, floor) { const from = f.pos.clone(), yaw = to(from, floor), h = { pose: f.air, free: true, up: 0, speed: 0 }; let t = 0; const job = (dt) => { const u = clamp((t += dt) / 0.45); f.pos.lerpVectors(from, floor, u); f.yaw = dampAngle(f.yaw, yaw, 14, dt); h.up = Math.sin(u * PI) * 0.12; return u < 1 ? h : null; }; if (this.cat.host) f.send(job); else { f.roam(job, 60); f.apart = 9; } }

  // ---- Who has it
  /** Free in the room, in the scene */
  loose(o) { this.bag.delete(o); if (o.shade) o.shade.visible = false; this.slide = this.slide?.o === o ? null : this.slide; if (o.parent !== this.level.scene) { this.level.scene.attach(o); o.scale.setScalar(1); } }
  /** In the mouth of the one who has found it. That is where it stays, wherever he goes */
  take(o) { const from = o.parent === this.level.scene && o.visible ? { p: o.position.clone(), q: o.quaternion.clone() } : null; this.bag.set(o, { from, k: from ? 0 : 1, swing: 0, was: 0 }); }
  /** The tin on its back, with the string toward the one who pulls */
  lies(o, at, into) { X.crossVectors(b.copy(into).negate(), UP); o.quaternion.setFromRotationMatrix(m4.makeBasis(X, b, UP)); o.position.copy(at).addScaledVector(into, 0.05); }
  /** Out of his mouth and onto something, in so many seconds */
  put(o, at, yaw, secs) { o.updateWorldMatrix(true, false); this.loose(o); this.slide = { o, p: o.position.clone(), q: o.quaternion.clone(), at: at.clone(), to: new Q().setFromAxisAngle(UP, yaw), t: 0, secs }; }
  #stand(o, at, yaw) { this.loose(o); o.position.copy(at); o.quaternion.setFromAxisAngle(UP, yaw); o.visible = true; if (o.shade) o.shade.visible = true; }
  /** Where the harmonica lies: on the table in front of him, and after the farewell that is another one (farewell.js) */
  table(out) { return this.crew.cup.f.world(out.set(-0.3, 0, 0.47)).setY(DECK.commons.y + 0.758); }
  /** Does he sit at his table, and has nothing else to do? */
  get seated() { const s = this.crew.cup; return !s.role && !s.away && s.deck === 'commons' && s.f.sit != null && flat(s.f.pos, s.home.pos) < 0.1; }
  #pot() { this.pot.visible = this.wall.on = true; }
  /** Kevin has the harmonica in his mouth, unless it has been put into the pocket in the menu (core/buddies.js) */
  get carries() { return this.game.settings.outfit?.harp !== false; }
  set carries(on) { this.game.settings.outfit = { ...this.game.settings.outfit, harp: on }; this.game.save(); }
  /** What he has with him, for the menu */
  get gear() { return this.bag.has(this.harp) && this.game.kevin ? { name: 'The harmonica', on: this.carries, yes: 'Kevin carries it', no: 'In your pocket' } : null; }
  #carried(dt) {
    const G = this.game; if (this.slide) { const S = this.slide, u = smooth(0, 1, (S.t += dt) / S.secs); S.o.position.lerpVectors(S.p, S.at, u); S.o.position.y += Math.sin(u * PI) * 0.03; S.o.quaternion.slerpQuaternions(S.q, S.to, u); if (u >= 1) { this.slide = null; if (S.o.shade) S.o.shade.visible = true; } }
    for (const [o, B] of this.bag) {
      const pup = o === this.tin, f = pup ? G.pup : G.kevin; if (pup) o.shade.visible = false; o.visible = (!!f?.on || !!f?.bye) && (pup || this.carries); if (!o.visible) { if (o.parent) o.removeFromParent(); B.k = 1; continue; } const bone = pup ? f.fox.b.head : f.dog.b.head; if (o.parent !== bone) bone.add(o); bone.updateWorldMatrix(true, false); bone.matrixWorld.decompose(a, q1, b); q1.invert(); const size = 1 / b.x, k = (B.k = Math.min(1, B.k + dt / 0.3)); if (pup) v.set(...f.coat.mouth); else v.set(0, -0.03, 0.13);
      if (pup) { B.swing = damp(B.swing, clamp((f.v - B.was) * 1.2, -0.5, 0.5) + Math.sin(this.level.time * 7) * 0.05 * smooth(0.4, 3, f.v), 6, dt); B.was = damp(B.was, f.v, 5, dt); q2.setFromAxisAngle(UP, f.yaw).multiply(q2b.setFromAxisAngle(X.set(1, 0, 0), B.swing)); w.set(0, -LOOP, 0).applyQuaternion(q2); } else { q2.setFromAxisAngle(UP, f.yaw); q2.copy(q1).invert(); w.set(0, 0, 0); }
      bone.localToWorld(a.copy(v)).add(w); if (k < 1 && B.from) { const u = smooth(0, 1, k); a.lerpVectors(B.from.p, w.copy(a), u); q2.copy(q2c.slerpQuaternions(B.from.q, q2b.copy(q2), u)); } o.position.copy(bone.worldToLocal(a)); o.quaternion.multiplyQuaternions(q1, q2); o.scale.setScalar(size);
    }
    // When he runs, it breathes
    const K = G.kevin; if (this.bag.has(this.harp) && this.carries && K?.on && K.group.visible && K.v > 2.6 && G.state === 'play') { if ((this.air -= dt) < 0) { this.air = 0.5; this.out = !this.out; this.chord(this.out ? [69, 74, 78] : [67, 71, 76], 0.42, 0.28 * smooth(9, 2, flat(K.pos, this.cat.pos))); } }
  }

  // ---- What can be heard and seen from then on
  /** A few reeds at once. g: how loud */
  chord(notes, secs, g) { const A = this.game.audio, c = A.ctx; if (!c || g < 0.01) return; const t = c.currentTime, out = c.createGain(), low = c.createBiquadFilter(), wah = c.createOscillator(), deep = c.createGain(); low.type = 'lowpass'; low.frequency.setValueAtTime(1500, t); low.frequency.linearRampToValueAtTime(2700, t + Math.min(0.25, secs / 2)); low.Q.value = 0.8; wah.frequency.value = 5.2; deep.gain.value = 0.012 * g; wah.connect(deep).connect(out.gain); const k = (0.05 * g) / Math.sqrt(notes.length); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(k, t + 0.05); out.gain.setValueAtTime(k, t + Math.max(0.06, secs - 0.1)); out.gain.linearRampToValueAtTime(0, t + secs + 0.04); low.connect(out); out.connect(A.master); if (A.reverb) out.connect(A.reverb); for (const n of notes) for (const d of [-4, 5]) { const o = c.createOscillator(); o.type = d < 0 ? 'square' : 'sawtooth'; o.frequency.setValueAtTime(hz(n) * 0.988, t); o.frequency.linearRampToValueAtTime(hz(n), t + 0.06); o.detune.value = d; o.connect(low); o.start(t); o.stop(t + secs + 0.06); } wah.start(t); wah.stop(t + secs + 0.06); }
  /** The man with the mug puts it down, takes the harmonica and plays. He stops when he is asked something, when a talk begins and when the engines rest, and he plays more softly while somebody else speaks */
  #begin() { const s = this.crew.cup, score = this.game.audio.score; this.play_ = { t: 0, at: 'down', n: -1, left: 0, tune: TUNES[this.crew.grave ? 1 : 0], low: new V(-0.055, 0.815, 0.36), harp: new V(), mug: null, k: 0 }; s.role = (...l) => this.#plays(...l); if (score && !score.still) this.hushed = score.still = true; }
  /** The first one after all those years: whoever sits near looks up */
  song() { this.#begin(); const C = this.crew, S = C.cup; this.hear = C.list.filter((k) => k !== S && k.deck === S.deck && !k.role && !k.away && !k.heeds && k.f.pos.distanceTo(S.f.pos) < 7); this.at_ = S.f.joint('Head', new V()); for (const k of this.hear) k.heeds = this.at_; }
  #finish() { for (const k of this.hear || []) if (k.heeds === this.at_) k.heeds = null; this.hear = null; const s = this.crew.cup, P = this.play_; this.play_ = null; if (P.mug) { s.f.hold('R', P.mug.mesh, P.mug.at, P.mug.turn); } s.role = null; s.u = 0; s.f.doze = 0; this.#stand(this.harp, this.table(v), s.f.yaw + 0.2); if (this.hushed) { this.hushed = false; if (this.game.audio.score) this.game.audio.score.still = false; } this.rest = rnd(80, 150); }
  #plays(s, dt, n, f) {
    const P = this.play_, D = this.level.drift; if (!P) return; const H = this.harp, T = (P.t += dt), low = P.low, side = f.local(this.table(v), new V()), go = (at) => { P.at = at; P.t = 0; }, stop = D.phase !== 'way' || n > 0.02 || this.level.parting || s.word > 0 || this.crew.busy; f.rise = 0; f.bow = 0.1; s.feet(false); if (n > 0.02) { this.#finish(); return; }
    const right = (q, z, y, c) => s.hand('R', q, z, y, c), left = () => s.hand('L', w.copy(low).add(b.set(0.206, 0, 0)).clone(), [-0.72, 0.05, 0.7], [0.7, 0.05, 0.72], [0.34, 0.55, 0.05]);
    if (P.at === 'down') { right(low, [0.72, 0.05, 0.7], [-0.7, 0.05, 0.72], [0.36, 0.6, 0.05]); left(); if (T > 0.7) { const h = f.held.R; if (h) { P.mug = h; f.drop('R'); f.group.add(h.mesh); P.from = h.mesh.position.clone(); h.mesh.quaternion.setFromAxisAngle(UP, -0.9); } go('reach'); } return; }
    if (P.mug) { const m = P.mug.mesh.position; m.lerpVectors(P.from, b.set(0.12, 0.744 / f.group.scale.x, 0.5), smooth(0, 0.25, P.at === 'reach' ? T : 1)); }
    if (P.at === 'reach') { right(side.clone().add(b.set(0.05, 0.07, -0.13)), [-0.35, -0.35, 0.87], [0, 0.93, 0.36], [0.45, 0.5, 0.1]); s.let('L'); if (!f.look) f.look = H.position; if (T > 0.9) { if (stop) { this.#finish(); return; } this.loose(H); f.group.attach(H); H.scale.setScalar(1); P.p0 = H.position.clone(); P.q0 = H.quaternion.clone(); go('up'); } return; }
    // Between the table and his mouth, and both hands round it
    const part = (t) => (P.at === 'up' ? smooth(0, 1.1, t) : P.at === 'back' ? 1 - smooth(0, 1.1, t) : 1), up = part(T - 0.2), on = part(T), lips = f.mouth(a).add(b.set(0, -0.006, 0.021)); H.position.lerpVectors(P.p0, lips, up); H.position.y += Math.sin(up * PI) * 0.03; H.position.x += P.at === 'play' ? Math.sin(P.k * 1.7) * 0.012 : 0; H.quaternion.slerpQuaternions(P.q0, q2c.identity(), up); const h = P.harp.lerpVectors(P.p0, lips, on), l = smooth(0.35, 0.9, on); /* a hand is always a little late, so it sets out first */
    s.fast = false; right(h.clone().add(b.set(-0.055 - 0.05 * on, 0.04 - 0.11 * on, -0.1 + 0.13 * on)), [0.35 + 0.35 * on, 0.55 * on, 0.75], [-0.2 - 0.5 * on, 0.8 - 0.6 * on, 0.5], [0.42, 0.55, 0.08]); if (l > 0.02) s.hand('L', w.set(0.2, 0.78, 0.36).lerp(b.copy(h).add(X.set(0.105, -0.07, 0.03)), l).clone(), [-0.7, 0.55, 0.75], [0.7, 0.2, 0.5], [0.4, 0.5, 0.1]); else s.let('L');
    if (P.at === 'up' && T > 1.5) go('play'); else if (P.at === 'play') {
      P.k += dt; f.look = null; f.doze = damp(f.doze || 0, 0.7, 3, dt); f.bow = 0.1 + 0.03 * Math.sin(P.k * 1.9); const d = s.f.pos.distanceTo(this.cat.pos), over = P.n >= P.tune.notes.length - 1; if ((P.left -= dt) <= 0) { if (stop || over) { go('back'); return; } const [m, beats] = P.tune.notes[++P.n], secs = beats * P.tune.beat; P.left += secs; this.chord(this.crew.grave || beats < 1 ? [m] : [m, ...(P.n % 3 === 0 && m > 64 ? [m - (m === 74 || m === 69 ? 5 : 4)] : [])], secs * 0.96, (1.15 * smooth(12, 1.5, d) + 0.02) * (this.crew.list.some((k) => k.word > 0) ? 0.5 : 1)); }
    } else if (P.at === 'back') { f.doze = damp(f.doze || 0, 0, 4, dt); if (T > 1.35) { this.#stand(H, this.table(v), f.yaw + 0.2); go('mug'); } } else if (P.at === 'mug') { right(low, [0.72, 0.05, 0.7], [-0.7, 0.05, 0.72], [0.36, 0.6, 0.05]); left(); if (T > 0.8) this.#finish(); }
  }

  /** The cook makes the tea: a step to the side, down behind the bar, and up again with the pot. If he is needed for something else, it is there as soon as nobody looks */
  brews() { const s = this.crew.renzo; if (this.pot.visible || this.brew || s.role || s.away || !this.calm(16)) return; if (s.f.held.R) s.f.drop('R'); if (s.blade) { s.blade.visible = true; s.blade.position.copy(s.lies); } this.brew = { at: 'go', t: 0, p: new V(), q: new V() }; s.role = (...l) => this.#brews(...l); }
  #brewed() { const s = this.crew.renzo; this.brew = null; s.role = null; s.f.bow = 0; s.let('L'); s.let('R'); this.pot.position.copy(POT); this.#pot(); }
  #brews(s, dt, n, f) {
    const B = this.brew, T = (B.t += dt), yaw = s.home.yaw, go = (at) => { B.at = at; B.t = 0; }; f.rise = 0; s.feet(false); if (n > 0.02 || this.level.drift.phase !== 'way' || this.level.parting) { this.#brewed(); return; }
    if (B.at === 'go') {
      const d = flat(COOK, f.pos), step = Math.min(d, 0.62 * smooth(0, 0.35, d + 0.08) * dt), way = to(f.pos, COOK), walk = d > 0.12; if (d > 0.004) { f.pos.x += ((COOK.x - f.pos.x) / d) * step; f.pos.z += ((COOK.z - f.pos.z) / d) * step; } turns(s, f, wrapAngle((walk ? way + clamp(wrapAngle(yaw - way), -0.9, 0.9) * smooth(0.6, 0.15, d) : yaw) - f.yaw), dt, 2.2); if (walk) f.lead = 0; f.play(walk ? 'slow' : 'rest'); s.way = step; f.bow = 0; s.let('L'); s.let('R'); this.level.physics.move(s.wall, f.pos.x, f.pos.z); if ((d < 0.05 && Math.abs(wrapAngle(yaw - f.yaw)) < 0.2) || T > 9) go('down'); return;
    }
    // Down, up with it, and onto the bar
    const low = v.set(0.02, 0.50, 0.30), up = w.set(0.02, 1.13, 0.32), top = f.local(POT, a), u = B.at === 'up' ? smooth(0, 0.8, T) : B.at === 'down' ? 0 : 1, k = B.at === 'set' ? smooth(0, 0.7, T) : B.at === 'back' ? 1 : 0, p = B.p.lerpVectors(low, up, u).lerp(top, k), pot = this.pot; f.bow = (B.at === 'down' ? smooth(0, 0.7, T) : 1 - u) * 0.85 + 0.12 * k * (B.at === 'back' ? 1 - smooth(0, 0.5, T) : 1); f.look = pot.visible ? pot.position : f.world(b.copy(low)).clone();
    if (B.at !== 'down') { pot.visible = true; pot.shade.visible = B.at === 'back'; pot.position.copy(f.world(b.copy(p))); } if (B.at === 'back') { s.let('L'); s.let('R'); } else { const y = p.y + 0.075; s.hand('L', b.set(p.x + 0.155, y, p.z - 0.075), [-0.62, 0.05, 0.78], [0.78, 0.05, 0.62], [0.5, 0.62, 0.1]); s.hand('R', b.set(p.x - 0.135, y - 0.03, p.z - 0.085), [0.5, 0.05, 0.86], [-0.86, -0.1, 0.5], [0.3, 0.35, 0.3]); }
    if (B.at === 'down' && T > 0.95) { this.level.sound.tap(); go('up'); } else if (B.at === 'up' && T > 0.85) go('set'); else if (B.at === 'set' && T > 0.75) { this.#pot(); pot.position.copy(POT); this.level.sound.tap(); go('back'); } else if (B.at === 'back' && T > 0.6) this.#brewed();
  }

  update(dt) {
    const L = this.level, G = this.game, C = this.crew, S = C.cup; super.update(dt); const k = this.locker.update(dt); if (k > 0.15 && G.state === 'play') { G.audio.clang(); if (k > 0.5) G.audio.thud(); } this.#carried(dt); this.marble.update(dt); this.lights.update(dt); if (G.state !== 'play') return; const p = this.cat, up = Math.abs(p.pos.y - DECK.commons.y) < 3, D = L.drift;
    // The pot is there as soon as nobody has looked for a moment
    if (up && !this.pot.visible && !this.brew && !this.now && G.noted('co_tea')) { this.brews = (this.brews || 0) + dt; if (this.brews > 6 && G.pup && (G.pup.unseen(POT) || p.pos.distanceTo(POT) > 7)) this.#pot(); }
    if (up && this.pot.visible && !this.brew && D.weight > 0.95 && Math.random() < dt * 14 && flat(p.pos, POT) < 12) { const q = this.pot.localToWorld(v.copy(this.pot.spout)); G.particles.emit({ x: q.x + rnd(-0.006, 0.006), y: q.y + 0.01, z: q.z + rnd(-0.006, 0.006), vx: rnd(-0.02, 0.02), vy: rnd(0.1, 0.17), vz: rnd(-0.02, 0.02), drag: 0.5, life: rnd(1.1, 1.9), size: 0.03, grow: 0.085, r: 0.8, gr: 0.78, b: 0.74, a: 0.2 }); }
    if (up && G.noted('co_harp') && !this.play_ && !this.slide && !this.now) { this.rest -= dt; if (this.rest < 0 && this.seated && S.f.held.R && S.near < 13 && S.word <= 0 && !(S.gaze > 0) && !C.next && !C.busy && !C.list.some((s) => s.word > 0) && this.calm(34) && !G.audio.score?.still && !G.audio.score?.grave) this.#begin(); else if (this.rest < 0) this.rest = Math.max(this.rest, -1); }
    if (G.noted('co_harp') && !this.play_ && !this.slide && !this.now && this.seated && flat(this.harp.position, this.table(v)) > 0.06) this.#stand(this.harp, this.table(v), S.f.yaw + 0.2); /* he has moved to another table and has taken it along */
    if (this.play_) for (const s of C.list) if (s.next < 3) s.next += dt; /* nobody begins to talk of nothing while he plays */
  }
}
const q2b = new Q(), q2c = new Q();
