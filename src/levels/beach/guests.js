import * as THREE from 'three';
import { clamp, lerp } from '../../core/util.js';
import { flap, grumble, huff, sniffs, whimper, woof } from '../../entities/kevinMoves.js';
import { HIGH, LOW, SEA, brineAt, outAt } from './layout.js';
import { digs, hears } from './dug/kevin.js';
import { shade } from './shade.js';

// What friends from later levels find on Salt Cay. How it works is in levels/visits.js.

const V = THREE.Vector3, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + (b - a) * Math.random();

// ---------------------------------------------------------------- Kevin and the sea

/** How high above the tide the biggest wave runs up the sand, see RUN in layout.js */
const HIGHEST = 0.26 * 1.75;
/** How high the tide will stand in so many seconds, see Tide in sea.js */
const later = (T, secs) => { if (T.held) return T.y; let k = T.phase, t = T.t - secs; while (t <= 0) { k = T.order[(T.order.indexOf(k) + 1) % 4]; t += T.secs[k]; } const u = 1 - t / T.secs[k], f = u * u * (3 - 2 * u); return { low: LOW, high: HIGH, in: lerp(LOW, HIGH, f), out: lerp(HIGH, LOW, f) }[k]; };
/** A straight way down the beach and into the water, measured on the real ground. at(u): the place that lies u meters out (see outAt). out(h): how far out the ground is as low as h. edge(): how far out the water begins right now. Nothing if there are rocks, a wall or a step in it, or if it does not reach from dry sand into the water, now and for as long as he is going to play there */
function slip(L, x, z) {
  const e = 0.5, gx = outAt(x + e, z) - outAt(x - e, z), gz = outAt(x, z + e) - outAt(x, z - e), l = Math.hypot(gx, gz), T = L.tide; if (l < 0.5) return null; const nx = gx / l, nz = gz / l, u0 = outAt(x, z), ph = L.physics, S = [], tides = [0, 8, 16, 24, 30].map((t) => later(T, t)), top = Math.max(...tides) + HIGHEST + 0.05, low = Math.min(...tides) - 0.22;
  const at = (u, out = new V()) => { let d = u - u0; for (let i = 0; i < 3; i++) d += u - outAt(x + nx * d, z + nz * d); out.set(x + nx * d, 0, z + nz * d); out.y = L.heightAt(out.x, out.z); return out; };
  const good = (u) => { const q = at(u, tmp), g = ph.ground(q.x, q.z, q.y + 0.8).y; return Math.abs(g - q.y) < 0.06 && !ph.solid(q.x, q.y + 0.35, q.z, 0.2) && Math.abs(outAt(q.x, q.z) - u) < 0.4 ? { u, x: q.x, z: q.z, h: q.y - SEA } : null; };
  let u = u0; while (L.heightAt(x + nx * (u - u0), z + nz * (u - u0)) - SEA < top) if ((u -= 0.3) < u0 - 8) return null; u -= 1.2;
  for (let n = 0; n < 90; n++, u += 0.3) { const q = good(u), was = S[S.length - 1]; if (!q || (was && Math.abs(q.h - was.h) > 0.25)) return null; S.push(q); if (q.h < low) break; } if (S[S.length - 1].h > low) return null;
  const cross = (f) => { for (let i = 1; i < S.length; i++) { const b = f(S[i]); if (b > 0) { const a = f(S[i - 1]); return S[i - 1].u + 0.3 * clamp(a / (a - b || 1)); } } return S[S.length - 1].u; };
  return { at, x, u0, out: (h) => cross((q) => h - q.h), edge: () => cross((q) => T.surf(q.x, q.z, q.h) - q.h) };
}

