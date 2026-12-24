import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Hud, CONTROLS } from './hud.js';
import { Particles } from './particles.js';
import { Player, CameraRig } from '../entities/player.js';
import { LEVELS, UPCOMING } from '../levels/index.js';
import { setAnisotropy } from '../world/textures.js';
import { smooth } from './util.js';

/** Stands in for the controls while a dialogue is open. */
const STILL = { move: { x: 0, y: 0 }, is: () => false, hit: () => false };
const SAVE = 'catexplorer.settings', screen = document.getElementById('screen');
const Grade = {
  uniforms: { tDiffuse: { value: null }, uV: { value: 0.3 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float uV; varying vec2 vU; void main(){ vec4 c=texture2D(tDiffuse,vU); float l=dot(c.rgb,vec3(.2126,.7152,.0722)); c.rgb=mix(vec3(l),c.rgb,1.12); c.rgb*=mix(vec3(.97,.99,1.06),vec3(1.04,1.,.95),smoothstep(.0,.6,l)); vec2 q=vU-.5; c.rgb*=1.-dot(q,q)*uV*1.6; gl_FragColor=c; }',
};

export class Game {
  constructor(canvas) {
    this.settings = { quality: 'high', auto: true, volume: 0.7, music: true, sens: 1, invert: false, ...JSON.parse(localStorage.getItem(SAVE) || '{}') };
    this.canvas = canvas; this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.82; setAnisotropy(r.capabilities.getMaxAnisotropy());
    this.camera = new THREE.PerspectiveCamera(54, 1, 0.08, 3600); this.rig = new CameraRig(this.camera); this.input = new Input(canvas); this.audio = new Audio(); this.audio.volume = this.settings.volume; this.audio.music = this.settings.music;
    this.hud = new Hud(this); this.state = 'loading'; this.fulfillment = 0; this.levelIndex = 0; this.collar = false; this.titleT = 0; this.clock = new THREE.Clock(); this.fps = []; this.scene = null;
    addEventListener('resize', () => this.resize()); this.input.onLockLost = () => { if (this.state === 'play') this.pause(); };
    addEventListener('keydown', (e) => { if (this.state === 'dialog' && (e.code === 'Enter' || e.code === 'Escape')) this.closeFound(); else if (e.code === 'Escape' && this.state === 'play' && !this.input.locked) this.pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); });
  }
  save() { localStorage.setItem(SAVE, JSON.stringify(this.settings)); }

  async load(index, entry = LEVELS[index]) {
    this.state = 'loading'; this.levelIndex = index; this.fulfillment = 0; this.hud.set(0); this.hud.show(false); screen.className = 'title';
    screen.innerHTML = '<div><h1>CatExplorer</h1><div class="loading" style="margin-top:28px"><p></p><div class="bar"><i></i></div></div></div>'; const text = screen.querySelector('.loading p'), bar = screen.querySelector('.bar i');
    const step = async (k, msg) => { text.textContent = msg; bar.style.width = k * 100 + '%'; await new Promise((ok) => setTimeout(ok, 30)); };
    this.level = await entry.create(this); this.level.id = entry.id; this.hud.frame(this.level.frame || 'knot'); this.scene = this.level.scene; this.level.activities.forEach((a) => { a.got = 0; }); this.particles = new Particles(this.scene);
    this.player = new Player(this, { shells: { high: 14, medium: 9, low: 0 }[this.settings.quality] }); await this.level.build(step); if (this.collar) this.player.model.wearCollar(this.level.env); this.scene.add(this.player.model.group); this.player.spawn(this.level.spawn);
    this.composer = null; this.applyQuality(); this.level.titleCamera(this.camera, 0); this.level.update(0.016); this.player.model.update(0.016, { pose: 'stand', speed: 0, grounded: true }); await step(0.93, 'Stretching'); await this.#warmUp(); this.#render(); this.clock.getDelta();
  }

  /** Compile every shader up front, side by side where the driver can. They must be built for the buffer the game draws into, not for the page, or they would all be built twice. */
  async #warmUp() { const r = this.renderer; r.setRenderTarget(this.composer.renderTarget1); const ready = r.compileAsync(this.scene, this.camera); r.setRenderTarget(null); await Promise.race([ready, new Promise((ok) => setTimeout(ok, 20000))]); }

  #compose() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: this.settings.quality === 'low' ? 0 : 4 });
    this.composer?.dispose(); this.composer = new EffectComposer(this.renderer, rt); this.composer.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.22, 0.65, 0.92); this.composer.addPass(this.bloom); this.composer.addPass(new ShaderPass(Grade)); this.composer.addPass(new OutputPass()); this.resize();
  }
  applyQuality() { const q = this.settings.quality; this.renderer.setPixelRatio(Math.min(devicePixelRatio, { high: 1.75, medium: 1.25, low: 1 }[q]) * (q === 'low' ? 0.85 : 1)); this.level.setQuality(q); this.#compose(); }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); } if (this.particles) this.particles.points.material.uniforms.uH.value = h * this.renderer.getPixelRatio() * 0.95; }
  // On Low the shadows are redrawn every other frame
  #render() { const s = this.renderer.shadowMap; s.autoUpdate = this.settings.quality !== 'low'; if (!s.autoUpdate) s.needsUpdate = (this.odd = !this.odd); this.composer.render(); }

  title() {
    this.state = 'title'; screen.className = 'title'; screen.innerHTML = '<div><h1>CatExplorer</h1><p class="lead"></p><button id="go">Start exploring</button></div>'; screen.querySelector('.lead').textContent = this.level.text.lead; const b = document.getElementById('go'); b.onclick = () => this.begin(); b.focus({ preventScroll: true });
  }
  begin() { this.audio.start(this.level.score); this.hud.fade(true, '#1b2917'); setTimeout(() => { screen.innerHTML = ''; screen.className = ''; this.player.spawn(this.level.spawn); this.rig.snap(this.player); this.playT = 0; this.hud.show(true); this.hud.fade(false, '#1b2917'); this.resume(); this.hud.banner('Level ' + (this.levelIndex + 1), this.level.name, this.level.tagline, 4.5); this.audio.trill(); }, 700); this.input.lock(); }
  resume() { screen.innerHTML = ''; screen.className = ''; this.input.enabled = true; this.input.held.clear(); this.input.endFrame(); this.state = 'play'; this.audio.ctx?.resume(); this.input.lock(); }
  pause() {
    this.state = 'pause'; this.input.enabled = false; this.input.unlock(); this.audio.ctx?.suspend(); this.hud.journal(false); const s = this.settings; screen.className = 'dim';
    screen.innerHTML = `<div class="card"><h2>Paused</h2><button id="res">Keep playing</button><button id="again" class="quiet">Restart level</button><h3>Settings</h3><div class="set"><label for="q">Graphics</label><select id="q">${['high', 'medium', 'low'].map((k) => `<option value="${k}" ${k === s.quality ? 'selected' : ''}>${k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select><label for="vol">Volume</label><input id="vol" type="range" min="0" max="1" step=".05" value="${s.volume}"><label for="sen">Mouse sensitivity</label><input id="sen" type="range" min=".3" max="2.5" step=".1" value="${s.sens}"><label for="mus">Music</label><input id="mus" type="checkbox" ${s.music ? 'checked' : ''}><label for="inv">Invert vertical look</label><input id="inv" type="checkbox" ${s.invert ? 'checked' : ''}></div><h3>Controls</h3><dl class="controls">${CONTROLS.map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl></div>`;
    const $ = (i) => document.getElementById(i), on = (i, e, f) => $(i).addEventListener(e, f); on('res', 'click', () => this.resume()); on('again', 'click', () => location.reload());
    on('q', 'change', (e) => { s.quality = e.target.value; s.auto = false; this.applyQuality(); this.save(); }); on('vol', 'input', (e) => { s.volume = +e.target.value; this.audio.setVolume(s.volume); this.save(); }); on('sen', 'input', (e) => { s.sens = +e.target.value; this.save(); }); on('mus', 'change', (e) => { s.music = e.target.checked; this.audio.setMusic(s.music); this.save(); }); on('inv', 'change', (e) => { s.invert = e.target.checked; this.save(); }); $('res').focus({ preventScroll: true });
  }

  /** Called by toys. Returns the points actually earned. */
  fulfill(id, points, label, pos) {
    const a = this.level.activities.find((k) => k.id === id), got = Math.min(points, a.cap - a.got); if (got <= 0) { if (!a.told) { a.told = true; this.hud.hint(`You have had your fill of this. Press Q to sense something new.`, 4); } else this.hud.pop(0, label, pos); return 0; }
    a.got += got; this.hud.pop(got, label, pos); if (this.fulfillment >= 100) return got;
    this.fulfillment = Math.min(100, this.fulfillment + got); this.hud.set(this.fulfillment); this.hud.pulse(); this.audio.gain(Math.floor(this.fulfillment / 10)); if (this.fulfillment >= 100) this.#portal(); return got;
  }
  #portal() { this.pending = 1.4; }
  #openPortal() { this.level.openPortal(); this.audio.portal(); this.player.happy = 6; this.cut = { t: 0, from: this.camera.position.clone(), look: this.rig.focus.clone() }; this.state = 'cutscene'; this.input.enabled = false; this.hud.journal(false); this.hud.prompt(null); this.hud.banner('Fulfilled', 'A portal has opened', this.level.text.portal, 6.5); }
  /** Something important was found: hold still and say so, until the player moves on. */
  found(card) { if (this.state !== 'play') { card.then?.(); return; } this.state = 'dialog'; this.card = card; this.cardT = 0; this.hud.prompt(null); this.hud.journal(false); this.hud.found(card); this.player.happy = 5; }
  closeFound() { if (this.state !== 'dialog' || this.cardT < 0.7) return; this.state = 'play'; this.hud.found(null); this.input.held.clear(); this.input.endFrame(); this.audio.trill(); this.card.then?.(); this.card = null; }
  splash(pos) { this.audio.splash(); this.particles.splash({ x: pos.x, y: 0.1, z: pos.z }, 60); this.level.water.ripple(pos.x, pos.z, 2); this.hud.hint('Cats do not do water.', 2.5); setTimeout(() => this.audio.meow(), 350); }

  complete() {
    if (this.state === 'complete') return; this.state = 'complete'; this.input.enabled = false; this.audio.portal(); this.hud.fade(true, '#dfffe9'); const t = Math.round(this.playT), tried = this.level.activities.filter((a) => a.got > 0).length, next = LEVELS[this.levelIndex + 1];
    setTimeout(() => { this.input.unlock(); this.hud.show(false); this.hud.fade(false, '#dfffe9'); screen.className = 'dim'; screen.innerHTML = `<div class="card"><h2>One fulfilled cat</h2><dl class="stats"><dt>${this.level.text.time}</dt><dd>${Math.floor(t / 60)} min ${t % 60} s</dd><dt>Kinds of play enjoyed</dt><dd>${tried} of ${this.level.activities.length}</dd></dl>${next ? `<h3>Next: ${next.name}</h3>` : `<h3>The portal hums, but the other side is still being built</h3><p style="margin:4px 0 0">Ideas for what comes next:</p><ul style="margin:6px 0 20px;padding-left:20px">${UPCOMING.filter((u) => u.id !== this.level.id).map((u) => `<li><b>${u.name}.</b> ${u.blurb}</li>`).join('')}</ul>`}${next ? '<button id="nx">Step through</button>' : ''}<button id="stay" class="${next ? 'quiet' : ''}">${this.level.text.stay}</button><button id="re" class="quiet">Play again</button></div>`;
      const $ = (i) => document.getElementById(i); if (next) $('nx').onclick = async () => { await this.load(this.levelIndex + 1); this.begin(); }; $('re').onclick = () => location.reload(); $('stay').onclick = () => { this.player.pos.z += 3; this.player.yaw = 0; this.player.sync(0); this.rig.snap(this.player); this.hud.show(true); this.resume(); }; }, 1100);
  }

  start() { this.renderer.setAnimationLoop(() => this.frame(Math.min(this.clock.getDelta(), 0.05))); }

  /** One tick of the whole game. Split out so tests can step time directly. */
  frame(dt, draw = true) {
    if (this.state === 'loading') return; const { input, player, level } = this; input.poll(dt); if (input.pressed.has('pause') && this.state === 'play') { this.pause(); }
    if (this.state === 'pause') { input.endFrame(); if (draw) this.#render(); return; }
    let entered = false;
    if (this.state === 'title') { this.titleT += dt; level.titleCamera(this.camera, this.titleT); player.model.update(dt, { pose: 'sit', speed: 0, grounded: true }); entered = level.update(dt); }
    else {
      const target = this.state === 'play' ? level.bestTarget(player) : null;
      if (this.state === 'play') {
        this.playT += dt; if (this.playT > 16) this.hud.hideKeys(); if (input.hit('act') && !player.host) { if (!target) { player.stalking || player.speed > 5 ? player.lunge(null) : player.swat(); } else if (target.pounce) player.lunge(target.pos); else target.act(); }
        if (input.hit('meow')) { this.audio.meow(); } if (input.hit('sense')) { this.hud.sense(); this.audio.trill(); } if (input.hit('journal')) this.jOpen = true; this.hud.journal(input.is('journal'));
        this.hud.prompt(target?.label); const L = player.model.lookT, at = target?.pos || player.gaze; if (at) { const dx = at.x - player.pos.x, dz = at.z - player.pos.z, a = Math.atan2(dx, dz) - player.yaw; L.yaw = Math.atan2(Math.sin(a), Math.cos(a)); L.pitch = -Math.atan2(at.y - player.pos.y - 0.5, Math.hypot(dx, dz)); if (Math.abs(L.yaw) > 2) L.yaw = 0; } else L.yaw = L.pitch = 0;
        if (this.pending > 0 && (this.pending -= dt) <= 0) this.#openPortal();
      }
      if (this.state === 'complete') player.model.update(dt, { pose: 'stand', speed: 0, grounded: true }); else player.update(dt, this.state === 'dialog' ? STILL : input, this.rig.yaw);
      if (this.state === 'dialog') { this.cardT += dt; if (['act', 'jump'].some((a) => input.pressed.has(a))) this.closeFound(); }
      entered = level.update(dt);
      if (this.state === 'cutscene') { this.cut.t += dt; const t = this.cut.t, c = level.portal.center, k = smooth(0, 1.6, t) * (1 - smooth(5.2, 6.6, t)), a = 0.5 + t * 0.05, e = new THREE.Vector3(c.x + Math.sin(a) * 11, c.y + 2.6, c.z + Math.cos(a) * 11); this.camera.position.lerpVectors(this.cut.from, e, k); this.camera.position.y += Math.sin(k * Math.PI) * 14; this.camera.lookAt(new THREE.Vector3().lerpVectors(this.cut.look, c, smooth(0, 0.8, k))); if (t > 6.6) { this.state = 'play'; this.input.enabled = true; this.input.held.clear(); } }
      else this.rig.update(dt, input, player, level.physics, this.settings);
      if (entered && this.state === 'play') this.complete(); this.hud.update(dt);
    }
    this.particles.update(dt); this.audio.update(dt, { ...level.ambience(player), purr: player.model.purr || (player.happy > 0 ? 0.35 : 0), joy: this.fulfillment / 100 }); input.endFrame(); if (draw) this.#render(); if (this.state === 'play') this.#watch(dt);
  }
  /** Step graphics down if this computer cannot keep up, unless the player chose a setting. */
  #watch(dt) { if (!this.settings.auto || this.playT < 3) return; this.fps.push(dt); if (this.fps.length < 150) return; const avg = this.fps.reduce((a, b) => a + b) / this.fps.length; this.fps.length = 0; if (avg > 1 / 36 && this.settings.quality !== 'low') { this.settings.quality = this.settings.quality === 'high' ? 'medium' : 'low'; this.applyQuality(); this.save(); } }
}
