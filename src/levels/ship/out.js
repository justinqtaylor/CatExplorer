import { OPEN } from './goal.js';
import * as THREE from 'three';
import { clamp, dampAngle, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Lock } from './lock.js';
import { DECK, P } from './plan.js';

// The way out. In the wall next to Tern 2 is the hatch of her airlock. As soon as she has been made ready at the ship's computer (the note `tern_ready`, see computer.js) and whoever has a card walks up to it: it opens, the cat goes in, it closes behind her, and on the other side is levels/space. She comes back the same way.
// Nothing here knows how she got the card. That is the end of the case, see MYSTERY.md.

const V = THREE.Vector3, PI = Math.PI, a = new V();
/** Did she come in from outside just now? Asked once, and forgotten */
const came = () => { try { const by = sessionStorage.getItem('catexplorer.by'); if (by === 'space') { sessionStorage.removeItem('catexplorer.by'); return true; } } catch { /* then she begins where she always does */ } return false; };
/** Where she stands: this far in front of the wall, and this far behind it */
const FRONT = -0.8, INSIDE = 1.05, PACE = 1.25;

export class Out extends Toy {
  constructor(level) {
    super(level, 'out'); const G = this.game; this.mode = null; this.t = 0; this.stands = true; this.home = came(); if (this.home || this.free) this.#make();
    level.log.add({ id: 'ship:tern', main: true, title: 'Fly out with Tern\u00a02', from: 'The night watch', act: 'out', get about() { return G.noted('out') ? 'She flies on her own, and she can go out again whenever she likes.' : 'The small white shuttle in the cargo hold flies on her own. She only needs somebody on board who has a card.'; }, begun: () => G.noted('card'), done: () => G.noted('out'),
      next: () => (!this.free && level.computer ? level.computer.next : level.drift.floating ? 'Wait until the engines are back on, and then the hatch can be opened' : 'Go to the hatch in the wall of the cargo hold, right beside the small white shuttle. The lamp over it is green'), marks: () => { if (level.computer?.on) return []; if (!this.free && level.computer) return level.computer.marks(); const k = level.lead(this.#spot(FRONT + 0.5, a).clone().setY(DECK.hold.y + 1.2), 'The hatch to Tern\u00a02'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.6, label: k.label }]; } });
    level.log.add({ id: 'ship:map', get title() { return G.noted('map_name') ? 'The finished map' : 'An unfinished map'; }, from: 'Matti', main: true, first: true, about: 'Matti drew nine places from far away, through the glass, and put a question mark next to each of them. Juno has the map in front of her. She crosses them out, one after the other.', begun: () => G.noted('map_on') && G.noted('hom_done') /* first of all Matti has to be found and visited, see home.js */, done: () => G.noted('portal'),
      count: () => (G.noted('map_name') ? [Math.floor(G.fulfillment), G.goal] : null), next: () => Out.#map(G), marks: () => { const k = level.lead(this.#spot(FRONT + 0.5, a).clone().setY(DECK.hold.y + 1.2), 'The hatch to Tern\u00a02'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.6, label: k.label }]; } });
    // She has been out and is back on board, and has not landed yet: what is still waiting out there
    level.log.add({ id: 'ship:outside', main: true, first: true, get title() { return G.noted('dish') ? (OPEN(G) ? 'Matti\u2019s World' : 'Before she can fly that far') : 'The satellite dish that points the wrong way'; }, from: 'Captain Okoro', get about() { return G.noted('dish') && !OPEN(G) && !G.noted('o_ice_ask') && !G.pockets.has('bubble') ? 'Before Tern 2 flies that far out, you should have an air bubble maker with you. Dario lost one on a spacewalk, and it should still be close to the white tanks.' : G.noted('dish') && !OPEN(G) ? 'The clicks are coming from Matti\u2019s World, but Tern 2 can\u2019t fly that far yet. Tomek had to switch the ship\u2019s beacon off, because it\u2019s much too warm on board.' : G.noted('dish') ? 'The mail is coming in again. There\u2019s still Matti\u2019s World, the small light on his map, far away from the ship, and nobody has ever been there.' : 'The satellite dish catches the mail from Earth, but it\u2019s been pointing the wrong way for a year. Somebody has to turn it by hand, from outside.' + (G.noted('mat_found') ? '' : ' Then it can tell everybody where Matti\u2019s clicks are coming from.'); }, begun: () => G.noted('out') && (!G.noted('map_on') || (!G.noted('dish') && G.noted('hom_done'))), done: () => false, next: () => `Go to the hatch in the wall of the cargo hold, right beside the small white shuttle, and fly out again${G.noted('dish') && !OPEN(G) ? (G.noted('o_ice_ask') || G.pockets.has('bubble') ? ' to help Tomek' : ' to get the missing air bubble maker') : G.noted('dish') ? ', to Matti\u2019s World' : ', to the satellite dish'}`, marks: () => level.log.get('ship:map').marks() });
  }
  /** The map of the small world, for as long as she is on board: where it goes on, and later where the portal is */
  static #map(G) { return G.noted('map_name') && G.fulfillment >= G.goal ? 'The meter is full. The portal\u2019s on Matti\u2019s World, at its highest point. Go to the hatch in the wall of the cargo hold, right beside the small white shuttle, and fly out' : G.noted('map_name') ? 'The portal opens on Matti\u2019s World as soon as the meter is full. There\u2019s more to do on board, and Tern\u00a02 flies out again whenever you like' : 'The rest of his map is out there, on Matti\u2019s World. Go to the hatch in the wall of the cargo hold, right beside the small white shuttle, and fly out again'; }
  /** She has been made ready, or she has been out before. The computer is asked once */
  get free() { return this.game.noted('tern_ready') || this.game.noted('out'); }
  unlock() { this.#make(); }
  /** The hatch is only taken out of the picture of the hold when it is needed */
  #make() { if (this.lock) return this.lock; const L = (this.lock = new Lock(this.level, 255)); this.way = Math.atan2(L.into.x, L.into.z); this.view = { yaw: this.way + 0.75, pitch: 0.2, dist: 3.1, look: L.inside(-0.5).setY(L.at.y + 0.66) };
    const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), G = g.createRadialGradient(32, 32, 3, 32, 32, 31); G.addColorStop(0, 'rgba(0,0,0,.62)'); G.addColorStop(0.55, 'rgba(0,0,0,.3)'); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); /* her shadow in the little room, which is not part of the picture of the hold */
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.95).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(k), transparent: true, depthWrite: false })); this.shade.renderOrder = 2; this.shade.userData.noWall = true; this.level.scene.add(this.shade); this.shade.visible = false; return L; }
  /** The camera comes from the side she comes from: the shuttle stands right in front of the hatch */
  #side(p) { const L = this.lock, x = (p.pos.x - L.at.x) * L.into.z - (p.pos.z - L.at.z) * L.into.x; this.view.yaw = this.way + (x < 0 ? -0.75 : 0.75); }
  /** Over the threshold, and then on the floor behind it */
  #step(p) { const L = this.lock, d = -((p.pos.x - L.at.x) * L.into.x + (p.pos.z - L.at.z) * L.into.z), y = smooth(-0.4, -0.08, d) * 0.17 - smooth(0.2, 0.5, d) * 0.085; p.pos.y = L.at.y + y; const s = this.shade; s.visible = d > 0; s.position.set(p.pos.x, L.at.y + 0.088, p.pos.z); s.rotation.y = p.yaw; s.material.opacity = smooth(0.1, 0.5, d); }
  #spot(d, out) { if (this.lock) return out.copy(this.lock.inside(d)); const s = Math.sin((255 * PI) / 180), c = Math.cos((255 * PI) / 180); return out.set(s * 8.1 + c * -d, DECK.hold.y, c * 8.1 - s * -d); }