/** He comes from a market in the snow. This is the first water he has met that comes toward him. He barks at it, runs after it when it goes away, and runs back when it comes again, but not quite in time */
const seaside = {
  id: 'v_sea', who: 'kevin', far: 14, leash: 15, apart: 2.2, rest: 260,
  ready(v, p, K) {
    const L = v.level, T = L.tide, x = p.pos.x, z = p.pos.z; if (p.speed > 4.4 || !p.grounded || p.surface || Math.abs(p.pos.y - L.heightAt(x, z)) > 0.15 || L.sheltered(x, z) || brineAt(x, z) > -1) return null;
    const u = outAt(x, z), h = L.heightAt(x, z) - SEA; if (u < -20 || h < T.y + 0.02 || h > T.y + 1.6 || flat(K, p.pos) > 4.5) return null; const high = Math.max(later(T, 15), later(T, 30)); if (high > T.y + 0.45 || h < high + 0.2) return null; /* the sea is coming in fast, or would come up to her meanwhile */
    // A little to one side of her, so that she sees him
    const c = v.game.camera.position, s = Math.sign((x - c.x) * (K.z - z) - (z - c.z) * (K.x - x)) || 1; const gx = outAt(x + 0.5, z) - outAt(x - 0.5, z), gz = outAt(x, z + 0.5) - outAt(x, z - 0.5), l = Math.hypot(gx, gz) || 1; for (const k of [1.5 * s, -1.5 * s, 2.4 * s, -2.4 * s]) { const way = slip(L, x + (gz / l) * k, z - (gx / l) * k); if (!way) continue; const dry = () => way.out(Math.max(T.reach(way.x), T.reach(way.x, 1)) + 0.03) - 0.5, /* neither this wave nor the next one gets here */ top = way.at(dry()); if (u < dry() - 5.5 || flat(top, K) > 10 || !K.open(new V(K.x, K.pos.y, K.z), top)) continue; return { pos: p.pos.clone(), way, dry }; } return null;
  },
  *play(s, { way, dry }, v) {
    const { kevin, p } = s, K = kevin.f, A = s.A, L = v.level, T = L.tide, G = s.game, q = new V(), wave = new V(), probe = { pos: K.pos }; let pat = 0, told = 0; const front = () => way.edge(), beat = () => T.beat(way.x).g, depth = () => L.soak.depth(probe), mine = () => outAt(K.pos.x, K.pos.z);
    const look = (out = 1.6) => { way.at(front() + out, wave); wave.y = SEA + T.y + 0.1; return wave; }, bark = (g = 0.9) => { woof(A, g); K.dog.bark(); }, landward = () => { way.at(mine() - 3, q); return q; };
    s.each = (dt) => { if (depth() > 0.25) s.quit = true; /* further in than he should be: back to her */ s.see(tmp.copy(K.pos).setY(K.pos.y + 0.35)); if ((pat -= dt) < 0 && depth() > 0.015 && (kevin.h.speed || 0) > 0.6) { pat = 0.09; G.particles.splash(tmp.copy(K.pos).setY(K.pos.y + 0.06), 4); if (Math.random() < 0.5) A.hiss({ f0: rnd(1300, 1900), f1: 3000, t: 0.1, g: 0.07, q: 0.7 }); } };
    /** One step toward the place u meters out. He never goes where it is deeper than his knees */
    const run = (u, speed, o = {}) => { way.at(u, q); const d = flat(K.pos, q), k = Math.min(speed, d * 5 + 0.4); if (d > 0.08 && !(depth() > 0.14 && u > mine())) { K.walk(q, Math.max(0.4, k), s.dt); kevin.is({ speed: Math.max(0.4, k), ...o }); return true; } kevin.is({ ...o }); return false; };
    // What is that?
    s.each(0); if (!(yield* s.go(kevin, way.at(dry()), 3.2, { look: look(), wag: 0.3, near: 0.12, secs: 7 }))) return;
    if (s.first) {
      yield* s.wait(1.1, (t) => { kevin.turn(look(), 7); kevin.is({ look: wave, cock: t > 0.35 ? 0.42 : 0, wag: 0.15 }); });
      // Here it comes. He says what he thinks of that, from a step further back each time
      let t = 0, last = 0, up = -1; while (t < 8.5 && !(beat() > 0.33 && beat() < 0.6 && told > 0)) { t += s.dt; const g = beat(), near = front() - mine(); kevin.turn(look(), 7); if (g < 0.32 && t - last > 0.75) { last = t; up = 0; told++; bark(0.95); } if (up >= 0 && (up += s.dt / 0.3) < 1) { K.walk(landward(), 0.8, s.dt, true); kevin.yaw = Math.atan2(look().x - K.pos.x, wave.z - K.pos.z); kevin.is({ pose: 'leap', free: true, up: Math.sin(up * Math.PI) * 0.12, look: wave, wag: 0.8 }); } else { up = -1; kevin.is({ pose: near < 1.1 && g < 0.32 ? 'bow' : 'stand', look: wave, wag: 0.4, cock: g > 0.6 ? -0.35 : 0 }); } yield; }
    }
    // It is running away! After it: down in front, a dash, down in front again, and each time a little closer
    let t = 0, last = -1, g0 = beat(), dash = true; while (t < 9) { t += s.dt; const g = beat(); if (g < g0 - 0.5) break; g0 = g; const goal = Math.min(way.u0 + 9, front() - 0.42 + 0.55 * clamp((g - 0.45) / 0.45)), far = goal - mine(); if (far > 0.3) dash = true; else if (far < 0.07) { if (dash && t - last > 0.9) { last = t; bark(0.8); } dash = false; } if (!(dash && run(goal, 3.4, { look: look(), wag: 0.7 }))) { kevin.turn(look(), 7); kevin.is({ pose: 'bow', look: wave, wag: 1 }); } yield; }
    // Too late. Up the beach, with wet paws
    let most = 0; for (t = 0; t < 4.5 && most < 0.022; t += s.dt) { most = Math.max(most, depth()); if (t > 1.4 && front() < way.u0 + 9 && run(front() + 0.6, 1.8, { look: look(0.6), wag: 0.7 })) { yield; continue; } kevin.turn(look(0.6), 6); kevin.is({ pose: t < 0.5 ? 'bow' : 'stand', look: wave, wag: t < 0.5 ? 1 : 0.2 }); yield; } if (most < 0.008) return; A.splash(); G.particles.splash(tmp.copy(K.pos).setY(K.pos.y + 0.08), 22); L.water?.ripple?.(K.pos.x, K.pos.z, 0.9); whimper(A, 0.7); const from = K.pos.clone(), hop = way.at(mine() - 0.7); yield* s.wait(0.3, (e, k) => { K.pos.lerpVectors(from, hop, k); K.pos.y = L.heightAt(K.pos.x, K.pos.z); kevin.is({ pose: 'leap', free: true, up: Math.sin(k * Math.PI) * 0.26, look: null }); });
    for (t = 0; t < 4 && mine() > dry() + 0.15; t += s.dt) { run(dry(), 6.2, { wag: 0, lean: 0 }); yield; } s.good = true;
    if (s.first) {
      // What was it like? He looks for himself, and then his nose is full of salt
      yield* s.wait(0.7, () => { kevin.turn(look(), 8); kevin.is({ look: wave, pant: 0.8, wag: 0.4 }); }); for (t = 0; t < 4.5; t += s.dt) { if (beat() < 0.3 && mine() < front() + 0.3) { kevin.turn(look(), 6); kevin.is({ look: wave, wag: 0.2 }); } else if (!run(front() - 0.45, 1.7, { pose: 'creep', look: look(0.2) })) break; yield; } const lick = way.at(mine() + 0.42); yield* s.wait(1.5, (e) => { kevin.turn(lick, 5); kevin.is({ pose: 'sniff', nose: e > 0.4 ? lick : null, wag: 0.3, jaw: e > 0.7 ? Math.max(0, Math.sin(e * 15)) * 0.6 : 0 }); if (e >= 0.2 && e - s.dt < 0.2) sniffs(A, 1, 4); });
      yield* s.wait(1.1, (e) => { kevin.turn(look(), 4); kevin.is({ look: null, eyes: 0.35, jaw: 0.5 + 0.5 * Math.sin(e * 17), cock: Math.sin(e * 9) * 0.3, wag: 0 }); if (e >= 0.15 && e - s.dt < 0.15) grumble(A, 1); if (e >= 0.75 && e - s.dt < 0.75) huff(A, 5); });
    }
    // And now to her, with all of it still in his coat
    const side = s.side(kevin, 0.72, 0.15) || 1; yield* s.go(kevin, () => s.beside(side, 0.72, 0.15), 4.4, { look: s.herEye, wag: 0.9, near: 0.14, secs: 5 }); yield* s.wait(0.35, () => { kevin.turn(p.pos, 9); kevin.is({ look: s.herEye, wag: 1 }); });
    K.dog.shake(); flap(A, 0.8); K.soaked = 0; const by = flat(K.pos, p.pos) < 1.3; let wet = false; yield* s.wait(1.45, (e) => { K.soaked = 0; if (e < 1.05 && Math.random() < s.dt * 45) { const a = rnd(0, 6.28); G.particles.splash(tmp.set(K.pos.x + Math.sin(a) * 0.18, K.pos.y + 0.36, K.pos.z + Math.cos(a) * 0.18), 2); } if (e > 0.75 && !wet && by) { wet = true; if (p.speed < 0.4 && !p.host) L.soak.shiver = 0.75; } kevin.is({ quiet: true, wag: 0.1 }); });
    v.won(7, 'Kevin has met the sea', tmp.copy(K.pos)); yield* s.wait(1.6, () => { kevin.turn(p.pos, 6); kevin.is({ pose: 'sit', look: s.herEye, pant: 0.9, wag: 1 }); });
  },
};

export const VISITS = [digs, hears, seaside, shade];
