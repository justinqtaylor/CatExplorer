import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { dedicate } from './dedication.js';
import { Hud, CONTROLS } from './hud.js';
import { Pockets, REMEMBERED, Tally } from './pockets.js';
import { Progress } from './progress.js';
import { AWARDS, AWARD_COUNT } from './awards.js';
import { chip, fast } from './fast.js';
import { wallsOf } from './walls.js';
import { Particles } from './particles.js';
import { shared } from '../world/materials.js';
import { Player, CameraRig } from '../entities/player.js';
import { CatModel } from '../entities/catModel.js';
import { wearHat } from '../entities/hat.js';
import { ANY, CATS, Chooser } from './chooser.js';
import { BUDDIES, Buddies } from './buddies.js';
import { ALL, LEVELS, UPCOMING } from '../levels/index.js';
import { setAnisotropy } from '../world/textures.js';
import { smooth } from './util.js';

/** Stands in for the controls while a dialogue is open. */
const STILL = { move: { x: 0, y: 0 }, is: () => false, hit: () => false };
/** Typed under the list of levels, this opens all of them. */
const CODE = 'CAP';
const SAVE = 'catexplorer.settings', GO = 'catexplorer.go', screen = document.getElementById('screen');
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
    this.hud = new Hud(this); this.buddies = new Buddies(this); this.state = 'loading'; this.fulfillment = 0; this.levelIndex = 0; this.pockets = new Pockets(); this.past = new Pockets('catexplorer_past', REMEMBERED); this.said = new Tally('catexplorer_said'); this.reached = new Pockets('catexplorer_levels', Object.fromEntries(LEVELS.map((l) => [l.id, l]))); this.reached.add(LEVELS[0].id); this.awards = new Pockets('catexplorer_awards', AWARDS); for (const k in AWARDS) if (this.pockets.has(AWARDS[k].keep)) this.awards.add(k); this.hud.pockets(this.pockets.list); this.titleT = 0; this.clock = new THREE.Clock(); this.fps = []; this.scene = null;
    addEventListener('resize', () => this.resize()); this.input.onLockLost = () => { if (this.state === 'play') this.pause(); };
    // Cmd+W or Ctrl+W closes the page, and W is the key to walk with, so once a level has begun the browser asks first, on the pause screen too. The words in that question are the browser's own
    addEventListener('beforeunload', (e) => { if (this.leaving || ['loading', 'title', 'choose'].includes(this.state)) return; e.preventDefault(); e.returnValue = 'Your cat is still playing'; if (this.state === 'play') this.pause(); });
    addEventListener('pagehide', () => this.remember());
    addEventListener('keydown', (e) => { if (this.state === 'dialog' && (e.code === 'Enter' || e.code === 'Escape')) this.closeFound(); else if (e.code === 'Escape' && this.state === 'play' && !this.input.locked) this.pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); });
  }
  save() { localStorage.setItem(SAVE, JSON.stringify(this.settings)); }
  get collar() { return this.pockets.has('collar'); }
  /** Something for the cat to keep, for good or until it is used. See pockets.js. */
  keep(id) { if (BUDDIES[id]) this.buddies.choose(id, true); if (this.pockets.add(id)) this.hud.pockets(this.pockets.list, id); for (const k in AWARDS) if (AWARDS[k].keep === id) this.award(k); }
  /** An achievement, once and for good. See awards.js. */
  award(id) { if (this.awards.add(id)) this.hud.award(id); }
  /** Something to remember about this level for next time, and whether it has been remembered. */
  note(k) { this.progress.notes.add(k); this.remember(); }
  noted(k) { return this.progress.notes.has(k); }
  /** Is this thing in the list still hidden behind a door or in a cave that nobody has found? */
  hides(a) { return !!a.behind && !this.level.found[a.behind] && !this.noted(a.behind); }
  /** Writes down how far the cat has got in this level. */
  remember() { if (this.leaving || !this.level?.activities || this.state === 'loading') return; for (const k in this.level.found) if (this.level.found[k]) this.progress.notes.add(k); this.progress.save(this.fulfillment, this.level.activities); }
  lose(id) { this.pockets.remove(id); this.hud.pockets(this.pockets.list); }

  /** The level to open with: the one played last. An address like /?level=alps opens another, if it has been reached. The development server opens any (see "Play Level 2 (testing).bat"). */
  first() {
    const at = (id, any) => ALL.findIndex((l) => l.id === id && (any || this.reached.has(id))), asked = at(new URLSearchParams(location.search).get('level'), import.meta.env.DEV); try { this.chosen = !!sessionStorage.getItem(GO); sessionStorage.removeItem(GO); } catch { /* she will be asked for her cat again */ }
    return asked >= 0 ? asked : Math.max(0, at(this.settings.level));
  }
  /** Leaves for a level, or starts this one again. The page is loaded afresh, which is the only sure way to give all the memory of a level back. `fresh` forgets how far this level had got. */
  go(id, fresh) { this.remember(); if (fresh) this.progress.forget(); this.leaving = true; this.settings.level = id; this.save(); if (this.chosen) try { sessionStorage.setItem(GO, '1'); } catch { /* the same */ } this.input.unlock(); history.replaceState(null, '', location.pathname); location.reload(); }

  async load(index) {
    const entry = ALL[index];
    this.state = 'loading'; this.levelIndex = index; this.fulfillment = 0; this.hud.set(0); this.hud.show(false); screen.className = 'title';
    screen.innerHTML = '<div><h1>CatExplorer</h1><div class="loading" style="margin-top:28px"><p>Preparing the journey…</p><div class="bar"><i></i></div></div></div>'; const bar = screen.querySelector('.bar i');
    const step = async (k) => { bar.style.width = k * 100 + '%'; await new Promise((ok) => setTimeout(ok, 30)); };
    if (entry.photo && (this.settings.photo ?? (this.settings.quality === 'high' && fast(chip(this.renderer))))) { try { const P = await (entry.scans ? entry.scans() : import('../photo/index.js')); if (P.able(this.renderer)) { await P.enter(this); this.photo = P; } } catch (e) { console.warn('Photo graphics could not be loaded', e); } }
    shared.low = this.settings.quality === 'low'; this.progress = new Progress(entry.id); this.level = await entry.create(this); this.dedication = this.chosen ? null : await entry.dedication?.(); this.level.id = entry.id; this.hud.frame(this.level.frame || 'knot'); this.goal = this.level.goal || 100; this.level.activities.forEach((a) => { a.got = Math.min(a.cap, this.progress.got[a.id] || 0); }); this.fulfillment = Math.min(this.goal, this.progress.points); this.hud.set(this.fulfillment, this.goal); this.scene = this.level.scene; this.particles = new Particles(this.scene);
    const shells = { high: 14, medium: 9, low: 0 }[this.settings.quality]; this.cats = Object.fromEntries(Object.keys(CATS).map((look) => [look, new CatModel({ shells, look })])); this.player = new Player(this, this.cats[this.who], ANY); this.pup = null; await this.level.build(step); await this.buddies.load(); this.#be(this.who); this.player.spawn(this.level.spawn);
    this.composer = null; this.applyQuality(); this.level.titleCamera(this.camera, 0); this.level.update(0.016); this.player.model.update(0.016, { pose: 'stand', speed: 0, grounded: true }); await step(0.93); this.rig.walls = wallsOf(this.level); await this.#warmUp(); this.#render(); this.clock.getDelta();
  }

  /** Which cat was played last, or is being played. */
  get who() { return CATS[this.settings.cat] ? this.settings.cat : 'cali'; }
  /** Puts the player in one cat, dressed in whatever has been found so far. The other one goes to sleep somewhere in the level. */
  #be(k) {
    this.settings.cat = k; const p = this.player; for (const [n, m] of Object.entries(this.cats)) { m.group.scale.setScalar(1); if (n === k) p.model = m; else { this.other = n; for (const q of ['collar', 'scarf', 'hat']) { m[q]?.removeFromParent(); m[q] = null; } m.carry(null); } }
    p.gifts = this.chosen ? CATS[k] : ANY; this.bonus = (this.chosen && this.bonus) || 0; if (p.model.fur) p.model.fur.visible = true; p.model.group.rotation.order = 'YXZ'; if (this.collar) p.model.wearCollar(this.level.env); if (this.pockets.has('scarf')) p.model.wearScarf(this.level.env); if (this.pockets.has('hat')) wearHat(p.model, this.level.env); this.scene.add(p.model.group); this.level.arrive?.(p, this.other, this.cats[this.other]); this.hud.face(k);
  }
  /** Changes places with the other cat in the middle of anything, from the pause screen. */
  swap(k) {
    if (k === this.who || !CATS[k] || !this.chosen) return false; const p = this.player, a = p.model, turn = a.group.rotation.clone(), keep = ['cold', 'dusted', 'purr'].map((q) => [q, a[q]]); this.#be(k); const b = p.model; b.group.rotation.copy(turn); b.group.visible = true; for (const [q, v] of keep) { b[q] = v; a[q] = 0; }
    b.lookT.yaw = b.lookT.pitch = a.lookT.yaw = a.lookT.pitch = 0; for (let i = 0; i < 40; i++) p.sync(1 / 40); this.save(); return true;
  }
  #choose() { this.state = 'choose'; this.chooser = new Chooser(this, screen, (k) => { this.save(); setTimeout(() => { this.chosen = true; this.#be(k); this.save(); this.begin(); }, 650); }); }

  /** Compile every shader up front, side by side where the driver can. They must be built for the buffer the game draws into, not for the page, or they would all be built twice. */
  async #warmUp() { const r = this.renderer; r.setRenderTarget(this.composer.renderTarget1); const ready = r.compileAsync(this.scene, this.camera); r.setRenderTarget(null); await Promise.race([ready, new Promise((ok) => setTimeout(ok, 20000))]); }

  #compose() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: this.settings.quality === 'low' ? 0 : 4 });
    const air = this.level.airPass?.(this.camera, this.settings.quality); if (air) rt.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType);
    this.airPass?.dispose(); this.airPass = air; this.composer?.dispose(); this.composer = new EffectComposer(this.renderer, rt); this.composer.addPass(new RenderPass(this.scene, this.camera)); if (air) this.composer.addPass(air); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.22, 0.65, 0.92); { const m = this.bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace(/(vec4 texel = [^;]+;)/, '$1 texel = min(max(texel, vec4(0.)), vec4(1e4));'); /* a single pixel that is not a number would spread over the whole picture */ } this.composer.addPass(this.bloom); this.composer.addPass(new ShaderPass(Grade)); this.composer.addPass(new OutputPass()); this.resize();
  }
  applyQuality() { const q = this.settings.quality; shared.low = q === 'low'; this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.photoRatio || { high: 1.75, medium: 1.25, low: 1 }[q]) * (q === 'low' ? 0.85 : 1)); this.level.setQuality(q); this.#compose(); }
  resize() { const w = innerWidth, h = innerHeight; this.hud.draw(); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); } if (this.particles) this.particles.points.material.uniforms.uH.value = h * this.renderer.getPixelRatio() * 0.95; }
  // On Low the shadows are redrawn every other frame
  #render() { const s = this.renderer.shadowMap; s.autoUpdate = this.settings.quality !== 'low'; if (!s.autoUpdate) s.needsUpdate = (this.odd = !this.odd); this.level.below?.(this.renderer, this.camera); this.composer.render(); }

  title() {
    this.state = 'title'; screen.className = 'title'; screen.innerHTML = `<div><h1>CatExplorer</h1><p class="lead"></p><button id="go">${this.fulfillment ? 'Keep exploring' : 'Start exploring'}</button><div class="levels"></div></div>`; screen.querySelector('.lead').textContent = this.level.text.lead; const b = document.getElementById('go'); b.onclick = () => this.begin(); this.#levels((id) => (id === this.level.id ? this.begin() : this.go(id))); b.focus({ preventScroll: true });
  }
  /** Fills in the list of levels. The ones that have not been reached yet keep their names to themselves. */
  #levels(pick) {
    screen.querySelector('.levels').innerHTML = LEVELS.map((l, i) => { const here = l.id === this.level.id, open = here || this.reached.has(l.id), n = Math.floor(here ? this.fulfillment : new Progress(l.id).points); return `<button data-level="${l.id}" class="${here ? 'on' : ''}" ${open ? '' : 'disabled'} ${here ? 'aria-current="true"' : ''}><img src="${l.picture}" alt="">${open ? '' : '<svg aria-hidden="true"><use href="#i-lock"/></svg>'}<span><small>Level ${i + 1}${open && n ? `, ${n} points` : ''}</small><b>${open ? l.name : 'Not reached yet'}</b></span></button>`; }).join('');
    for (const b of screen.querySelectorAll('[data-level]')) b.onclick = () => pick(b.dataset.level, b); this.#code(pick);
  }
  /** Under the list, as long as anything in it is locked: a link that turns into a field for the code. */
  #code(pick) {
    screen.querySelector('.code')?.remove(); if (LEVELS.every((l) => l.id === this.level.id || this.reached.has(l.id))) return;
    const f = document.createElement('form'); f.className = 'code'; f.innerHTML = '<button type="button" class="link">Unlock all levels with a code</button>'; screen.querySelector('.levels').after(f);
    f.firstChild.onclick = () => {
      f.innerHTML = '<label for="code">Code</label><input id="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false"><button>Unlock</button><span role="status"></span>'; const i = f.querySelector('input'); i.focus({ preventScroll: true }); i.oninput = () => { f.lastChild.textContent = ''; };
      f.onsubmit = (e) => { e.preventDefault(); if (i.value.trim().toUpperCase() !== CODE) { f.lastChild.textContent = 'That is not the code'; i.select(); return; } for (const l of LEVELS) this.reached.add(l.id); this.audio.ctx && this.audio.gain(5); this.#levels(pick); };
    };
  }
  begin() {
    this.audio.start(this.level.score); if (this.dedication) { const d = this.dedication; this.dedication = null; dedicate(screen, d, () => this.begin()); return; }
    if (!this.chosen) { this.#choose(); return; }
    this.reached.add(this.level.id); this.settings.level = this.level.id; this.save(); this.hud.fade(true, '#1b2917'); setTimeout(() => { screen.innerHTML = ''; screen.className = ''; this.chooser = null; this.player.spawn(this.level.spawn); this.rig.snap(this.player); this.playT = 0; this.hud.show(true); this.hud.fade(false, '#1b2917'); this.resume(); this.hud.banner('Level ' + (this.levelIndex + 1), this.level.name, this.level.tagline, 4.5); this.audio.trill(); if (this.fulfillment >= this.goal) { this.level.openPortal(); this.hud.hint('The portal is still open', 5); } }, 700); this.input.lock();
  }
  resume() { screen.innerHTML = ''; screen.className = ''; this.input.enabled = true; this.input.held.clear(); this.input.endFrame(); this.state = 'play'; this.buddies.settle(); this.audio.ctx?.resume(); this.input.lock(); if (this.swapped) { this.swapped = false; this.audio.meow(); this.particles.sparkle(this.player.pos.clone().setY(this.player.pos.y + 0.3), 16); this.player.happy = 2; } }
  pause() {
    this.level.chart?.show(false);
    this.state = 'pause'; this.input.enabled = false; this.input.unlock(); this.audio.ctx?.suspend(); this.hud.journal(false); const s = this.settings; screen.className = 'dim';
    screen.innerHTML = `<div class="card"><h2>Paused</h2><button id="res">Keep playing</button><button id="again" class="quiet">Restart level</button>${this.level.stops ? `<h3>Go straight to</h3><div class="stops">${this.level.stops.map((o, i) => { const here = Math.hypot(this.player.pos.x - o.x, this.player.pos.z - o.z) < 90; return `<button data-stop="${i}" ${here ? 'disabled' : ''}>${this.level.chart.icon(o.x, o.z)}<span><small>${o.where}</small><b>${o.name}</b><small>${here ? 'You are here' : ''}</small></span></button>`; }).join('')}</div>` : ''}<h3>Your cat</h3><div class="cats">${Object.entries(CATS).map(([k, c]) => `<button data-cat="${k}">${this.hud.portrait(k)}<span><b>${c.name}</b><small>${c.gift}</small></span></button>`).join('')}</div>${this.buddies.rows()}<h3>Levels</h3><div class="levels"></div>${this.pockets.list.length ? `<h3>What you have found</h3><ul class="kept" id="finds">${this.hud.kept(this.pockets.list)}</ul>` : ''}<h3>Achievements, ${this.awards.list.length} of ${AWARD_COUNT}</h3><ul class="kept">${this.hud.medals(this.awards)}</ul><p class="small">Finds, achievements and points are kept for next time. <button id="empty" class="link">Give everything back</button></p><h3>Settings</h3><div class="set"><label for="q">Graphics</label><select id="q">${[...(ALL[this.levelIndex].photo ? ['photo'] : []), 'high', 'medium', 'low'].map((k) => `<option value="${k}" ${k === (this.photo ? 'photo' : s.quality) ? 'selected' : ''}>${k === 'photo' ? 'Photo, for fast computers' : k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select><p id="qload" class="small" hidden>The level loads again for this. Your points are kept. <button class="link">Load it now</button></p><label for="vol">Volume</label><input id="vol" type="range" min="0" max="1" step=".05" value="${s.volume}"><label for="sen">Mouse sensitivity</label><input id="sen" type="range" min=".3" max="2.5" step=".1" value="${s.sens}"><label for="mus">Music</label><input id="mus" type="checkbox" ${s.music ? 'checked' : ''}><label for="inv">Invert vertical look</label><input id="inv" type="checkbox" ${s.invert ? 'checked' : ''}>${this.level.chart ? `<label for="map">Map in the corner</label><input id="map" type="checkbox" ${s.map !== false ? 'checked' : ''}>` : ''}</div><h3>Controls</h3><dl class="controls">${CONTROLS.flatMap((c) => (c[0] === 'Tab' && this.level.chart ? [['B', 'Map of the whole island, as long as you hold it'], c] : [c])).map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl>${this.level.credit ? `<p class="small">${this.level.credit}</p>` : ''}</div>`;
    const $ = (i) => document.getElementById(i), on = (i, e, f) => $(i).addEventListener(e, f); const cats = [...screen.querySelectorAll('[data-cat]')], mark = () => cats.forEach((b) => { const me = b.dataset.cat === this.who; b.classList.toggle('on', me); b.setAttribute('aria-pressed', me); }); mark(); for (const b of cats) b.onclick = () => { if (this.swap(b.dataset.cat)) { mark(); this.swapped = true; } }; this.buddies.wire(screen, () => { $('finds').innerHTML = this.hud.kept(this.pockets.list); });
    for (const b of screen.querySelectorAll('[data-stop]')) b.onclick = () => this.travel(this.level.stops[b.dataset.stop]);
    this.#levels((id) => (id === this.level.id ? this.resume() : this.go(id))); this.remember();
    on('res', 'click', () => this.resume()); on('again', 'click', (e) => { const b = e.target; if (!b.sure && this.fulfillment) { b.sure = true; b.textContent = 'Start again at 0 points?'; return; } this.go(this.level.id, true); }); on('empty', 'click', (e) => { const b = e.target; if (!b.sure) { b.sure = true; b.textContent = 'Really? Every find, achievement and point in every level goes. Click again to do it'; return; } for (const k of [this.pockets, this.past, this.said, this.awards]) k.empty(); this.buddies.forget(); for (const l of [...ALL, { id: 'mosaic' }]) new Progress(l.id).forget(); this.go(this.level.id, true); });
    on('q', 'change', (e) => { const k = e.target.value, photo = k === 'photo'; s.auto = false; s.photo = photo; if (!photo) s.quality = k; else s.quality = 'high'; const load = photo !== !!this.photo; $('qload').hidden = !load; if (!load) { this.photoRatio = 0; this.applyQuality(); } this.save(); }); $('qload').querySelector('button').onclick = () => this.go(this.level.id); on('vol', 'input', (e) => { s.volume = +e.target.value; this.audio.setVolume(s.volume); this.save(); }); on('sen', 'input', (e) => { s.sens = +e.target.value; this.save(); }); on('mus', 'change', (e) => { s.music = e.target.checked; this.audio.setMusic(s.music); this.save(); }); on('inv', 'change', (e) => { s.invert = e.target.checked; this.save(); }); if (this.level.chart) on('map', 'change', (e) => { s.map = e.target.checked; this.save(); }); $('res').focus({ preventScroll: true });
  }

  /** To another part of the same level: the picture goes pale, the ground over there is made, and there she is. `s`: { x, z, yaw }. */
  async travel(s) {
    const p = this.player, L = this.level, C = '#e9dcc8', wait = (ms) => new Promise((f) => setTimeout(f, ms)); if (this.going) return; this.going = true; this.resume(); this.input.enabled = false; this.hud.fade(true, C); await wait(450);
    if (p.host) p.release(); this.hud.fade(true, C); p.spawn(s); this.rig.snap(p); const t = performance.now(); while (!L.near(p.pos) && performance.now() - t < 9000) await wait(16); await wait(350); this.rig.snap(p); this.hud.fade(false, C); this.going = false; if (this.state === 'play') { this.input.held.clear(); this.input.enabled = true; }
  }

  /** Called by toys. Returns the points actually earned. */
  fulfill(id, points, label, pos) {
    const a = this.level.activities.find((k) => k.id === id), got = Math.min(points, a.cap - a.got); if (got <= 0) { if (!a.told) { a.told = true; this.hud.hint(`You have had your fill of this. Press Q to sense something new.`, 4); } else this.hud.pop(0, label, pos); return 0; }
    a.got += got; this.bonus += got * (this.player.gifts.joy - 1); const more = Math.floor(this.bonus + 1e-6); this.bonus -= more; this.hud.pop(got + more, label, pos); if (this.fulfillment >= this.goal) { this.remember(); return got; }
    this.fulfillment = Math.min(this.goal, this.fulfillment + got + more); this.hud.set(this.fulfillment, this.goal); this.hud.pulse(); this.audio.gain(Math.floor(this.fulfillment / 10)); this.remember(); if (this.fulfillment >= this.goal) this.#portal(); return got;
  }
  /** Points slip away again. They go back to things that can be done more than once (`again`), so a level can always be finished. Returns how many went. */
  drain(points) {
    const lost = this.fulfillment >= this.goal || this.pending > 0 ? 0 : Math.min(points, this.fulfillment); let k = lost; for (const a of this.level.activities) if (a.again && k > 0) { const n = Math.min(k, a.got); a.got -= n; k -= n; if (n) a.told = false; }
    if (lost) { this.fulfillment -= lost; this.hud.set(this.fulfillment, this.goal); this.remember(); } return lost;
  }
  #portal() { this.pending = 1.4; }
  #openPortal() { this.level.openPortal(); this.audio.portal(); this.player.happy = 6; this.cut = { t: 0, from: this.camera.position.clone(), look: this.rig.focus.clone() }; this.state = 'cutscene'; this.input.enabled = false; this.hud.journal(false); this.hud.prompt(null); this.hud.banner('Fulfilled', 'A portal has opened', this.level.text.portal, 6.5); }
  /** Something important was found: hold still and say so, until the player moves on. */
  found(card) { if (this.state !== 'play') { card.then?.(); return; } this.state = 'dialog'; this.card = card; this.cardT = 0; this.hud.prompt(null); this.hud.journal(false); this.hud.found(card); this.player.happy = 5; }
  closeFound() { if (this.state !== 'dialog' || this.cardT < 0.7) return; this.state = 'play'; this.hud.found(null); this.input.held.clear(); this.input.endFrame(); this.audio.trill(); this.card.then?.(); this.card = null; }
  splash(pos) { this.audio.splash(); this.particles.splash({ x: pos.x, y: 0.1, z: pos.z }, 60); this.level.water.ripple(pos.x, pos.z, 2); this.hud.hint('Cats do not do water.', 2.5); setTimeout(() => this.audio.meow(), 350); }

  complete() {
    if (this.state === 'complete') return; this.state = 'complete'; this.input.enabled = false; this.audio.portal(); this.hud.fade(true, '#dfffe9'); const t = Math.round(this.playT), tried = this.level.activities.filter((a) => a.got > 0).length, next = LEVELS[this.levelIndex + 1]; if (next) this.reached.add(next.id);
    setTimeout(() => { this.input.unlock(); this.hud.show(false); this.hud.fade(false, '#dfffe9'); screen.className = 'dim'; screen.innerHTML = `<div class="card"><h2>One fulfilled cat</h2><dl class="stats"><dt>${this.level.text.time}</dt><dd>${Math.floor(t / 60)} min ${t % 60} s</dd><dt>Kinds of play enjoyed</dt><dd>${tried} of ${this.level.activities.length}</dd></dl>${next ? `<h3>Next: ${next.name}</h3>` : `<h3>The portal hums, but the other side is still being built</h3><p style="margin:4px 0 0">Ideas for what comes next:</p><ul style="margin:6px 0 20px;padding-left:20px">${UPCOMING.filter((u) => u.name !== ALL[this.levelIndex].name).map((u) => `<li><b>${u.name}.</b> ${u.blurb}</li>`).join('')}</ul>`}${next ? '<button id="nx">Step through</button>' : ''}<button id="stay" class="${next ? 'quiet' : ''}">${this.level.text.stay}</button><button id="re" class="quiet">Play again</button></div>`;
      const $ = (i) => document.getElementById(i); if (next) { $('nx').onclick = () => { this.hud.fade(true, '#dfffe9'); setTimeout(() => this.go(next.id), 450); }; $('nx').focus({ preventScroll: true }); } $('re').onclick = () => this.go(this.level.id, true); $('stay').onclick = () => { this.player.pos.z += 3; this.player.yaw = 0; this.player.sync(0); this.rig.snap(this.player); this.hud.show(true); this.resume(); }; }, 1100);
  }

  start() { this.renderer.setAnimationLoop(() => { const dt = Math.min(this.clock.getDelta(), 0.05); try { this.frame(dt); } catch (e) { this.#stumble(e); } }); }
  /** One bad frame must not stop the game for good, and it would: three.js only asks for the next frame when this one has come to its end. */
  #stumble(e) { const seen = (this.stumbles ||= new Set()); if (!seen.has(e.message)) { seen.add(e.message); console.error(e); } this.input.endFrame(); try { this.#render(); } catch { /* drawn again next time */ } }

  /** One tick of the whole game. Split out so tests can step time directly. */
  frame(dt, draw = true) {
    if (this.state === 'loading') return; const { input, player, level } = this; input.poll(dt); if (input.pressed.has('pause') && this.state === 'play') { this.pause(); }
    if (this.state === 'pause') { input.endFrame(); if (draw) this.#render(); return; }
    let entered = false;
    if (this.state === 'choose') { this.chooser.update(dt); level.update(dt); }
    else if (this.state === 'title') { this.titleT += dt; level.titleCamera(this.camera, this.titleT); player.model.update(dt, { pose: 'sit', speed: 0, grounded: true }); entered = level.update(dt); }
    else {
      const target = this.state === 'play' ? level.bestTarget(player) : null;
      if (this.state === 'play') {
        this.playT += dt; if (this.playT > 16) this.hud.hideKeys(); if (input.hit('act') && !player.host) { if (!target) { player.stalking || player.speed > 5 ? player.lunge(null) : player.swat(); } else if (target.pounce) player.lunge(target.pos); else target.act(); }
        if (input.hit('meow')) { this.audio.meow(); } if (input.hit('sense')) { this.hud.sense(); this.audio.trill(); } if (input.hit('journal')) this.jOpen = true; this.hud.journal(input.is('journal')); this.level.chart?.show(input.is('map') && !input.is('journal'));
        this.hud.prompt(target?.label); const L = player.model.lookT, at = target?.pos || player.gaze; if (at) { const dx = at.x - player.pos.x, dz = at.z - player.pos.z, a = Math.atan2(dx, dz) - player.yaw; L.yaw = Math.atan2(Math.sin(a), Math.cos(a)); L.pitch = -Math.atan2(at.y - player.pos.y - 0.5, Math.hypot(dx, dz)); if (Math.abs(L.yaw) > 2) L.yaw = 0; } else L.yaw = L.pitch = 0;
        if (this.pending > 0 && (this.pending -= dt) <= 0) this.#openPortal();
      }
      if (this.state === 'complete') player.model.update(dt, { pose: 'stand', speed: 0, grounded: true }); else player.update(dt, this.state === 'dialog' ? STILL : input, this.rig.yaw);
      if (this.state === 'dialog') { this.cardT += dt; if (['act', 'jump'].some((a) => input.pressed.has(a))) this.closeFound(); }
      // The bell on the collar rings at a trot
      if (this.collar && player.grounded && !player.host && player.speed > 2 && (this.ring = (this.ring || 0) - dt * player.speed) < 0) { this.ring = 2.2; this.audio.jingle(0.35); }
      entered = level.update(dt);
      if (this.state === 'cutscene') { this.cut.t += dt; const t = this.cut.t, c = level.portal.center, k = smooth(0, 1.6, t) * (1 - smooth(5.2, 6.6, t)), a = 0.5 + t * 0.05, e = new THREE.Vector3(c.x + Math.sin(a) * 11, c.y + 2.6, c.z + Math.cos(a) * 11); this.camera.position.lerpVectors(this.cut.from, e, k); this.camera.position.y += Math.sin(k * Math.PI) * 14; this.camera.lookAt(new THREE.Vector3().lerpVectors(this.cut.look, c, smooth(0, 0.8, k))); if (t > 6.6) { this.state = 'play'; this.input.enabled = true; this.input.held.clear(); } }
      else this.rig.update(dt, input, player, level.physics, this.settings);
      if (entered && this.state === 'play') this.complete(); this.hud.update(dt);
    }
    this.buddies.update(dt); this.particles.update(dt); this.audio.update(dt, { ...level.ambience(player), purr: player.model.purr || (player.happy > 0 ? 0.35 : 0), joy: this.fulfillment / this.goal }); input.endFrame(); if (draw) this.#render(); if (this.state === 'play') this.#watch(dt);
  }
  /** Step graphics down if this computer cannot keep up, unless the player chose a setting. */
#watch(dt) {
    if (this.playT < 3 || (!this.settings.auto && !this.photo)) return; this.fps.push(dt); if (this.fps.length < 150) return; const avg = this.fps.reduce((a, b) => a + b) / this.fps.length; this.fps.length = 0;
    if (this.photo) { if (avg > 1 / 40) { const n = (this.eased = (this.eased || 0) + 1), f = this.photo.ease[n - 1]; if (f) { f(this); const k = this.photoRatio; this.applyQuality(); this.photoRatio = k; if (n > 1 && this.airPass) this.airPass.light = true; } else if (n === this.photo.ease.length + 2) { const auto = this.settings.photo == null; if (auto) { this.settings.photo = false; this.save(); } this.hud.hint(auto ? 'Photo graphics are heavy for this computer. Next time this level opens in High' : 'Photo graphics are heavy for this computer. High, in the menu, runs smoother', 6); } } return; }
    if (avg > 1 / 36 && this.settings.quality !== 'low') { this.settings.quality = this.settings.quality === 'high' ? 'medium' : 'low'; this.applyQuality(); this.save(); }
  }
}
