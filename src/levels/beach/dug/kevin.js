import * as THREE from 'three';
import { clamp, dampAngle, smooth } from '../../../core/util.js';
import { huff, sniffs, whimper, woof } from '../../../entities/kevinMoves.js';
import { AT, F, TOP, W } from './place.js';

// Kevin and the dune, see dug.js. How such a moment works is in levels/visits.js. There is no hint that something is there: he is the hint. So he has to be plain about it, from far away: he stops, he smells it, he runs ahead and barks until she comes, and one sees the sand fly long before one is there.
// If she walks on instead he gives up after a while, and begins again when she comes by the next time. What he has dug stays dug.

const V = THREE.Vector3, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + (b - a) * Math.random();
/** Where he stands to dig, and where he runs when it gives way: a meter over the edge, on the far side for somebody who comes from the houses */
const PAWS = new V(TOP.x - F.x * 0.5, 0, TOP.z - F.z * 0.5), AWAY = new V(AT.x - F.x * 4.9 + W.x * 0.6, 0, AT.z - F.z * 4.9 + W.z * 0.6);

export const digs = {
  id: 'dug', who: 'kevin', far: 52, leash: 75, apart: 6, rest: 4,
  ready(v, p, K) { const T = v.toy('dug'), d = flat(p.pos, TOP); if (!T || T.open || T.t >= 0 || p.host || !p.grounded || d > 40 || (T.wait || 0) > v.level.time) return null; return { pos: T.spot, T }; },
  *play(s, { T }, v) {
    const { kevin, p } = s, K = kevin.f, A = s.A, H = v.level.heightAt, far = () => flat(p.pos, TOP), top = new V(TOP.x, H(TOP.x, TOP.z) + 0.1, TOP.z), wind = new V(), him = new V(); PAWS.y = H(PAWS.x, PAWS.z); AWAY.y = H(AWAY.x, AWAY.z); K.loose = 'back'; T.wait = v.level.time + 12;
    const bark = (g = 1) => { K.dog.bark(); A.from(K.pos, () => woof(A, g)); }, near = (g = 1) => g * (1 - 0.85 * smooth(4, 40, flat(p.pos, K.pos)));
    s.each = () => { him.set(K.pos.x, K.pos.y + 0.4, K.pos.z); if (far() > 5 && !T.sliding) s.see(him); };
    if (T.hole < 0.05) {
      // Something is in the air. He stops in the middle of a step, nose up
      const a = Math.atan2(TOP.x - K.x, TOP.z - K.z), brisk = p.speed > 6 ? 0.5 : p.speed > 1.5 ? 0.9 : 1.5; yield* s.wait(brisk, (t) => { kevin.yaw = dampAngle(kevin.yaw, a, 6, s.dt); kevin.is({ pose: 'stand', look: wind.set(K.pos.x + Math.sin(a) * 2, K.pos.y + 1.15 + Math.sin(t * 9) * 0.08, K.pos.z + Math.cos(a) * 2), wag: t > 0.7 ? 0.6 : 0, still: true }); for (const q of [0.15, 0.75]) if (t >= q && t - s.dt < q) sniffs(A, 1.8 * near(), 4); });
      whimper(A, 1.6); yield* s.wait(Math.min(0.55, brisk * 0.5), () => kevin.is({ look: top, wag: 1 })); bark(near(1)); yield* s.wait(0.3, () => kevin.is({ look: s.herEye, wag: 1 }));
    }
    // There, and back a little, until she comes along
    let best = far(), slow = 0; while (far() > 15) {
      slow += s.dt; if (far() < best - 1.5) { best = far(); slow = 0; } if (slow > 22 || far() > best + 14) return;
      const lead = far() - flat(K.pos, TOP), late = lead < 1; if (flat(K.pos, PAWS) < 1.5) break; if (lead > 9 || (!late && flat(K.pos, p.pos) > 11)) {
        yield* s.face(kevin, p.pos, 0.35, { wag: 1 }); for (let i = 0; i < 2; i++) { bark(near()); yield* s.hop(kevin, 0.13, 0.3, s.herEye); yield* s.wait(0.22, () => kevin.is({ look: s.herEye, wag: 1 })); } let t = 0; const d0 = far(); while (flat(K.pos, p.pos) > 6 && t < 2.6 && far() > d0 - 5) { t += s.dt; slow += s.dt; kevin.turn(p.pos, 6); kevin.is({ pose: t > 1 && t < 2 ? 'bow' : 'stand', look: s.herEye, wag: 1, pant: 0.7 }); yield; }
        if (far() > d0 - 3 && !(yield* s.go(kevin, () => tmp.lerpVectors(TOP, p.pos, 0.6).setY(p.pos.y), 6.5, { near: 1.2, wag: 1, look: s.herEye, secs: 2.5 })) && slow > 14) return;
      }
      const to = tmp.set(PAWS.x, PAWS.y, PAWS.z).clone(); /* when she has walked on meanwhile he has to get past her first */ if (!(yield* s.go(kevin, to, late ? Math.max(9.5, p.speed + 2.6) : 7.5, { near: Math.max(0.6, flat(K.pos, to) - 6), wag: 0.8, look: top, secs: 3 }))) { slow += 3; if (slow > 12) return; }
    }
    if (!(yield* s.go(kevin, PAWS, 7.5, { near: 0.12, wag: 0.8, look: top, secs: 12 }))) return;
    // Here. His nose goes over the ground, and then his paws
    const spot = new V(TOP.x, 0, TOP.z); if (T.hole < 0.05) yield* s.wait(1.25, (t) => { kevin.turn(TOP, 9); kevin.is({ pose: 'sniff', nose: spot.set(TOP.x + Math.sin(t * 7) * 0.12, H(TOP.x, TOP.z) + 0.03, TOP.z + Math.cos(t * 5) * 0.1), wag: 0.9 }); if (t - s.dt < 0.1 && t >= 0.1) sniffs(A, 1.5 * near(), 5); });
    let bout = 0, idle = 0, gone = 0; while (T.hole < 1) {
      const d = far(); gone += s.dt; if (d < 11) gone = Math.min(gone, 20); if (gone > 40 || d > 46) return; bout += s.dt; K.pos.y = Math.min(K.pos.y, H(K.pos.x, K.pos.z) + 0.02); kevin.turn(TOP, 9);
      if (bout < 2.9) { const more = T.hole < 0.4 ? 0.13 : d < 11 ? 0.12 : 0; T.scrape(s.dt, K.yaw, smooth(0, 0.3, bout) * (T.hole < 0.4 || d > 11 ? 1.25 : 1), more); kevin.is({ pose: 'dig', wag: 1 }); yield; continue; }
      // Up again: is she coming?
      bark(near()); yield* s.wait(d > 8 ? 0.8 : 0.3, () => { K.pos.y = H(K.pos.x, K.pos.z); if (far() > 8) kevin.turn(p.pos, 7); kevin.is({ look: s.herEye, wag: 1, pant: 1 }); }); bout = 0; idle++;
    }
    // Something hard
    T.knock(1); yield* s.wait(0.75, () => { kevin.turn(TOP, 9); kevin.is({ pose: 'stand', look: spot, tilt: 0.4, up: 0 }); }); yield* s.wait(0.42, () => { T.scrape(s.dt, K.yaw, 0.45, 0); kevin.is({ pose: 'dig', wag: 0.2 }); }); T.knock(0.9); yield* s.wait(0.16, () => kevin.is({ pose: 'dig' })); T.knock(0.7); yield* s.wait(0.9, () => { kevin.is({ look: spot, tilt: -0.4 }); });
    // She should see this from the edge. He waits for her, but not forever
    for (let t = 0; far() > (t > 5 ? 7 : 4.6); t += s.dt) { if (t > 30 || far() > 40) return; if (t % 2.6 < s.dt) bark(near()); kevin.turn(t % 5.2 < 3.6 ? p.pos : TOP, 6); kevin.is({ look: t % 5.2 < 3.6 ? s.herEye : spot, wag: 0.8, pant: 0.6 }); yield; }
    T.slide(); K.dog.bark(); A.from(K.pos, () => woof(A, 0.8)); s.good = true; yield* s.wait(0.28, () => { K.pos.y = v.level.physics.ground(K.pos.x, K.pos.z, K.pos.y + 0.4).y; kevin.is({ pose: 'cower', look: spot }); });
    yield* s.go(kevin, AWAY, 6.5, { near: 0.2, secs: 3 }); const mid = new V(AT.x, AT.y + 0.7, AT.z); const says = [1.4, 1.95, 2.9, 3.4, 5.3]; while (T.sliding) { const t = T.t; kevin.turn(mid, 9); const back = t < 4.5; if (t > says[0]) { says.shift(); bark(near(0.9)); } kevin.is({ pose: back ? 'stand' : 'sniff', look: mid, wag: 0, tilt: t > 4 ? 0.35 : 0 }); yield; }
    // It is quiet. Down there, very carefully, to the piece that has fallen out
    whimper(A, 1.2 * near()); yield* s.wait(1.1, () => { kevin.turn(mid, 6); kevin.is({ look: mid, tilt: -0.45, wag: 0.1 }); }); const [x, z] = [T.faces[6].x, T.faces[6].z], q = new V(x - F.x * 0.75, 0, z - F.z * 0.75); q.y = H(q.x, q.z);
    if (yield* s.go(kevin, q, 1.5, { pose: 'creep', look: T.faces[6], near: 0.15, secs: 7 })) { const n = T.faces[6].clone(); yield* s.wait(1.4, (t) => { kevin.turn(n, 6); kevin.is({ pose: 'sniff', nose: n, wag: 0.1 }); for (const k of [0.3, 0.9]) if (t >= k && t - s.dt < k) sniffs(A, 1.4 * near(), 3); }); huff(A, 6 * near()); K.dog.shake(); yield* s.wait(1.4, () => kevin.is({ look: s.herEye, wag: 0.8 })); }
  },
};

