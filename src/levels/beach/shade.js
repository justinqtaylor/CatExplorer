import * as THREE from 'three';
import { clamp, dampAngle, smooth } from '../../core/util.js';
import { sigh, sniffs } from '../../entities/kevinMoves.js';

// Kevin and Mr. Lightbourne. It is hot here, Kevin wears a winter coat, and next to the old man's chair there is shade. How it works is in levels/visits.js.
// He tells his stories to the cat, and they come first: whatever he has to say about the dog waits until he is done, and does not count as one of his talks.

const V = THREE.Vector3, tmp = new V(), PI = Math.PI, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** What he says. Potcakes are the dogs of these islands, and they really are named after the rice at the bottom of the pot */
const WORDS = {
  hello: 'And who have you brought me today?',
  potcake: 'That’s no potcake. That’s what we call our island dogs, because people fed them the rice that stuck to the bottom of the pot.',
  coat: 'This one comes from somewhere cold. That’s too much coat for Salt Cay.',
  thanks: 'He found the best shade on this road without being told. Thank you for bringing him, cat.',
  again: ['Good day, dog, I kept your place for you.', 'There’s the dog with the coat. Lie down, it’s hot.', 'There you are, and I was hoping you’d bring the dog.'],
};
/** Where he can lie: beside the chair on the side without the crate, or else in front of it. From the chair, in meters */
const BEDS = [[-0.76, 0.32], [-0.84, -0.05], [-0.72, 0.7], [-0.1, 1.15]];

export const shade = {
  id: 'v_shade', who: 'kevin', seat: true, far: 9, leash: 14, rest: 200,
  ready(v, p, K) {
    const L = v.level, E = L.elder, d = flat(p.pos, E.at), on = p.host === E; if ((p.host && !on) || L.busy || d > 5.5 || Math.abs(p.pos.y - E.at.y) > 0.8 || p.speed > 5 || E.play || E.ask || E.talk > -0.5 || (on ? E.t < 2.6 : !p.grounded) || flat(K, E.at) > 9) return null;
    const from = new V(K.x, K.pos.y, K.z), bed = BEDS.map(([x, z]) => new V(E.at.x + x, E.at.y, E.at.z + z)).find((q) => K.footing(q.x, q.z, q.y) !== null && flat(q, p.pos) > 0.6 && K.free(q.x, q.z)); return bed && K.open(from, bed) ? { pos: E.at.clone(), E, bed } : null;
  },
  *play(s, { E, bed }, v) {
    const { kevin, p } = s, K = kevin.f, A = s.A, G = s.game, eye = new V(), face = new V(), head = () => face.set(E.at.x, E.at.y + 1.12, E.at.z + 0.1), knee = new V(E.at.x - 0.42, E.at.y, E.at.z + 0.78); let sees = true, hot = 0.9;
    K.loose = 'back'; // he may stay where he is when she gets up on the crate
    // The old man looks at the dog, and not only at her
    const old = Object.hasOwn(E.g, 'update') ? E.g.update : null, was = E.g.update, mine = (dt, o) => was.call(E.g, dt, sees ? { ...o, cat: eye } : o); E.g.update = mine; s.ends.push(() => { if (E.g.update !== mine) return; if (old) E.g.update = old; else delete E.g.update; });
    s.each = () => { eye.set(K.pos.x + Math.sin(K.yaw) * 0.25, K.pos.y + 0.34, K.pos.z + Math.cos(K.yaw) * 0.25); if (!p.host) s.see(eye); };
    const his = () => !E.play && !E.ask && E.talk < -0.4 && (p.host !== E || E.t > 2.6) && !v.level.busy, lies = (o) => { kevin.yaw = dampAngle(kevin.yaw, 0.45, 4, s.dt); kevin.is({ pose: 'down', lying: true, pant: hot, wag: 0.15, ...o }); };
    /** Says it as soon as he has nothing else to say, and leaves time to read it */
    const says = function* (text, look) { while (!his()) { lies({ look: null }); yield; } E.speak(text); for (let t = Math.max(E.talk + 0.4, Math.min(E.talk + 2.4, text.split(' ').length / 3 + 0.8)); t > 0 && !E.play; t -= s.dt) { lies(look); yield; } };
    s.each(); if (!(yield* s.go(kevin, knee, 2.6, { look: head(), pant: 0.9, wag: 0.5, near: 0.15, secs: 8 }))) return;
    if (s.first) {
      yield* s.wait(0.9, (t) => { kevin.turn(E.at, 7); kevin.is({ pose: 'sniff', nose: tmp.set(E.at.x - 0.1, E.at.y + 0.42, E.at.z + 0.42).clone(), wag: 0.5 }); if (t >= 0.2 && t - s.dt < 0.2) sniffs(A, 1, 3); });
      if (his()) E.speak(WORDS.hello); yield* s.wait(E.talk > 0 ? 1.9 : 0.8, () => { kevin.turn(E.at, 7); kevin.is({ look: head(), pant: 0.9, wag: 0.8 }); });
    }
    // Here it is cool. Once round himself, as dogs do, and down
    if (!(yield* s.go(kevin, bed, 1.5, { pant: 0.7, wag: 0.3, near: 0.1, secs: 5 }))) return; const yaw = kevin.yaw, turn = 2 * PI + ((0.45 - yaw) % (2 * PI)); yield* s.wait(1.7, (t, u) => { kevin.yaw = yaw + turn * smooth(0, 1, u); kevin.is({ pose: 'sniff', speed: 0.45 * Math.sin(u * PI) + 0.1, wag: 0.2 }); });
    sigh(A); yield* s.wait(1.1, () => lies({ look: null }));
    if (!s.first) { const n = G.said.count('v_shade2'); while (!his()) { lies({ look: null }); yield; } G.said.add('v_shade2'); yield* says(WORDS.again[n % 3], { look: head(), wag: 0.7 }); s.good = true; } else {
      yield* says(WORDS.potcake, { look: head(), wag: 0.3 }); yield* says(WORDS.coat, { look: s.herEye, wag: 0.3 }); sees = false; yield* s.wait(0.4, () => lies({}));
      while (!his()) { lies({}); yield; } v.won(6, 'A place in the shade', tmp.copy(K.pos).setY(K.pos.y + 0.2).clone()); yield* says(WORDS.thanks, { look: head(), wag: 0.9 });
    }
    // Cooler by and by. He stays down for as long as she sits there, or for a while
    let far = 0; for (let t = 0; p.host === E || (t < 16 && far < 0.4); t += s.dt) { sees = t % 9 > 6; far = p.speed > 1.8 && flat(p.pos, E.at) > 2.5 ? far + s.dt : 0; hot = Math.max(0, 0.9 - t / 9); lies({ pose: t > 6 ? 'chin' : 'down', eyes: clamp(1 - (t - 9) / 3), wag: t < 3 ? 0.3 : 0.02 }); yield; }
  },
};
