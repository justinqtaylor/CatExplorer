import { Vector3 } from 'three';
import { Glow } from '../beach/glow.js';
import { Page } from './talk.js';
import { place } from './furnish.js';
import { BOOK } from './cameos.js';

/** The book in which whoever is on watch writes down what happens. It lies open on the table with the ship that is being built */
const PAGES = [
  'Day 4018. Six minutes past two. A blue light in the cargo hold, where there is no lamp. After four seconds it was gone.',
  'Seven minutes past two. A sensor down there says that something has come on board. It says four kilos. Called every cabin. Nobody is missing, and nobody on board weighs four kilos.',
  'Ten past two. The two in the hold say that it is a cat. I asked them to say it again. They said it again.',
  'A quarter past two. I am not going to wake the captain for this. If it is true, it will come up here sooner or later, and then I will see it.',
];

export class Logbook extends Page {
  constructor(level) {
    const q = place([0, 6.80, 1.30], 'commons', 0.4425); super(level, 'logbook', new Vector3(q.x, q.y, q.z), 1.45); this.read = this.game.noted('logbook'); const m = level.picture.piece('log', 'commons'); m.position.copy(this.at); m.rotation.y = q.yaw + 0.35; level.scene.add(m); this.glow = new Glow(level.scene, undefined, { r: 0.17, k: 0.8 }); this.label = 'Look at the logbook';
  }
  open(p) { p.yaw = Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z); this.tell.begin(PAGES, { who: () => 'The logbook', face: () => BOOK, next: 'Read on', end: () => { if (!this.read) { this.read = true; this.game.note('logbook'); if (!this.game.noted('cr_captain')) this.game.note('bridge'); this.earn(5, 'So that is what they know', this.at); } } }); }
  update(dt) { super.update(dt); this.glow.at(this.at, !this.read && Math.abs(this.cat.pos.y - this.at.y) < 3 && this.cat.pos.distanceTo(this.at) < 9, dt); }
  markers() { return [this.level.lead(this.at, 'An open book on the table with the ship')]; }
}
