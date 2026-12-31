import * as THREE from 'three';
import { shared } from '../../world/materials.js';
import { makeNoiseTexture } from '../../world/synth.js';
import { Physics } from '../../core/physics.js';
import { Progress } from '../../core/progress.js';
import { clamp, smooth } from '../../core/util.js';
import { dream } from './look.js';
import { FIRST, PULL, THOUGHTS } from './words.js';
import { LIGHT, U, Void } from './void.js';
import { Float, HIGH } from './float.js';
import { Thoughts } from './thoughts.js';
import { Glimpses } from './glimpses.js';
import { Small } from './small.js';
import { Pull, ReverieMusic } from './music.js';
import { ahead } from './ahead.js';

const V = THREE.Vector3, v = new V(), WAYS = ['farm', 'alps', 'beach', 'market'], DARK = '#04060c', SURE = 3;
/** The last step from light to picture: everything up to a bright gray stays as it is, and what is brighter comes softly up to white */
const FILM = 'vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; return mix(color, .75 + .25*(1. - exp(-(color - .75)*4.)), step(.75, color)); }';

/** Between the market and the ship: she floats in the white, all by herself, and thinks. Nothing to do and nothing to win. It belongs to the ship (`part`), and it goes on to the ship when it is over. See words.js for what she thinks */
export class ReverieLevel {
  constructor(game) {
    this.game = game; this.name = 'Somewhere in between'; this.tagline = ''; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0xf4f5f7); this.time = 0; this.shared = shared; this.goal = 1e9; this.score = ReverieMusic; this.found = {}; this.beacon = null; this.spawn = { x: 0, z: 0, yaw: 0 }; this.dust = [0.9, 0.9, 0.9]; this.activities = []; this.toys = []; this.solids = []; this.every = []; this.walled = { x0: -4, z0: -4, w: 8, d: 8 }; this.photo = dream.photo = !!game.photo;
    this.text = { lead: 'You are a cat between two places.', portal: '', time: 'Time', stay: 'Stay', far: '' }; this.portal = { isOpen: false, amount: 0, center: new V(0, 2, -10), update() {}, open() {} }; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.n = -1; this.t = 0; this.pull = 0; this.sure = 0;
    // Nothing of what happens here may touch the ship's points and notes, which this place shares; and nothing that belongs to playing is wanted here
    this.all = import.meta.env.DEV && new URLSearchParams(location.search).has('all'); /* with everything there is, for looking at it */ game.progress.forget = game.remember = () => {}; game.hud.hint = game.hud.journal = () => {}; game.spell = game.buddies.load = async () => {}; game.audio.trill = () => {};
  }
  get cat() { return this.game.player; }
  get pages() { return []; }
  set pages(v) { /* no list of quests */ }
  /** Has she been here before? Then she may go at once */
  get seen() { return this.game.said.count('reverie') > 0; }
  /** The places she has really been to. The portal she has just come through is the one of the last level, so that one always counts */
  #been() { const G = this.game; return WAYS.filter((id) => { if (this.all || id === 'market') return true; if (!G.reached.has(id)) return false; const p = new Progress(id); return p.points > 0 || p.notes.size > 0 || Object.keys(p.got).length > 0; }); }
  async build(step) {
    const { game, scene } = this, r = game.renderer; THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, FILM); r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1; await step(0.2);
    shared.uNoise.value = makeNoiseTexture(r); shared.uSun.value.copy(LIGHT); this.sunDir = LIGHT; this.heightAt = this.height = () => 0; this.surfaceAt = () => 0; this.physics = new Physics(this.heightAt); this.terrain = { group: new THREE.Group(), normalAt: (x, z, out = new V()) => out.set(0, 1, 0), coverAt: () => 1, heightAt: this.heightAt };
    this.float = new Float(this); this.void = new Void(this); this.void.aim(v.set(0.3, 0.12, -1)); scene.environment = this.void.env(r); scene.environmentIntensity = 0.85; const S = (this.sun = new THREE.DirectionalLight(0xfff4e4, 2.4)), c = S.shadow.camera; S.castShadow = true; S.shadow.mapSize.setScalar(1024); S.shadow.bias = -0.0006; S.shadow.normalBias = 0.012; c.left = c.bottom = -1; c.right = c.top = 1; c.near = 1; c.far = 7; scene.add(S, S.target); this.deep = new THREE.PointLight(0x79b4ff, 0, 0, 0); scene.add(this.deep); await step(0.5);
    this.thoughts = new Thoughts(game); this.glimpses = new Glimpses(this); this.small = new Small(this); this.wind = new Pull(game.audio); this.been = this.#been().filter((id) => this.glimpses.has(id)); const last = this.been.at(-1); this.sees = { past: this.been.filter((id) => id !== last && id !== 'beach'), beach: this.been.filter((id) => id === 'beach'), last: last && last !== 'beach' ? [last] : [] }; await step(0.7);
    const first = Promise.all(this.been.map((id) => this.glimpses.load(id))); first.then(() => setTimeout(() => ahead(this.photo), 2500)); const things = this.small.fill(this.been); await Promise.race([Promise.all([first, things]), new Promise((f) => setTimeout(f, 6000))]); /* a slow line does not keep her waiting: what comes later is seen later */ document.body.classList.add('reverie'); await step(0.9);
  }
  arrive(p, other, model) { model?.group.removeFromParent(); this.game.fulfillment = 0; }
  setQuality(q) { this.void.quality(q); this.glimpses.quality(); }
  footing() { return 'hard'; }
  hold() { return false; }
  openPortal() {}
  bestTarget() { return null; }
  /** Something near her that she may look at */
  near(c) { const k = this.small.near(c, 2.2); return k ? k.pos : this.glimpses.look(v); }
  /** A place has just come out of the white */
  arrives() { this.game.audio.score?.touch?.(); }

  #think(i) { const T = THOUGHTS[(this.n = i)]; this.t = 0; this.thoughts.show(T); this.game.audio.score?.mood?.(i + 1); this.void.wantTense = T.tense || 0; this.void.wantWarm = T.sees === 'beach' ? 1 : 0; if (T.tense && !this.aimed) { /* it pulls to where she is looking just now, a little to one side */ this.aimed = true; this.float.look(v); v.y = clamp(v.y, -0.2, 0.25); this.void.aim(v.applyAxisAngle(new V(0, 1, 0), 0.5)); } const s = this.sees[T.sees] || []; s.forEach((id, k) => this.glimpses.come(id, s.length > 1 ? { wait: 0.6 + k * 5.6, stay: 4.6, pace: 0.55 } : { wait: 0.6, stay: T.secs - 3.6 })); }
  /** The next thought, or away */
  #on(quick) { if (this.pull) return; this.glimpses.leave(quick); if (this.n + 1 < THOUGHTS.length) this.#think(this.n + 1); else this.#go(); }
  /** Now it is stronger than she is */
  #go() { this.pull = 1e-4; this.t = 0; this.glimpses.leave(true); this.void.wantTense = 1; }
  /** Mouse button, or E: a paw goes out. What is near is touched; else the thought goes on */
  click(p) { const G = this.game, F = this.float; if (this.gone) return; p.model.startSwat(); G.audio.hiss({ f0: 700, f1: 1500, t: 0.22, g: 0.03, q: 0.9, wet: 1 }); v.set(0, 0.05, 0.45).applyQuaternion(F.Q).add(F.c); this.void.puff(v, 0.55); const k = this.pull ? null : this.small.near(F.c); if (k) { this.small.bat(k, F.c); F.at = k.pos; F.atT = 1.8; return; } if (this.pull || this.n < 0) return; if (this.thoughts.coming > 0.15) this.thoughts.all(); else this.#on(true); }
  /** Space: all of it is over at once. Whoever is here for the first time is asked once more, because it is easily pressed by mistake */
  skip() { if (this.gone) return; if (this.seen || this.sure > 0) this.#leave(500); else { this.sure = SURE; this.float.exit = ['Space', 'Once more to skip']; } }
  #leave(ms) { const G = this.game; this.gone = true; G.said.add('reverie'); this.thoughts.clear(); G.hud.fade(true, DARK); G.audio.score?.end?.(); this.wind.end(ms / 2500); setTimeout(() => G.go('ship', false, 'deep'), ms + 350); }
  /** What she thinks, one thing after another, and at last the way out */
  #story(dt) {
    if (this.gone) return; this.t += dt; if (this.sure > 0 && (this.sure -= dt) <= 0) this.float.exit = ['Space', 'Skip']; if (!this.pull) { if (this.t > (this.n < 0 ? FIRST : THOUGHTS[this.n].secs)) this.#on(); return; }
    this.pull = clamp(this.t / PULL, 1e-4, 1); if (this.t > 1.6) this.thoughts.clear(); this.float.fall = smooth(0.12, 1, this.pull); U.uOpen.value = 0.9 * smooth(0.05, 1, this.pull) ** 1.35; if (this.pull > 0.5) document.body.classList.add('deep'); if (this.pull >= 0.95) this.#leave(450);
  }
  update(dt) {
    this.time += dt; shared.uTime.value = this.time; const G = this.game, p = this.cat, R = G.rig, F = this.float; shared.uCat.value.copy(p.pos); for (const s of G.composer?.passes || []) if (s === G.bloom || s.uniforms?.uV) s.enabled = false; /* no shine and no dark corners: the white is white up to the edge */
    if (R && !R.outside) { R.outside = true; R.snap = () => { F.fresh = true; }; R.update = (d) => F.camera(G.camera, d); } if (!this.void) return false; if (G.state === 'play') { if (!p.host) p.attach(F); if (!this.begun) { this.begun = true; this.#begin(); } this.#story(dt); this.thoughts.update(dt); } if (p.host === F) F.settle(p); else { /* on the title page */ F.Q.setFromAxisAngle(v.set(0.2, 1, 0.1).normalize(), this.time * 0.2); }
    this.void.update(dt); this.glimpses.update(dt); this.small.update(dt); if (G.state === 'play') this.wind.update(this.void.tense, U.uOpen.value); this.#light(); return false;
  }
  #begin() { this.glimpses.ready(); this.small.ready(); document.getElementById('keys').innerHTML = [['W A S D', 'Paddle'], ['Mouse', 'Look around'], ['Click', 'Go on']].map(([k, t]) => `<div><kbd>${k}</kbd>${t}</div>`).join(''); const go = () => this.game.audio.ctx?.resume(); /* no browser plays a sound before the first click or key on a page */ addEventListener('pointerdown', go, { once: true }); addEventListener('keydown', go, { once: true }); }
  /** The white shines on her from everywhere, most of it from one side. When it goes dark, only the way out is left */
  #light() { const S = this.sun, c = this.float.c, o = U.uOpen.value, k = 1 - smooth(0.25, 0.85, o), t = this.void.tense; S.target.position.copy(c); S.position.copy(c).addScaledVector(LIGHT, 4); S.target.updateMatrixWorld(); S.intensity = 2.4 * k * (1 - 0.45 * t); this.scene.environmentIntensity = 0.85 * (0.04 + 0.96 * k) * (1 - 0.35 * t); this.deep.position.copy(c).addScaledVector(U.uTo.value, 3).y += 0.8; this.deep.intensity = 2.2 * smooth(0.05, 0.5, o) * (1 - smooth(0.8, 0.9, o)); }
  ambience() { return { sea: 0.32 * (this.glimpses?.amount('beach') || 0), stream: 0, height: 0, wind: 0, birds: 0, indoor: 0, clock: 0, fire: 0 }; }
  titleCamera(cam, t) { const a = 0.6 + t * 0.03; cam.position.set(Math.sin(a) * 3, HIGH + 0.3, Math.cos(a) * 3); cam.lookAt(0, HIGH, 0); cam.fov = 50; cam.near = 0.05; cam.far = 80; cam.updateProjectionMatrix(); }
}
