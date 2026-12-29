import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK, P, where } from './plan.js';
import { place } from './furnish.js';
import { DAWN } from './haze.js';
import { watchers } from './pals.js';
import SONG from './data/birds.mp3?url';

// What Hana misses. On the bench under the tall window stands a small wooden speaker with a recording in it: one morning at home, a blackbird, and later all the others. When it plays the lamps know what to do: they go down, there is mist over the beds, and it gets light again, from one end of the garden to the other.
// The cat puts a paw on the key and sits down beside it. She can get down whenever she likes, and it goes on, or she can switch it off. The recording is a real one (data/LICENSE.txt).

const V = THREE.Vector3, PI = Math.PI, v = new V(), at = (i, d, x, y) => { const q = place([i, d, x], 'garden', y); return new V(q.x, q.y, q.z); }, Y = DECK.garden.y;
const BOX = at(0, 11.95, 0.80, 0.52), KEY = at(0, 11.96, 0.74, 0.60), SEAT = at(0, 11.88, 0.36, 0.44), LAMP = at(0, 11.886, 0.901, 0.550), LASTS = 104; // seconds
const WATCH = [at(0, 10.9, -0.9, 0), at(0, 10.7, 1.5, 0)], BY = at(0, 10.2, 0.2, 0);
/** Where she looks while they sing: up into the trees, where at home somebody would be sitting */
const EYES = [at(-1, 9.1, 0.95, 4.2), at(1, 8.55, -1.05, 2.6), at(-2, 8.7, 0.75, 3.6), at(0, 7, 0.4, 5.2), at(-1, 9.4, 0.2, 3.1)];
const SAY = { over: ['That\u2019s a blackbird. One of them used to wake me up at four every morning, and I was always cross with it.', 'I hadn\u2019t played that recording in a long time. It\u2019s nicer when somebody listens with me.'], late: ['Thank you. I didn\u2019t think I could listen to that tonight.', 'It\u2019s still the same blackbird. I\u2019m glad that hasn\u2019t changed.'] };
export const CARD = () => ({ id: 'birds', name: 'What a morning sounds like', hint: 'Turn on the little speaker. It\u2019s on the bench under the tall window in the garden', cap: 2, got: 0 });

