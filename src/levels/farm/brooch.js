import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { LONG, fan, nod } from '../../entities/anole.js';

// The lizard and the old lady. While the cat lies on her lap he finds a better place: up on her shawl, where a brooch would be. How it works is in levels/visits.js.

const V = THREE.Vector3, tmp = new V(), X = new V(), Y = new V(), Z = new V(), m4 = new THREE.Matrix4(), ray = new THREE.Raycaster();
const WORDS = {
  first: 'Now, that is not the brooch I put on this morning.', handsome: 'Well now, you\u2019re a handsome fella, so you are.', stay: 'Stay where you are, the two of you. There\u2019s room enough.',
  again: ['There he is again, and I had the place kept for you.', 'My brooch is back, I see.', 'Sit up there, so, and keep me company.'],
};
/** Places on her shawl: [x, y] of his belly as she sits, in her own metres, and where his head points: 0 up, positive to her left. The first is where he lands, the last is where he stays. `s`: which side of her the camera is on */
const WAY = [[0.05, 0.815, 0.45], [0.085, 0.88, 0.3], [0.11, 0.905, -0.7]];

/** Where he is when he holds on there: found once on her clothes, and from then on it goes along when she rocks and breathes */
function hold(g, x, y, turn) {
  const R = g.rock, chest = g.shawl.bones.chest, cast = (a, b) => { ray.set(R.localToWorld(new V(a, b, 0.7)), tmp.set(0, 0, -1).transformDirection(R.matrixWorld).clone()); ray.near = 0; ray.far = 2; return ray.intersectObjects([g.shawl.mesh, g.body.mesh], false)[0]?.point.clone() || null; };
  const s = Math.sin(turn), c = Math.cos(turn), mid = cast(x, y), head = cast(x + s * 0.062, y + c * 0.062), tail = cast(x - s * 0.062, y - c * 0.062), left = cast(x + c * 0.034, y - s * 0.034), right = cast(x - c * 0.034, y + s * 0.034); if (!mid || !head || !tail || !left || !right) return null;
  // Along his back, out of the cloth, and the way to his left
  Z.subVectors(head, tail).normalize(); Y.crossVectors(Z, X.subVectors(left, right)).normalize(); if (Y.dot(tmp.set(0, 0, 1).transformDirection(R.matrixWorld)) < 0) Y.negate(); X.crossVectors(Y, Z).normalize(); const p = mid.clone().addScaledVector(Y, 0.012), q = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(X, Y, Z)), inv = chest.getWorldQuaternion(new THREE.Quaternion()).invert();
  return { p: chest.worldToLocal(p), q: inv.multiply(q) };
}

