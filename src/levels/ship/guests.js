import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { aside, stand } from './crew.js';

// What they all do on the evening of the farewell instead of what they usually do: standing around the sofas, waiting at the window, and what becomes of each of them after the light. When and why is in farewell.js.
// Each is a role as in crew.js. s.act: what somebody does while they stand or sit, see ACTS.

const V = THREE.Vector3, PI = Math.PI, v = new V(), w = new V(), u = new V(), t = new V(), E = new THREE.Euler();
const both = (s, x, y, z) => { s.edge('L', x, y, z); s.edge('R', -x, y, z); };
/** How high the seat is under somebody who stands: from there one can sit down, and get up to there */
const top = (f) => f.S.hip - f.S.seat - 0.085 * (f.S.hip / 0.93) - 0.012;
/** One step on the way somewhere. True as long as there is one */
function walks(s, n, f) { if (!(s.step > 0)) return false; f.bow = 0; f.play(s.pace > 0.3 ? 'walk' : 'slow'); s.way = s.step; s.step = 0; s.let('L'); s.let('R'); stand(s, n, f); return true; }

const ACTS = {
  /** Slides down with the back against something, and stays there. s.low: how far, 0 to 1. s.slip: how far forward the feet go meanwhile */
  sink(s, dt, n, f) {
    s.low = clamp((s.low || 0) + dt / 2.8); const k = smooth(0, 1, s.low); f.play(k > 0.3 ? 'chair' : 'rest'); f.sit = top(f) * (1 - k); f.back = 0.03; const z = 0.16 + 0.30 * k; for (const [e, x] of [['L', 0.13], ['R', -0.11]]) { s.foot(e, x, 0.085, z - (e === 'R' ? 0.05 : 0), 0.05); s['F' + e].pole = e === 'L' ? KL : KR; } const y = f.sit; f.bow = 0.12 + 0.20 * k;
    // His arms lie on his knees. If somebody has lain down next to him, one hand is on her back
    if (s.pet) { const o = s.level.cat.model.bones.neck, q = f.local(o.localToWorld(u.set(0, 0.055, -0.05 - 0.05 * Math.sin(s.t * 1.4))), t), d = w.copy(q).sub(v.set(0.13, 0.5, 0.05)).setY(-0.1).normalize(); f.bow = 0.3; s.hand('L', v.copy(q).addScaledVector(d, -0.085).setY(q.y + 0.035), [d.x, -0.35, d.z], [0.1, 0.95, 0.2], [0.22, 0.2, 0.3]); } else s.hand('L', v.set(0.13, y + 0.50, 0.40 * k + 0.12), [-0.35, -0.62, 0.70], [0.1, 0.75, 0.65], [0.3, 0.3, 0.3]);
    s.hand('R', v.set(-0.12, y + 0.50, 0.36 * k + 0.12), [0.30, -0.66, 0.70], [-0.1, 0.75, 0.65], [0.3, 0.3, 0.3]); if (!f.look) f.look = f.world(u.set(0.05, 0, 1.0)).clone();
  },
  /** Sits on a sofa, and gets up again (s.low goes to 0) */
  sofa(s, dt, n, f) {
    const up = s.rises; s.low = clamp((s.low ?? 1) + (up ? -dt / 1.5 : 0)); const k = smooth(0, 1, s.low); f.play(k > 0.5 ? 'ease' : 'rest'); f.sit = 0.37 + (top(f) - 0.37) * (1 - k); f.back = 0.02 * (1 - k); f.bow = up ? 0.36 * Math.sin(k * PI) : 0.06; if (s.from) { s.f.pos.lerpVectors(s.to3, s.from, k); s.level.physics.move(s.wall, f.pos.x, f.pos.z); } if (k > 0.5 && !up) { s.feet(false); s.let('L'); s.let('R'); }
    else { const z = 0.42 * k; s.foot('L', 0.10, 0.085, z, 0.02); s.foot('R', -0.10, 0.085, z - 0.03, 0.02); s.let('L'); s.let('R'); } if (s.low <= 0) { f.sit = null; f.back = null; s.feet(false); s.FL = s.FR = null; s.act = null; s.from = null; s.rises = false; s.home = { pos: f.pos.clone(), yaw: f.yaw }; }
  },
  /** Holds the girl, who is as high as her chest */
  holds(s, dt, n, f) { f.play('rest'); f.bow = 0.10; const y = 1.03 + Math.sin(s.t * 1.3) * 0.006; s.hand('L', v.set(0.10, y, 0.47), [-0.92, 0.12, -0.10], [0.1, 0.1, 1], [0.25, 0.3, 0.3]); s.hand('R', v.set(-0.08, y + 0.13, 0.45), [0.92, 0.20, -0.10], [-0.1, 0.1, 1], [0.25, 0.3, 0.3]); stand(s, n, f); if (!s.word) f.look = f.world(u.set(0, 1.05, 0.5)).clone(); },
  /** A hand on the frame of the hatch */
  door(s, dt, n, f) { f.play('rest'); f.bow = 0.10; s.hand('L', v.set(0.17, 1.36, 0.42), [0.25, 0.75, 0.62], [0.55, 0.45, -0.7], [0.2, 0.3, 0.3]); s.let('R'); stand(s, n, f); f.look ||= f.world(u.set(0.1, 0.5, 2.2)).clone(); },
  /** One hand turns the flame down, then both hold on to the edge */
  stove(s, dt, n, f) { f.play('rest'); s.low = (s.low || 0) + dt; const turn = s.low < 2.4; f.bow = turn ? 0.16 : 0.30; if (turn) { s.hand('R', v.set(-0.16, 0.90, 0.33), [0.15, -0.2, 0.95], [0, 0.95, 0.2], [0.6, 0.6, 0.1]); s.let('L'); } else both(s, 0.27, 0.93, 0.36); stand(s, n, f); f.look ||= f.world(u.set(0, 0.95, 0.6)).clone(); },
  /** The receiver at her ear */
  phone(s, dt, n, f) { f.play('rest'); f.bow = 0.06; const m = f.mouth(t); s.hand('L', v.set(m.x + 0.13, m.y - 0.02, m.z - 0.015), [-0.30, 0.88, -0.10], [0.75, 0.25, 0.45], [0.7, 0.6, 0]); s.hand('R', v.set(-0.02, 1.02, 0.19), [0.85, 0.35, 0.15], [-0.2, 0.3, 0.9], [0.4, 0.4, 0.3]); stand(s, n, f); },
  /** Stands with folded hands and speaks to all of them */
  speaks(s, dt, n, f) { f.play('rest'); f.bow = s.down ? 0.20 : 0.02; s.hand('L', v.set(0.045, 0.965, 0.205), [-0.86, -0.32, 0.2], [0.2, 0.25, 0.95], [0.35, 0.4, 0.2]); s.hand('R', v.set(-0.045, 0.985, 0.235), [0.86, -0.34, 0.12], [-0.2, 0.25, 0.95], [0.45, 0.4, 0.2]); stand(s, n, f); if (s.down) f.look = f.world(u.set(0, 0.1, 1.3)).clone(); },
  /** Puts his flask on the floor, takes a jacket from a hook and puts it on, and picks the flask up again. s.low: seconds, 7.9 in all */
  jacket(s, dt, n, f) {
    const L = (s.low = (s.low || 0) + dt * 1.5), T = L - 1.5, D = f.S.don, down = smooth(0, 0.7, L) * smooth(1.5, 0.85, L) + smooth(6.3, 7.0, L) * smooth(7.9, 7.15, L), m = s.flask; f.play('rest'); f.sit = f.back = null; s.feet(false); if (down > 0.002) { f.sit = top(f) * (1 - 0.62 * down); f.back = 0; f.bow = 0.5 * down; s.foot('L', 0.11, 0.085, 0.10, 0.05); s.foot('R', -0.12, 0.085, 0, 0.05); s.hand('R', v.set(-0.22, 0.98 - 0.72 * down, 0.22 + 0.20 * down), [0.2, -0.25 * down, 0.95], [-0.95, 0.05, 0.3], [0.62, 0.62, 0.05]); s.let('L'); f.look = f.world(u.set(-0.2, 0.9 - 0.7 * down, 0.6)).clone();
      if (m && L < 1.5 && L > 0.72 && !s.puts) { s.puts = true; f.drop('R'); s.level.scene.add(m); m.position.copy(f.world(u.set(-0.20, 0, 0.45))); m.rotation.set(0, f.yaw, 0); } if (m && L > 7.05 && s.puts) { s.puts = false; f.hold('R', m, ...s.grip); } return; } f.bow = 0; if (T < 1.1) { s.hand('R', v.set(-0.10, 1.46, 0.46), [0.1, 0.35, 0.93], [0, 0.93, -0.3], [0.65, 0.6, 0]); s.let('L'); f.look = f.world(u.set(-0.1, 1.5, 0.8)).clone(); } else if (T < 2.3) { s.hand('R', v.set(-0.42, 1.12 + 0.12 * Math.sin((T - 1.1) * 2.6), 0.10), [-0.7, -0.25, 0.6], [0, 0.9, 0.3], [0.7, 0.6, 0]); s.hand('L', v.set(-0.12, 1.30, 0.26), [-0.75, 0.2, 0.4], [0, 0.4, 0.9], [0.5, 0.5, 0.2]); }
    else if (T < 3.5) { s.hand('L', v.set(0.42, 1.12 + 0.12 * Math.sin((T - 2.3) * 2.6), 0.08), [0.7, -0.25, 0.6], [0, 0.9, 0.3], [0.7, 0.6, 0]); s.hand('R', v.set(0.10, 1.30, 0.27), [0.75, 0.2, 0.4], [0, 0.4, 0.9], [0.5, 0.5, 0.2]); } else { const k = smooth(3.7, 4.7, T); f.look = f.world(u.set(0, 0.95, 0.35)).clone(); s.hand('R', v.set(-0.02, 0.90 + 0.36 * k, 0.235), [0.35, -0.35, 0.85], [-0.3, 0.8, 0.4], [0.75, 0.7, 0]); s.hand('L', v.set(0.05, 0.90, 0.215), [-0.5, -0.35, 0.75], [0.3, 0.75, 0.5], [0.6, 0.6, 0]); }
    D.value = smooth(1.0, 3.6, T); stand(s, n, f);
  },
  /** Raises a hand to all of them */
  hand(s, dt, n, f) { f.play('rest'); f.bow = 0; const e = f.S.eyes.y, x = Math.sin(s.t * 5.5), [k, on, off] = s.flask ? [1, 'L', 'R'] : [-1, 'R', 'L']; /* the other one, if there is something in the first */ s.hand(on, v.set(0.29 * k + 0.03 * x, e * 0.98, 0.19), [0.14 * x, 1, 0.1], [0, 0.1, -1], [0.1, 0.15, 0.5]); s.let(off); stand(s, n, f); },
  /** Gives something to somebody who is smaller */
  gives(s, dt, n, f) { f.play('rest'); f.bow = 0.16; s.hand('L', v.set(0.05, 1.06, 0.44), [-0.05, 0.1, 0.95], [0.7, 0.6, 0], [0.6, 0.6, 0.1]); s.let('R'); stand(s, n, f); },
  // ---- at the tables
  /** On watch, with the receiver of the radio in his hand. He neither speaks into it nor puts it down */
  receiver(s, dt, n, f) { f.play('table'); f.bow = 0.10; if (!s.line) s.line = f.hold('R', s.thing('handset'), new V(0, -0.030, 0.082), new THREE.Quaternion().setFromEuler(E.set(0, 0, -PI / 2))); s.hand('R', v.set(-0.13, 0.885, 0.36), [0.45, -0.18, 0.88], [-0.35, 0.90, 0.25], [0.62, 0.62, 0.05]); s.hand('L', v.set(0.20, 0.862, 0.38), [-0.35, -0.2, 0.9], [0, 0.97, 0.22], [0.3, 0.3, 0.3]); s.feet(false); f.look ||= f.world(u.set(-0.05, 0.9, 0.7)).clone(); },
  /** His face in his hands */
  head(s, dt, n, f) { f.play('table'); f.bow = 0.46; const m = f.mouth(t); s.hand('L', v.set(m.x + 0.075, m.y + 0.02, m.z + 0.02), [-0.18, 0.95, 0.05], [0.65, 0, 0.75], [0.25, 0.3, 0.2], KD); s.hand('R', v.set(m.x - 0.075, m.y + 0.02, m.z + 0.02), [0.18, 0.95, 0.05], [-0.65, 0, 0.75], [0.25, 0.3, 0.2], KE); s.feet(false); f.look = f.world(u.set(0, 0.6, 0.55)).clone(); },
  /** A hand over her mouth */
  mouth(s, dt, n, f) { f.play('table2'); f.bow = 0.06; const m = f.mouth(t); s.hand('R', v.set(m.x - 0.075, m.y - 0.045, m.z + 0.03), [0.80, 0.42, 0.05], [-0.1, 0.2, 0.95], [0.25, 0.3, 0.1]); s.let('L'); s.feet(false); },
  /** Half out of the seat, with both hands on the table */
  leans(s, dt, n, f) { const k = smooth(0, 0.5, (s.low = (s.low || 0) + dt)); f.play('table'); if (f.sit != null) f.rise += 0.05 * k; f.bow = 0.14 + 0.20 * k; s.hand('L', v.set(0.24, 0.775, 0.42), [-0.45, 0, 0.9], [0, 1, 0], [0.12, 0.2, 0.6]); s.hand('R', v.set(-0.24, 0.778, 0.42), [0.45, 0, 0.9], [0, 1, 0], [0.12, 0.2, 0.6]); s.feet(false); },
  /** One fist comes down on the table. s.low: seconds since then */
  fist(s, dt, n, f) { const t = (s.low = (s.low || 0) + dt), up = smooth(0, 0.18, t) * smooth(0.30, 0.22, t), k = smooth(0.1, 0.4, t); f.play('table'); f.bow = 0.10 + 0.20 * k; s.hand('R', v.set(-0.17, 0.795 + 0.30 * up, 0.40 - 0.05 * up), [0.35, 0.25 * up, 0.92], [-0.85, 0.5, 0.1], [0.95, 0.9, 0.05]); s.hand('L', v.set(0.22, 0.775, 0.40), [-0.5, 0, 0.85], [0, 1, 0], [0.14, 0.2, 0.5]); s.feet(false); },
  /** Stands there and points at somebody. The other hand is a fist */
  points(s, dt, n, f) { const k = smooth(0, 0.35, (s.low = (s.low || 0) + dt)), y = Math.sin(s.t * 7) * 0.02 * s.word; f.play('rest'); f.bow = 0.16 * k; if (f.look) { f.local(f.look, t); t.y = 0; t.normalize(); } else t.set(0, 0, 1); s.hand('R', v.set(-0.15 + 0.30 * t.x * k, 1.02 + 0.22 * k + y, 0.22 + 0.24 * k), [t.x * 0.9, -0.04, Math.max(0.4, t.z)], [-0.5, 0.85, 0], [0.85, 0.7, 0.05]); f.point = k > 0.5 ? 'R' : null; s.hand('L', v.set(0.25, 0.86, 0.10), [-0.1, -0.7, 0.6], [0.95, 0, 0.2], [0.95, 0.9, 0]); stand(s, n, f); },
  /** Both hands flat on the table, next to the mug */
  flat(s, dt, n, f) { f.play('table'); f.bow = 0.14; s.hand('L', v.set(0.17, 0.772, 0.36), [-0.62, 0, 0.8], [0, 1, 0], [0.16, 0.25, 0.4]); s.hand('R', v.set(-0.20, 0.775, 0.34), [0.6, 0, 0.8], [0, 1, 0], [0.16, 0.25, 0.4]); s.feet(false); },
};
const KL = new V(0.12, 1, 0.45), KR = new V(-0.12, 1, 0.45), KD = new V(0.45, -1, 0.35), KE = new V(-0.45, -1, 0.35);

