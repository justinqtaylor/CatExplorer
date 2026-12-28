import * as THREE from 'three';
import { damp } from './util.js';

/** The two cats one can be. `run` and `jump` multiply speed, `joy` multiplies every point. */
export const CATS = {
  cali: { name: 'Cali', line: 'Light paws and big ideas.', gift: 'Runs a little faster and jumps a little higher', run: 1.08, jump: 1.05, joy: 1 },
  tabby: { name: 'Tabby', line: 'Soft, calm and easily pleased.', gift: 'Gains fulfillment faster', run: 1, jump: 1, joy: 1.25 },
};
/** Before anybody has chosen. */
export const ANY = { run: 1, jump: 1, joy: 1 };

const V = THREE.Vector3, eye = new V(), at = new V();

/** The cats sit side by side at the start of the level and look at you, until one of them is picked. */
export class Chooser {
  /** @param again called when somebody has been to the page for a cat of their own */
  constructor(game, screen, done, again) {
    this.game = game; this.done = done; this.again = again; this.t = 0; this.out = null; this.pick = game.who; const s = game.level.spawn, ph = game.level.physics; this.f = new V(Math.sin(s.yaw), 0, Math.cos(s.yaw)); this.at = new V(s.x, ph.ground(s.x, s.z, 1e4).y, s.z);
    // Seen from in front, the first is on the left
    this.keys = Object.keys(CATS); const n = this.keys.length; this.keys.forEach((k, i) => { const g = game.cats[k].group, m = i - (n - 1) / 2, d = m * 0.84; game.level.scene.add(g); g.position.set(s.x - this.f.z * d, 0, s.z + this.f.x * d); g.position.y = ph.ground(g.position.x, g.position.z, 1e4).y; g.rotation.set(0, s.yaw + Math.PI + Math.sign(m) * 0.16, 0); game.cats[k].group.visible = true; if (game.cats[k].fur) game.cats[k].fur.visible = true; game.cats[k].lookT.yaw = game.cats[k].lookT.pitch = 0; });
    screen.className = 'choose'; screen.innerHTML = `<h2>Who are you today?</h2><div class="two${n > 2 ? ' three' : ''}">${this.keys.map((k) => `<button data-cat="${k}"><b>${CATS[k].name}</b><span>${CATS[k].line}</span><em>${CATS[k].gift}</em></button>`).join('')}</div><p class="later">You can change cats at any time: press Esc${game.studio && n < 3 ? ' <button class="link" id="own">Add your own cat</button>' : ''}</p>`; const own = screen.querySelector('#own'); if (own) own.onclick = () => { this.leave(); game.studio.open((made) => { if (made) game.settings.cat = 'own'; this.again(); }); };
    this.b = [...screen.querySelectorAll('[data-cat]')]; for (const b of this.b) { const k = b.dataset.cat; b.onpointerenter = () => this.#look(k); b.onfocus = () => this.#look(k); b.onclick = () => this.#take(k); }
    this.key = (e) => { const i = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code]; if (i !== undefined) this.b[Math.max(0, Math.min(n - 1, this.keys.indexOf(this.pick) + i))].focus(); }; addEventListener('keydown', this.key); this.b[this.keys.indexOf(this.pick)].focus({ preventScroll: true }); this.#look(this.pick, true); this.#camera();
  }
  #look(k, quiet) { if (this.out || (k === this.pick && !quiet)) return; this.pick = k; this.since = 0; for (const b of this.b) b.classList.toggle('on', b.dataset.cat === k); if (!quiet) this.game.audio.trill(); }
  /** Stops listening. */
  leave() { this.out = true; removeEventListener('keydown', this.key); }
  #take(k) { if (this.out || this.t < 0.35) return; this.#look(k); this.out = k; removeEventListener('keydown', this.key); this.game.audio.meow(); for (const b of this.b) b.disabled = true; this.done(k); }
  /** Close enough for both cats, whatever the shape of the window, and low, like somebody sitting in front of them. */
  #camera() {
    const c = this.game.camera, a = c.aspect, d = 2.1 * (this.keys.length > 2 ? Math.max(1.12, 2 / a) : Math.max(1, 1.45 / a)), w = Math.sin(this.t * 0.35) * 0.09; eye.copy(this.at).addScaledVector(this.f, -d); eye.x -= this.f.z * w; eye.z += this.f.x * w; eye.y = Math.max(this.at.y + 0.62, this.game.level.physics.ground(eye.x, eye.z, 1e4).y + 0.3);
    c.position.copy(eye); c.lookAt(at.copy(this.at).setY(this.at.y + 0.2)); if (c.fov !== 46) { c.fov = 46; c.updateProjectionMatrix(); }
  }
  update(dt) {
    this.t += dt; this.since = (this.since || 0) + dt;
    this.keys.forEach((k, i) => {
      const m = this.game.cats[k], on = k === this.pick, s = Math.sign(i - (this.keys.length - 1) / 2) || 0.4; m.lookT.yaw = damp(m.lookT.yaw, on ? s * -0.12 : s * -0.75, 5, dt); m.lookT.pitch = damp(m.lookT.pitch, on ? 0.06 + Math.sin(this.t * 0.7) * 0.03 : 0.1, 5, dt);
      m.update(dt, { pose: 'sit', speed: 0, grounded: true, happy: on && (this.out ? true : this.since < 1.1) }); m.purr = on ? 0.5 : 0;
    });
    this.#camera();
  }
}
