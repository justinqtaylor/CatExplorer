import * as THREE from 'three';
import { tweedCap } from '../../entities/cap.js';
import { hollow, strew } from '../naps.js';
import { Toy } from '../toy.js';

/** Something somebody has left in a little hay, up in the barn. Nothing in the game says that it is there */
export class Loft extends Toy {
  constructor(level) {
    super(level, 'loft'); const at = (this.pos = level.barn.world(-6.0, 3.03, -2.5)), hay = new THREE.Mesh(hollow(0.36, 0.075, 8, 0.4), level.M.hayIn), straw = new THREE.PlaneGeometry(0.011, 0.3, 1, 2), dim = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, envMap: level.M.hayIn.envMap, envMapIntensity: 0.6 }); straw.attributes.position.setZ(2, 0.02); straw.attributes.position.setZ(3, 0.02);
    hay.position.copy(at); hay.receiveShadow = true; strew(hay, 0.36, 110, straw, dim, [0xe6c878, 0xd1ac55, 0xf0dca0, 0xb99243], 23); level.scene.add(hay); this.pos.y += 0.05; if (this.game.pockets.has('cap')) return;
    const g = (this.cap = tweedCap(level.env)); g.position.copy(at).setY(at.y + 0.022); g.rotation.set(0.10, level.barn.yaw + 0.9, -0.14, 'YXZ'); g.scale.setScalar(1.15); level.scene.add(g);
  }
  target(p) { return !this.cap || p.host || Math.abs(p.pos.y - this.pos.y) > 0.5 || p.pos.distanceTo(this.pos) > 0.95 ? null : { pos: this.pos, label: 'Take the old cap', range: 0.95, weight: -0.3, act: () => this.#take(p) }; }
  #take(p) {
    const G = this.game; p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.level.scene.remove(this.cap); this.cap = null; G.audio.rustle(0.2);
    G.found({ icon: 'cap', title: 'You found a tweed cap!', text: 'It has been in the hay for a long time. The moths have made two holes in it, just right for your ears.', then: () => { G.keep('cap'); G.particles.sparkle(p.pos, 24); } });
  }
}
