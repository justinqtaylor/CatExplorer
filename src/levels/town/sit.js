import * as THREE from 'three';

// Somebody who sits. The people of the town were only recorded standing and walking; here the legs are folded and the seat of the trousers comes down to where the chair is. The upper body goes on as it was: breathing, looking around, and holding what it holds.

const q = new THREE.Quaternion(), y = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
/** From the seat to the joint of the hips */
const HIP = 0.095;
/** high: of the seat. knees: how far they are apart. feet: how far each foot is ahead of its knee (left, right), in radians of the shin. tap: () => how far the right toes are off the ground. back: how far he leans */
export function sitting(p, high, { knees = 0.14, feet = [0, 0], tap, back = 0 } = {}) {
  const h = p.fig.H, k = h[1] / 0.9, thigh = Math.hypot(h[15 * 3] - h[14 * 3], h[15 * 3 + 1] - h[14 * 3 + 1], h[15 * 3 + 2] - h[14 * 3 + 2]), shin = Math.hypot(h[16 * 3 + 1] - h[15 * 3 + 1], h[16 * 3 + 2] - h[15 * 3 + 2]), foot = h[16 * 3 + 1]; p.sits = true;
  const put = (b, pitch, turn) => { q.setFromAxisAngle(X, pitch); y.setFromAxisAngle(Y, turn); y.multiply(q).toArray(p.G, b * 4); };
  p.shape = () => {
    const hip = (high / p.tall + HIP), up = tap ? tap() : 0; p.py = hip / k; p.px = 0; p.pz = 0;
    for (const [i, b] of [[0, 14], [1, 18]]) { const s = i ? -1 : 1, lean = feet[i], knee = foot + shin * Math.cos(lean), a = -Math.acos(Math.max(-1, Math.min(1, (hip - 0.02 - knee) / thigh))), t = s * (knees + (i ? 0.05 : 0)); put(b, a, t); put(b + 1, -lean, t * 0.8); put(b + 2, i ? -up : 0, t * 1.3); put(b + 3, i ? -up : 0, t * 1.3); }
    if (back) { q.setFromAxisAngle(X, back); for (let b = 0; b < 2; b++) { y.fromArray(p.G, b * 4).premultiply(q).toArray(p.G, b * 4); } }
  };
}