export class Birds extends Toy {
  constructor(level) { super(level, 'birds'); this.done = this.game.noted('birds_done'); this.exit = 'Get down'; this.rest = 0; this.t = -1; this.fade = 0; this.tells = []; this.wait = 0; this.view = { yaw: 0, pitch: 0.12, dist: 2.6, fov: 50, dip: 0.12, look: SEAT.clone().setY(Y + 0.86), soft: true }; }
  get plays() { return this.t >= 0; }
  /** They come with the garden, see garden.js. The little light on the speaker says that it is on */
  join(group) { const m = (this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }))); m.position.copy(LAMP); m.userData.noWall = true; m.name = 'lamp of the speaker'; group.add(m); this.#lamp(); }
  #lamp() { if (this.plays) this.lamp.material.color.setRGB(2.6, 1.25, 0.25); else this.lamp.material.color.setRGB(0.35, 1.5, 0.45); }

  target(p) {
    if (p.host || !this.lamp || this.rest > 0 || this.level.drift.phase !== 'way' || this.level.farewell?.on || Math.hypot(p.pos.x - BOX.x, p.pos.z - BOX.z) > 1.5 || Math.abs(p.pos.y - Y) > 0.9) return null;
    return this.plays ? { pos: KEY, label: 'Switch the birds off', range: 1.6, act: () => { p.yaw = Math.atan2(KEY.x - p.pos.x, KEY.z - p.pos.z); p.swat(); this.game.audio.tick(1); this.#stop(1.6); } } : { pos: KEY, label: 'Put a paw on the little speaker', range: 1.6, weight: -0.4, act: () => this.sit(p) };
  }
  sit(p) { const R = this.game.rig; this.from = p.pos.clone(); this.was = { at: R.focus.clone(), far: R.dist }; this.s = 0; this.open = false; this.on = false; this.game.hud.hush(); this.#fetch(); p.attach(this); this.game.audio.jump(); watchers(this.level, WATCH, BY, () => p.host === this); this.#shot(0); this.#calm(p); }
  /** The quest and the arrow to it are out of the picture as long as she sits here, however she leaves */
  #calm(p) { const G = this.game, set = (o) => { for (const k of ['markers', 'task']) { const e = document.getElementById(k); if (e) { e.style.transition = 'opacity .6s'; e.style.opacity = o; } } }; set('0'); clearInterval(this.calm); this.calm = setInterval(() => { if (p.host === this && G.level === this.level) return; clearInterval(this.calm); set(''); }, 200); }
  /** First the bench, with the stars behind it. Then the view goes round her as slowly as it gets light, and farther away, until the beds on both sides of the path are in the picture as well */
  #shot(t) { const S = this.view, k = smooth(9, 84, t); S.yaw = PI + 0.58 - 1.0 * k; S.pitch = 0.10 + 0.05 * k; S.dist = 2.35 + 1.0 * k; S.fov = 52 + 6 * k; S.look.copy(SEAT); S.look.y = Y + 0.88 + 0.16 * k; S.look.x += 0.30 * k; S.look.z -= 0.62 * k; const f = this.was, u = smooth(0, 1.8, this.s); if (u < 1) { S.look.lerpVectors(f.at, v.copy(S.look), u); S.dist = f.far + (S.dist - f.far) * u; } /* from where the camera is now, or it would jump */ }
  control(dt, p, input, mv) {
    const was = this.s, t = (this.s += dt), u = smooth(0, 0.5, t), A = this.game.audio; if (t < 0.55) { p.pos.lerpVectors(this.from, SEAT, u); p.pos.y += Math.sin(u * PI) * 0.2; p.pose = 'rise'; } else { if (was < 0.55) { p.pos.copy(SEAT); A.land(0.25); } p.pose = t < 1.5 ? 'stand' : t < 22 ? 'sit' : 'loaf'; }
    p.yaw = dampAngle(p.yaw, t < 1.7 ? Math.atan2(BOX.x - SEAT.x, BOX.z - SEAT.z) : PI + 0.25, t < 1.7 ? 12 : 3, dt); if (was < 0.85 && t >= 0.85) p.swat(); if (was < 0.95 && t >= 0.95) { A.tick(1); this.#begin(); }
    // She listens. Now and then her head goes to where one of them must be
    if (this.plays && this.t > 3 && this.t < LASTS - 4) { const n = Math.floor(this.t / 6.3); (p.gaze ||= EYES[0].clone()).lerp(EYES[(n * 3) % EYES.length], 1 - Math.exp(-2.4 * dt)); } else p.gaze = t < 1.7 ? KEY : null; p.model.purr = damp(p.model.purr || 0, t > 30 ? 0.35 : 0, 0.4, dt);
    this.#shot(this.plays ? this.t : this.on ? LASTS : 0); if (mv.mag < 0.2) this.open = true; if (t > 0.7 && (input.hit('jump') || (this.open && mv.mag > 0.4))) { p.yaw = PI; p.vel.set(0, 1.5, -1.9); return false; } return true;
  }
  released(p) { p.gaze = null; p.model.purr = 0; this.rest = 1; }

  // ---- The recording
  async #fetch() { const A = this.game.audio; if (this.song || !A.ctx) return; try { this.song = await A.ctx.decodeAudioData(await (await fetch(SONG)).arrayBuffer()); if (this.plays && !this.src) this.#sound(this.t); } catch (e) { console.warn('no birds', e); } }
  #sound(from) { const A = this.game.audio, c = A.ctx; if (!c || !this.song || from > this.song.duration - 1) return; const s = (this.src = c.createBufferSource()), g = (this.vol = c.createGain()), w = c.createGain(); g.gain.value = 0; w.gain.value = 0.5; s.buffer = this.song; s.connect(g); g.connect(A.master); g.connect(w).connect(A.reverb); s.start(c.currentTime + 0.05, from); this.t0 = c.currentTime + 0.05 - from; }
  #begin() { const m = this.game.audio.score; this.t = 0; this.on = true; this.mine = 1; this.fade = 0; this.#lamp(); this.#sound(0); if (m && !m.still) this.hushed = m.still = true; }
  /** Over, or switched off: the lamps and the air go back to what they were within `secs` */
  #stop(secs) { this.fade = secs; this.gone = 0; }
  #end() { const m = this.game.audio.score; try { this.src?.stop(); } catch { /* it has ended by itself */ } this.src = this.vol = null; this.t = -1; this.fade = 0; DAWN.uDawn.value.set(0, 1, 0, 0); if (this.hushed) { this.hushed = false; if (m) m.still = false; } this.#lamp(); }

  update(dt) {
    this.rest -= dt; const L = this.level, G = this.game, C = L.crew, H = C.hana, p = this.cat; if (G.state !== 'play') return;
    // When it is over Hana has something to say, also to somebody who is still sitting there
    if (this.tells.length && !this.plays && H && H.near < 9 && (C.free || (p.host === this && C.quiet <= 0 && !G.hud.open && !C.list.some((s) => s.word > 0))) && G.noted('met_hana') && (this.wait -= dt) <= 0) { H.gaze = 6; H.met = true; H.said ||= 1; const w = H.say(this.tells.shift()); G.note(this.told); this.wait = 0.8; C.quiet = w + (this.tells.length ? 0.6 : 6); } if (!this.plays) return;
    const c = G.audio.ctx, U = DAWN.uDawn.value, t = (this.t = this.src && c?.state === 'running' ? Math.max(this.t, c.currentTime - this.t0) : this.t + dt), here = where(p.pos.x, p.pos.y + 0.3, p.pos.z) === 'garden' && Math.hypot(p.pos.x, p.pos.z) > P.shaft.out - 0.2;
    if (!this.fade && (!here || L.drift.phase !== 'way')) this.#stop(here ? 5 : 1.4); C.quiet = Math.max(C.quiet, 1.5); if (H && !H.talks) H.gaze = Math.max(H.gaze, 0.4); // nobody talks now, and Hana lets her hands rest
    let k = 1; if (this.fade) { this.gone += dt; k = clamp(1 - this.gone / this.fade); if (k <= 0) return this.#end(); }
    const day = smooth(12, 76, t) * 0.5 + clamp((t - 12) / 64) * 0.5; this.mine = damp(this.mine, p.host === this ? 1 : 0.55, 0.7, dt); /* not as dark for somebody who walks about meanwhile */ U.set(smooth(0.4, 6, t) * k * this.mine, day, smooth(9, 30, t) * (1 - smooth(82, LASTS - 2, t)) * k, t); if (this.vol) this.vol.gain.setTargetAtTime(1.5 * k * k * (0.45 + 0.55 * smooth(13, 2, p.pos.distanceTo(BOX))), c.currentTime, 0.1);
    if (t > LASTS) { this.#end(); this.wait = 1.6; this.told = C.grave ? 'birds_late' : 'birds_told'; if (!G.noted(this.told)) this.tells = [...(C.grave ? SAY.late : SAY.over)]; /* once, and once more in the sad part of the story */ if (!this.done) { this.done = true; G.note('birds_done'); this.earn(2, 'A morning', v.copy(p.pos).setY(p.pos.y + 0.4)); } }
  }
  markers() { return this.done || !this.lamp ? [] : [this.level.lead(BOX, 'The small speaker on the bench under the tall window')]; }
}
