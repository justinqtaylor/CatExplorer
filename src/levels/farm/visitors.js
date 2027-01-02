import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { sigh, sniffs, woof } from '../../entities/kevinMoves.js';
import { brooch } from './brooch.js';
import { herd } from './herd.js';

// Who is glad, or not so glad, when a friend from a later level comes along to the farm. How it works is in levels/visits.js.

const V = THREE.Vector3, tmp = new V(), past = new V(), PI = Math.PI, rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** Where a buddy is, as it is drawn */
const here = (b) => new V(b.x, b.pos.y, b.z);

// ---------------------------------------------------------------- the pup and the hen

/** Foxes and hens. This fox is very small, and has never seen one. The hen has six chicks and is not afraid of anybody.
 *  The next time it knows better: it stops in time and holds quite still, and one of the chicks sits on its head. */
const hen = {
  id: 'v_hen', who: 'pup', far: 10, rest: 80,
  ready(v, p, pup) {
    const H = v.level.hens.find((h) => h.brood), kids = v.toy('babies'), d = flat(H.pos, p.pos), at = here(pup); if (d < 1.5 || d > 6.5 || p.speed > 5.5 || !p.grounded || H.state === 'flee' || Math.abs(p.pos.y - H.pos.y) > 0.5 || flat(at, H.pos) > 8 || kids.chicks.some((k) => (k.state !== 'mum' && k.state !== 'go') || k.lent)) return null;
    return !pup.unseen(H.pos) && pup.open(at, H.pos) ? { pos: H.pos.clone(), H, kids } : null;
  },
  *play(s, { pos: nest, H, kids }, v) {
    const { pup, p } = s, eye = new V(), D = { v: 0, yaw: H.yaw, tip: 0, puff: 0 }, watch = { q: pup.pos, h: 0.25 }; let next = 0; s.each = (dt) => { eye.set(H.pos.x, H.pos.y + 0.34, H.pos.z); kids.shy = Math.max(kids.shy, 0.5); for (const k of kids.chicks) if (k.state === 'go') { k.state = 'mum'; k.wait = 0; } /* they stay with their mother */ s.see(tmp.copy(watch.q).setY(watch.q.y + watch.h)); if (D.loud) { if ((next -= dt) < 0) { next = rnd(0.28, 0.42); s.A.cluck(); } } }; s.each(0); s.ends.push(() => { H.drive = null; });
    // What is that? Closer, on its belly, as its mother does it
    pup.f.whine(0.35); yield* s.face(pup, eye, 0.7, { look: eye }); if (!(yield* s.go(pup, () => H.pos, 0.95, { near: s.first ? 1.2 : 1.35, pose: 'crouch', look: eye, secs: 9 })) || H.state === 'flee') return;
    H.drive = D; const face = () => { D.yaw = to(H.pos, pup.pos); };
    if (!s.first) { yield* polite(s, H, kids, D, eye, face, v); return; }
    const yaw = pup.yaw; yield* s.wait(0.8, (t) => { D.yaw = H.yaw; pup.yaw = yaw + Math.sin(t * 24) * 0.07; pup.is({ pose: 'crouch', look: eye }); });
    // She has noticed. All at once she is twice as big
    watch.q = H.pos; watch.h = 0.35; s.A.cluck(); D.puff = 1; yield* s.wait(0.9, (t) => { face(); D.tip = 0.1 * smooth(0.2, 0.6, t); pup.is({ pose: t < 0.35 ? 'crouch' : 'stand', look: eye }); });
    // And here she comes. There is only one safe place
    const behind = () => { const a = to(H.pos, p.pos); for (const o of [0, 0.7, -0.7, 1.3, -1.3]) { const x = p.pos.x + Math.sin(a + o) * 0.52, z = p.pos.z + Math.cos(a + o) * 0.52, y = pup.f.footing(x, z, p.pos.y); if (y !== null) return past.set(x, y, z); } return past.copy(pup.pos); };
    pup.f.yip(0.9); D.loud = true; D.tip = 0.3; let safe = false; yield* s.all((function* () { yield* s.go(pup, behind, 5.2, { near: 0.1, secs: 4 }); safe = true; })(), (function* () { for (let t = 0; t < 4.5; t += s.dt) { const near = flat(H.pos, p.pos), goal = near < 1.9 || safe ? p.pos : pup.pos; D.yaw = to(H.pos, goal); D.v = clamp((flat(H.pos, goal) - (goal === p.pos ? 0.95 : 0.35)) * 3.2, 0, 3.6); if (flat(H.pos, nest) > 6) D.v = 0; /* that far, and no further from home */ if (safe && D.v < 0.25) return; yield; } })());
    // Until everything has been said that a hen has to say about foxes
    yield* s.wait(2.3, (t) => { D.v = 0; D.yaw = to(H.pos, p.pos); D.tip = 0.22 + 0.12 * Math.sin(t * 9); if (t > 1.5) D.loud = false; const q = behind(); if (flat(pup.pos, q) > 0.25) pup.f.walk(q, 1.6, s.dt, true); else pup.turn(H.pos, 7); pup.is({ pose: 'crouch', look: eye, speed: flat(pup.pos, q) > 0.25 ? 1.6 : 0 }); });
    v.won(6, 'Nobody had told the pup about hens', tmp.copy(pup.pos)); s.A.trill(); const home = to(p.pos, H.pos); D.puff = 0; D.tip = 0; yield* s.wait(1.9, (t) => { D.yaw = home; D.v = 0.85 * smooth(0, 0.4, t); pup.is({ pose: t < 0.5 ? 'crouch' : 'sit', look: t < 0.9 ? eye : s.herEye }); if (t > 0.9 && t - s.dt <= 0.9) pup.f.whine(0.7); }); H.drive = null; yield* s.wait(1.2, () => pup.is({ pose: 'sit', look: s.herEye }));
  },
};
/** Ears back, and quite still. One of the chicks wants to know what that is */
function* polite(s, H, kids, D, eye, face, v) {
  const { pup } = s, A = s.A, lie = (look = eye) => pup.is({ pose: 'crouch', look }), k = [...kids.chicks].filter((c) => c.i).sort((a, b) => flat(a.pos, pup.pos) - flat(b.pos, pup.pos))[0], head = pup.f.fox.b.head, [cx, cy, cz] = pup.f.coat.crown, top = (out) => head.localToWorld(out.set(cx, cy, cz)), L = s.game.level, how = { v: 0, peck: 0, flap: 0, look: 0, tilt: 0 };
  D.puff = 0.5; yield* s.wait(1.3, (t) => { face(); lie(); if (t > 0.8) D.puff = 0; }); D.puff = 0;
  const draw = () => { k.group.position.copy(k.pos); k.group.rotation.y = k.yaw; k.pose(s.dt, how); }, from = new V(), up = new V(), nose = () => pup.ahead(0.4); k.lent = true; s.ends.push(() => { k.lent = false; k.state = 'mum'; k.wait = 0; k.v = 0; k.pos.y = L.heightAt(k.pos.x, k.pos.z); });
  for (let t = 0; t < 4; t += s.dt) { const q = nose(), d = flat(k.pos, q), bold = d > 0.9 || Math.sin(t * 5) > -0.3; if (d < 0.08) break; how.v = bold ? clamp(d * 3, 0.3, 1.2) : 0; k.yaw = dampAngle(k.yaw, to(k.pos, q), 12, s.dt); k.pos.x += Math.sin(k.yaw) * how.v * s.dt; k.pos.z += Math.cos(k.yaw) * how.v * s.dt; k.pos.y = L.heightAt(k.pos.x, k.pos.z); draw(); lie(k.pos); D.yaw = to(H.pos, k.pos); yield; }
  how.v = 0; A.peep(1.1); yield* s.wait(0.9, (t) => { k.yaw = dampAngle(k.yaw, to(k.pos, pup.pos), 9, s.dt); how.tilt = 0.4; how.peck = t > 0.4 && t < 0.65 ? 1 : 0; draw(); lie(k.pos); }); how.tilt = how.peck = 0;
  from.copy(k.pos); yield* s.wait(0.42, (t, u) => { top(up); k.pos.lerpVectors(from, up, u); k.pos.y = from.y + (up.y - from.y) * u + Math.sin(u * PI) * 0.16; how.flap = 1; k.yaw = dampAngle(k.yaw, pup.yaw, 9, s.dt); draw(); lie(pup.ahead(1.5).setY(pup.pos.y + 0.2)); }); k.squash(); A.peep(1.3); how.flap = 0; s.game.particles.hearts(tmp.copy(k.pos).setY(k.pos.y + 0.2), 2); s.good = true;
  const ahead = pup.ahead(1.6).setY(pup.pos.y + 0.22); let peep = 1.4; yield* s.wait(4.6, (t) => { top(k.pos); k.yaw = dampAngle(k.yaw, pup.yaw + (Math.sin(t * 1.3) > 0.2 ? 0.9 : -0.5), 5, s.dt); how.look = Math.sin(t * 2.2) * 0.7; if ((peep -= s.dt) < 0) { peep = rnd(0.9, 1.8); A.peep(0.9); } draw(); lie(ahead); });
  // Its mother calls
  A.cluck(); from.copy(k.pos); const land = pup.ahead(0.42, 0.12); yield* s.wait(0.45, (t, u) => { k.pos.lerpVectors(from, land, u); k.pos.y = from.y + (L.heightAt(land.x, land.z) - from.y) * u + Math.sin(u * PI) * 0.08; how.flap = 1; how.look = 0; draw(); lie(k.pos); }); k.squash(); k.lent = false; k.state = 'mum'; k.wait = 0; k.v = 0; H.drive = null; yield* s.hop(pup, 0.14, 0.36, eye); yield* s.wait(0.8, () => pup.is({ pose: 'sit', look: s.herEye }));
}

