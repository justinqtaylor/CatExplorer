import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { spot } from './stalls.js';

// The lesson. In the old rooms under the honey lies a spellbook with a ball of yarn on the front, and nobody there can tell what it is for. The old woman who knits can: once her three balls are back in the basket and the cat has the book with her, she wants to see it.
// She opens it, there is one page left that can be read, and whoever puts a paw on it has the spell: entities/thread.js. She can walk away at any moment, the book stays hers, and it can be shown again.

const V = THREE.Vector3, PI = Math.PI, tmp = new V(), tm2 = new V();
const WORDS = {
  call: 'Is that a book you have with you, little one? Come, sit down and show me.',
  lines: [
    'Now, that book of yours. Put it down here, where I can see it.',
    'A moon, and in it a ball of yarn. I know this book. My grandmother told me about it.',
    'The clasp is not stuck. You only have to press it and pull at the same time.',
    'An old spinner wrote this. The pages are so brown that only one of them can still be read.',
    ['It is called Firul, the thread. Let a ball of yarn roll, it says, and it will go where you have not been yet.', { Firul: 'the thread' }],
  ],
  ask: 'Put your paw on the page. It is not for me any more. I have been everywhere I want to go.', yes: 'Put a paw on the page', no: 'Not now', later: 'Then another time. The book is yours, it will not run away.',
  after: ['There. Now it is yours. Use it well, and come and tell me what you have seen.'],
};
/** How long the light takes: out of the page, once round her and a little more, and into her */
const RISE = 0.9, ROUND = 3.3, IN = 3.9;

export class Lesson {
  constructor(wool) {
    const L = (this.level = wool.level), G = (this.game = L.game), M = wool.m; this.wool = wool; this.at = spot(M, 2.24, 0, 1.56); this.at.y = L.heightAt(this.at.x, this.at.z) + 0.012; this.yaw = M.yaw + 0.30; this.face = Math.atan2(this.at.x - wool.seat.x, this.at.z - wool.seat.z); this.ahead = wool.yaw; this.k = this.lie = this.glow = 0; this.phase = null;
    this.view = { ...wool.view, yaw: M.yaw + 0.34, pitch: 0.60, dist: 1.6, look: spot(M, 2.08, 0.26, 1.50) }; this.usual = wool.view; const name = () => (wool.known ? wool.me.name : wool.me.whom);
    L.log.add({ id: 'book', title: 'The old spellbook', from: 'Out of the old rooms under the honey', about: 'On the front is a ball of yarn, and the clasp is stuck. Whoever knows about yarn may know about the book.', watch: true, begun: () => G.pockets.has('spellbook') || G.pockets.has('thread'), done: () => G.pockets.has('thread'),
      next: () => (wool.n < 3 ? `Ask ${name()}, who knits. First she needs her yarn back: follow the thread on the ground` : `Show it to ${name()}, who knits`), marks: () => { const y = wool.n < 3 && wool.hot, p = y ? y.pos : wool.head; return [{ x: p.x, z: p.z, label: y ? 'A ball of yarn' : wool.name }]; } });
  }
  /** She has the book, and the old woman has her yarn back */
  get due() { const P = this.game.pockets; return P.has('spellbook') && !P.has('thread') && this.wool.n >= 3; }

