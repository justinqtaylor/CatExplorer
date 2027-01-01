import * as THREE from 'three';
import { Figure, fetchFigure } from '../ship/figure.js';
import { Toy } from '../toy.js';
import { on } from './hull.js';
import P from './plan.json';

// Matti flies home with her. She has found him on his small world (planet/matti.js, note mat_found), and until the hatch closes behind them (ship/home.js, note mat_home) he sits beside her in Tern 2 and talks.
// mat_flew: they have come up together once. mat_wink: he has switched the lamp off and on twice in front of the girl's window, see AtTheWindow in tasks.js. That is not needed: the hatch is always open to them.

const V = THREE.Vector3;
const SAID = {
  up: [['Matti', 'I can see the ship. It\u2019s the warm light straight ahead.'], 0.6, ['Captain Okoro', 'We can see you, too, so come home, both of you.'], 0.4, ['Juno', 'I\u2019m at the big round window, Matti! You have to wink when you get here!'], ['Matti', 'Twice, I know.']],
  again: [['Matti', 'All right, let\u2019s fly home.']],
  near: [['Juno', 'I can see your lamp! I\u2019m at the round window, above the rows of small ones!']],
  wink: [['Juno', 'Two! That was two!'], ['Matti', 'I saw you, too.'], 0.4, ['Captain Okoro', 'The hatch is open, so come in whenever you\u2019re ready.']],
};

export class Home extends Toy {
  constructor(level) {
    super(level, 'home'); const G = this.game; this.aboard = G.noted('mat_found') && !G.noted('mat_home'); this.window = on(0, 13.02, 18.4 + 1.56); this.dock = on(P.dock.side, P.hull.r + 1.2, P.dock.y); this.t = 0;
    level.log.add({ id: 'space:home', title: 'Bring Matti home', from: 'Captain Okoro', main: true, about: 'Matti\u2019s alive, and he\u2019s sitting next to her in Tern\u00a02. Everybody on board is waiting for him.', begun: () => this.aboard, done: () => G.noted('mat_home'),
      next: () => (!this.wink ? 'Fly to the large round window, above the rows of small ones, on the side that faces the planet with the ring. Juno\u2019s waiting there for Matti to wink: switch the lamp off and on. Or fly straight to the hatch' : 'Fly back into the ship. The hatch is in the wall of the cargo hold, with a light on each side'),
      marks: () => { const m = this.wink ? this.dock : this.window; return [{ x: m.x, y: m.y, z: m.z, near: 12, label: this.wink ? 'The hatch' : 'Juno, at the large round window' }]; } });
    // She has been down there, and she has not found him yet
    level.log.add({ id: 'space:clicks', title: 'The clicking radio', from: 'Juno', main: true, about: 'Matti\u2019s radio clicks twice, again and again, and the clicks are coming from the small world. Somebody has to be pressing the button.', begun: () => G.noted('map_on') && !G.noted('mat_found'), done: () => G.noted('mat_found'), next: () => level.world.next('Land on the small world again and go up to its highest point. The small world is the small light, on the side of the planet with the ring. Turn toward it and click'), marks: () => level.log.get('space:map').marks() });
  }
  get wink() { return this.game.noted('mat_wink'); }
  /** He is loaded only when he is really there */
  async load(renderer, photo) {
    if (!this.aboard) return; await fetchFigure('matti', renderer, !photo); const f = (this.f = new Figure('matti')), T = this.level.tern; T.inside.add(f.group); f.S.don.value = 1; f.pos.set(0.66, -0.79, 0.74); f.yaw = 0; f.sit = 0.15; f.play('chair', true); f.glad = 0.6; f.group.traverse((o) => { o.userData.noWall = true; });
    this.eyes = new V(0, -0.3, 6); for (const [s, x] of [['L', 0.10], ['R', -0.10]]) f.legs[s] = { at: new V(x, 0.10, 0.62), z: new V(0, 0, 1), y: new V(0, 1, 0) }; for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; f.arms[s] = { at: new V(0.13 * k, 0.33, 0.35), z: new V(-0.3 * k, -0.25, 0.9), y: new V(0.2 * k, 1, 0.2) }; } f.update(0.01);
  }
  /** Coming up from the small world. Gives back whether he has said something, so that nobody else has to */
  up() { if (!this.aboard) return false; const G = this.game; if (G.noted('mat_flew')) this.level.radio.say(1.6, ...SAID.again); else { G.note('mat_flew'); this.level.radio.say(1.6, ...SAID.up); } return true; }
  /** The lamp has gone off and on twice. Is it he who has done it? */
  winks() { if (!this.aboard || this.wink) return false; this.game.note('mat_wink'); return true; }
  answer() { this.level.radio.say(0.5, ...SAID.wink); this.level.log.moved('space:home'); }
  update(dt) {
    if (!this.aboard) return; const L = this.level, R = L.radio, f = this.f; this.t += dt; if (!this.near && !this.wink && this.t > 4 && !R.busy && L.flight.pos.distanceTo(this.window) < 75) { this.near = true; R.say(...SAID.near); }
    if (!f || !L.tern.inside.visible) return; const talks = R.who === 'Matti' && R.t > 1.2; f.talk = talks ? 1 : 0; /* now and then he looks down at her, and the rest of the time out of the window */ const at = talks || Math.sin(this.t * 0.37) > 0.72 ? [-0.5, 0.45, 1.0] : [-0.35, 0.9, 6]; (this.look ||= new V()).set(...at); this.eyes.lerp(this.look, 1 - Math.exp(-3 * dt)); f.look = this.eyes; f.update(Math.min(dt, 0.05));
  }
  markers() { return []; }
}