// ---------------------------------------------------------------- Kevin and the sheepdog

/** He is a big dog, and makes room for her when she runs along, and for the small one who looks on */
function room(s, D) { for (const p of [s.p.pos, s.mate?.pos]) { if (!p) continue; const d = flat(D.pos, p), r = p === s.p.pos ? 0.75 : 0.95; if (d > r || Math.abs(p.y - D.pos.y) > 0.8) continue; const a = d > 0.05 ? to(p, D.pos) : D.yaw + PI / 2, k = (r - d) * Math.min(1, s.dt * 9); D.pos.x += Math.sin(a) * k; D.pos.z += Math.cos(a) * k; } }
/** The way from P to q, if it does not lead too close past the buddy who looks on. Otherwise a place to one side of him first */
const spare = new V(); function wide(s, P, q) { const m = s.mate?.pos; if (!m) return q; const dx = q.x - P.x, dz = q.z - P.z, c = clamp(((m.x - P.x) * dx + (m.z - P.z) * dz) / (dx * dx + dz * dz || 1)), x = P.x + dx * c - m.x, z = P.z + dz * c - m.z, o = Math.hypot(x, z) || 0.01; return c < 0.01 || o > 1.1 ? q : spare.set(m.x + (x / o) * 1.3, q.y, m.z + (z / o) * 1.3); }
/** One step of the sheepdog toward q, past the cat if she is in his way */
function trot(s, D, q, speed, rate = 7) {
  const p = s.p.pos, dt = s.dt; q = wide(s, D.pos, q); let a = to(D.pos, q); const c = to(D.pos, p), near = flat(D.pos, p), side = wrapAngle(c - a); if (near < 1.5 && Math.abs(side) < 0.9 && flat(D.pos, q) > near) a = c - (Math.sign(side) || 1) * 0.95; D.yaw = dampAngle(D.yaw, a, rate, dt); D.v = damp(D.v, speed, 5, dt); D.pos.x += Math.sin(D.yaw) * D.v * dt; D.pos.z += Math.cos(D.yaw) * D.v * dt; room(s, D); const ph = s.game.level.physics; ph.resolve(D.pos, 0.2, 0.7, 0.35); D.pos.y = ph.ground(D.pos.x, D.pos.z, D.pos.y + 0.6).y;
}
/** How he looks while he is not asleep. It has to be called in every picture */
function show(s, D, pose, look = null) { const g = D.dog; g.animate(s.dt, pose, D.v, look ? clamp(wrapAngle(to(D.pos, look) - D.yaw), -1.2, 1.2) : 0); g.group.position.copy(D.pos); g.group.rotation.y = D.yaw; g.group.updateMatrixWorld(); g.tail(D.tip, 0.8); }

