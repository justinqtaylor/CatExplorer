import * as THREE from 'three';
import { Toy } from '../../toy.js';
import { ASKS } from '../tales.js';
import { PLACES } from './quest.js';
import { Gun, Whale } from './gun.js';
import { Hawk } from './hawk.js';
import { Wheel } from './wheel.js';
import { Cow } from './cow.js';
import { Bones } from './bones.js';
import { Canal } from './canal.js';
import { Bowl } from './bowl.js';
import { Wells } from './wells.js';
import { Drink } from './well.js';
import { LostChick } from './chick.js';
import { groceryToys } from './groceries.js';

// What Mr. Lightbourne would like to know. After a story he lets the cat choose from three things, and the one she takes is a quest from then on, see ../log.js.
// Every place is there from the beginning, so whoever comes by without having been asked can do it as well. The words are in tales.js.

const V = THREE.Vector3;
/** Its name in the list of quests. */
const NAME = (q) => 'q_' + (q.id || q);
/** Every one of them is a long way to go: PAID.found for finding out, PAID.told for sitting down with him and telling him, and a little for the steps in between. */
export const PAID = { found: 15, told: 12 }, QUEST_ACTIVITY = { id: 'errand', cap: 300 };

/** Keeps the list. What has been asked, found and told is remembered with the level: +q1gun, +q2gun, +q3gun. */
export class Quests extends Toy {
  constructor(level) {
    super(level, 'errand'); level.quests = this; this.list = PLACES.map(([id, x, z, label, near]) => ({ id, x, z, near, label }));
    // It is only finished when he has heard about it. Whoever has found something without being asked has that to do as well
    for (const q of this.list) level.log.add({ id: NAME(q), title: ASKS[q.id].short, from: 'Mr. Lightbourne', about: ASKS[q.id].tell.join(' '), begun: () => this.is(q, 1) || this.is(q, 2), done: () => this.is(q, 3), next: () => (this.is(q, 2) ? 'Go back and tell him what you found. He sits by the road, next to the Brown House' : ASKS[q.id].hint), marks: () => { const e = level.elder?.pos; return this.is(q, 2) ? (e ? [{ x: e.x, z: e.z, label: 'Mr. Lightbourne' }] : []) : [q]; } });
  }
  is(q, n) { return this.game.noted('q' + n + (q.id || q)); }
  open(q) { return this.is(q, 1) && !this.is(q, 2); }
  /** Found and not yet told. */
  get news() { return this.list.filter((q) => this.is(q, 2) && !this.is(q, 3)); }
  get done() { return this.list.every((q) => this.is(q, 2)); }
  /** Three things to choose from, first the ones she has already said yes to. */
  offer() { const left = this.list.filter((q) => !this.is(q, 2)), open = left.filter((q) => this.open(q)); return [...open.slice(-2), ...left.filter((q) => !this.open(q))].slice(0, 3); }
  take(q) { const L = this.level.log, asked = this.is(q, 1); this.game.note('q1' + q.id); if (!asked) L.began(NAME(q)); L.follow(NAME(q)); }
  told(q) { this.game.note('q3' + q.id); this.level.log.ended(NAME(q)); }
  get hint() { const f = this.level.log.followed, q = this.list.find((k) => NAME(k) === f?.id && this.open(k)) || this.list.findLast((k) => this.open(k)); return q ? ASKS[q.id].hint : this.news.length ? 'Mr. Lightbourne would like to hear what you found' : this.done ? 'He has nothing left to wonder about' : 'He can no longer walk far, so sit with him and choose something'; }
  /** The cat has found out about it. */
  finish(id, label, pos) {
    if (this.is(id, 2)) return false; const G = this.game; G.note('q2' + id); this.earn(PAID.found, label, pos); G.audio.gain(6); G.particles.sparkle(new V().copy(pos || this.cat.pos).setY((pos || this.cat.pos).y + 0.6), 24); if (this.is(id, 1)) this.level.log.moved(NAME(id)); else this.level.log.began(NAME(id));
    if (this.done) G.award('errands'); this.level.later(3.2, () => { if (G.state !== 'play') return; const e = this.level.elder?.pos, p = this.cat.pos, far = e && Math.hypot(e.x - p.x, e.z - p.z) > 300; G.hud.hint((this.is(id, 1) ? 'Mr. Lightbourne will want to hear about this' : 'The old man by the road would like to hear about this') + (far ? '. The map can take you back: press B, and pick Balfour Town' : ''), far ? 7 : 5); }); return true;
  }
}

/** The places themselves. */
export const questToys = (level) => [new Gun(level), new Whale(level), new Hawk(level), new Wheel(level), new Cow(level), new Bones(level), new Canal(level), new Bowl(level), new Wells(level), new Drink(level) /* after the wells it drinks from */, new LostChick(level), ...groceryToys(level)];
