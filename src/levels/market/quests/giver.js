// Somebody who sells in one of the other huts and has something to ask of her. She sits down in front of the counter, as she does with Bade Ion, and they talk. What they say is in words.js.
import * as THREE from 'three';
import { Stall, spot } from '../stalls.js';
import { GIVERS } from './words.js';

const V = THREE.Vector3;

export class Giver extends Stall {
  /** `quest`: what they ask her for */
  constructor(level, who, quest) {
    super(level, 'givers', who); this.quest = quest; this.p = level.visitors.sell.find((s) => s.stall === who); const [x, z, yaw, , d] = level.world.mark.huts[who], M = (this.m = { x, y: 0, z, yaw }), side = this.me.x; this.seat = spot(M, side, 0, d / 2 + 0.82); this.seat.y = level.heightAt(this.seat.x, this.seat.z);
    this.stand = { group: { position: this.p.pos } }; this.head = this.p.pos.clone().setY(this.p.pos.y + 1.6); this.yaw = Math.atan2(this.head.x - this.seat.x, this.head.z - this.seat.z); this.out = yaw; this.range = 1.5; this.view = { yaw: yaw + 0.62 * (side < 0 ? -1 : 1), pitch: 0.05, dist: 2.5, dip: 0.4, look: spot(M, side * 0.7, 0.94, d / 2 + 0.7) };
  }
  get man() { return this.stand; } get me() { return GIVERS[this.who]; }
  get sign() { return this.name + (this.level.quests.free(this.quest) ? ' could use some help' : ''); }
  get full() { return this.level.quests.get(this.quest).over(); }
  get job() { return this.quest; }
  get wish() { return this.level.quests.ask(this.quest); }
  speak(line, next) { const t = super.speak(line, next); this.p.word = this.talk; return t; }
  start() { this.idle_ = true; }
  doing() {}
}
