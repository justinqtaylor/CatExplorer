import * as THREE from 'three';
import './worldmap.css';
import { clamp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { N, PEAK, R, SIDES, TAN, W, apart, at, carry, heightTo, noise3, onIce } from './ball.js';
import { BOG, COLD, DUNES, SPRINGS, bogAt, coldAt, dunesAt, riverAt } from './forms.js';
import { hour, regions } from './hours.js';
import { LAKE, onSalt } from './salt.js';

// Matti's map of his world: a small ball in the menu (B) that she turns with the mouse, W A S D or the arrow keys. She gets it when she finds him the first time.
// At first it is what he could draw from far away: ink on paper, the shape of the land, and nine places with a question mark. Whenever she has been to one of them for the quest of the map, the land around it gets its colors, its real name and a small drawing of what stands there.
// When the map is finished all of it is in color, and the parts of the world have names. What she has found by herself is on it once she has found it, and never before. A click puts a pin on it, and then the way there is marked until she arrives (core/log.js, `level.aim`).

const V = THREE.Vector3, Q = THREE.Quaternion, v = new V(), w = new V(), u = new V(), q0 = new Q(), M4 = new THREE.Matrix4(), X = new V(1, 0, 0), Y = new V(0, 1, 0);
/** How many times as high as it is the land is drawn, how far around a place its colors reach, and how much larger the drawings are than what stands there */
const TALL = 1.5, SPREAD = 92, LARGE = 3.6, FOV = 26, STEP = 3, CELLS = N / STEP, NEAREST = 1.75;
/** What is drawn at each place once she has been there: what it is made of, and how far around the place to look for it */
const DRAWN = { arch: [/^arch$/, 8], peak: [/^plate$/, 6], stones: [/^pillar/, 12], lake: [/^egg/, 34], trees: [/^tier/, 17], steps: [/^steps$/, 8], balance: [/^(block|hulk)$/, 6], round: [/^egg/, 17], needle: [/^needle$/, 8] };
/** The parts of the world, for the finished map */
const LANDS = [['The morning hills', at(62, 92)], ['The dunes', new V(...DUNES.d)], ['The dry plain', at(290, -110)], ['The mountain', PEAK.d], ['The bog', new V(...BOG.d)], ['The salt lake', LAKE], ['The frozen pond', new V(...COLD.d)], ['The long night', at(930, 120)]];
/** What she has come across herself, and the note that says so */
const FOUND = [['land_spring', 'The springs', () => new V(...SPRINGS[2].d)], ['land_dune', 'The humming sand', () => new V(...DUNES.d)], ['land_bog', 'The floating moss', () => new V(...BOG.d)], ['land_ice', 'The singing ice', () => new V(...COLD.d)], ['vol_seen', 'The small volcanoes', () => at(1454, -78)], ['caverns', 'The crystal caverns', (L) => L.cavern.out.clone().normalize()], ['bud_born', 'The giant flower', (L) => L.picker.d]];

/** The height of what is drawn in a direction of length 1, and how the ground leans there when it is drawn this tall */
const ground = (d) => carry(d.x, d.y, d.z), put = (d, up = 0, out = new V()) => out.copy(d).multiplyScalar(1 + (Math.max(0, ground(d)) * TALL + up) / R);

const HEAD = /* glsl */`varying vec3 vD, vN, vC; varying vec2 vH;`;
const LAND = { uniforms: () => ({ uSeen: { value: Array.from({ length: 9 }, () => new THREE.Vector4(0, 1, 0, 0)) }, uWhole: { value: 0 } }),
  vertexShader: /* glsl */`${HEAD} attribute vec3 aC; attribute vec2 aH; void main(){ vD = normalize(position); vN = normalMatrix*normal; vC = aC; vH = aH; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
  fragmentShader: /* glsl */`${HEAD} uniform vec4 uSeen[9]; uniform float uWhole;
float h3(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
/* a line of ink where x is a whole number, about w pixels wide */
float line(float x, float w){ float d = abs(fract(x - .5) - .5)/max(fwidth(x), 1e-5); return 1. - smoothstep(w - .6, w + .6, d); }
void main(){
  vec3 n = normalize(vN), d = normalize(vD); float h = vH.x, wet = vH.y > 1.5 ? 0. : smoothstep(.02, -.02, h), ice = step(1.5, vH.y)*step(vH.y, 2.5), rough = n3(d*9.)*.55 + n3(d*27.)*.3 + n3(d*81.)*.15, fine = n3(d*260.);
  /* how far the colors have come: uneven, as water runs in paper */
  float p = uWhole*smoothstep(0., 1., uWhole*1.9 - rough*.9); for (int i = 0; i < 9; i++) { float m = acos(clamp(dot(d, uSeen[i].xyz), -1., 1.))*${R.toFixed(1)}; p = max(p, smoothstep(6., -6., m - uSeen[i].w + (rough - .5)*46.*min(1., uSeen[i].w/30.))*step(.5, uSeen[i].w)); }
  float light = dot(n, normalize(vec3(-.55, .62, .62))), shade = smoothstep(-.25, .95, light);
  vec3 paper = vec3(.925, .855, .705) - .06*(fine - .5) - .07*(rough - .5), ink = vec3(.22, .15, .10);
  vec3 wash = vC*(.90 + .30*(rough - .45)) + .05*(fine - .5); vec3 sea = mix(vec3(.37, .58, .66), vec3(.25, .45, .58), smoothstep(-.1, -1., h)); wash = mix(wash, sea + .07*(rough - .5), wet*step(vH.y, .5)); /* where a wash ends the paint is a little darker */ float edge = p*(1. - p)*4.;
  /* before the colors come all water is a thin gray wash, so that one can tell it from the land */ paper = mix(paper, paper*vec3(.74, .80, .84), max(wet, ice)*(.75 + .5*(rough - .5)));
  vec3 c = mix(paper, wash, p*.92)*(1. - .16*edge*(1. - uWhole));
  c *= mix(mix(.70, .58, p), 1.08, shade); /* hatching on the steep sides that lie in the shadow */ float slope = 1. - dot(n, normalize((viewMatrix*vec4(0., 0., 1., 0.)).xyz)); float hatch = line((d.x + d.y*.7 - d.z*.5)*95., .55)*smoothstep(.42, .18, shade)*(1. - wet); c = mix(c, ink, hatch*.34);
  float coast = (1. - smoothstep(.7, 1.9, abs(h)/max(fwidth(h), 1e-5)))*(1. - ice); float level = line(h/5., .45)*step(1.5, h)*(1. - ice), waves = wet*(line(h*3.4, .5))*.5; c = mix(c, ink, clamp(coast*.85 + level*.30 + waves*.45*(1. - vH.y), 0., 1.));
  float rim = 1. - max(0., dot(normalize(vN*.0 + normalize((viewMatrix*vec4(0., 0., 1., 0.)).xyz)), n)); c *= 1. - .22*smoothstep(.55, 1., rim);
  gl_FragColor = vec4(c, 1.); }` };

/** Where she wants to go: as in beach/aim.js, but for a place on a ball. */
class Aim {
  constructor(level) {
    this.level = level; this.game = level.game; this.spot = null; this.name = ''; this.quest = null; const s = this.game.settings.ball, me = this;
    this.is = { id: 'spot', get title() { return me.name ? `To: ${me.name}` : 'Your destination'; }, next: () => 'Follow the mark. Press B to change it', marks: () => { const m = level.compass.place(me.spot, 1.4, 'pin', (me.at ||= new V())); return [{ x: m.x, y: m.y, z: m.z, near: 5, label: me.name || 'Your destination' }]; } };
    if (s && [s.x, s.y, s.z].every(Number.isFinite)) { this.spot = new V(s.x, s.y, s.z).normalize(); this.name = String(s.name || ''); this.quest = this.is; }
  }
  set(d, name = '') { this.spot = d.clone().normalize(); this.name = name; this.quest = this.is; this.game.settings.ball = { x: +this.spot.x.toFixed(5), y: +this.spot.y.toFixed(5), z: +this.spot.z.toFixed(5), name }; this.game.save(); }
  clear() { if (!this.spot) return; this.spot = this.quest = null; this.name = ''; delete this.game.settings.ball; this.game.save(); }
  get far() { return apart(this.spot, this.level.top); }
  update() { const G = this.game, L = this.level; if (!this.spot || G.state !== 'play' || L.landing.mode !== 'still' || L.cavern.in || this.far > (this.name ? 11 : 7)) return; const name = this.name; this.clear(); G.hud.notice({ icon: 'flag', small: 'You are there', big: name || 'Your destination', gain: 5 }); }
}

/** The nearest dry place: what has been clicked may lie in the middle of a lake. */
function ashore(d) {
  const dry = (k) => onIce(k) || heightTo(k.x, k.y, k.z) > 0.6; if (dry(d)) return d; const a = new V(d.y, d.z, -d.x).cross(d).normalize(), b = new V().crossVectors(d, a), k = new V();
  for (let r = 3; r < 130; r += 3) for (let i = 0; i < 24; i++) { const t = i * 0.2618; k.copy(d).addScaledVector(a, Math.cos(t) * r / R).addScaledVector(b, Math.sin(t) * r / R).normalize(); if (dry(k)) return k.clone(); } return d;
}

export class WorldMap extends Toy {
  constructor(level) {
    super(level, 'worldmap'); this.aim = level.aim = new Aim(level); this.shown = new Set(this.#been()); this.full = this.game.noted('map_name') ? 1 : 0; this.t = 0; this.build = null; if (this.has) this.#opens(); // who found him before there was this map gets it when she is down there the next time
  }
  get has() { return this.game.noted('map_have'); }
  /** There is only this one, and no small one beside the picture (core/questpage.js) */
  get ball() { return true; }
  get story() { return this.level.story; }
  #been() { return this.story.places.filter((p) => this.story.been(p)).map((p) => p.id); }
  /** From now on it is a page of the menu */
  #opens() { const L = this.level; if (this.page) return; this.page = new MapPage(this); L.chart = this; /* then the quests have a button for it */ L.pages = [...(L.pages || [])]; const i = L.pages.findIndex((p) => p.id === 'quests'); L.pages.splice(i + 1, 0, this.page); }
  #give() { const G = this.game, L = this.level; G.note('map_have'); this.#opens(); G.hud.keys(L); G.audio.rustle?.(0.12); G.hud.notice({ icon: 'quest', small: 'You have a map now', big: 'Matti\u2019s map', gain: 5 }); G.hud.hint('Press B to look at Matti\u2019s map. Turn it with the mouse or with W A S D', 8); }
  update(dt) {
    const G = this.game, L = this.level, S = this.story; this.aim.update(); if (!this.has) { const free = G.noted('mat_found') && G.state === 'play' && L.landing.mode === 'still' && !S.matti.tell.on && !S.tell.on && !S.radio.busy && !S.grave && !G.hud.open && (S.matti.met || apart(L.top, S.peak) > 48); // if she runs off while he is talking, she has it when she is further away
      if (free && (this.t += dt) > 1.2) this.#give(); else if (!free) this.t = 0; return; }
    if (G.state === 'play' && !this.land) this.#draw(1.2); // a little of it in every picture, so that nobody waits when the page is opened
  }
  /** The ball itself, made piece by piece. `ms`: how long it may take, and without it, all that is left. */
  #draw(ms = 1e9) { this.build ||= this.#shape(); const t = performance.now(); while (performance.now() - t < ms) if (this.build.next().done) { this.build = null; return; } }
  *#shape() {
    const n = CELLS + 1, K = 6 * n * n, pos = new Float32Array(K * 3), nor = new Float32Array(K * 3), col = new Float32Array(K * 3), hs = new Float32Array(K * 2), ix = new Uint32Array(6 * CELLS * CELLS * 6), d = new V(), a = new V(), b = new V(), o = {}, c = [0, 0, 0], k2 = 2 / R; let i3 = 0;
    const mix = (r, g, b, k) => { c[0] += (r - c[0]) * k; c[1] += (g - c[1]) * k; c[2] += (b - c[2]) * k; }, high = (p, s) => { v.copy(d).addScaledVector(p, s).normalize(); return ground(v); };
    for (let s = 0; s < 6; s++) { const [e, f, g] = SIDES[s]; for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) {
      const k = s * n * n + j * n + i, p = TAN[i * STEP + 1], q = TAN[j * STEP + 1]; d.set(e[0] + f[0] * p + g[0] * q, e[1] + f[1] * p + g[1] * q, e[2] + f[2] * p + g[2] * q).normalize(); const { x, y, z } = d, low = heightTo(x, y, z), h = ground(d), ice = h !== low, salt = onSalt(d);
      put(d).toArray(pos, k * 3); a.set(y, z, -x).cross(d).normalize(); b.crossVectors(d, a); const da = (high(a, k2) - high(a, -k2)) / 4, db = (high(b, k2) - high(b, -k2)) / 4; u.copy(d).addScaledVector(a, -da * TALL).addScaledVector(b, -db * TALL).normalize().toArray(nor, k * 3);
      regions(hour(d) + noise3(x * 5.3 + 2, y * 5.3, z * 5.3) * 14, o); c[0] = 0.44 * o.morning + 0.83 * o.noon + 0.55 * o.dawn + 0.60 * o.evening + 0.40 * o.night; c[1] = 0.62 * o.morning + 0.70 * o.noon + 0.62 * o.dawn + 0.52 * o.evening + 0.46 * o.night; c[2] = 0.31 * o.morning + 0.43 * o.noon + 0.55 * o.dawn + 0.36 * o.evening + 0.60 * o.night;
      if (o.noon > 0.05) { mix(0.66, 0.50, 0.33, 0.75 * o.noon * riverAt(x, y, z)); mix(0.93, 0.80, 0.53, dunesAt(x, y, z)); } if (o.evening > 0.05) mix(0.58, 0.33, 0.22, 0.85 * bogAt(x, y, z)); if (o.night > 0.05) mix(0.88, 0.92, 0.95, coldAt(x, y, z)); mix(0.60, 0.53, 0.47, smooth(11, 24, h)); if (ice) mix(0.60, 0.80, 0.86, 1); if (salt) mix(0.95, 0.91, 0.90, 1); col.set(c, k * 3); hs[k * 2] = h; hs[k * 2 + 1] = ice ? 2 : salt ? 1 : 0;
      if (i < CELLS && j < CELLS) { ix.set([k, k + 1, k + n, k + 1, k + n + 1, k + n], i3); i3 += 6; } } yield; } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('aC', new THREE.BufferAttribute(col, 3)); G.setAttribute('aH', new THREE.BufferAttribute(hs, 2)); G.setIndex(new THREE.BufferAttribute(ix, 1)); this.land = G;
  }
  /** Everything for the picture: a small scene of its own with a renderer of its own. It is made when the page is opened for the first time. */
  stage() {
    if (this.view) return this.view; if (!this.land) this.#draw(); const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 20), ball = new THREE.Group(), mat = new THREE.ShaderMaterial({ ...LAND, uniforms: LAND.uniforms() }); r.domElement.setAttribute('role', 'img'); r.domElement.setAttribute('aria-label', 'Matti\u2019s map of this world, a ball that can be turned'); const key = new THREE.DirectionalLight(0xfff2dc, 2.6); key.position.set(-5, 6, 6); scene.add(ball, key, new THREE.HemisphereLight(0xfff6e6, 0x6b5a48, 1.5)); ball.add(new THREE.Mesh(this.land, mat));
    // A thin glow around it, as the air has it
    const air = new THREE.Mesh(new THREE.SphereGeometry(1.13, 64, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, vertexShader: 'varying vec3 vN; void main(){ vN = normalMatrix*normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec3 vN; void main(){ float k = max(0., -normalize(vN).z); gl_FragColor = vec4(.62, .78, .95, 1.)*pow(k, 2.2)*.9; gl_FragColor.a = pow(k, 2.2)*.55; }' })); scene.add(air);
    // The small drawings
    this.signs = new Map(); const tone = { arch: 0xb4593a, stones: 0xcdb999, lake: 0xa08468, trees: 0xdcd8c6, steps: 0x4b4a52, balance: 0xa98e74, round: 0xa08468, needle: 0x6d5f63, peak: 0xbfae98 }; for (const p of this.story.places) { const D = DRAWN[p.id], g = new THREE.Group(); if (!D) continue; const base = put(p.d); for (const t of this.level.things.list) { if (!D[0].test(t.kind.name) || apart(t.dir, p.d) > D[1]) continue; t.kind.parts.forEach((part, i) => { const m = new THREE.Mesh(part.far?.isBufferGeometry ? part.far : part.near, (this.inks ||= new Map()).get(p.id + i) || new THREE.MeshStandardMaterial({ color: i ? 0x7f9a5a : tone[p.id], roughness: 1, side: THREE.DoubleSide })); this.inks.set(p.id + i, m.material); t.matrix.decompose(m.position, m.quaternion, m.scale); const foot = R + heightTo(p.d.x, p.d.y, p.d.z); m.position.addScaledVector(p.d, -foot).multiplyScalar(LARGE / R).add(base); m.scale.multiplyScalar(LARGE / R); g.add(m); }); } g.visible = false; ball.add(g); this.signs.set(p.id, g); }
    // The way from her to where she wants to go: a row of dots
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0062, 10, 8), new THREE.MeshBasicMaterial({ color: 0xb3261e }), 90); dots.count = 0; dots.frustumCulled = false; ball.add(dots); return (this.view = { r, scene, cam, ball, mat, dots });
  }
  /** Where a quest leads to, as a direction from the middle of the ball. Usually the mark for it is moved so that one sees it over the horizon: not here. */
  where(q) { const C = this.level.compass; C.plain = true; let m; try { m = q?.marks?.()[0]; } finally { C.plain = false; } return m ? this.level.frame.ball(m.x, m.y ?? 0, m.z, new V()).normalize() : null; }
  /** All there is to see on it just now: { kind, d, text, name, say }. The first ones are the most important, their words are shown before those of others */
  points() {
    const L = this.level, G = this.game, S = this.story, out = [{ kind: 'me', d: L.top.clone(), text: '' }], f = L.log.followed, goal = !this.aim.spot && f && this.where(f); if (this.aim.spot) out.push({ kind: 'pin', d: this.aim.spot, text: this.aim.name || 'Your destination', say: 'Remove your destination' });
    const near = (d, m = 14) => out.some((o) => (o.kind === 'pin' || o.kind === 'goal') && apart(o.d, d) < m); if (goal) { const p = S.places.find((k) => apart(k.d, goal) < 14), m = L.log.marks(f)[0]; out.push({ kind: 'goal', d: goal, text: p ? this.nameOf(p) : m?.label || f.title, quest: f, say: f.title }); }
    for (const p of S.places) if (!near(p.d)) out.push({ kind: S.been(p) ? 'seen' : 'open', d: p.d, text: this.nameOf(p), name: S.been(p) ? p.name : 'the place on Matti\u2019s map', place: p });
    const T = L.landing.top; if (!near(T)) out.push({ kind: 'tern', d: T, text: 'Tern 2', name: 'Tern 2' }); if (L.corn?.on && !L.corn.rider) { const d = L.corn.on.clone().normalize(); if (apart(d, L.top) > 12) out.push({ kind: 'find', d, text: 'The donkeycorn', name: 'the donkeycorn' }); }
    for (const [note, name, where] of FOUND) if (G.noted(note)) { const d = where(L); if (!near(d)) out.push({ kind: 'find', d, text: name, name }); } if (G.noted('map_name')) for (const [name, d] of LANDS) if (!out.some((o) => o.kind !== 'me' && o.text && apart(o.d, d) < 10)) out.push({ kind: 'land', d, text: name }); return out;
  }
  nameOf(p) { return this.story.been(p) ? p.name : this.story.guess(p) + '?'; }
}

class MapPage {
  constructor(map) { this.id = 'map'; this.name = 'Map'; this.code = 'KeyB'; this.map = map; this.level = map.level; this.game = map.game; this.held = new Set(); }
  html() {
    const S = this.map.story, n = S.n, f = this.level.log.followed;
    return `<div class="chart ball"><div class="pts" aria-hidden="true"></div><p class="tip" hidden></p><p class="turn">Drag, or W A S D, to turn it</p><div class="zoom"><button data-z="1.35" aria-label="Closer">+</button><button data-z="0.74" aria-label="Further away">\u2212</button><button data-me>Where am I?</button></div></div><aside><h3>Your destination</h3><div class="aim" aria-live="polite"></div><h3>${this.game.noted('map_name') ? 'Matti\u2019s World' : 'Matti\u2019s map'}</h3><p class="small">${this.game.noted('map_name') ? 'The map is finished.' : `You\u2019ve been to ${n} of the nine places he drew. Each one you visit adds to the map.`}</p><div class="stops list">${S.places.map((p, i) => `<button data-place="${i}" class="${S.been(p) ? 'seen' : ''}"><span><b>${this.map.nameOf(p)}</b><small>${S.been(p) ? `Matti wrote \u201c${S.guess(p)}?\u201d` : 'Not visited yet'}</small></span></button>`).join('')}</div>${f ? '<h3>The quest you follow</h3><p class="small quest"><b></b><br><span></span></p>' : ''}</aside>`;
  }
  wire(el, menu, about) {
    const M = this.map, L = this.level, S = M.story, V3 = (this.v = M.stage()), box = (this.box = el.querySelector('.chart')), c = (this.c = V3.r.domElement); this.menu = menu; box.prepend(c); this.pts = box.querySelector('.pts'); this.tip = box.querySelector('.tip'); this.own = el.querySelector('.aim'); this.hot = null; this.spin = new V(); this.goTo = null; this.held.clear(); const f = L.log.followed; if (f) { el.querySelector('.quest b').textContent = f.title; el.querySelector('.quest span').textContent = f.next(); }
    this.#own(); this.#points(); const G = this.game, target = about?.quest && M.where(about.quest); this.#face(target || L.top, !target); this.far = 0;
    // What has been visited since she last looked at it gets its colors now, before her eyes
    const U = V3.mat.uniforms; this.fresh = []; S.places.forEach((p, i) => { const s = U.uSeen.value[i], been = S.been(p), old = M.shown.has(p.id); s.set(p.d.x, p.d.y, p.d.z, been && old ? SPREAD : 0); M.signs.get(p.id).visible = been && old; M.signs.get(p.id).scale.setScalar(1); if (been && !old) this.fresh.push({ s, p, t: -0.5 - this.fresh.length * 0.35 }); }); if (this.fresh.length && !target) this.#face(this.fresh[0].p.d, true); this.wholeTo = G.noted('map_name') ? 1 : 0; U.uWhole.value = M.full;
    this.size = new ResizeObserver(() => { this.w = box.clientWidth; this.h = box.clientHeight; if (this.w < 40) return; V3.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); V3.r.setSize(this.w, this.h); V3.cam.aspect = this.w / this.h; V3.cam.updateProjectionMatrix(); this.all = 1.17 / Math.sin(Math.atan(Math.tan(FOV * Math.PI / 360) * Math.min(1, this.w / this.h))); this.far = clamp(this.far || this.all, NEAREST, this.all); this.frame(0); }); this.size.observe(box);
    for (const b of el.querySelectorAll('[data-z]')) b.onclick = () => this.zoom(+b.dataset.z); el.querySelector('[data-me]').onclick = () => this.#turnTo(L.top, true); for (const b of el.querySelectorAll('[data-place]')) { const p = S.places[b.dataset.place]; b.onclick = () => { this.#turnTo(p.d); this.#aim(p.d, S.been(p) ? p.name : S.guess(p) + '?'); }; b.onpointerenter = b.onfocus = () => this.#point(this.list.find((o) => o.place === p) || null); b.onpointerleave = b.onblur = () => this.#point(null); }
    // Dragging turns it, and it goes on turning a little. A click without that is for whatever is under the mouse
    let drag = null; const at2 = (e) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.onpointerdown = (e) => { const [x, y] = at2(e); drag = { x, y, x0: x, y0: y, far: false, t: e.timeStamp }; this.spin.set(0, 0, 0); this.goTo = null; c.setPointerCapture(e.pointerId); };
    c.onpointermove = (e) => { const [x, y] = at2(e); if (!drag) { this.#point(this.#under(x, y)); return; } if (Math.hypot(x - drag.x0, y - drag.y0) > 4 && !drag.far) { drag.far = true; this.#point(null); } if (drag.far) { const k = 1 / this.#grip(), dx = (x - drag.x) * k, dy = (y - drag.y) * k / Math.cos(this.lean || 0), s = Math.max(0.004, (e.timeStamp - drag.t) / 1000); this.#roll(dx, dy); this.spin.lerp(w.set(dx / s, dy / s, 0), 0.5); drag.t = e.timeStamp; } drag.x = x; drag.y = y; };
    c.onpointerup = (e) => { const d = drag; drag = null; if (!d) return; if (d.far) { if (e.timeStamp - d.t > 90) this.spin.set(0, 0, 0); return; } this.spin.set(0, 0, 0); this.#click(...at2(e)); }; c.onpointercancel = () => { drag = null; }; c.onpointerleave = () => { if (!drag) this.#point(null); };
    c.onwheel = (e) => { e.preventDefault(); this.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * (e.ctrlKey ? 0.010 : 0.0018))); }; let was = 1; for (const k of ['gesturestart', 'gesturechange', 'gestureend']) c['on' + k] = null, c.addEventListener(k, (this['on_' + k] = (e) => { e.preventDefault(); if (k === 'gesturechange') this.zoom(e.scale / was); was = k === 'gesturechange' ? e.scale : 1; }));
    this.up = (e) => this.held.delete(e.code); this.off = () => this.held.clear(); addEventListener('keyup', this.up); addEventListener('blur', this.off); let last = performance.now(); const go = (t) => { if (!this.c) return; this.raf = requestAnimationFrame(go); this.frame(clamp((t - last) / 1000, 0, 0.1)); last = t; }; this.raf = requestAnimationFrame(go);
  }
  closed() { cancelAnimationFrame(this.raf); removeEventListener('keyup', this.up); removeEventListener('blur', this.off); for (const k of ['gesturestart', 'gesturechange', 'gestureend']) this.c?.removeEventListener(k, this['on_' + k]); this.size?.disconnect(); this.c?.remove(); const M = this.map; for (const p of M.story.places) if (M.story.been(p)) M.shown.add(p.id); M.full = this.wholeTo; this.c = this.size = null; this.level.log.shown = null; }
  /** The keys of the menu come here one by one: which ones are held is remembered, so that it turns evenly */
  key(e) { const k = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1 }[e.code]; if (k) { e.preventDefault(); this.held.add(e.code); this.goTo = null; this.spin.set(0, 0, 0); } else if (e.key === '+' || e.key === '=') this.zoom(1.25); else if (e.key === '-') this.zoom(0.8); }
  zoom(f) { if (!this.all) return; this.far = clamp(1 + (this.far - 1) / f, NEAREST, this.all); this.dirty = true; }
  /** How many pixels one radian is in front, so that the ground stays under the mouse */
  #grip() { return this.h / 2 / Math.tan(FOV * Math.PI / 360) / (this.far - 1); }
  #roll(x, y) { const b = this.v.ball.quaternion; b.premultiply(q0.setFromAxisAngle(Y, x)).premultiply(q0.setFromAxisAngle(X, y)).normalize(); this.dirty = true; }
  /** The turn that brings a place to the front. `way`: with the direction in which she looks at the top, otherwise with as little turning as possible */
  #facing(d, way, out = new Q()) {
    const L = this.level, z = v.copy(d).normalize(), up = way ? L.frame.ballWay(Math.sin(L.cat.yaw), 0, Math.cos(L.cat.yaw), w) : w.set(0, 1, 0).applyQuaternion(q0.copy(this.v.ball.quaternion).invert()); up.addScaledVector(z, -up.dot(z)); if (up.lengthSq() < 1e-6) up.set(z.y, z.z, -z.x).cross(z); up.normalize(); return out.setFromRotationMatrix(M4.makeBasis(u.crossVectors(up, z), up, z)).invert();
  }
  #face(d, way) { this.#facing(d, way, this.v.ball.quaternion); this.dirty = true; }
  #turnTo(d, way) { this.goTo = { q: this.#facing(d, way), from: this.v.ball.quaternion.clone(), t: 0 }; this.spin.set(0, 0, 0); }
  #own() { const A = this.map.aim, e = this.own; e.innerHTML = A.spot ? '<p class="small"><b></b><br><span></span></p><button class="link">Remove it</button>' : '<p class="small">Click anywhere on the map, and the way there will be marked for you.</p>'; if (!A.spot) return; e.querySelector('b').textContent = A.name || 'The place with the pin'; e.querySelector('span').textContent = `${Math.round(A.far)} m from here, marked until you get there`; e.querySelector('button').onclick = () => this.#aim(); }
  #aim(d, name) { const A = this.map.aim; if (d) A.set(name ? d : ashore(d), name); else A.clear(); this.#own(); this.#point(null); this.#points(); }
  #points() {
    const list = (this.list = this.map.points()); this.pts.textContent = ''; for (const o of list) { const e = (o.e = document.createElement('div')); e.className = 'pt ' + o.kind; if (o.kind === 'me') e.innerHTML = '<svg viewBox="-15 -15 30 30"><path d="M0-12 8.5 10 0 5.5-8.5 10z" fill="#d8352a" stroke="#fff6e3" stroke-width="2" stroke-linejoin="round"/></svg>'; else { e.append(document.createElement('i')); const s = document.createElement('span'); s.textContent = o.text; e.append(s); } o.p = put(o.d, o.kind === 'seen' ? 0 : 1); this.pts.append(e); }
    for (const o of list) o.wide = o.e.querySelector('span')?.offsetWidth || 0;
    // The way there, over the ground
    const T = list.find((o) => o.kind === 'pin' || o.kind === 'goal'), D = this.v.dots, me = list[0].d, a = T ? me.angleTo(T.d) : 0; let n = 0; if (T && a > 0.05 && a < Math.PI - 0.01) { const k = Math.min(90, Math.floor(a / 0.036)); for (let i = 1; i < k; i++) { const t = i / k, s = Math.sin(a); v.copy(me).multiplyScalar(Math.sin((1 - t) * a) / s).addScaledVector(T.d, Math.sin(t * a) / s).normalize(); put(v, 1.2, w); D.setMatrixAt(n++, M4.makeTranslation(w.x, w.y, w.z)); } D.instanceMatrix.needsUpdate = true; } D.count = n; D.material.color.set(T?.kind === 'pin' ? 0xb3261e : 0xb9791a); this.dirty = true;
  }
  /** What is under the mouse: something with a name, or nothing */
  #under(x, y) { let best = null, m = 17; for (const o of this.list) { if (!o.on || o.kind === 'me' || o.kind === 'land') continue; const d = Math.hypot(o.x - x, o.y - y), word = !o.mute && Math.abs(x - o.x) < o.wide / 2 && y < o.y - 8 && y > o.y - 27 ? 12 : 99, k = Math.min(d, word); if (k < m) { m = k; best = o; } } return best; }
  #point(o) { if (!this.c) return; if (o !== this.hot) { this.hot?.e.classList.remove('hot'); this.hot = o; o?.e.classList.add('hot'); this.dirty = true; } this.c.style.cursor = o ? 'pointer' : ''; this.#tip(); }
  #tip() { const o = this.hot, t = this.tip; t.hidden = !o?.on; if (!o?.on) return; t.textContent = o.say || `Mark the way to ${o.name.replace(/^The /, 'the ')}`; t.style.left = clamp(o.x, 110, this.w - 110) + 'px'; t.style.top = o.y + (o.y > this.h - 70 ? -64 : 16) + 'px'; }
  #click(x, y) {
    const o = this.#under(x, y); if (o) { if (o.kind === 'pin') this.#aim(); else if (o.quest) this.menu.show('quests', { quest: o.quest }); else this.#aim(o.d, o.place ? this.map.nameOf(o.place) : o.text); return; }
    const C = this.v.cam; v.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5).unproject(C).sub(C.position).normalize(); const b = C.position.dot(v), turn = q0.copy(this.v.ball.quaternion).invert(), way = v.clone(), hit = new V(); let r = 1; // the ground there may be a hill: a few steps, and it is exactly the place under the mouse
    for (let i = 0; i < 5; i++) { const k = b * b - C.position.lengthSq() + r * r; if (k < 0) { if (i) break; return; } hit.copy(C.position).addScaledVector(way, -b - Math.sqrt(k)).applyQuaternion(turn).normalize(); r = put(hit, 0, w).length(); } this.#aim(hit);
  }
  /** One picture. Nothing is drawn as long as nothing moves. */
  frame(dt) {
    if (!this.c || !this.w || !this.far) return; const { r, scene, cam, ball, mat } = this.v, H = this.held, on = (...k) => (k.some((c) => H.has(c)) ? 1 : 0), kx = on('KeyA', 'ArrowLeft') - on('KeyD', 'ArrowRight'), ky = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), S = this.spin;
    if (kx || ky) { this.push = Math.min(1, (this.push || 0.25) + dt * 3); const k = 1.5 * this.push * clamp((this.far - 1) / 2.4, 0.3, 1) * dt; this.#roll(kx * k, ky * k); } else this.push = 0; if (S.lengthSq() > 1e-4) { this.#roll(clamp(S.x, -7, 7) * dt, clamp(S.y, -7, 7) * dt); S.multiplyScalar(Math.exp(-3.4 * dt)); if (S.lengthSq() < 1e-3) S.set(0, 0, 0); }
    if (this.goTo) { const g = this.goTo, k = smooth(0, 1, (g.t += dt * 1.7)); ball.quaternion.slerpQuaternions(g.from, g.q, k); this.dirty = true; if (g.t >= 1) this.goTo = null; }
    for (const f of this.fresh) { f.t += dt; const k = smooth(0, 1, f.t / 1.8); f.s.w = SPREAD * k; const g = this.map.signs.get(f.p.id), up = smooth(0.5, 1.3, f.t); g.visible = up > 0; const base = put(f.p.d, 0, v); g.scale.setScalar(Math.max(0.001, up)); g.position.copy(base).multiplyScalar(1 - g.scale.x); this.dirty = true; } this.fresh = this.fresh.filter((f) => f.t < 1.9); const U = mat.uniforms.uWhole; if (U.value < this.wholeTo) { U.value = Math.min(1, U.value + dt * 0.45); this.dirty = true; }
    if (!this.dirty) return; this.dirty = false;
    // From far away one looks at the middle of it. The closer one comes the more one looks at the ground in front, and from the side, so that what stands there can be seen
    const k0 = clamp((this.all - this.far) / (this.all - NEAREST), 0, 1), lean = (this.lean = 0.80 * smooth(0.1, 1, k0)), mid = smooth(0, 0.6, k0), away = this.far - mid; cam.position.set(0, -Math.sin(lean) * away, mid + Math.cos(lean) * away); cam.lookAt(0, 0, mid); cam.updateMatrixWorld(); ball.updateMatrixWorld(); r.render(scene, cam);
    // The words lie over it. Where two would cover each other only the more important one is shown
    const busy = []; for (const o of this.list) {
      v.copy(o.p).applyQuaternion(ball.quaternion); const face = u.copy(v).normalize().dot(w.copy(cam.position).sub(v).normalize()), k = smooth(0.03, 0.22, face); o.on = k > 0.3; v.project(cam); o.x = (v.x * 0.5 + 0.5) * this.w; o.y = (0.5 - v.y * 0.5) * this.h; const e = o.e; e.style.opacity = k.toFixed(2); e.style.visibility = k > 0.01 ? '' : 'hidden'; e.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`;
      if (o.kind === 'me') { const L = this.level; L.frame.ballWay(Math.sin(L.cat.yaw), 0, Math.cos(L.cat.yaw), w).applyQuaternion(ball.quaternion); e.firstChild.style.transform = `rotate(${Math.atan2(w.x, w.y)}rad)`; if (o.on) busy.push([o.x - 16, o.y - 16, o.x + 16, o.y + 16]); continue; } if (!o.on) continue;
      const land = o.kind === 'land', y0 = o.y + (land ? -9 : -28), y1 = y0 + 19, x0 = o.x - o.wide / 2 - 3, x1 = o.x + o.wide / 2 + 3, hit = o !== this.hot && busy.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]); if (hit !== !!o.mute) { o.mute = hit; e.classList.toggle('mute', hit); } if (!hit) busy.push([x0, y0, x1, y1]); if (!land) busy.push([o.x - 7, o.y - 7, o.x + 7, o.y + 7]);
    } if (this.hot) this.#tip();
  }
}
