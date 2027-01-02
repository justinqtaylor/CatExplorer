import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { huff, woof } from '../../entities/kevinMoves.js';

// Kevin and the sheep. Nobody has taught him, he simply has it in him: when she comes near the flock with him, he goes out round it in a wide curve, lies low on the far side, and brings the sheep to her at a walk.
// If she walks on, he brings them along behind her. If she stands still for a while he is done, and comes back. She has nothing to do, and there is no goal. When she would rather chase the sheep herself, or ride one, he leaves them to her at once. Once he has done it he only does it again when she meows near the flock, or after a quarter of an hour.
// How it begins and ends is in levels/visits.js. `Flock` is what the sheep do meanwhile. They go away from him, close together, and never faster than a brisk walk: nobody is scared. The lambs stay with their mothers anyway, see babies.js.

const V = THREE.Vector3, PI = Math.PI, rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** How far out he goes, how far behind them he walks, how far from the middle of their field he takes them, and seconds until he wants to do it again by himself */
const OUT = 6.5, BEHIND = 3.6, FIELD = 15, AGAIN = 900;

/** The flock while he works. toys.js asks it for every sheep what it does: false, and it does as it likes */
class Flock {
  constructor(toy, kevin, p) { Object.assign(this, { toy, kevin, p }); this.mid = new V(); this.goal = new V(); this.press = 0; this.calm = false; this.wide = 2; this.measure(0); }
  /** Where the middle of them is, how far apart they stand, and where they are to go: to her, but not out of their field */
  measure(dt) {
    const L = this.toy.list, h = this.toy.home, p = this.p.pos; let x = 0, z = 0; for (const s of L) { x += s.pos.x; z += s.pos.z; } this.mid.set(x / L.length, L[0].pos.y, z / L.length); let w = 0; for (const s of L) w = Math.max(w, flat(s.pos, this.mid)); this.wide = dt ? damp(this.wide, w, 2, dt) : w;
    const d = flat(p, h), k = d > FIELD ? FIELD / d : 1; this.goal.set(h.x + (p.x - h.x) * k, p.y, h.z + (p.z - h.z) * k);
  }
  /** One sheep: how fast, and `s.want` which way */
  step(s, dt) {
    if (s.state === 'flee' || this.toy.rider === s) return false; const K = this.kevin, M = this.mid, p = this.p.pos, dog = { x: K.x, z: K.z }, d = flat(s.pos, dog) || 0.01, L = this.toy.list, m = flat(s.pos, M) || 0.01, c = flat(s.pos, p) || 0.01, near = smooth(8.5, 3, d);
    if (this.calm && d > 2.6 && m < 4.2 && c > 1.1) { s.eats = true; return false; } /* nobody is pushing them now */ const i = L.indexOf(s), T = this.toy.level.time; s.state = 'graze'; s.t = Math.max(s.t, rnd(1, 4)); s.eats = this.calm && d > 2.2; let x = 0, z = 0;
    // Away from him, to the others, and where they are all going. Much too close, and they step aside whatever he wants
    const push = near * this.press + smooth(2.2, 1, d) * 0.9; x += ((s.pos.x - dog.x) / d) * push; z += ((s.pos.z - dog.z) / d) * push; const far = (m - (this.calm ? 3.4 : 1.35 + (i % 4) * 0.35)) * 0.5; if (far > 0) { const k = Math.min(1, far) * (this.calm ? 0.6 : 0.35 + this.press * 0.6); x += ((M.x - s.pos.x) / m) * k; z += ((M.z - s.pos.z) / m) * k; }
    const g = flat(M, this.goal); if (this.press > 0.5 && g > 2) { x += ((this.goal.x - M.x) / g) * 0.45 * near; z += ((this.goal.z - M.z) / g) * 0.45 * near; } if (c < 1.7) { const k = (1.7 - c) * 1.3; x += ((s.pos.x - p.x) / c) * k; z += ((s.pos.z - p.z) / c) * k; }
    const own = Math.sin(T * 0.43 + i * 2.1) * 0.55, [x1, z1] = [x, z]; x = x1 * Math.cos(own) - z1 * Math.sin(own); z = x1 * Math.sin(own) + z1 * Math.cos(own); /* each of them in its own time, and not in rows */
    const v = Math.hypot(x, z) * (1.1 + 0.3 * Math.sin(T * 0.31 + i * 1.7)); s.go = damp(s.go || 0, v < 0.22 ? 0 : Math.min(v, 1.7), 3, dt); if (s.go > 0.12) s.want = Math.atan2(x, z); else if (!this.calm && d < 11) { s.want = to(s.pos, dog); s.yaw = dampAngle(s.yaw, s.want, 1.3, dt); } /* they stand and look at him, as sheep do */ return true;
  }
}

