// The large animals take turns. When all of them came at once, in the first half minute, there was no peace to look at anything. So she has the reef to herself at first, then the dolphins come, and the whales only go by when the dolphins have been gone for a while, and the other way round.
// Whoever swims out to the whales finds them there at any time. The dolphins leave then.

/** Seconds: how long it is quiet when she has gone under, and between two visits. */
export const FIRST = 35, PAUSE = 40;

/** busy: she is in the middle of something, and nobody new comes. */
export function turns(dt, whales, pod, c, busy) {
  const W = whales, big = W.state === 'pass' || W.visit > 0 || W.far(c.x, c.y, c.z) < 16, here = pod.state === 'come' || pod.state === 'here';
  W.quiet = big ? 0 : W.quiet + dt; pod.quiet = pod.state === 'away' ? pod.quiet + dt : 0;
  pod.hold = busy || W.quiet < PAUSE; W.hold = busy || pod.quiet < PAUSE; W.shy = busy || here; if (big && here && !pod.called) pod.leave(c);
}