/** Stands with the others. s.rail: [how high, how far away] there is an edge to hold on to */
export function guest(s, dt, n, f) {
  f.rise = 0.12 * n + Math.sin(s.t * 0.6) * 0.012 * n; if (walks(s, n, f)) return; const A = ACTS[s.act]; if (A) { s.turns = 0; if (f.sit == null && Math.abs(wrapAngle(s.home.yaw - f.yaw)) > 0.04 && aside(s, dt, n, f)) return; if (n < 0.02) A(s, dt, n, f); else { s.let('L'); s.let('R'); if (f.sit == null) stand(s, n, f); } }
  else if (!aside(s, dt, n, f)) { const on = s.rail && Math.abs(wrapAngle(f.yaw - s.railed)) < 0.2; f.bow = on ? 0.27 * (1 - n) : 0; f.play('rest'); if (on && !s.flask) both(s, 0.27, s.rail[0], s.rail[1]); else { s.let('R'); if (on && n > 0.05) s.edge('L', 0.2, s.rail[0], s.rail[1]); else s.let('L'); } stand(s, n, f); }
  if (s.flask && s.act !== 'jacket') s.hand('R', v.set(-0.25, 1.0 + f.rise, 0.21), [0.32, 0.05, 0.95], [-0.95, 0.05, 0.3], [0.62, 0.62, 0.05]);
}
/** The girl at the window. She lets go, as always, later she waves, and she holds the small radio that she has been given. s.stays: her hand stays up and does not move. s.hugs: somebody holds her */
export function child(s, dt, n, f) {
  if (walks(s, n, f)) { if (s.radio) radioHand(s, f, 0); return; } const D = s.level.drift, up = D.phase === 'drift'; s.up = damp(s.up || 0, up ? 1 : 0, up ? 0.35 : 1.7, dt); if (!D.floating) s.up *= Math.exp(-6 * dt); const k = s.up; f.back = 0; if (!aside(s, dt, n, f)) f.play('rest'); f.rise = k * (0.42 + Math.sin(s.t * 0.4) * 0.06); f.side = Math.sin(s.t * 0.27) * 0.10 * k; f.bow = 0; f.tip.setFromEuler(E.set(0.16 * n + Math.sin(s.t * 0.33) * 0.10 * n, Math.sin(s.t * 0.21) * 0.2 * n, Math.sin(s.t * 0.29 + 1) * 0.14 * n));
  if (s.hugs) { f.bow = 0.10; s.hand('L', v.set(0.19, 0.93, 0.27), [-0.3, 0.1, 0.9], [0.9, 0.1, 0.3], [0.4, 0.4, 0.2]); s.hand('R', v.set(-0.19, 0.88, 0.27), [0.35, 0.1, 0.9], [-0.9, 0.1, 0.3], [0.3, 0.3, 0.3]); f.look = f.world(u.set(0.25, 0.75, 0.6)).clone(); s.feet(false); return; }
  // Waving, and then the hand that stays up, sinks slowly
  const h = (s.wave = damp(s.wave || 0, s.waves || s.stays ? 1 : 0, s.waves ? 4 : 0.9, dt)), e = f.S.eyes.y; s.moves_ = damp(s.moves_ || 0, s.waves ? 1 : 0, 5, dt); if (h > 0.03) { const x = Math.sin(s.t * 6.4) * s.moves_; s.hand('R', v.set(-0.25 + 0.07 * x, e * 0.62 + (e * 0.46) * h, 0.16 + 0.05 * (1 - h)), [0.32 * x, 0.25 + 0.75 * h, 0.12 + 0.5 * (1 - h)], [0, 0.1 + 0.6 * (1 - h), -1 + 1.2 * (1 - h)], [0.1 + 0.15 * (1 - h), 0.15, 0.5 * h]); } else s.let('R');
  if (s.radio) radioHand(s, f, (s.ear = damp(s.ear || 0, s.hears ? 1 : 0, 4, dt))); else s.let('L'); if (n > 0.03) { const y = f.rise * 0.92, q = s.t * 0.7; s.foot('L', 0.08, y + Math.sin(q) * 0.05 * n, -0.10 * n, 0.5 * n); s.foot('R', -0.09, y + 0.12 * n + Math.sin(q + 1.5) * 0.05 * n, -0.22 * n, 0.6 * n); } else s.feet(false);
}
function radioHand(s, f, k) { const e = f.S.eyes.y; s.hand('L', v.set(0.10 + 0.03 * k, e * 0.70 + e * 0.17 * k + f.rise, 0.21 - 0.05 * k), [-0.55 + 0.1 * k, 0.72, 0.35], [0.55, 0.45, 0.6], [0.7, 0.6, 0]); }