/** Can he get to them from here, straight on or past them on one side? */
function way(K, at, M) { const a = to(at, M), c = Math.cos(a), s = Math.sin(a), q = new V(); return [0, 1, -1].some((k) => { q.set(M.x + c * k * 5, M.y, M.z - s * k * 5); return K.open(at, q, 0.6); }); }

export const herd = {
  id: 'v_herd', who: 'kevin', far: 60, leash: 50, apart: 9, rest: 3,
  ready(v, p, K) {
    const T = v.level.flock, L = T.list, now = v.level.time; if (now < (T.worked ?? -1) && now - (T.called ?? -99) > 8) return null; if (!p.grounded || p.speed > 7.5 || flat(p.pos, T.home) > 24) return null; const at = new V(K.x, K.pos.y, K.z), F = new Flock(T, K, p), d = flat(p.pos, F.mid); return d < 24 && flat(at, F.mid) < 27 && !L.some((s) => s.state === 'flee') && way(K, at, F.mid) ? { pos: F.mid, F, T } : null;
  },
  *play(s, { F, T }, v) {
    const { kevin, p } = s, K = kevin.f, A = s.A, kids = v.toy('babies'), eye = new V(), q = new V(), past = new V(); let speed = 0, lost = 0, turn = 0, bleat = 2; T.herd = F; K.act = null; s.ends.push(() => { T.herd = null; if (!s.good) T.spoilt = (T.spoilt || 0) + 1; T.worked = v.level.time + (s.good || T.spoilt > 1 ? AGAIN : 90); /* twice she had other plans: then he leaves it until he is called */ });
    s.each = (dt) => { F.measure(dt); if (kids) kids.raced = Math.max(kids.raced ?? 0, kids.t - 30); /* no races now */ if (flat(p.pos, T.home) > 34 || (p.speed > 5.5 && T.list.some((o) => o.state === 'flee'))) s.quit = true; /* she has gone, or it is her turn to play with them */ if (!s.met || s.game.level.time - s.met < 3) s.see(eye.set(K.x, K.pos.y + 0.35, K.z)); if ((bleat -= dt) < 0) { bleat = F.calm ? rnd(6, 12) : rnd(1.6, 3.6); const o = T.list[Math.floor(Math.random() * T.list.length)]; if (flat(o.pos, p.pos) < 24) A.baa(); } };
    const angle = () => to(F.mid, K.pos), look = () => eye.set(F.mid.x, F.mid.y + 0.5, F.mid.z).clone();
    /** One step of his round the flock, to `a` as it is seen from their middle and `r` away from it. Gives back how far round he still has to go */
    const round = (a, r, top, o = {}) => {
      const me = angle(), d = flat(K.pos, F.mid), all = wrapAngle(a - me); if (!turn || Math.abs(all) < 0.5) turn = Math.sign(all) || 1; const left = turn * all < 0 ? all + turn * 2 * PI : all, wide = Math.abs(left) > 0.45, R = wide ? Math.max(r, F.wide + OUT - 2.2) : r, w = me + Math.sign(left) * Math.min(Math.abs(left), 0.55); q.set(F.mid.x + Math.sin(w) * R, K.pos.y, F.mid.z + Math.cos(w) * R);
      const gap = flat(K.pos, q), want = Math.min(top, 0.5 + gap * 1.5); speed = damp(speed, gap < 0.12 ? 0 : want, speed < want ? 2.6 : 5, s.dt); const ok = speed < 0.06 || K.walk(K.round(q, 0.9, past), speed, s.dt, true); lost = ok ? Math.max(0, lost - s.dt) : lost + s.dt; if (lost > 0.5) { turn = -turn; lost = 0; s.stuck = (s.stuck || 0) + 1; if (s.stuck > 5) s.quit = true; } // a wall, or the water: the other way round
      if (speed < 0.5) kevin.turn(F.mid, 4); const low = speed < 2.3 && !o.up; kevin.is({ speed, look: look(), pose: low ? 'creep' : 'stand', wag: 0, lean: speed > 3 ? -Math.sign(left) * 0.1 : 0 }); return Math.abs(left);
    };
    const lie = (o) => { speed = 0; kevin.turn(F.mid, 2.5); kevin.is({ pose: 'down', lying: true, look: look(), wag: 0, ...o }); };
    // He has seen them. One foot up, quite still
    yield* s.face(kevin, F.mid, 0.9, { look: look(), wag: 0 }); yield* s.wait(0.5, () => { kevin.turn(F.mid, 5); kevin.is({ pose: 'creep', look: look(), wag: 0 }); });
    const behind = () => to(F.goal, F.mid), spare = () => F.wide + BEHIND; let t = 0, still = 0, held = 0, begun = false;
    for (;;) {
      // Out round them in a wide curve, without a sound, and down on the far side
      F.press = 0.12; F.calm = false; turn = 0; for (t = 0; t < 16; t += s.dt) { const left = round(behind(), F.wide + OUT - 1.5, 6.2, { up: true }); if (left < 0.3 && flat(K.pos, F.mid) < F.wide + OUT + 0.6) break; yield; }
      yield* s.wait(begun ? 0.5 : 1.3, () => lie());
      // And now, slowly. Wherever one of them wants to get out, he is there first
      begun = true; let arrived = false; for (t = 0; t < 60; t += s.dt) { F.press = damp(F.press, 1, 1.2, s.dt); const g = flat(F.mid, F.goal); if (F.wide < 4.2 && (g < F.wide + 1.5 || g < 2.6)) { arrived = true; break; } turn = 0; /* the shorter way round */ let out = F.mid, most = 2.2; for (const o of T.list) { const d = flat(o.pos, F.mid); if (d > most && T.rider !== o) { most = d; out = o.pos; } } const a = behind(), side = out === F.mid ? 0 : clamp(wrapAngle(to(F.mid, out) - a) * 0.35, -0.8, 0.8), left = round(a + side + Math.sin(t * 0.7) * 0.22, spare(), 2.1); if (left > 1.5) break; /* she is on the other side now: round them once more */ yield; }
      if (!arrived) { if ((s.tries = (s.tries || 0) + 1) > 9) return; continue; }
      // There they are. He lies down and does not take his eyes off them
      F.press = 0; F.calm = true; if (!s.good) { v.won(5, 'Kevin brought you the sheep', p.pos.clone()); s.game.particles.hearts(p.pos.clone().setY(p.pos.y + 0.6), 5); A.trill(); s.met = s.game.level.time; p.happy = Math.max(p.happy, 2); s.good = true; }
      for (held = 0, still = 0; ; held += s.dt) { lie({ pose: held > 6 ? 'chin' : 'down', wag: held > 1.5 && held < 4 ? 0.5 : 0, pant: held > 1 ? 0.7 : 0 }); still = p.speed < 0.5 ? still + s.dt : 0; if (flat(F.mid, F.goal) > F.wide + 4.2) break; if (still > 9 || held > 26) { still = -1; break; } yield; }
      if (still < 0) break;
    }
    // That will do. Back to her, and not through the middle of them
    const home = () => to(F.mid, p.pos); turn = 0; for (t = 0; t < 8; t += s.dt) { const left = round(home(), F.wide + 1.6, 3.6, { up: true }); if (left < 0.5 || flat(K.pos, p.pos) < 2) break; yield; }
    yield* s.go(kevin, () => p.pos, 3.2, { near: 1.1, wag: 1, pant: 0.8, secs: 4 }); woof(A, 0.5); K.dog.bark(); yield* s.wait(1.2, (w) => { kevin.turn(p.pos, 7); kevin.is({ look: s.herEye, wag: 1, pant: 0.9 }); if (w < s.dt) huff(A, 0.6, true); });
  },
};
