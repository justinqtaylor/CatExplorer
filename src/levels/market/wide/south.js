import { Scale } from '../scale.js';
import { sellersFaces } from '../tries.js';
import { Cans } from './cans.js';
import { Chest } from './chest.js';
import { Corners } from './corners.js';
import { Ball, Kids } from './kids.js';
import { makeSigns } from './signs.js';
import { ANA, BALL } from './words.js';

/** What there is in the wide part of the market: the stall with the tin cans, two children who throw snowballs, and what can be found behind the closed huts. Made as soon as the wide part has come, see widen() in index.js */
export class South {
  constructor(level) {
    this.level = level; level.south = this; const G = level.game, L = level, N = (k) => G.noted(k);
    /** One after the other: at the start of the level all at once, on a slow line one every few frames */
    this.steps = [() => level.scene.add(makeSigns(level.world.mark)), () => { this.corners = new Corners(level); this.ball = new Ball(level, this); }, () => { this.chest = new Chest(level); }, () => { this.kids = new Kids(level); }, () => { this.cans = new Cans(level); }, () => { this.scale = new Scale(level); }, () => sellersFaces(level, ['cans', 'ana', 'smoke']), () => {
      L.quests.add({ id: 'ball', ...BALL, ask: ANA.ball.ask, yes: ANA.ball.yes, no: ANA.ball.no, on: () => N('ball_down'), done: () => N('ball_back'), next: () => (this.ball.down ? BALL.back : L.game.player.pos.distanceTo(this.ball.pos) < 9 ? BALL.near : BALL.look), marks: () => { const p = this.kids.head, m = L.world.mark.shops[8]; return [this.ball.down ? { x: p.x, z: p.z, label: 'Ana and Mihai' } : { x: m[0] - 2, z: m[1] + 1, r: 8, label: 'The closed huts' }]; } });
      (L.every ?? L.toys).push(this.cans, this.kids, this.ball, this.corners, this.scale, this.chest); this.ready = true;
    }];
  }
}