/** When the stone sounds he has something to say about it. */
export const hears = {
  id: 'dughear', who: 'kevin', far: 24, leash: 26, apart: 6, rest: 1,
  ready(v, p, K) { const T = v.toy('dug'); return T?.singing && !p.host && flat(K, AT) < 20 ? { pos: T.spot, T } : null; },
  *play(s, { T }) {
    const { kevin } = s, K = kevin.f, A = s.A, mid = new V(AT.x, AT.y + 0.8, AT.z); K.loose = 'back'; s.good = true; let side = 0.45, next = 0, sung = false; whimper(A, 1);
    while (T.singing) { const t = T.song; if ((next -= s.dt) < 0) { next = rnd(0.9, 1.5); side = -side; } if (!sung && t > 6.6) { sung = true; const k = rnd(0.96, 1.04); A.from(K.pos, () => A.voice({ pitch: [250 * k, 430 * k, 470 * k, 455 * k, 440 * k, 300 * k], form1: [380, 520, 560, 540, 500, 380], form2: [900, 1150, 1200, 1150, 1050, 900], t: 2.5, g: 0.17, vib: 4.5, type: 'triangle' })); } const howl = sung && t < 9.1; kevin.turn(mid, 5); kevin.is({ pose: howl ? 'sit' : 'stand', look: howl ? tmp.set(K.pos.x + Math.sin(K.yaw), K.pos.y + 2.6, K.pos.z + Math.cos(K.yaw)) : mid, tilt: howl ? 0 : side, jaw: howl ? 0.5 : 0, wag: 0 }); yield; }
    yield* s.wait(1.2, () => { kevin.turn(mid, 5); kevin.is({ pose: 'stand', look: mid, tilt: 0.4 }); }); K.dog.shake(); yield* s.wait(1.3, () => kevin.is({ look: s.herEye, wag: 0.7 }));
  },
};
