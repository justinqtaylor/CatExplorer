import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { opening } from './credits.js';
import { dedicate } from './dedication.js';
import { Hud } from './hud.js';
import { Menu, levelList } from './menu.js';
import { Snap } from './snap.js';
import { Pockets, REMEMBERED, Tally, store } from './pockets.js';
import { rehearse } from './rehearse.js';
import { Progress } from './progress.js';
import { SAVE, settings } from './settings.js';
import { AWARDS } from './awards.js';
import { chip, fast } from './fast.js';
import { wallsOf } from './walls.js';
import { Tops } from './tops.js';
import { Particles } from './particles.js';
import { shared } from '../world/materials.js';
import { Player, CameraRig } from '../entities/player.js';
import { CatModel } from '../entities/catModel.js';
import { ANY, CATS, Chooser } from './chooser.js';
import { BUDDIES, Buddies } from './buddies.js';
import { Outfit, WORN } from './outfit.js';
import { QuestLog } from './log.js';
import { QuestPage } from './questpage.js';
import { ALL, LEVELS, UPCOMING } from '../levels/index.js';
import { setAnisotropy } from '../world/textures.js';
import { clamp, smooth } from './util.js';

/** Stands in for the controls while a dialogue is open. */
const STILL = { move: { x: 0, y: 0 }, lookX: 0, lookY: 0, zoom: 0, is: () => false, hit: () => false }; // the hosts that turn their own view need the numbers
const GO = 'catexplorer.go', THROUGH = 'catexplorer.through', whole = (id) => { const l = ALL.find((e) => e.id === id); return l?.part || l?.id; }, screen = document.getElementById('screen'), VEIL = { white: '#fff', deep: '#04060c' }; /* the colors between two places that are not the usual one, see `go` */
const Grade = {
  uniforms: { tDiffuse: { value: null }, uV: { value: 0.3 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float uV; varying vec2 vU; void main(){ vec4 c=texture2D(tDiffuse,vU); float l=dot(c.rgb,vec3(.2126,.7152,.0722)); c.rgb=mix(vec3(l),c.rgb,1.12); c.rgb*=mix(vec3(.97,.99,1.06),vec3(1.04,1.,.95),smoothstep(.0,.6,l)); vec2 q=vU-.5; c.rgb*=1.-dot(q,q)*uV*1.6; gl_FragColor=vec4(c.rgb,1.); /* without soft edges, on Low, leaves would leave holes in the picture, and the page shone through */ }',
};

export class Game {
  constructor(canvas) {
    this.settings = settings();
    // The game has lowered the graphics by itself on an earlier day (whoever chooses them in the menu has `auto` off). Perhaps something else was keeping the computer busy, so the next three visits begin at the top again
    { const s = this.settings, key = 'catexplorer.tried'; try { if (s.auto && (s.quality !== 'high' || s.photo === false) && (s.tries || 0) < 3 && !sessionStorage.getItem(key)) { s.tries = (s.tries || 0) + 1; s.quality = 'high'; delete s.photo; this.save(); } sessionStorage.setItem(key, 1); } catch { /* without a storage she cannot be asked again and again */ } }
    this.canvas = canvas; this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.82; setAnisotropy(r.capabilities.getMaxAnisotropy());
    // Three.js waits until it has the shaders of every material, and waits forever if one of them is thrown away in the meantime. This one lets go of those
    r.compileAsync = (o, cam, to = null) => new Promise((ok) => { const l = r.compile(o, cam, to), look = () => { for (const m of l) { const p = r.properties.get(m).currentProgram; if (!p || p.isReady()) l.delete(m); } if (l.size) setTimeout(look, 10); else ok(o); }; look(); });
    this.camera = new THREE.PerspectiveCamera(54, 1, 0.08, 3600); this.rig = new CameraRig(this.camera); this.input = new Input(canvas); this.audio = new Audio(); this.audio.volume = this.settings.volume; this.audio.music = this.settings.music; this.audio.setSongs(this.settings.songs); this.audio.eye = this.camera;
    this.hud = new Hud(this); this.buddies = new Buddies(this); this.outfit = new Outfit(this); this.menu = new Menu(this, screen); this.snap = new Snap(this); this.state = 'loading'; this.fulfillment = 0; this.levelIndex = 0; this.pockets = new Pockets(); this.past = new Pockets('catexplorer_past', REMEMBERED); this.said = new Tally('catexplorer_said'); this.reached = new Pockets('catexplorer_levels', Object.fromEntries(LEVELS.map((l) => [l.id, l]))); this.reached.add(LEVELS[0].id); this.awards = new Pockets('catexplorer_awards', AWARDS); for (const k in AWARDS) if (this.pockets.has(AWARDS[k].keep)) this.awards.add(k); this.hud.pockets(this.pockets.list); this.titleT = 0; this.fps = []; this.scene = null;
    addEventListener('resize', () => this.resize()); this.input.onLockLost = () => { this.snap.close(); if (this.state === 'play') this.pause(); };
    // Cmd+W or Ctrl+W closes the page, and W is the key to walk with, so once a level has begun the browser asks first, on the pause screen too. The words in that question are the browser's own
    addEventListener('beforeunload', (e) => { if (this.leaving || ['loading', 'title', 'choose'].includes(this.state)) return; e.preventDefault(); e.returnValue = 'Your cat is still playing'; if (this.state === 'play') this.pause(); });
    addEventListener('pagehide', () => this.remember()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.remember(); });
    addEventListener('keydown', (e) => { if (this.state === 'dialog' && (e.code === 'Enter' || e.code === 'Escape')) this.closeFound(); else if (this.state === 'pause') this.menu.key(e); else if (e.code === 'Escape' && this.state === 'snap') this.snap.close(); else if (e.code === 'Escape' && this.state === 'play' && !this.input.locked) this.pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); });
  }
  save() { try { localStorage.setItem(SAVE, JSON.stringify(this.settings)); } catch { /* full, or switched off: then they count until the page is closed */ } }
  /** Something for the cat to keep, for good or until it is used. See pockets.js. */
  keep(id) { if (BUDDIES[id]) this.buddies.choose(id, true); if (this.pockets.add(id)) { this.hud.pockets(this.pockets.list, id); if (WORN[id]) this.outfit.choose(id, true); } for (const k in AWARDS) if (AWARDS[k].keep === id) this.award(k); }
  /** An achievement, once and for good. See awards.js. */
  award(id) { if (this.awards.add(id)) this.hud.award(id); }
  /** Something to remember about this level for next time, and whether it has been remembered. */
  note(k) { this.progress.notes.add(k); this.remember(); }
  noted(k) { return this.progress.notes.has(k); }
  /** Is this thing in the list still hidden behind a door or in a cave that nobody has found? */
  /** Is it too early for this one? Then no list and no marker speaks of it, unless she has come across it by herself */
  early(a) { return !!a.due && !a.got && !a.due(this); }
  hides(a) { return !!a.behind && !this.level.found[a.behind] && !this.noted(a.behind); }
  /** Writes down how far the cat has got in this level. */
  remember() { if (this.leaving || !this.level?.activities || this.state === 'loading') return; for (const k in this.level.found) if (this.level.found[k]) this.progress.notes.add(k); this.progress.save(this.fulfillment, this.level.activities); }
  lose(id) { this.pockets.remove(id); this.hud.pockets(this.pockets.list); }

  /** The level to open with: the one played last. An address like /?level=alps opens another, if it has been reached. The development server opens any (see "Play Level 2 (testing).bat"). */
  first() {
    const at = (id, any) => ALL.findIndex((l) => l.id === id && (any || this.reached.has(l.part || id))), asked = at(new URLSearchParams(location.search).get('level'), import.meta.env.DEV); try { this.chosen = !!sessionStorage.getItem(GO); sessionStorage.removeItem(GO); this.through = this.chosen && sessionStorage.getItem(THROUGH); sessionStorage.removeItem(THROUGH); } catch { /* she will be asked for her cat again */ }
    return asked >= 0 ? asked : Math.max(0, at(this.settings.level));
  }
  /** Leaves for a level, or starts this one again. The page is loaded afresh, which is the only sure way to give all the memory of a level back. `fresh` forgets how far this level had got. */
  go(id, fresh, veil = '1') { this.audio.songs.leave(); this.remember(); if (whole(this.level.id) === whole(id)) this.reached.add(whole(id)); if (fresh) this.progress.forget(); this.leaving = true; if (!fresh && id !== this.level.id && (whole(id) === whole(this.level.id) || whole(id) !== id)) try { sessionStorage.setItem(THROUGH, veil); } catch { /* the title is shown in between */ } this.settings.level = id; this.save(); if (this.chosen) try { sessionStorage.setItem(GO, '1'); } catch { /* the same */ } this.input.unlock(); history.replaceState(null, '', import.meta.env.DEV && !LEVELS.some((l) => l.id === id) ? `?level=${id}` : location.pathname); location.reload(); } /* an unfinished level is only found by its address */

  async load(index) {
    const entry = ALL[index]; this.audio.songs.carry(...opening(entry.id));
    this.state = 'loading'; this.levelIndex = index; this.fulfillment = 0; this.hud.set(0); this.hud.show(false); screen.className = 'title';
    screen.innerHTML = '<div><h1>CatExplorer</h1><div class="loading" style="margin-top:28px"><p>Preparing the journey…</p><div class="bar"><i></i></div></div></div>'; const bar = screen.querySelector('.bar i');
    const step = async (k) => { bar.style.width = k * 100 + '%'; await new Promise((ok) => setTimeout(ok, 30)); };
    shared.low = this.settings.quality === 'low'; const cats = () => Object.fromEntries(Object.keys(CATS).map((look) => [look, this.#cat(look)])); /* they take over the light of the level when they are made, so never before it has been set up */
    if (entry.photo && (this.settings.photo ?? (this.settings.quality === 'high' && fast(chip(this.renderer))))) { try { const P = await (entry.scans ? entry.scans() : import('../photo/index.js')); if (P.able(this.renderer)) { await P.enter(this); this.photo = P; } } catch (e) { console.warn('Photo graphics could not be loaded', e); } }
    await this.#lamp(); this.progress = new Progress(entry.part || entry.id); this.level = await entry.create(this); this.level.log = new QuestLog(this.level); this.dedication = this.chosen ? null : await entry.dedication?.(); this.level.id = entry.id; this.hud.frame(this.level.frame || 'knot'); this.goal = this.level.goal || 100; this.#again(); this.#grown(); this.fulfillment = Math.min(this.goal, this.progress.points); this.hud.set(this.fulfillment, this.goal); this.scene = this.level.scene; this.particles = new Particles(this.scene);
    this.cats = cats(); this.player = new Player(this, this.cats[this.who], ANY); this.pup = null; await this.level.build(step); this.level.pages = [new QuestPage(this.level), ...(this.level.pages || [])]; this.hud.keys(this.level); await this.buddies.load(); this.#be(this.who); this.player.spawn(this.level.spawn);
    this.composer = null; this.applyQuality(); this.level.titleCamera(this.camera, 0); this.level.update(0.016); this.player.model.update(0.016, { pose: 'stand', speed: 0, grounded: true }); await step(0.93); this.rig.walls = wallsOf(this.level); this.level.tops = new Tops(this.rig.walls, this.level.rubble); await this.#lamp(this.scene); await this.#warmUp(); await rehearse(this).catch((e) => console.warn('rehearsal', e)); this.#render();
  }

  #cat(look) { return new CatModel({ shells: { high: 14, medium: 9, low: 0 }[this.settings.quality], look }); }
  /** Which cat was played last, or is being played. */
  get who() { return CATS[this.settings.cat] ? this.settings.cat : 'cali'; }
  /** Puts the player in one cat, dressed in what she has found and chosen, see outfit.js. The other one goes to sleep somewhere in the level. That is Cali or Tabby, even if there is a third one (studio/). */
  #be(k) {
    this.settings.cat = k; const p = this.player; this.other = k === 'cali' ? 'tabby' : k === 'tabby' ? 'cali' : this.other || 'tabby'; for (const [n, m] of Object.entries(this.cats)) { m.group.scale.setScalar(1); if (n === k) p.model = m; else { m.carry(null); if (n !== this.other) m.group.removeFromParent(); } }
    p.gifts = this.chosen ? CATS[k] : ANY; this.bonus = (this.chosen && this.bonus) || 0; if (p.model.fur) p.model.fur.visible = true; p.model.group.rotation.order = 'YXZ'; this.outfit.dress(); this.scene.add(p.model.group); this.level.arrive?.(p, this.other, this.cats[this.other]); this.hud.face(k);
  }
  /** Changes places with the other cat in the middle of anything, from the pause screen. */
  swap(k) {
    if (k === this.who || !CATS[k] || !this.chosen) return false; this.#turnInto(k); this.save(); return true;
  }
  #turnInto(k) {
    const p = this.player, a = p.model, turn = a.group.rotation.clone(), keep = ['cold', 'dusted', 'purr'].map((q) => [q, a[q]]); this.#be(k); const b = p.model; b.group.rotation.copy(turn); b.group.visible = true; for (const [q, v] of keep) { b[q] = v; a[q] = 0; }
    b.lookT.yaw = b.lookT.pitch = a.lookT.yaw = a.lookT.pitch = 0; for (let i = 0; i < 40; i++) p.sync(1 / 40);
  }
  /** A third cat has been made, or changed: she takes the place of the one before. And: she is gone again. See studio/. */
  cast(k) { const old = this.cats[k]; this.cats[k] = this.#cat(k); this.#strike(k, old); if (old && this.player.model === old) this.#turnInto(k); }
  uncast(k) { const old = this.cats[k]; if (!old) return; delete this.cats[k]; if (this.player.model === old) this.#turnInto('cali'); this.#strike(k, old); this.save(); }
  #strike(k, old) { old?.group.removeFromParent(); this.outfit.mirror.drop(k); for (let m = 0; m < 4; m++) delete this.hud.faces[k + m]; }
  #choose() { this.state = 'choose'; this.chooser = new Chooser(this, screen, (k) => { this.save(); setTimeout(() => { this.chosen = true; this.#be(k); this.save(); this.begin(); }, 650); }, () => this.#choose()); }

  /** Compile every shader up front, side by side where the driver can. They must be built for the buffer the game draws into, not for the page, or they would all be built twice. */
  async #warmUp() { const r = this.renderer; r.setRenderTarget(this.composer.renderTarget1); const ready = r.compileAsync(this.scene, this.camera); r.setRenderTarget(null); await Promise.race([ready, new Promise((ok) => setTimeout(ok, 20000))]); }

  #compose() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: this.settings.quality === 'low' ? 0 : 4 });
    const air = this.level.airPass?.(this.camera, this.settings.quality); if (air) rt.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType);
    // The old passes go a little later: until the new ones have drawn, the graphics card would forget their shaders and build them again, a fifth of a second in the middle of a run. The composer does not do it, and the bloom alone holds eleven pictures
    { const old = this.composer?.passes; if (old) setTimeout(() => old.forEach((p) => p.dispose?.()), 1500); } this.airPass = air; this.composer?.dispose(); this.composer = new EffectComposer(this.renderer, rt); this.composer.addPass(new RenderPass(this.scene, this.camera)); if (air) this.composer.addPass(air); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.22, 0.65, 0.92); { const m = this.bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace(/(vec4 texel = [^;]+;)/, '$1 texel = min(max(texel, vec4(0.)), vec4(40.)); { float l = max(texel.r, max(texel.g, texel.b)); if (l > 3.) { vec2 px = 1.5/vec2(textureSize(tDiffuse, 0)); vec3 n = max(max(texture2D(tDiffuse, vUv + vec2(px.x, 0.)).rgb, texture2D(tDiffuse, vUv - vec2(px.x, 0.)).rgb), max(texture2D(tDiffuse, vUv + vec2(0., px.y)).rgb, texture2D(tDiffuse, vUv - vec2(0., px.y)).rgb)); texel.rgb *= min(1., max(3., 2.5*max(n.r, max(n.g, n.b)))/l); } } /* one glaring dot alone would become a gray square */'); /* a single pixel that is not a number would spread over the whole picture */ } this.composer.addPass(this.bloom); this.composer.addPass(new ShaderPass(Grade)); this.composer.addPass(new OutputPass()); this.resize();
  }
  applyQuality() { const q = this.settings.quality; shared.low = q === 'low'; if (!shared.low) this.#fur(); this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.photoRatio || { high: 1.75, medium: 1.25, low: 1 }[q]) * (q === 'low' ? 0.85 : 1)); this.level.setQuality(q); this.#compose(); }
  /** On Low the cats are made without their fur. Whoever chooses more in the menu gets it, and not only the next time. */
  #fur() { if (this.player && Object.values(this.cats).some((m) => !m.fur)) for (const k in this.cats) this.cast(k); }
  resize() { const w = innerWidth, h = innerHeight; this.hud.draw(); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); } if (this.particles) this.particles.points.material.uniforms.uH.value = h * this.renderer.getPixelRatio() * 0.95; }
  // On Low the shadows are redrawn every other frame
  #render() { const s = this.renderer.shadowMap; s.autoUpdate = this.settings.quality !== 'low'; if (!s.autoUpdate) s.needsUpdate = (this.odd = !this.odd); this.level.below?.(this.renderer, this.camera); this.composer.render(); }

  title() {
    this.state = 'title'; if (this.through) { this.begin(); return; } /* from one place of a level to another one, without a title in between */ screen.className = 'title'; screen.innerHTML = `<div><h1>CatExplorer</h1><p class="lead"></p><button id="go">${this.fulfillment ? 'Keep exploring' : 'Start exploring'}</button><div class="levels"></div></div>`; screen.querySelector('.lead').textContent = this.level.text.lead; const b = document.getElementById('go'); b.onclick = () => this.begin(); levelList(this, screen, (id) => (id === this.level.id ? this.begin() : this.go(id))); b.focus({ preventScroll: true });
  }
  begin() {
    this.audio.start(this.level.score); if (this.dedication) { const d = this.dedication; this.dedication = null; dedicate(screen, d, () => this.begin()); return; }
    if (!this.chosen) { this.#choose(); return; }
    this.reached.add(this.level.id); this.settings.level = this.level.id; this.save(); const veil = VEIL[this.through] || '#1b2917'; this.hud.fade(true, veil); setTimeout(() => { screen.innerHTML = ''; screen.className = ''; this.chooser = null; this.player.spawn(this.level.spawn); this.rig.snap(this.player); this.playT = 0; this.hud.show(true); this.hud.fade(false, veil); const go = () => { this.resume(); this.hud.banner(ALL[this.levelIndex].part || (this.through && this.progress.notes.has('arrived')) ? '' /* another place of the same level, not a new one */ : 'Level ' + this.levelNumber, this.level.name, this.level.tagline, 4.5); this.audio.trill(); if (!this.level.portal?.elsewhere && (this.progress.notes.has('portal') || (this.fulfillment >= this.goal && !this.level.opensLater?.()))) { this.level.openPortal(); this.hud.hint('The portal is still open', 5); } if (this.through) { this.through = false; /* no browser takes the mouse, or plays a sound, before the first click on a page */ addEventListener('pointerdown', () => this.audio.ctx?.resume(), { once: true }); setTimeout(() => { if (!this.input.locked && this.state === 'play') this.hud.hint('Click once, and the mouse is yours again', 6); }, 1500); } }; go(); }, 700); this.input.lock();
  }
  resume() { this.menu.close(); this.hud.wait(false); this.input.enabled = true; this.input.held.clear(); this.input.endFrame(); this.state = 'play'; this.buddies.settle(); this.audio.wake(); this.input.lock(); if (this.swapped) { this.swapped = false; this.audio.meow(); this.particles.sparkle(this.player.pos.clone().setY(this.player.pos.y + 0.3), 16); this.player.happy = 2; } }
  /** Stops the game and opens the menu, at one of its pages. See menu.js. */
  pause(page, keyed) { this.state = 'pause'; this.input.enabled = false; this.input.unlock(); this.audio.sleep(); this.hud.journal(false); this.hud.wait(true); this.remember(); this.menu.open(page, keyed); }
  /** Everything goes back: finds, achievements and points, in every level. */
  forget() { for (const k of [this.pockets, this.past, this.said, this.awards]) k.empty(); this.buddies.forget(); this.outfit.forget(); store('catexplorer_corn', ''); delete this.settings.quest; delete this.settings.orb; delete this.settings.quests; delete this.settings.aim; delete this.settings.ball; delete this.settings.best; this.save(); for (const l of [...ALL, { id: 'mosaic' }]) new Progress(l.id).forget(); this.go(this.level.id, true); }

  /** To another part of the same level: the picture goes pale, the ground over there is made, and there she is. `s`: { x, z, yaw }. */
  async travel(s) {
    const p = this.player, L = this.level, C = '#e9dcc8', wait = (ms) => new Promise((f) => setTimeout(f, ms)); if (this.going) return; this.going = true; const riding = p.host?.chase ? p.host : null; this.resume(); this.input.enabled = false; this.hud.fade(true, C); await wait(450);
    if (p.host) p.release(); this.hud.fade(true, C); p.spawn(s); this.rig.snap(p); const t = performance.now(); while (!L.near(p.pos) && performance.now() - t < 9000) await wait(16); await wait(350); L.along?.(s, riding); /* whoever lives there and goes with her */ this.rig.snap(p); this.hud.fade(false, C); this.going = false; if (this.state === 'play') { this.input.held.clear(); this.input.enabled = true; }
  }

  /** Called by toys. Returns the points actually earned. */
  fulfill(id, points, label, pos) {
    const a = this.level.activities.find((k) => k.id === id), got = Math.min(points, a.cap - a.got); if (got <= 0) { this.hud.goal(a); if (!a.told && !this.level.log.busy(a)) { a.told = true; this.hud.hint(`"${a.name}" is completed. Press F to find something new`, 4); } else this.hud.pop(0, label, pos); return 0; }
    a.got += got; this.bonus += got * (this.player.gifts.joy * (this.level.worth || 1) - 1); const more = Math.floor(this.bonus + 1e-6); this.bonus -= more; this.hud.pop(got + more, label, pos); this.hud.goal(a); if (a.got >= a.cap) this.level.log.full(a); if (this.fulfillment >= this.goal) { this.remember(); return got; }
    this.fulfillment = Math.min(this.goal, this.fulfillment + got + more); this.hud.set(this.fulfillment, this.goal); this.hud.pulse(); this.audio.gain(Math.floor(this.fulfillment / 10)); this.remember(); if (this.fulfillment >= this.goal) this.#portal(); return got;
  }
  /** What the meter is for. Said once and never again, and not while she is in the middle of something: it would sound like a rule of that game. */
  #meter(dt) { if (this.settings.meter || this.fulfillment < 10) return; const free = this.state === 'play' && !this.player.host && !this.hud.open && !this.hud.leave && !(this.hud.hintT > 0); this.idleT = free ? (this.idleT || 0) + dt : 0; if (this.idleT < 2.5) return; this.settings.meter = true; this.save(); this.hud.hint('The meter at the bottom shows how fulfilled she is. When it is full, a portal to the next place opens' + (this.level.text.where ?? (this.level.portal?.elsewhere ? ', somewhere farther out' : '')), 7); }
  /** Points for a surprise: something that stands in no list, so that nobody knows of it beforehand. Whoever calls this sees to it that it is given once. See levels/visits.js. */
  treat(points, label, pos) { this.bonus += points * (this.player.gifts.joy - 1); const more = Math.floor(this.bonus + 1e-6), n = points + more; this.bonus -= more; this.hud.pop(n, label, pos); if (this.fulfillment >= this.goal) return; this.fulfillment = Math.min(this.goal, this.fulfillment + n); this.hud.set(this.fulfillment, this.goal); this.hud.pulse(); this.audio.gain(Math.floor(this.fulfillment / 10)); this.remember(); if (this.fulfillment >= this.goal) this.#portal(); }
  /** Points slip away again. They go back to things that can be done more than once (`again`), so a level can always be finished. Returns how many went. */
  drain(points) {
    const lost = this.fulfillment >= this.goal || this.pending > 0 ? 0 : Math.min(points, this.fulfillment); let k = lost; for (const a of this.level.activities) if (a.again && k > 0) { const n = Math.min(k, a.got); a.got -= n; k -= n; if (n) a.told = false; }
    if (lost) { this.fulfillment -= lost; this.hud.set(this.fulfillment, this.goal); this.remember(); } return lost;
  }
  /** A level whose goal has been raised (`before` is what it was): a portal that was open stays open, and the meter goes on from everything she has played. */
  /** Every thing in the list gets the points she already has for it, also what only joins the list later. */
  #again() {
    const list = this.level.activities, know = (a) => { a.got = Math.min(a.cap, this.progress.got[a.id] || 0); a.closed = a.got >= a.cap; }; list.forEach(know);
    Object.defineProperty(list, 'push', { value: (...more) => { more.forEach(know); return Array.prototype.push.apply(list, more); } });
  }
  #grown() { const P = this.progress, N = P.notes, old = this.level.before; if (!old || N.has('grown')) return; N.add('grown'); if (P.points < old) return; N.add('portal'); P.points = Math.max(P.points, this.level.activities.reduce((n, a) => n + a.got, 0)); }
  /** `portal.elsewhere`: a level of several places whose portal stands in another one of them, or not yet. It says in a few words where */
  #portal() { const o = this.level.portal, away = o?.elsewhere; if (away || o?.isOpen) { this.hud.notice({ icon: 'done', small: this.level.name, big: 'The meter is full' }); if (away) this.hud.hint(away, 6); } else this.pending = 1.4; }
  #openPortal() { this.level.openPortal(); this.progress.notes.add('portal'); this.remember(); this.audio.portal(); this.player.happy = 6; this.cut = { t: 0, from: this.camera.position.clone(), look: this.rig.focus.clone() }; this.state = 'cutscene'; this.input.enabled = false; this.hud.journal(false); this.hud.prompt(null); this.hud.banner('Fulfilled', 'A portal has opened', this.level.text.portal, 6.5); }
  /** Something important was found: hold still and say so, until the player moves on. */
  found(card) { if (this.state !== 'play') { card.then?.(); return; } this.state = 'dialog'; this.card = card; this.cardT = 0; this.hud.prompt(null); this.hud.journal(false); this.hud.found(card); this.player.happy = 5; }
  closeFound() { if (this.state !== 'dialog' || this.cardT < 0.7) return; this.state = 'play'; this.hud.found(null); this.input.held.clear(); this.input.endFrame(); this.audio.trill(); this.card.then?.(); this.card = null; }
  splash(pos) { this.audio.splash(); this.particles.splash({ x: pos.x, y: 0.1, z: pos.z }, 60); if (this.level.water?.ripple?.(pos.x, pos.z, 2) !== 'again') this.hud.hint('Cats don\u2019t do water.', 2.5); setTimeout(() => this.audio.meow(), 350); }

  complete() {
    if (this.state === 'complete') return; this.state = 'complete'; this.input.enabled = false; this.audio.portal(); this.hud.fade(true, '#dfffe9'); const t = Math.round(this.playT), tried = this.level.activities.filter((a) => a.got > 0).length, here = whole(this.level.id), next = ALL.slice(ALL.findIndex((l) => l.id === here) + 1).find((l) => !l.part); /* counted from the level, not from the place in it: all places come after the last level */ if (next) this.reached.add(next.id);
    setTimeout(() => { this.input.unlock(); this.hud.show(false); this.hud.fade(false, '#dfffe9'); screen.className = 'dim'; screen.innerHTML = `<div class="card"><h2>One fulfilled cat</h2><dl class="stats"><dt>${this.level.text.time}</dt><dd>${Math.floor(t / 60)} min ${t % 60} s</dd><dt>Kinds of play enjoyed</dt><dd>${tried} of ${this.level.activities.length}</dd></dl>${next ? (next.by ? '<div style="height:20px"></div>' : `<h3>Next: ${next.name}</h3>`) : `<h3>The portal hums, but the other side is still being built</h3><p style="margin:4px 0 0">Ideas for what comes next:</p><ul style="margin:6px 0 20px;padding-left:20px">${UPCOMING.filter((u) => u.name !== ALL[this.levelIndex].name).map((u) => `<li><b>${u.name}.</b> ${u.blurb}</li>`).join('')}</ul>`}${next ? '<button id="nx">Step through</button>' : ''}<button id="stay" class="${next ? 'quiet' : ''}">${this.level.text.stay}</button><button id="re" class="quiet">Play again</button></div>`;
      const $ = (i) => document.getElementById(i); if (next) { $('nx').onclick = () => { const by = next.by; if (by) screen.innerHTML = screen.className = ''; this.hud.fade(true, by ? '#fff' : '#dfffe9'); setTimeout(() => this.go(by || next.id, false, by && 'white'), by ? 900 : 450); }; $('nx').focus({ preventScroll: true }); } $('re').onclick = () => this.go(whole(this.level.id), true); $('stay').onclick = () => { this.player.pos.z += 3; this.player.yaw = 0; this.player.sync(0); this.rig.snap(this.player); this.hud.show(true); this.resume(); }; }, 1100);
  }

  /** How long one picture lasts. Counted by the beat of the screen and not by when the code happens to run, and small differences are evened out: at the speed of a plane they would show. What is taken away from one picture is given back with the next ones. */
  #beat(now) {
    const d = clamp((now - (this.seenAt ?? now)) / 1000, 0, 0.05); this.seenAt = now; const b = this.pace || d; if (!d || Math.abs(d - b) > b * 0.3) { this.pace = d; this.owed = 0; return d || 1 / 60; }
    this.pace = b + (d - b) * 0.06; this.owed = (this.owed || 0) + d - b; const back = clamp(this.owed * 0.12, -b * 0.03, b * 0.03); this.owed -= back; return b + back;
  }
  start() { this.renderer.setAnimationLoop((now) => { const dt = this.#beat(now); try { this.frame(dt); } catch (e) { this.#stumble(e); } }); }
  /** One bad frame must not stop the game for good, and it would: three.js only asks for the next frame when this one has come to its end. */
  #stumble(e) { const seen = (this.stumbles ||= new Set()); if (!seen.has(e.message)) { seen.add(e.message); console.error(e); } this.input.endFrame(); try { this.#render(); } catch { /* drawn again next time */ } }

  /** Whoever is held somewhere, or talked to, can always see how to get away. A seat or a ride that asks for the space bar lets her go with it, so nobody has to say so. `exit` is another word for it, or [key, word] where it is another key */
  #wayOut() { const { input, hud, player } = this, f = this.state === 'play' && !player.host && hud.leave; if (f && input.pressed.has('jump')) { input.pressed.delete('jump'); hud.leave = null; f(); } input.asked = false; }
  #way(dt) { const { input, hud } = this, h = this.player.host, x = [h?.exit || 'Get up'].flat(), text = this.state !== 'play' || h?.exit === false ? null : h ? (input.asked || h.offers ? (hud.open ? 'Leave' : x.at(-1)) : null) : hud.leave ? 'Leave' : null; this.wayT = text ? 0.3 : (this.wayT || 0) - dt; if (text || this.wayT <= 0) hud.way(text, x.length > 1 ? x[0] : undefined); }

  /** One notch of the wheel is one page of the list, and so is one swipe on a trackpad, which goes on sending for a while. */
  #wheel(dt) { const z = this.input.zoom, w = (this.roll ||= { quiet: 1, since: 1 }); w.since += dt; const go = z && (w.quiet > 0.09 || w.since > 0.6); w.quiet = z ? 0 : w.quiet + dt; if (go) w.since = 0; return go; }
  /** The list of what there is to do. Held down, Tab shows it as long as it is held; after a tap it stays until the next one, or until she does something else. */
  #tab(dt) {
    const { input, hud } = this, down = input.is('journal'), P = input.pressed; if (input.hit('journal')) { this.tabT = this.tabR = 0; hud.journal(!hud.listed); return; } if (!hud.listed) return; if (down) this.tabT += dt; if (input.leaf || this.#wheel(dt)) hud.leaf(input.leaf || Math.sign(input.zoom)); input.zoom = 0;
    if ((!down && this.tabT > 0.4) || ['act', 'jump', 'stalk', 'up', 'down', 'left', 'right'].some((a) => P.has(a))) { hud.journal(false); P.delete('act'); P.delete('jump'); } else if ((this.tabR += dt) > 0.5) { this.tabR = 0; hud.journal(true); }
  }

  /** The spell she has learned from the old woman at the market, see entities/thread.js. Nothing of it is loaded before it is cast for the first time. */
  async spell() { if (!this.pockets.has('thread')) return; if (!this.thread) { const { Thread } = await (this.spool ||= import('../entities/thread.js')); this.thread ||= new Thread(this); } this.thread.cast(); }

  /** And the other one, from the small world: a ball of light that goes around her, see entities/orb.js. `from`: it comes out of there, the first time. */
  async orbit(from) { if (!this.pockets.has('orb') || (!from && this.state !== 'play')) return; await this.#wisp(); this.orb.cast(from); }
  async #wisp() { const { Orb } = await (this.wisp ||= import('../entities/orb.js')); this.orb ||= new Orb(this); }
  /** The materials have to know of its light before they are made, see world/lamp.js. If it was on when she left, it is on again. */
  async #lamp(built) { if (!this.pockets.has('orb') && ALL[this.levelIndex].id !== 'planet') return; (await import('../world/lamp.js')).light(built); if (built && this.settings.orb && this.pockets.has('orb')) { await this.#wisp(); this.orb.on = true; } }

  /** The number the player knows: several places can belong to one level */
  get levelNumber() { return ALL.filter((l) => !l.part).findIndex((l) => l.id === whole(this.level.id)) + 1; }
  /** One tick of the whole game. Split out so tests can step time directly. */
  frame(dt, draw = true) {
    if (this.state === 'loading') return; const { input, player, level } = this; input.poll(dt); const H = this.hud; this.audio.songs.update(dt, { level, player, state: this.state, speaks: H.open || H.due > performance.now(), dark: H.dark && (this.state === 'play' || this.state === 'complete') }); if (this.state === 'play') { const p = input.pressed.has('pause') ? {} : level.pages?.find((k) => input.hit(k.id)); if (p) this.pause(p.id, !!p.id); } else if (this.state === 'pause') for (const a of input.pads) this.menu.pad(a);
    if (this.state === 'pause') { this.audio.idle(); input.endFrame(); if (draw) { (this.studio?.on ? this.studio : this.outfit.mirror).draw(dt); this.#render(); } return; }
    if (this.state === 'play' && input.hit('snap')) this.snap.open(); if (this.state === 'snap') { this.snap.update(dt); this.audio.update(dt, { ...level.ambience(player), purr: 0, joy: this.fulfillment / this.goal }); input.endFrame(); if (draw) { this.#render(); this.snap.taken(); } return; }
    let entered = false;
    if (this.state === 'choose') { this.studio?.draw(dt); this.chooser.update(dt); level.update(dt); }
    else if (this.state === 'title') { this.titleT += dt; level.titleCamera(this.camera, this.titleT); player.model.update(dt, { pose: 'sit', speed: 0, grounded: true }); entered = level.update(dt); }
    else {
      const target = this.state === 'play' ? level.bestTarget(player.rub?.stand || player) : null; // what she could do from where she stood, while she rubs against somebody's legs
      if (this.state === 'play') {
        this.playT += dt; if (this.playT > 16) this.hud.hideKeys(); this.#tab(dt); if (input.hit('act') && !player.host) { player.rub?.over(); if (!target) { player.stalking || player.speed > 5 ? player.lunge(null) : player.swat(); } else if (target.pounce) player.lunge(target.pos); else target.act(); }
        if (input.hit('meow')) { this.audio.meow(); } if (input.hit('sense')) { this.hud.sense(); this.audio.trill(); } if (input.hit('spell')) this.spell(); if (input.hit('orb')) this.orbit();
        this.hud.prompt(target?.label); const L = player.model.lookT, at = target?.pos || player.gaze; if (at && Number.isFinite(at.x + at.y + at.z)) { /* a place without numbers would stay in her neck for good */ const dx = at.x - player.pos.x, dz = at.z - player.pos.z, a = Math.atan2(dx, dz) - player.yaw; L.yaw = Math.atan2(Math.sin(a), Math.cos(a)); L.pitch = -Math.atan2(at.y - player.pos.y - 0.5, Math.hypot(dx, dz)); if (Math.abs(L.yaw) > 2) L.yaw = 0; } else L.yaw = L.pitch = 0;
        if (this.pending > 0 && (this.pending -= dt) <= 0) this.#openPortal();
      }
      if (this.state === 'complete') player.model.update(dt, { pose: 'stand', speed: 0, grounded: true }); else { this.#wayOut(); player.update(dt, this.state === 'dialog' ? STILL : input, this.rig.yaw); this.#way(dt); }
      if (this.state === 'dialog') { this.cardT += dt; if (['act', 'jump'].some((a) => input.pressed.has(a))) this.closeFound(); }
      // The bell on the collar rings at a trot
      if (this.outfit.on('collar') && player.grounded && !player.host && player.speed > 2 && (this.ring = (this.ring || 0) - dt * player.speed) < 0) { this.ring = 2.2; this.audio.jingle(0.35); }
      entered = level.update(dt);
      if (this.state === 'cutscene') { this.cut.t += dt; const t = this.cut.t, c = level.portal.center, k = smooth(0, 1.6, t) * (1 - smooth(5.2, 6.6, t)), a = 0.5 + t * 0.05, e = new THREE.Vector3(c.x + Math.sin(a) * 11, c.y + 2.6, c.z + Math.cos(a) * 11); this.camera.position.lerpVectors(this.cut.from, e, k); this.camera.position.y += Math.sin(k * Math.PI) * 14; this.camera.lookAt(new THREE.Vector3().lerpVectors(this.cut.look, c, smooth(0, 0.8, k))); if (t > 6.6) { this.state = 'play'; this.input.enabled = true; this.input.held.clear(); this.hud.hint('It stays open. Play on here as long as you like', 6); } }
      else this.rig.update(dt, input, player, level.physics, this.settings);
      level.log.update(dt); if (entered && this.state === 'play') this.complete(); this.hud.update(dt);
    }
    this.thread?.update(dt); this.orb?.update(dt); this.buddies.update(dt); this.#meter(dt); this.particles.update(dt); this.audio.update(dt, { ...level.ambience(player), purr: player.model.purr || (player.happy > 0 ? 0.35 : 0), joy: this.fulfillment / this.goal }); input.endFrame(); if (draw) this.#render(); if (this.state === 'play') this.#watch(dt);
  }
  /** Step graphics down if this computer cannot keep up, unless the player chose a setting. */
#watch(dt) {
    if (this.playT < 3 || (!this.settings.auto && !this.photo)) return; this.fps.push(dt); if (this.fps.length < 150) return; const avg = this.fps.reduce((a, b) => a + b) / this.fps.length; this.fps.length = 0;
    if (this.photo) { if (avg > 1 / 40) { const n = (this.eased = (this.eased || 0) + 1), f = this.photo.ease[n - 1]; if (f) { f(this); const k = this.photoRatio; this.applyQuality(); this.photoRatio = k; if (n > 1 && this.airPass) this.airPass.light = true; } else if (n === this.photo.ease.length + 2) { const auto = this.settings.photo == null; if (auto) { this.settings.photo = false; this.save(); } this.hud.hint(auto ? 'Photo graphics are heavy for this computer, so next time this level opens in High' : 'Photo graphics are heavy for this computer, and High, in the menu, runs smoother', 6); } } return; }
    this.slow = avg > 1 / 36 ? (this.slow || 0) + 1 : 0; if (!this.slow && this.playT > 240 && this.settings.tries && this.settings.quality === 'high') { this.settings.tries = 0; this.save(); }
    if (this.slow > 1 && this.settings.quality !== 'low') { this.slow = 0; this.settings.quality = this.settings.quality === 'high' ? 'medium' : 'low'; this.applyQuality(); this.save(); }
  }
}