/** A small radio, as large as a hand, with a short aerial and a lamp that shines while somebody speaks */
export function radio() {
  const g = new THREE.Group(), m = (geo, color, o = {}) => { const k = new THREE.Mesh(geo, o.basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o })); k.userData.noWall = true; g.add(k); return k; };
  m(new THREE.CapsuleGeometry(0.017, 0.072, 4, 12).scale(1.65, 1, 0.82), 0xd0702a); const face = m(new THREE.CapsuleGeometry(0.0125, 0.05, 4, 10).scale(1.6, 1, 0.5), 0x24282a); face.position.set(0, -0.006, 0.010); for (let i = 0; i < 4; i++) { const l = m(new THREE.BoxGeometry(0.022, 0.0022, 0.003), 0x5a6062); l.position.set(0, -0.026 + i * 0.0065, 0.0165); } const a = m(new THREE.CylinderGeometry(0.0026, 0.0034, 0.075, 8), 0x1c1e20); a.position.set(0.017, 0.080, 0); m(new THREE.SphereGeometry(0.0045, 10, 8), 0x1c1e20).position.set(0.017, 0.119, 0); g.lamp = m(new THREE.SphereGeometry(0.0048, 10, 8), 0x14301c, { basic: true }); g.lamp.position.set(-0.012, 0.030, 0.015); return g;
}