export const brooch = {
  id: 'v_brooch', who: 'anole', seat: true, rest: 40,
  ready(v, p) { const lap = v.level.lap; return p.host === lap && lap.on && lap.t > 3 && lap.talk < -0.4 ? { pos: lap.pos.clone(), lap } : null; },
  *play(s, { lap }, v) {
    const { p, anole, A } = s, G = s.game, g = lap.g, chest = g.shawl.bones.chest, bones = anole.body.b; g.group.updateWorldMatrix(true, true); const side = Math.sign(g.rock.worldToLocal(tmp.copy(G.camera.position)).x) || 1, way = WAY.map(([x, y, a]) => hold(g, x * side, y, a * side)); if (way.some((w) => !w)) return;
    // Where he is on her: u from 0, the first place, to the last
    const F = { p: new V(), q: new THREE.Quaternion() }, q0 = new THREE.Quaternion(), at = (u) => { const i = Math.min(way.length - 2, Math.floor(u)), k = clamp(u - i); F.p.lerpVectors(way[i].p, way[i + 1].p, k); chest.localToWorld(F.p); F.q.slerpQuaternions(way[i].q, way[i + 1].q, k).premultiply(chest.getWorldQuaternion(q0)); return F; }, END = way.length - 1;
    // His tail hangs down over her sleeve, and he turns darker than the wool
    let ring = 0; const rise = new THREE.Quaternion(), tip = new THREE.Euler(), on = (u, { rear = 0, ...o } = {}) => { at(u); if (rear > 0) { F.p.addScaledVector(Y.set(0, 1, 0).applyQuaternion(F.q), 0.022 * rear); F.q.multiply(rise.setFromEuler(tip.set(-0.42 * rear, 0, 0.75 * side * rear))); } s.put(F, { dark: 0.6 * smooth(0, 1.5, u), ...o }); for (let i = 1; i < 26; i++) { const b = bones['t' + i]; if (!b) break; b.rotation.y += ring * side * -0.05; b.rotation.x += ring * 0.03; } };
    // Her hand rests on the cat while she looks at him, and nobody's petting gets any shorter by it
    let kept = null, down = 0, look = 0; const view = lap.view, { dist: far, dip } = view; s.ends.push(() => { Object.assign(view, { dist: far, dip }); }); s.each = (dt) => { if (kept !== null) g.stroke = kept; view.dist = damp(view.dist, down ? 1.25 : far, down ? 0.9 : 0.6, dt); view.dip = lerp(0.27, dip, clamp((view.dist - 1.25) / (far - 1.25))); /* a little closer, without haste: he is small */ look = damp(look, down, 3.4, dt); if (look > 0.01) { g.rock.worldToLocal(tmp.copy(anole.group.position)).sub(g.head.position); const y = clamp(Math.atan2(tmp.x, tmp.z), -0.6, 0.6), x = 0.68; g.head.rotation.y = lerp(g.head.rotation.y, y, look); g.head.rotation.x = lerp(g.head.rotation.x, x, look); g.eyes.forEach((e) => { e.rotation.x = lerp(e.rotation.x, 0.34, look); }); } };
    const says = function* (text, o) { lap.speak(text); const secs = Math.max(lap.talk + 0.5, Math.min(lap.talk + 2.4, text.split(' ').length / 3 + 0.8)); /* time to read it */ for (let t = 0; t < secs; t += s.dt) { on(END, typeof o === 'function' ? o(t) : o); yield; } };
    /* He pushes himself up and turns his side to whoever looks, or nobody would see the fan */ const show = (t) => ({ nod: nod(t), fan: fan(t), rear: smooth(0.1, 0.5, t) * smooth(LONG, LONG - 0.4, t), look: 0.5 * side });
    const scene = (function* () {
      // Something over there is higher, and warmer
      yield* s.wait(0.9, (t) => s.put(s.her(), { look: 0.5 * side, tilt: smooth(0.1, 0.5, t) * 0.5 })); yield* s.fly(() => at(0), 0.4, 0.12);
      // Up the shawl in little runs, as lizards go
      for (let u = 0, t = 0; u < END; t += s.dt) { const go = t % 0.62 < 0.36 ? 1 : 0; u = Math.min(END, u + s.dt * 1.5 * go); ring = smooth(0.6, END, u); on(u, { v: go * 0.45, tilt: 0.2, look: go ? 0 : 0.3 }); yield; }
      for (let t = 0; t < 2.6 && !(t > 0.9 && g.stroke % 1 > 0.16 && g.stroke % 1 < 0.4); t += s.dt) { on(END, { look: 0.2 }); yield; } kept = g.stroke; down = 1;
      if (!s.first) { yield* s.wait(0.7, () => on(END)); const n = G.said.count('v_brooch2'); G.said.add('v_brooch2'); yield* says(WORDS.again[n % 3], (t) => show(t - 0.4)); s.good = true; } else {
        yield* s.wait(1, () => on(END)); yield* says(WORDS.first, { look: -0.2 }); yield* s.wait(LONG, (t) => on(END, show(t))); yield* says(WORDS.handsome, { tilt: 0.45, look: -0.35 * side });
        v.won(5, 'She likes her new brooch', tmp.copy(anole.group.position).clone()); G.particles.hearts(tmp.copy(anole.group.position).setY(anole.group.position.y + 0.1), 3); yield* says(WORDS.stay, (t) => ({ look: Math.sin(t * 0.9) * 0.4 }));
      }
      // There he stays, for as long as she does
      down = 0; kept = null; let next = 12; for (let t = 0; ; t += s.dt) { if ((next -= s.dt) < -LONG) next = 14 + Math.random() * 14; on(END, next < 0 ? show(-next) : { doze: t > 6, look: t > 6 ? 0 : 0.2 }); yield; }
    })();
    while (p.host === lap && !scene.next().done) yield;
    // She is up and away, and he does not want to stay behind
    kept = null; down = 0; if (p.host) { anole.ride(); return; } yield* s.fly(() => s.her(), 0.4, 0.16); anole.ride();
  },
};