  target(p) {
    if (p.host || this.mode || this.fresh || this.wait > 0 || !this.game.noted('card') || this.level.drift.phase !== 'way' || this.level.still) return null; const at = this.#spot(0, a); if (Math.abs(p.pos.y - at.y) > 1 || Math.hypot(p.pos.x - at.x, p.pos.z - at.z) > 2.4) return null;
    return { pos: at.clone().setY(at.y + 0.9), label: this.game.noted('out') ? 'Fly out again' : 'Hold the card to the hatch', range: 2.4, act: () => (this.free ? this.#go(p) : this.#shut(p)) };
  }
  /** Not yet: the lamp over the hatch stays red, and it says where to go first */
  #shut(p) { p.swat(); this.wait = 1.5; this.game.audio.tone({ f: 220, f1: 200, t: 0.22, g: 0.06, wet: 0.4 }); this.game.hud.hint('The lamp over the hatch is still red. Get Tern\u00a02 ready first, at the ship\u2019s computer on the bridge', 6); }
  #go(p) { const L = this.#make(); this.mode = 'out'; this.t = 0; this.dark = this.gone = false; this.from = p.pos.clone(); this.door = L.inside(FRONT); this.view.dist = 3.1; this.view.look = L.inside(-0.5).setY(L.at.y + 0.66); this.#side(p); p.attach(this); p.swat(); this.game.audio.tick(1); this.game.audio.tone({ f: 660, f1: 880, t: 0.22, g: 0.04, wet: 0.5 }); this.level.crew.quiet = 12; }

  /** She does it all by herself; it takes six seconds, and nothing in it can go wrong */
  control(dt, p, input) {
    const L = this.lock, G = this.game, A = G.audio, t = (this.t += dt), go = (to, stop = 0.05) => { const x = to.x - p.pos.x, z = to.z - p.pos.z, d = Math.hypot(x, z); if (d < stop) { p.hostSpeed = 0; p.pose = 'stand'; return true; } const s = Math.min(d, PACE * dt); p.pos.x += (x / d) * s; p.pos.z += (z / d) * s; p.yaw = dampAngle(p.yaw, Math.atan2(x, z), 8, dt); p.pose = 'walk'; p.hostSpeed = PACE; return false; }; this.#step(p);
    if (this.mode === 'out') {
      if (this.step === undefined) this.step = 0;
      if (this.step === 0) { if (go(this.door)) p.yaw = dampAngle(p.yaw, this.way + PI, 7, dt); if (t > 0.5 && !L.want) { L.want = 1; A.whump(0.35); } if (L.open > 0.72 && Math.hypot(this.door.x - p.pos.x, this.door.z - p.pos.z) < 0.12) this.step = 1; }
      else if (this.step === 1) { if (go(L.inside(INSIDE))) { this.step = 2; this.t = 0; } }
      else { p.hostSpeed = 0; p.yaw = dampAngle(p.yaw, this.way, 5, dt); p.pose = t > 0.7 ? 'sit' : 'stand'; if (t > 0.5 && L.want) { L.want = 0; } if (L.open < 0.45 && !this.dark) { this.dark = true; G.hud.fade(true, '#000'); A.whump(0.7); } if (L.open <= 0 && this.dark && (this.left = (this.left || 0) + dt) > 0.5 && !this.gone) { this.gone = true; G.note('out'); G.go('space'); } }
      return true;
    }
    // Back again: the hatch opens, and she walks out of it
    p.yaw = this.way; if (t < 0.2) { p.pose = 'stand'; p.hostSpeed = 0; } if (!L.want && t < 3) { L.want = 1; A.whump(0.35); } if (L.open < 0.7) { p.pose = 'sit'; p.hostSpeed = 0; return true; }
    if (!this.aside) { this.view.dist = 2.1; if (go(this.door, 0.15)) this.aside = L.inside(-1.05, -2.1); return true; } { const S = this.view; S.yaw = this.way + 0.1; S.dist = 2.3; S.look.lerp(a.copy(p.pos).setY(p.pos.y + 0.52), 1 - Math.exp(-3.2 * dt)); } /* the view is behind her again before she can walk by herself */ if (!go(this.aside, 0.1)) return true; /* and round the end of the shuttle, where there is room for her and for the camera */ this.aside = null; this.mode = null; this.fresh = true; p.vel.set(0, 0, 0); return false;
  }
  released(p) { p.hostSpeed = 0; this.step = undefined; if (this.mode === 'out' && !this.gone) this.mode = null; if (this.lock) { this.lock.want = 0; this.shade.visible = false; } }

  update(dt) {
    const p = this.cat, G = this.game; if (this.home && G.state === 'play') { this.home = false; const L = this.#make(); this.mode = 'home'; this.t = 0; this.door = L.inside(FRONT - 0.1); L.open = L.want = 0; p.pos.copy(L.inside(INSIDE)); p.yaw = this.way; p.vel.set(0, 0, 0); p.sync(0); p.attach(this); G.rig.snap(p); G.rig.yaw = this.view.yaw; G.rig.pitch = this.view.pitch; G.rig.focus.copy(this.view.look); this.level.crew.quiet = 8; }
    if (this.fresh && this.#spot(0, a).distanceTo(p.pos) > 3.2) this.fresh = false; /* she has only just come out of it */
    if (this.wait > 0) this.wait -= dt; this.lock?.update(dt);
  }
  markers() { return []; }
}