/** He has never met one who works for a living. The sheepdog opens one eye, and closes it again. Kevin does not give up, and then the two of them race round her, first one in front and then the other, and lie down side by side */
const dog = {
  id: 'v_dog', who: 'kevin', far: 16, leash: 18, rest: 100,
  ready(v, p, K) {
    const D = v.level.dog, at = here(K); if (D.state !== 'sleep' || v.level.indoors(D.pos) > 0.3 || flat(D.pos, p.pos) > 7.5 || p.speed > 6 || !p.grounded || p.lunging || Math.abs(p.pos.y - D.pos.y) > 0.5 || flat(at, D.pos) > 9 || K.unseen(D.pos)) return null;
    // Nose to nose is best, or else a little to one side
    const f = [0, 0.5, -0.5, 0.95, -0.95].map((a) => new V(D.pos.x + Math.sin(D.yaw + a) * 1.32, D.pos.y, D.pos.z + Math.cos(D.yaw + a) * 1.32)).find((q) => K.footing(q.x, q.z, q.y) !== null && flat(q, p.pos) > 0.6); return f && K.open(at, f) ? { pos: D.pos.clone(), D, front: f } : null;
  },
  *play(s, { D, front }, v) {
    const { kevin, p } = s, A = s.A, eye = new V(), him = { pos: D.pos, get yaw() { return D.yaw; } }, S = { pose: 'sleep', look: null }, bed = D.pos.clone(), yaw0 = D.yaw, stand = () => show(s, D, S.pose, S.look); let lies = true;
    s.each = () => { D.dog.b.head.getWorldPosition(eye); s.see(tmp.copy(kevin.pos).setY(kevin.pos.y + 0.4)); if (lies) stand(); }; D.state = 'guest'; D.v = 0; s.ends.push(() => { D.state = flat(D.pos, bed) > 0.6 ? 'trot' : 'settle'; D.path = [[bed.x, bed.z]]; D.t = D.state === 'trot' ? 60 : 1.6; });
    // Who is that? A nose, very carefully
    yield* s.face(kevin, D.pos, 0.35, { look: eye, wag: 0.8 }); if (!(yield* s.go(kevin, front, 2.6, { look: eye, wag: 0.8, near: 0.09 }))) return; yield* s.wait(1.3, (t) => { kevin.turn(D.pos, 8); kevin.is({ nose: tmp.lerpVectors(kevin.pos, eye, 0.55).setY(eye.y + 0.02).clone(), wag: 0.6 }); if (t >= 0.35 && t - s.dt < 0.35) sniffs(A, 1, 4); if (t > 0.9) { S.pose = 'rest'; S.look = kevin.pos; } });
    const flop = function* (secs) { // Side by side
      const c = Math.cos(yaw0), n = Math.sin(yaw0), beds = [1, -1].map((k) => new V(bed.x + c * 0.62 * k, bed.y, bed.z - n * 0.62 * k)).filter((q) => kevin.f.footing(q.x, q.z, q.y) !== null && flat(q, p.pos) > 0.5).sort((a, b) => flat(a, s.game.camera.position) - flat(b, s.game.camera.position)); if (!beds.length) beds.push(front); if (!(yield* s.go(kevin, beds[0], 2.2, { wag: 0.6, pant: 0.8 }))) return; let done = false;
      yield* s.wait(secs, (t) => { kevin.yaw = dampAngle(kevin.yaw, yaw0, 5, s.dt); kevin.is(t < 0.8 ? { wag: 0.5, pant: 0.8 } : { pose: t < 4 ? 'down' : 'chin', lying: true, wag: t < 4 ? 0.4 : 0.05, pant: t < 3.2 ? 0.8 : 0, look: t < 3.2 ? s.herEye : null, eyes: clamp(1 - (t - 5) / 3) }); if (t > 4 && !done) { done = true; sigh(A); } if (t > 3) { S.pose = 'sleep'; S.look = null; } });
    };
    if (!s.first) { yield* s.wait(0.9, () => kevin.is({ look: eye, wag: 1 })); s.good = true; yield* flop(14); return; }
    yield* s.bow(kevin, him, 1.2); woof(A, 0.7); kevin.f.dog.bark(); yield* s.hop(kevin, 0.13, 0.34, eye);
    // The other one puts his head down again
    S.pose = 'sleep'; S.look = null; yield* s.wait(1.5, (t) => kevin.is({ look: eye, cock: t > 0.4 ? 0.42 : 0, wag: 0.2 })); woof(A, 0.9); kevin.f.dog.bark(); yield* s.hop(kevin, 0.16, 0.34, eye); woof(A, 0.9); kevin.f.dog.bark(); yield* s.hop(kevin, 0.16, 0.34, eye);
    // All right, then
    const ring = circle(s, D); if (!ring) { S.pose = 'rest'; S.look = kevin.pos; v.won(5, 'Two dogs, nose to nose', D.pos); yield* flop(9); return; } S.pose = 'stand'; S.look = kevin.pos; yield* s.wait(1.1, (t) => { kevin.turn(D.pos, 8); kevin.is({ look: eye, wag: 1 }); if (t > 0.4 && t - s.dt <= 0.4) A.bark(0.95); }); lies = false; yield* race(s, D, ring, v);
    // Tired, both of them
    lies = false; let home = false; yield* s.all((function* () { for (let t = 0; t < 7 && flat(D.pos, bed) > 0.35; t += s.dt) { trot(s, D, bed, clamp(flat(D.pos, bed) * 1.6, 0.8, 3)); show(s, D, 'stand'); yield; } yield* s.wait(1.1, () => { D.v = damp(D.v, 0, 8, s.dt); D.pos.x = damp(D.pos.x, bed.x, 4, s.dt); D.pos.z = damp(D.pos.z, bed.z, 4, s.dt); room(s, D); D.yaw = dampAngle(D.yaw, yaw0, 5, s.dt); show(s, D, 'stand'); }); D.v = 0; S.pose = 'rest'; S.look = kevin.pos; lies = home = true; })(), (function* () { yield* s.wait(0.9, () => { kevin.turn(D.pos, 5); kevin.is({ look: eye, pant: 1, wag: 0.8 }); }); yield* flop(11); })());
  },
};
/** Room for a race: round her, or a little to one side where the yard is wider. { x, z, y, R } */
function circle(s, D) { const p = s.p.pos, K = s.kevin.f; for (const t of [0, 0.25, 0.5, 0.8]) for (const R of [4.2, 3.4, 2.7]) { const x = p.x + (0 - p.x) * t, z = p.z + (4 - p.z) * t; let ok = true; for (let i = 0; i < 16 && ok; i++) ok = K.footing(x + Math.sin(i * PI / 8) * R, z + Math.cos(i * PI / 8) * R, p.y, 0.6) !== null; if (ok && K.open(D.pos.clone(), new V(x + Math.sin(to({ x, z }, D.pos)) * R, p.y, z + Math.cos(to({ x, z }, D.pos)) * R))) return { x, z, R }; } return null; }
/** Once round with the sheepdog in front, and then the other way about. If she runs with them, all the better */
function* race(s, D, O, v) {
  const { kevin, p } = s, K = kevin.f, A = s.A, at = new V(); let dir = wrapAngle(D.yaw - to(O, D.pos)) < 0 ? -1 : 1, with3 = 0; const next = (q) => { const w = to(O, q) + dir * 0.5; return at.set(O.x + Math.sin(w) * O.R, q.y, O.z + Math.cos(w) * O.R); };
  for (const first of [true, false]) {
    let v1 = 1.5, turned = 0, bark = 0.8, lost = 0; for (let t = 0; t < 8 && turned < (first ? 5.6 : 5); t += s.dt) {
      const lead = first ? D.pos : kevin.pos, w = to(O, lead), gap = flat(D.pos, kevin.pos); v1 = damp(v1, 6.4, 2.4, s.dt); if (p.speed > 3) with3 += s.dt;
      if (first) { trot(s, D, next(D.pos), v1, 8); const k = clamp(v1 + (gap - 1.15) * 2, 0.5, 7.4); lost = K.walk(wide(s, kevin.pos, K.round(D.pos, 0.75, past)), gap > 0.85 ? k : 0.4, s.dt, true) ? 0 : lost + s.dt; kevin.is({ speed: gap > 0.85 ? k : 0.4, look: tmp.copy(D.pos).setY(D.pos.y + 0.6).clone(), wag: 0.4 }); }
      else { lost = K.walk(wide(s, kevin.pos, K.round(next(kevin.pos), 0.75, past)), v1, s.dt, true) ? 0 : lost + s.dt; kevin.is({ speed: v1, wag: 0.3, lean: -dir * 0.12 * smooth(2, 5, v1) }); trot(s, D, kevin.pos, clamp(v1 + (gap - 1.35) * 2, 0.4, 7.4), 9); }
      show(s, D, D.v > 1.6 ? 'run' : 'stand'); if (lost > 0.6) break; turned += Math.abs(wrapAngle(to(O, lead) - w)); if ((bark -= s.dt) < 0) { bark = rnd(0.9, 1.7); if (Math.random() < 0.5) A.bark(rnd(0.95, 1.15)); else { woof(A, 0.6); K.dog.bark(); } } yield;
    }
    // A skid, and round they turn
    if (first) { yield* s.wait(0.55, () => { D.v = damp(D.v, 0, 8, s.dt); trot(s, D, kevin.pos, 0, 9); show(s, D, 'stand', kevin.pos); kevin.turn(D.pos, 9); kevin.is({ look: tmp.copy(D.pos).setY(D.pos.y + 0.6).clone(), wag: 1, pose: 'bow' }); }); dir = -dir; }
  }
  const mid = new V().lerpVectors(D.pos, kevin.pos, 0.5); v.won(with3 > 2.5 ? 10 : 7, with3 > 2.5 ? 'You raced two dogs' : 'Two dogs and a whole yard', mid);
}

export const VISITS = [hen, dog, brooch, herd];