  /** The book and the light are made when she comes near for the first time, and shown to the graphics card before they are needed */
  async #make() {
    if (this.asked) return; this.asked = true; const [{ OpenBook }, { makeBall, makeGlow }] = await Promise.all([import('./under/book.js'), import('../../entities/thread.js')]), g = new THREE.Group(), B = new OpenBook(); g.add(B.group); g.position.copy(this.at); g.rotation.y = this.yaw; this.ball = makeBall(0.8); this.halo = makeGlow(0.65); const lights = new THREE.Group(); lights.add(this.ball, this.halo);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); const G = this.game, r = G.renderer, S = this.level.scene, old = r.getRenderTarget(); for (const o of [g, lights]) { if (G.composer) r.setRenderTarget(G.composer.renderTarget1); const ready = r.compileAsync(o, G.camera, S).catch(() => {}); r.setRenderTarget(old); await ready; } this.lights = lights; this.group = g; g.visible = lights.visible = false; S.add(g, lights); this.book = B;
  }

  /** What she says, line by line. The book lies there from the first line on, and opens when she has said how */
  begin(first = [], thanks = false) {
    const W = this.wool, G = this.game; if (thanks) first = [...first, W.me.done[0]]; this.yes = false; this.skip = first.length; this.phase = 'talk'; this.#make(); W.view = this.view; W.yaw = this.face; W.begin([...first, ...WORDS.lines, { ask: WORDS.ask, answers: [{ label: WORDS.yes, then: () => { this.yes = true; } }, { label: WORDS.no, then: () => [WORDS.later] }] }], () => {
      if (thanks) G.note('thx_wool'); W.shown = true; if (this.yes) { this.phase = 'light'; this.t = 0; this.done = {}; } else { this.stop(); W.idle_ = true; }
    });
  }
  /** Shut again, and back into her pocket */
  stop() { this.phase = null; this.game.player.gaze = null; this.wool.view = this.usual; this.wool.yaw = this.ahead; if (this.lights) this.lights.visible = false; }
  #once(t) { if (this.t < t || this.done[t]) return false; return (this.done[t] = true); }

  /** While she sits there with her paw on the page */
  doing(dt, p) {
    if (this.phase !== 'light') return; if (!this.book) { /* it could not be fetched: she gets the spell all the same */ if ((this.t += dt) > 2) this.#card(p); return; } const G = this.game, A = G.audio, t = (this.t += dt); p.pose = 'sit'; p.happy = 2; (p.gaze ||= new V()).copy(t > RISE ? this.ball.position : this.at); if (this.#once(0.05)) { p.swat(); A.rustle(0.08); } if (this.#once(0.35)) [0, 7, 12, 16, 19, 24].forEach((s, i) => A.tone({ f: 196 * 2 ** (s / 12), t: 1.5, g: 0.05, delay: i * 0.17, wet: 1, type: 'triangle' }));
    // Out of the page, round her on a wide and rising circle, and in front of her chest it goes out
    const face = tm2.copy(this.at).setY(this.at.y + 0.05), u = smooth(RISE - 0.35, RISE + 0.45, t), a = Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z) + clamp((t - RISE) / (ROUND - RISE)) ** 1.15 * PI * 2.4, e = smooth(ROUND - 0.1, IN, t), r = 0.46 * (1 - e * 0.55), h = 0.16 + 0.34 * clamp((t - RISE) / (ROUND - RISE)); this.lights.visible = t > RISE - 0.35;
    this.ball.position.lerpVectors(face, tmp.set(p.pos.x + Math.sin(a) * r, p.pos.y + h, p.pos.z + Math.cos(a) * r), u); const s = 0.062 * smooth(RISE - 0.35, RISE + 0.1, t) * (1 - e); this.ball.scale.setScalar(Math.max(s, 1e-4)); this.ball.rotation.x += dt * 5; this.ball.rotation.z += dt * 2; this.halo.position.copy(this.ball.position); this.halo.scale.setScalar(Math.max(s * 4.6, 1e-4));
    if (t > RISE && t < IN && (this.spark = (this.spark || 0) - dt) < 0) { this.spark = 0.045; G.particles.emit({ x: this.ball.position.x, y: this.ball.position.y, z: this.ball.position.z, vx: (Math.random() - 0.5) * 0.12, vy: -0.02 - Math.random() * 0.08, vz: (Math.random() - 0.5) * 0.12, drag: 1.2, life: 0.7 + Math.random() * 0.5, size: 0.018, grow: -0.01, r: 1.5, gr: 0.85, b: 0.22, a: 0.8 }); }
    if (this.#once(IN)) { this.lights.visible = false; G.particles.sparkle(tmp.copy(p.pos).setY(p.pos.y + 0.32), 14, [2.2, 1.4, 0.5], 0.4); this.#card(p); }
  }
  #card(p) { const G = this.game; G.audio.fanfare(); this.phase = 'card'; G.found({ icon: 'thread', title: 'You have learned a spell!', text: 'Press T, and a ball of glowing yarn rolls ahead to something you have not played with yet. Press T again, and it winds itself up.', then: () => this.#give(p) }); }
  #give(p) { const W = this.wool; p.gaze = null; this.game.keep('thread'); this.game.treat(5, 'Firul, the thread', this.at); W.glad = 9; this.phase = 'after'; W.begin(WORDS.after, () => this.stop()); }

  update(dt) {
    const W = this.wool, G = this.game, p = G.player, d = p.pos.distanceTo(W.head); if (d < 16 && this.due) this.#make(); const on = !!this.phase && p.host === W; if (!on && this.phase && this.phase !== 'card') this.stop();
    // She calls once when the cat comes by with it
    if (this.due && !this.called && d < 3.2 && !p.host && G.state === 'play' && !W.play && !(W.talk > 0) && !this.level.busy && !(this.level.hush > 0)) { this.called = true; this.level.hush = 9; W.speak(WORDS.call); }
    if (!this.book) return; const S = W.play, n = this.phase === 'talk' ? (S ? S.i - this.skip : 9) : 9, open = on && (n > 3 || (n === 3 && S.age > 1.3));
    this.lie = damp(this.lie, on && n >= 1 ? 1 : 0, on ? 7 : 9, dt); this.k = damp(this.k, open ? 1 : 0, 3.6, dt); if (open && !this.was) G.audio.rustle(0.14); this.was = open; const show = this.lie > 0.02; this.group.visible = show; if (!show) return;
    this.group.position.lerpVectors(tmp.copy(p.pos).setY(this.at.y + 0.02), this.at, on ? this.lie : 1); this.group.scale.setScalar(smooth(0, 0.6, this.lie)); this.book.open(smooth(0, 1, this.k)); const lit = this.phase === 'light' ? smooth(0.2, 0.8, this.t) * (1 - 0.55 * smooth(RISE, IN, this.t)) : this.phase === 'after' ? 0.45 : 0; this.glow = damp(this.glow, lit, 6, dt); this.book.shine(this.glow * 1.9);
  }
}
