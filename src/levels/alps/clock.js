import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { LONG, fan, nod } from '../../entities/anole.js';

// The lizard and the cuckoo clock. The bird comes out and bobs, and to him that means something. He climbs up there and answers. How it works is in levels/visits.js.

const V = THREE.Vector3, Q = THREE.Quaternion, tmp = new V(), X = new V(), Y = new V(), Z = new V(), m4 = new THREE.Matrix4(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const LINE = { t: 'So, it goes back in before it is finished. In all these years that bird has never done this.', gloss: {} };
/** Up the wall, past the weights and round the case, in the measures of the clock: [x, y]. Then the edge of its roof, right above the little door: along the slope, and he stands on it */
const WALL = [[-0.02, -0.95], [-0.06, -0.72], [-0.2, -0.42], [-0.225, 0.16]], SLOPE = 0.83, EDGE = [-0.075, 0.402, 0.203];
/** He gets darker when he is excited. That way he can also be seen on the light wood */
const DARK = 0.75;
/** One bob of the bird and its call take this long, and this far into it the bird is out and quiet */
const CALL = 1.5, STILL = 0.86;

export const clock = {
  id: 'v_clock', who: 'anole', far: 7, rest: 120,
  ready(v, p) {
    // The bird has just begun to call, and she stands where she can see it
    const C = v.toy('cuckoo'), U = v.level.urs; if (!C || C.calls < 3 || C.phase < 0.1 || C.loose > 0 || C.sprung || !U.home || U.play || U.queue.length || !p.grounded || p.speed > 0.6 || flat(p.pos, C.pos) > 2.9) return null;
    const n = tmp.copy(C.at).project(v.game.camera); if (n.z > 1 || Math.abs(n.x) > 0.75 || n.y > 1.3 || n.y < -0.9) return null; return { pos: C.pos.clone(), C, U };
  },
  *play(s, { C, U }, v) {
    const { p, anole, A } = s, G = s.game, rig = G.rig, W = C.group, unit = W.getWorldScale(new V()).x; W.updateWorldMatrix(true, false);
    // The bird: it goes on calling as long as `keep` says, and with `hold` it stays out and waits
    let keep = 3, hold = null, back = false; const was = rig.pitch; const say = () => { C.calls = Math.max(C.calls, 1); C.phase = 0.1; hold = STILL; }, shut = () => { keep = 0; hold = null; C.calls = 1; C.phase = CALL; };
    s.each = (dt) => { if (C.calls) C.calls = Math.max(C.calls, keep); if (hold !== null) C.phase = Math.min(C.phase, hold); U.gap = Math.max(U.gap, 3); s.see(C.at); if (p.speed < 0.3 && !p.host) { rig.near = back ? 0 : 1; if (rig.idle > 0.8) rig.pitch = damp(rig.pitch, back ? was : Math.min(was, -0.17), back ? 1.5 : 0.9, dt); } /* the view comes closer and rises a little, unless somebody is steering it */ };
    s.ends.push(() => { if (C.calls > 1) C.calls = 1; });
    /* He looks up at it from her back */ const listen = (t) => ({ look: 0, tilt: smooth(0.1, 0.4, t) * 0.7 }), show = (t) => ({ nod: nod(t), fan: fan(t) });
    if (!s.first) { yield* s.wait(1.5, (t) => s.put(s.her(), listen(t))); say(); yield* s.wait(1, () => s.put(s.her(), listen(9))); let gone = false; yield* s.wait(LONG, (t) => { if (t > 1.5 && !gone) { gone = back = true; shut(); } s.put(s.her(), { tilt: 0.5, ...show(t) }); }); yield* s.wait(1, () => s.put(s.her())); s.good = true; anole.ride(); return; }

    // Places on the wall and on the roof. X is his left, Y his back, Z the way he looks
    const F = { p: new V(), q: new Q() }, frame = (x, y, z, dx, dy, nx, ny, nz) => { Z.set(dx, dy, 0).transformDirection(W.matrixWorld); Y.set(nx, ny, nz).transformDirection(W.matrixWorld); X.crossVectors(Y, Z).normalize(); F.p.set(x, y, z); W.localToWorld(F.p); F.q.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); return F; };
    const curve = new THREE.CatmullRomCurve3(WALL.map(([x, y]) => new V(x, y, 0.004)), false, 'centripetal'), c0 = new V(), c1 = new V(), long = curve.getLength() * unit, wall = (u, down) => { curve.getPointAt(clamp(u), c0); curve.getTangentAt(clamp(u), c1); const k = down ? -1 : 1; return frame(c0.x, c0.y, c0.z, c1.x * k, c1.y * k, 0, 0, 1); };
    const roof = () => frame(...EDGE, Math.cos(SLOPE), Math.sin(SLOPE), -Math.sin(SLOPE), Math.cos(SLOPE), 0), foot = W.localToWorld(new V(-0.02, 0, 0.2)); foot.y = p.pos.y; const L = v.level.physics.ground(foot.x, foot.z, p.pos.y + 0.3).y; if (Math.abs(L - p.pos.y) > 0.4) return; foot.y = L;
    s.ends.push(() => { if (anole.mode === 'lent' && anole.pos.y > foot.y + 0.3) anole.pos.copy(foot); });
    const run = function* (from, to, speed, down) { for (let u = from, t = 0; down ? u > to : u < to; t += s.dt) { const go = down || t % 0.55 < 0.36 ? 1 : 0; u += (Math.sign(to - from) * speed * go * s.dt) / long; s.put(wall(u, down), { v: go * speed, look: go ? 0 : 0.3, tilt: go ? 0 : 0.2, dark: DARK }); yield; } };
    const scene = (function* () {
      yield* s.wait(1.1, (t) => s.put(s.her(), listen(t)));
      // Over to the wall, on the floor if it is too far for a jump
      if (flat(anole.group.position, foot) > 0.95) {
        const a = Math.atan2(foot.x - p.pos.x, foot.z - p.pos.z), q = new V(p.pos.x + Math.sin(a) * 0.45, p.pos.y, p.pos.z + Math.cos(a) * 0.45), at = { p: q, q: new Q().setFromAxisAngle(tmp.set(0, 1, 0), a) }; q.y = v.level.physics.ground(q.x, q.z, p.pos.y + 0.2).y; yield* s.fly(() => at, 0.34, 0.1); anole.pos.copy(q); anole.yaw = a; anole.v = 1; anole.n.set(0, 1, 0); let lost = 0;
        for (let t = 0; flat(anole.pos, foot) > 0.12 && t < 3 && lost < 0.4; t += s.dt) { lost = anole.walk(foot, 2.6, s.dt) ? 0 : lost + s.dt; anole.stand(s.dt, Object.assign(anole.how, { cling: 0, v: anole.v, flat: 0, bend: 0, curl: 0, gape: 0, doze: false, nod: 0, fan: 0, look: 0, tilt: 0 })); yield; }
      }
      yield* s.fly(() => wall(0), 0.3, 0.12); yield* run(0, 1, 1.1); yield* s.fly(roof, 0.26, 0.06);
      // Eye to eye. The bird calls and bobs twice, and he bobs twice
      const him = (o) => s.put(roof(), { look: -0.55, tilt: -0.35, dark: DARK, ...o }); yield* s.wait(0.5, () => him()); keep = 1;
      for (let i = 0; i < 2; i++) { say(); yield* s.wait(1.15, () => him()); yield* s.wait(0.8, (t) => him({ nod: nod(t) })); }
      // It has something more to say. Then he opens his fan
      A.tone({ f: 698, f1: 690, t: 0.12, g: 0.1, a: 0.02, wet: 1, type: 'triangle' }); let gone = false; yield* s.wait(LONG, (t) => { if (t > 1.55 && !gone) { gone = true; shut(); } him(show(t)); });
      yield* s.wait(0.9, () => him());
      // One look through the gap, to see whether he is still there. He is
      yield* s.wait(1.5, (t) => { const k = smooth(0, 0.35, t) * smooth(1.3, 1.15, t); C.open = Math.max(C.open, 0.3 * k); C.k = Math.max(C.k, 0.12 * k); him(t > 0.75 ? { nod: nod(t - 0.75), fan: smooth(0.75, 0.95, t) } : {}); }); A.tone({ f: 320, f1: 210, t: 0.06, g: 0.06, type: 'square' });
      v.won(5, 'The cuckoo went back in', tmp.copy(C.pos).clone()); yield* s.wait(0.6, (t) => him({ fan: smooth(0.5, 0.1, t) })); if (!U.play && !U.queue.length && U.home) U.speak(LINE); yield* s.wait(2.4, (t) => him({ look: Math.sin(t * 1.3) * 0.5, tilt: 0 }));
    })();
    const left = () => flat(p.pos, foot) > 3.3 || p.host || C.loose > 0 || C.sprung; while (!left() && !scene.next().done) yield;
    // And back to her
    back = true; if (left() || !s.good) { shut(); if (p.host) { anole.ride(); return; } if (flat(p.pos, foot) > 1.2) { const floor = { p: foot, q: new Q() }; yield* s.fly(() => floor, 0.35, 0.02); s.good = s.good || null; anole.pos.copy(foot); anole.down(); return; } yield* s.fly(() => s.her(), 0.42, 0.1); anole.ride(); return; }
    yield* s.fly(() => wall(1, true), 0.24, 0.04); yield* run(1, 0.1, 1.7, true); if (anole.group.position.distanceTo(p.pos) < 1.4) { yield* s.fly(() => s.her(), 0.4, 0.14); anole.ride(); } else { const floor = { p: foot, q: new Q() }; yield* s.fly(() => floor, 0.26, 0.04); anole.pos.copy(foot); anole.down(); }
  },
};
