import * as THREE from 'three';
import { Toy } from '../toy.js';

// The old lady's thimble. A jackdaw has carried it off and put it on a small slate high up in the gable, and only the lizard gets there, see levels/climb.js. Nothing in the game says that it is there.
// When the cat is on her lap the next time, the old lady notices.

const SPOT = { x: -5.5, y: 3.35, z: 0.35, out: -1 }; // on the outside of the gable that looks at the yard, in the measures of the cottage
const LINES = ['Would you look at that, my silver thimble! The jackdaws had it off the windowsill years ago.', 'I have another one now, so you can mind it for me, pet.'];

function make() {
  const silver = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide }), g = new THREE.Group(), cup = new THREE.Mesh(new THREE.LatheGeometry([[0.019, 0], [0.0205, 0.002], [0.0195, 0.004], [0.0165, 0.028], [0.0145, 0.036], [0.008, 0.041], [0, 0.042]].map((q) => new THREE.Vector2(...q)), 24), silver); cup.castShadow = true; g.add(cup); return g;
}

export class Thimble extends Toy {
  constructor(level) {
    super(level, 'thimble'); const c = level.cottage, G = this.game, s = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.06), level.M.slate); s.position.copy(c.world(SPOT.x + SPOT.out * 0.02, SPOT.y, SPOT.z)); s.rotation.y = c.yaw; s.castShadow = s.receiveShadow = true; level.scene.add(s); const at = c.world(SPOT.x + SPOT.out * 0.04, SPOT.y + 0.009, SPOT.z); this.t = 0;
    this.find = { id: 'thimble', at: at.toArray(), make, label: 'Take the thimble', gone: () => G.pockets.has('thimble'), got: (p) => G.found({ icon: 'thimble', title: 'You found a silver thimble!', text: 'It was up on the wall, where no cat can get to it. Somebody must have missed it while sewing.', then: () => { G.keep('thimble'); G.treat(3, 'A silver thimble', p.pos); } }) };
  }
  /** On her lap: first she sees it, then she gives it back */
  update(dt) {
    const G = this.game, lap = this.level.lap, on = this.cat.host === lap && lap.on; if (!on) { this.step = 0; return; } if (this.step === 1 && lap.talk < -0.6) { this.step = 2; lap.speak(LINES[1]); return; }
    if (this.step || G.noted('thim') || !G.pockets.has('thimble') || lap.t < 3 || lap.talk > -0.4 || this.level.visits.now) return; this.step = 1; G.note('thim'); lap.speak(LINES[0]); G.treat(5, 'She has her thimble back', lap.pos);
  }
}
