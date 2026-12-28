import * as THREE from 'three';
import { clamp, damp, smooth } from '../core/util.js';
import { Kit } from './kit.js';
import { Fox } from './wild.js';
import { Follower, flat } from './follower.js';

const V = THREE.Vector3, eye = new V(), tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random();

/**
 * What it can look like. `settings.coats.pup` says which one, and without it the first counts. There is no button for that yet.
 *  size    of the whole animal        feet   how far from the middle the front and the back feet stand, and how far to the side
 *  mouth, grip, crown, back   on the head: where something is pulled, where a lizard hangs, where one can sit; and where one can lie on its back
 */
export const COATS = {
  wool: { name: 'Woolly', size: 0.6, feet: [0.15, 0.158, 0.055], mouth: [0, -0.006, 0.158], grip: [0, -0.03, 0.162], crown: [0, 0.112, 0.03], back: [0, 0.103, 0], make: (env) => new Kit({ env }) },
  red: { name: 'Red, like its mother', /* its picture is i-pup-red in index.html */ size: 0.5, feet: [0.17, 0.228, 0.053], mouth: [0, -0.012, 0.115], grip: [0, -0.045, 0.138], make(env) { const f = new Fox({ env }), b = f.b; /* a big head, and a short brush */ b.head.scale.setScalar(1.34); b.t0.scale.setScalar(0.82); for (const e of [b.earl, b.earr]) e.scale.setScalar(0.9); return f; } },
};

/** A fox pup that has decided to be a cat. How it follows her everywhere is in follower.js, this is what it looks like and what it does when it cannot sit still. */
export class Pup extends Follower {
  constructor(game) {
    const coat = COATS[game.settings.coats?.pup] || COATS.wool, fox = coat.make(game.level.env), size = coat.size; super(game, fox.group, coat.feet.map((v) => v * size), { size }); this.fox = fox; this.coat = coat; this.group.scale.setScalar(size); this.next = 5;
  }
  yip(g = 1) { const k = rnd(0.92, 1.12), A = this.game.audio; for (const d of [0, 0.17]) A.voice({ pitch: [760 * k, 1180 * k, 820 * k], form1: [900, 1500, 1000], form2: [2600, 3100, 2500], t: 0.11, g: 0.13 * g, delay: d }); }
  whine(g = 1) { const k = rnd(0.94, 1.08); this.game.audio.voice({ pitch: [900 * k, 1240 * k, 1050 * k, 780 * k], form1: [900, 1200, 900], form2: [2500, 2900, 2400], t: 0.42, g: 0.075 * g, vib: 7 }); }
  hello(g) { this.yip(g); }
  /** Where no sun throws shadows, in the market: a few round shapes of it that keep the light off the ground, or else it seems to hover. */
  shade(out) { const g = this.group, b = this.fox.b; if (!g.visible || flat(g.position, this.game.camera.position) > 12) return; g.updateMatrixWorld(true); out.bone(b.body, 0.05); out.bone(b.hips, 0.052); for (const z of [this.stand.front, -this.stand.hind]) { tmp.set(0, 0, z / this.size).applyMatrix4(g.matrixWorld); out.add(tmp.x, tmp.y + 0.02, tmp.z, 0.026); } }
  show(dt, { pose = 'stand', speed = 0, look, soles }) { this.fox.update(dt, { speed: Math.min(speed / this.size, 9.5), pose, look, soles }); }
  /** Before it goes with anybody: sitting where it has been put, or trotting out. */
  rest(dt, yaw, see, walk) { this.put(dt, yaw, { pose: walk ? 'stand' : 'sit', speed: walk ? 1.5 : 0, look: see ? eye.copy(see.pos).setY(see.pos.y + 0.35) : null }); }
  /** M: it hops, and says something. */
  answer(d) { this.yip(smooth(30, 3, d)); this.play = { kind: 'hop', t: 0 }; this.still = Math.min(this.still, 1); }
  /** It cannot sit still for long. */
  idle(dt, d, nap, how, play) {
    if (this.still > 0.35) { how.pose = this.still < 0.9 ? 'stand' : (nap && this.still > 2.5) || this.still > 26 ? 'sleep' : 'sit'; this.#fidget(dt, d, how.pose === 'sit' && play); } how.lying = how.pose === 'sleep';
    if (this.play?.kind === 'spin') { how.pose = 'stand'; how.speed = 1.1; this.yaw += this.play.a * 8.5 * dt; how.look = null; } if (this.play?.kind === 'hop') { const t = this.play.t, u = clamp(t / 0.42); how.up = Math.sin(u * Math.PI) * 0.3; how.pose = u < 1 ? 'pounce' : 'stand'; if (u >= 1 && !this.play.hit) { this.play.hit = true; this.game.audio.footstep?.(this.game.level.footing?.(this.pos) || 'grass', 0.3); } }
  }
  #fidget(dt, d, free) {
    if (this.play) { this.play.t += dt; if (this.play.t > (this.play.kind === 'spin' ? 1.5 : 0.6)) { this.play = null; this.next = rnd(3.5, 9); } return; } if (!free || d > 6) return;
    if ((this.next -= dt) < 0) { this.play = Math.random() < 0.4 ? { kind: 'spin', t: 0, a: Math.random() < 0.5 ? 1 : -1 } : { kind: 'hop', t: 0 }; if (Math.random() < 0.6) this.yip(0.5); }
  }
}
