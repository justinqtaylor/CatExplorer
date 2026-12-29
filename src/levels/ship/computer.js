import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { Scene, wait } from './scene.js';
import { DECK } from './plan.js';

// The ship's computer, on the bridge. Whoever has a card (the note `card`, see table.js) sits down in the chair to the left of the captain, holds it to the reader, and goes through a short list. Every line of it does something that one can see.
// The first line is the one that counts: it makes Tern 2 ready (the note `tern_ready`). Before that the hatch beside her stays shut, see out.js. It is asked once and never again.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, F = DECK.bridge.y, UP = new V(0, 1, 0), v = new V(), w = new V();
/** Where she sits and which way she looks, and the two places on the floor that she gets up there from */
const FACE = 0.66, CHAIR = new V(1.94, F + 0.51, 7.27), RIGHT = new V(1.42, F, 7.62), LEFT = new V(2.42, F, 6.70), BY = [new V(1.35, F, 6.0), new V(2.9, F, 6.1)];
const ahead = (d, up, side = 0) => new V(CHAIR.x + Math.sin(FACE) * d - Math.cos(FACE) * side, F + up, CHAIR.z + Math.cos(FACE) * d + Math.sin(FACE) * side);
/** The arm with the reader: where it stands on the edge of the desk, and where the reader is, right in front of her chest */
const FOOT = new V(2.36, F + 0.785, 7.86), READ = ahead(0.262, 0.925);
/** From a place to look at, which has to be in the open, and from where */
const eye = (at, e, fov) => { const d = v.copy(e).sub(at), l = Math.hypot(d.x, d.z); return { at, yaw: Math.atan2(d.x, d.z), pitch: Math.atan2(d.y, l), dist: d.length(), fov }; };
/** Both of them, her card and the reader, the screen over her shoulder, and the big window */
const BOTH = eye(new V(1.46, F + 0.74, 7.08), new V(3.12, F + 1.34, 6.18), 45), CARD = eye(new V(2.02, F + 0.90, 7.40), new V(3.12, F + 1.16, 6.92), 38), DESK = eye(new V(2.094, F + 1.167, 7.961), new V(1.10, F + 1.66, 7.03), 20.5), WIDE = eye(new V(0.95, F + 1.2, 8.6), new V(1.62, F + 1.78, 5.45), 62);

const MONO = 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace', AMBER = '#ffc27a', DIM = '#a87434', GREEN = '#9df0a6', DARK = '#080503', CW = 1184, CH = 640, KEEP = 'catexplorer.lights';
const MOODS = ['DAY', 'EVENING', 'NIGHT'], SKIES = ['STARS', 'RAIN', 'SNOW'];
const SAY = {
  chair: ['This chair\u2019s yours now.', 'Dario put the card reader on an arm, so you can reach it from there.'],
  dario: 'I\u2019m down in the cargo hold, right next to Tern\u00a02. The pin\u2019s in her fuel valve. I\u2019ve got my hand on it.',
  ready: ['Then Tern\u00a02 is ready to go. Nobody\u2019s flown since Matti, and I\u2019m glad it\u2019s you who goes next.', 'Take the lift down to the cargo hold. The hatch is in the wall right beside the shuttle, and the lamp over it is green now.', 'Thank you for doing this for us. I\u2019ll keep your chair free.'],
  light: 'Did you just turn the lights down in the commons? It\u2019s nice like that. Leave it for a while.',
};

/** Flat, with round corners, from its middle */
function slab(W, H, d, r) { const a = W / 2, c = H / 2, s = new THREE.Shape(); s.moveTo(-a + r, -c); s.absarc(a - r, -c + r, r, -PI / 2, 0); s.absarc(a - r, c - r, r, 0, PI / 2); s.absarc(-a + r, c - r, r, PI / 2, PI); s.absarc(-a + r, -c + r, r, PI, PI * 1.5); return new THREE.ExtrudeGeometry(s, { depth: d, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 6 }); }

/** The lamp over the hatch that leads to Tern 2: red, and green from the moment when she is ready */
class Lamp {
  constructor(scene) {
    const a = (255 * PI) / 180, g = (this.group = new THREE.Group()), soft = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), G = x.createRadialGradient(32, 32, 1, 32, 32, 32); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(0.25, 'rgba(255,255,255,.34)'); G.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = G; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }, add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.userData.noWall = true; g.add(o); return o; };
    g.position.set(Math.sin(a) * 8.1, DECK.hold.y + 2.46, Math.cos(a) * 8.1); g.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a)); // it looks into the room, like the hatch, see lock.js
    add(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 24).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: 0x55595a, roughness: 0.5, metalness: 0.4 })).position.z = 0.025; this.glass = add(new THREE.SphereGeometry(0.058, 24, 12, 0, PI * 2, 0, PI / 2).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: 0 })); this.glass.position.z = 0.048;
    this.halo = add(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: soft(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.halo.position.z = 0.012; this.front = add(new THREE.PlaneGeometry(0.5, 0.5), this.halo.material); this.front.position.z = 0.115; scene.add(g);
  }
  set(ready, time) { const k = ready ? 0.86 + 0.14 * Math.sin(time * 2.4) : 1; this.glass.material.color.setRGB(...(ready ? [0.5 * k, 5 * k, 1.1 * k] : [2.6, 0.18, 0.08])); this.halo.material.color.setRGB(...(ready ? [0.05 * k, 0.62 * k, 0.16 * k] : [0.20, 0.012, 0.004])); }
}

export class Computer extends Scene {
  constructor(level) {
    super(level, 'computer'); this.crew = level.crew; this.exit = 'Get up'; this.row = 0; this.page = null; this.k = 0; this.beat = true; this.told = false; let m = [0, 0]; if (this.game.noted('card')) try { m = (sessionStorage.getItem(KEEP) || '0,0').split(',').map((k) => clamp(+k || 0, 0, 2)); } catch { /* then it is day */ }
    level.mood = { commons: m[0], bridge: m[1] ?? 0 }; this.glow = new Glow(level.scene, GOLD, { r: 0.2, k: 0.9 }); this.nobody = { name: '', who: '', P: { voice: 120 }, floor: F, eyes: new V(), f: { pos: CHAIR }, word: 0, gaze: 0 }; if (this.game.noted('card')) this.#build();
  }
  get ready() { return this.game.noted('tern_ready') || this.game.noted('out'); }
  /** For the quest in out.js, as long as she is not ready */
  get next() { return this.level.drift.floating ? 'Wait until the engines are running again. Then you can use the ship\u2019s computer on the bridge' : this.on ? (this.read ? (this.page === 'tern' ? 'Choose GET HER READY on the screen' : 'Choose TERN 2 on the screen') : 'Hold the card to the reader') : `${this.cat.pos.y > F - 1 ? 'Sit' : 'Go up to the bridge and sit'} down in the empty chair to the left of the captain. Your card opens the ship\u2019s computer there`; }
  marks() { const k = this.level.lead(new V(CHAIR.x, F + 0.95, CHAIR.z), 'The empty chair to the left of the captain'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.4, label: k.label }]; }

  // ---- what stands there
  #build() {
    if (this.arm) return; const L = this.level, g = (this.arm = new THREE.Group()), mat = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), steel = mat(0x8d9092, 0.35, 0.8), black = mat(0x191a1b, 0.8), gray = mat(0x7c817a, 0.55, 0.15), add = (geo, k, to = g) => { const o = new THREE.Mesh(geo, k); o.userData.noWall = true; to.add(o); return o; };
    // A clamp on the wooden edge, a thin arm that can be bent, and the reader at its end
    const c = add(new THREE.BoxGeometry(0.046, 0.05, 0.06), black); c.position.copy(FOOT); c.rotation.y = 0.838; const back = v.set(Math.sin(FACE), 0, Math.cos(FACE)).clone(), end = READ.clone().addScaledVector(back, 0.03).add(w.set(0, -0.012, 0)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([FOOT.clone(), FOOT.clone().add(w.set(-0.012, 0.10, -0.015)), FOOT.clone().lerp(end, 0.45).setY(F + 0.985), end.clone().addScaledVector(back, 0.055).add(w.set(0, 0.012, 0)), end]), 40, 0.0065, 8), steel);
    const b = (this.box = new THREE.Group()); b.position.copy(READ); b.rotation.y = FACE + PI; g.add(b); add(slab(0.092, 0.074, 0.022, 0.008), gray, b).position.z = -0.026; const k = document.createElement('canvas'); k.width = 256; k.height = 200; const x = k.getContext('2d'); x.fillStyle = '#1d1f20'; x.fillRect(0, 0, 256, 200); x.strokeStyle = '#d9d3c0'; x.lineWidth = 6; x.strokeRect(58, 62, 140, 88); x.fillStyle = '#d9d3c0'; x.fillRect(58, 82, 140, 16); x.font = `700 34px ${MONO}`; x.textAlign = 'center'; x.fillText('CARD', 128, 188); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    add(new THREE.PlaneGeometry(0.078, 0.060), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), b).position.set(0, -0.002, 0.0003); this.led = add(new THREE.BoxGeometry(0.056, 0.009, 0.0285), new THREE.MeshBasicMaterial({ color: 0 }), b); this.led.position.set(0, 0.0415, -0.013); /* on top of it, so that one sees it from every side */
    // The screen: a picture of its own in front of the one of the star camera
    const own = L.picture.world.spots?.find((s) => s[1] === 'stars'); if (own) {
      const [, , at, r, u] = own, R = new V(...r), U = new V(...u), n = new V().crossVectors(R, U).normalize(), P = [], I = [0, 1, 2, 0, 2, 3]; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.fromArray(at).addScaledVector(R, i).addScaledVector(U, j).addScaledVector(n, 0.0014); P.push(v.x, v.y, v.z); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex(I);
      const s = document.createElement('canvas'); s.width = CW; s.height = CH; this.pen = s.getContext('2d'); this.face = new THREE.CanvasTexture(s); this.face.anisotropy = 8; this.face.colorSpace = THREE.NoColorSpace; this.lit = { value: 0 };
      this.screen = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uMap: { value: this.face }, uLit: this.lit }, side: THREE.DoubleSide, transparent: true, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform sampler2D uMap; uniform float uLit; void main(){ vec3 c = texture2D(uMap, vU).rgb; c = c*c; vec2 q = vU - .5; float px = fwidth(vU.y)*320.; c *= mix(1., .86 + .14*cos(vU.y*320.*6.2832), smoothstep(.7, .2, px)); c *= 1. - dot(q, q)*.45; gl_FragColor = vec4(c*1.35 + vec3(.004, .003, .002), uLit); }' })); this.screen.userData.noWall = true; this.screen.frustumCulled = false; this.screen.visible = false; L.scene.add(this.screen);
    }
    L.scene.add(g); this.lamp = new Lamp(L.scene); this.eyesAt = own ? new V(...own[2]) : ahead(1.3, 0.9);
  }

  // ---- what it says on the screen
  /** The list: what each line is called, what it says on the right, what the button says, and what it does */
  get rows() {
    const L = this.level, G = this.game, M = L.mood, R = L.film, D = L.drift, ok = this.ready, sky = R?.want ? (R.snowy ? 2 : 1) : 0;
    if (this.page === 'tern') return ok ? [{ t: 'BACK', say: 'Back to the list', go: () => this.#turn(null) }] : [{ t: 'GET HER READY', say: 'Get Tern\u00a02 ready', go: () => this.#frees() }, { t: 'BACK', say: 'Back to the list', go: () => this.#turn(null) }];
    if (this.page === 'mail') return [{ t: 'BACK', say: 'Back to the list', go: () => this.#turn(null) }];
    return [
      { t: 'TERN 2', r: ok ? 'READY' : 'NOT READY', hot: !ok, say: ok ? 'Look at Tern\u00a02' : 'Choose Tern\u00a02', go: () => this.#turn('tern') },
      { t: 'LIGHT IN THE COMMONS', r: MOODS[M.commons], say: 'Change the light in the commons', go: () => this.#light('commons') },
      { t: 'LIGHT ON THE BRIDGE', r: MOODS[M.bridge], say: 'Change the light on the bridge', go: () => this.#light('bridge') },
      { t: 'BIG WINDOW', r: SKIES[sky], say: ['Let it rain in the big window', 'Let it snow in the big window', 'Show the stars again'][sky], go: () => this.#window((sky + 1) % 3) },
      { t: 'ENGINES', r: D.phase === 'warn' ? `REST IN ${Math.max(1, Math.ceil(10 - D.t))}` : D.phase === 'way' ? 'UNDER WAY' : 'AT REST', say: 'Give the engines a rest', go: () => this.#rests() },
      { t: 'MAIL', r: G.noted('dish') ? 'CONNECTED' : 'NO CONNECTION', say: 'Look at the mail', go: () => this.#turn('mail') },
      { t: 'GET UP', say: 'Get up', go: () => { this.bye = true; } },
    ];
  }
  /** What stands over the lines of a page. Each: what, and what about it */
  get facts() {
    const G = this.game, ok = this.ready, n = this.checks ?? (ok ? 9 : 0); if (this.page === 'mail') return G.noted('dish') ? [['CONNECTION', 'EARTH'], ['LAST LETTER', 'TODAY'], ['', 'FOUR YEARS OF MAIL HAVE COME IN']] : [['CONNECTION', 'NONE'], ['LAST LETTER', '1,461 DAYS AGO'], ['', 'THE DISH HAS TO BE TURNED BY HAND,'], ['', 'FROM OUTSIDE. TERN 2 CAN DO THAT']];
    return [['PIN', n > 0 ? 'IN' : '-'], ['AIR', n > 1 ? 'FULL' : '-'], ['PILOT', n > 2 ? 'FLIES HERSELF' : '-'], ['CARD', n > 3 ? 'CREW, NIGHT WATCH' : '-'], ['HATCH', n > 4 ? 'OPENS WITH YOUR CARD' : 'LOCKED']];
  }
  #draw() {
    const x = this.pen, s = this.level.time, late = 1355 * 60 + s, z = (k) => String(Math.floor(k)).padStart(2, '0'), say = (t, a, b, c, size, how = 'left', thick = 600) => { x.fillStyle = c; x.textAlign = how; x.textBaseline = 'middle'; x.font = `${thick} ${size}px ${MONO}`; x.fillText(t, a, b); }; if (!x) return; x.fillStyle = DARK; x.fillRect(0, 0, CW, CH);
    say(this.page === 'tern' && this.read ? 'TERN 2' : this.page === 'mail' && this.read ? 'MAIL' : 'KITTIWAKE', 40, 50, AMBER, 46, 'left', 800); say(`DAY 4018   ${z((late / 3600) % 24)}:${z((late / 60) % 60)}`, CW - 40, 50, DIM, 34, 'right'); x.fillStyle = DIM; x.fillRect(36, 88, CW - 72, 3);
    if (!this.read) { say('NIGHT WATCH', CW / 2, 230, AMBER, 70, 'center', 800); if (this.beat) say('HOLD YOUR CARD TO THE READER', CW / 2, 340, AMBER, 44, 'center'); x.strokeStyle = DIM; x.lineWidth = 5; x.strokeRect(CW / 2 - 90, 420, 180, 116); x.fillStyle = DIM; x.fillRect(CW / 2 - 90, 446, 180, 22); this.face.needsUpdate = true; return; }
    if (this.hello > 0) { say('CARD READ', CW / 2, 220, GREEN, 46, 'center'); say('CREW, NIGHT WATCH', CW / 2, 310, AMBER, 70, 'center', 800); say('GOOD EVENING', CW / 2, 410, AMBER, 46, 'center'); this.face.needsUpdate = true; return; }
    const L = this.rows, page = this.page, H = 62, facts = page ? this.facts : [], top = page ? 430 + (L.length < 2 ? H : 0) : 130; facts.forEach(([a, b], i) => { say(a, 60, 140 + i * 56, DIM, 38); say(b, a ? 420 : 60, 140 + i * 56, page === 'tern' && b !== '-' && b !== 'LOCKED' ? GREEN : AMBER, 38); });
    L.forEach((k, i) => { const y = top + i * H + 10, on = i === this.row; if (on) { x.fillStyle = AMBER; x.fillRect(36, y - 29, CW - 72, 58); } const c = on ? '#1a0f04' : AMBER; say(k.t, 60, y + 2, c, 42, 'left', on ? 800 : 600); if (k.r) say(k.r, CW - 60, y + 2, on ? c : k.hot ? (this.beat ? '#ff9a5a' : DIM) : k.r === 'READY' ? GREEN : DIM, 40, 'right', on || k.hot ? 800 : 600); });
    say('W S  UP, DOWN     CLICK  CHOOSE', CW / 2, CH - 50, DIM, 26, 'center'); this.face.needsUpdate = true;
  }

  // ---- the cat in the chair
  target(p) {
    const L = this.level, d = Math.hypot(p.pos.x - CHAIR.x, p.pos.z - CHAIR.z); if (!this.arm || p.host || this.rest > 0 || L.drift.phase !== 'way' || L.captain?.phase || L.asking || d > 1.55 || Math.abs(p.pos.y - F) > 0.8) return null;
    return { pos: v.copy(CHAIR).clone(), label: 'Sit down at the ship\u2019s computer', range: 1.7, weight: this.ready ? (d < 1 ? -0.9 : 0) : -1.8, act: () => this.#sit(p) };
  }
  #sit(p) {
    const on = p.pos.distanceTo(CHAIR) < 0.4, seat = p.pos.distanceTo(RIGHT) < p.pos.distanceTo(LEFT) ? RIGHT : LEFT, C = this.crew.captain; this.read = false; this.page = null; this.row = 0; this.hello = 0; this.checks = null; this.floor_ = seat; this.begin(p, C, this.#tale(p, on), { seat, by: BY, watch: [new V(2.75, F, 5.9), new V(1.1, F, 5.7)], shot: BOTH }); if (on) { this.base = CHAIR.y; this.sits = true; this.toward = FACE; }
  }
  look(o) { super.look(o); this.view.fov = o.fov || 40; this.ease = 0.7; }
  *#tale(p, on) {
    const G = this.game, C = this.crew.captain, first = !G.noted('comp_card'); this.#turns(true); if (!on) { yield* this.walk(p); this.eyes = null; yield* this.leap(p, CHAIR, { yaw: FACE }); } this.toward = FACE; yield wait(0.4);
    if (first && !this.told) { yield this.say(SAY.chair, null, { last: 'Continue' }); this.told = true; }
    this.look(CARD); this.eyes = READ; if (first) yield this.choose('Hold the card to the reader'); else yield wait(0.7); yield* this.#reads(p); this.#turns(false); this.look(DESK); this.eyes = this.eyesAt; this.hello = 1.7; this.read = true; if (first) G.note('comp_card'); this.#draw(); yield () => !(this.hello > 0); yield* this.#list(p);
  }
  /** The captain turns her chair to her, and back again to her own work */
  #turns(on) { const s = this.crew.captain; s.head = on ? Math.atan2(CHAIR.x - s.f.pos.x, CHAIR.z - s.f.pos.z) : 0; s.talks = on; if (!on) s.word = 0; this.soul = on ? s : this.nobody; }
  /** She leans forward until the card lies against the reader. The lamp on it turns green */
  *#reads(p) {
    const b = this.level.table?.badge?.hang, A = this.game.audio, dir = new V(Math.sin(FACE), 0, Math.cos(FACE)); let go = 0.03; if (b) { b.updateWorldMatrix(true, false); go = clamp(v.set(0, -0.03, 0).applyMatrix4(b.matrixWorld).sub(READ).negate().dot(dir) - 0.002, 0, 0.09); } const from = p.pos.clone(), to = from.clone().addScaledVector(dir, go); let t = 0;
    yield (dt) => { p.pos.lerpVectors(from, to, smooth(0, 0.45, (t += dt))); return t > 0.6; }; this.state = 1; this.level.sound.tap(); A.tone({ f: 880, f1: 880, t: 0.09, g: 0.05, wet: 0.4 }); A.tone({ f: 1318, f1: 1318, t: 0.16, g: 0.05, delay: 0.11, wet: 0.5 }); yield wait(0.75); t = 0; yield (dt) => { p.pos.lerpVectors(to, from, smooth(0, 0.5, (t += dt))); return t > 0.5; }; p.pos.copy(from);
  }
  /** W and S go through the list, and a click chooses. She stays in the chair until she gets up */
  *#list(p) {
    const G = this.game; this.picks = true; for (;;) {
      let push = 1, t = 0; const at = this.rows[this.row]; if (!at) this.row = 0; yield (dt, input) => {
        t += dt; const L = this.rows, m = input.move, y = Math.abs(m.y) > 0.5 ? Math.sign(m.y) : 0, z = Math.sign(input.zoom || 0), was = this.row; if (y && y !== push) this.row = clamp(this.row - y, 0, L.length - 1); if (z) this.row = clamp(this.row + z, 0, L.length - 1); push = y; if (was !== this.row) { G.audio.tick(1); this.#draw(); if (this.wide) this.#near(); } if (G.state === 'play') G.hud.prompt(L[this.row].say); this.idle = t > 14; if (t < 0.25 || !input.hit('act')) return false; this.idle = false; return true;
      };
      p.swat(); this.level.sound.tap(); yield wait(0.12); const go = this.rows[this.row].go(); if (go?.next) yield* go; this.#draw(); if (this.bye) return;
    }
  }
  #near() { this.wide = 0; this.look(DESK); }
  /** To another page, and from there back to the line she came from */
  #turn(page) { if (page) { this.was = this.row; this.row = 0; } else this.row = this.was || 0; this.page = page; }
  #far(secs) { this.wide = secs; this.look(WIDE); }

  // ---- what the lines do
  /** One thing after the other is checked, and then the hatch beside her opens with a card */
  *#frees() {
    const G = this.game, L = this.level, A = G.audio, C = this.crew; for (let i = 1; i <= 5; i++) { this.checks = i; this.#draw(); A.tone({ f: i < 5 ? 660 : 990, t: 0.08, g: 0.035, wet: 0.4 }); if (i === 4) L.out?.unlock?.(); yield wait(i < 5 ? 0.5 : 0.9); }
    if (!this.ready) { G.note('tern_ready'); L.log.moved('ship:tern'); } A.whump(0.3); G.hud.notice({ icon: 'done', small: 'Her hatch opens with your card', big: 'Tern\u00a02 is ready', gain: 5 }); this.checks = null; this.#draw(); yield wait(1.0);
    if (!C.bench.away) yield* this.#air('bench', 'Dario, over the intercom', SAY.dario); this.#turns(true); this.look(BOTH); this.eyes = null; yield wait(0.7); yield this.say(SAY.ready, null, { last: 'Continue' }); this.#turns(false); this.#turn(null); this.row = 6; this.eyes = this.eyesAt; this.look(DESK);
  }
  /** Somebody who is not here says one line, and it comes out of the speaker */
  *#air(who, name, text) { const o = this.nobody, s = this.crew[who]; Object.assign(o, { who, name, P: s.P }); this.level.sound.speaker(); yield this.say([text], null, { last: 'Continue' }); }
  *#light(k) {
    const L = this.level, G = this.game, M = L.mood; M[k] = (M[k] + 1) % 3; try { sessionStorage.setItem(KEEP, `${M.commons},${M.bridge}`); } catch { /* then it is only for now */ } if (k === 'bridge') this.#far(3.2);
    else if (M.commons && !G.noted('comp_light')) { G.note('comp_light'); this.#draw(); yield wait(0.7); yield* this.#air('renzo', 'Renzo, over the intercom', SAY.light); }
  }
  #window(k) { this.level.toys.find((t) => t.id === 'keys')?.shows(k); this.#far(k === 0 ? 5 : 9); }
  /** Whenever she likes. The engine room says so, and ten seconds later she floats out of her chair */
  #rests() { const L = this.level, D = L.drift, ok = D.phase === 'way' && !L.parting; L.sound.intercom(ok); this.game.hud.hint(`Engine room: "${ok ? 'All right. The engines rest in ten seconds.' : 'We\u2019re already shutting them down. Hold on to something.'}"`, 4); if (ok) L.later(1.2, () => D.ring()); }

  hops(p) { const q = this.floor_ || RIGHT, x = q.x - p.pos.x, z = q.z - p.pos.z, l = Math.hypot(x, z) || 1; p.vel.set((x / l) * 1.9, 1.7, (z / l) * 1.9); }
  left(p) { this.#turns(false); this.wide = 0; this.hello = 0; this.checks = null; this.after = 2.5; p.model.purr = 0; }

  update(dt) {
    super.update(dt); const L = this.level, G = this.game, p = this.cat; if (!this.arm) { if (G.noted('card') && L.crew.captain) this.#build(); else return; }
    const at = G.camera.position.y, here = at > F - 1.5; this.lamp.group.visible = at < DECK.commons.y - 6; this.lamp.set(this.ready, L.time); this.arm.visible = here; this.glow.at(v.copy(READ).setY(F + 0.95), here && !this.ready && !this.on && p.pos.distanceTo(CHAIR) > 1.3, dt); if (this.on) { L.crew.quiet = Math.max(L.crew.quiet, 1); if (this.hello > 0) this.hello -= dt; if (this.wide > 0 && (this.wide -= dt) <= 0) this.#near(); } else if (this.after > 0) this.after -= dt; else if (this.read) this.read = false; if (!this.on) this.state = 0;
    this.led.material.color.setRGB(...(this.state ? [0.25, 3.2, 0.7] : this.beat ? [3.4, 1.5, 0.12] : [1.2, 0.5, 0.05])); const show = this.on || this.after > 0 || !this.ready; this.lit.value = damp(this.lit.value, show ? 1 : 0, 5, dt); this.screen.visible = here && this.lit.value > 0.01; if ((this.tick = (this.tick || 0) - dt) < 0 && this.screen.visible) { this.tick = 0.55; this.beat = !this.beat; this.#draw(); }
  }
  markers() { return this.arm ? [{ pos: this.level.lead(new V(CHAIR.x, F + 0.95, CHAIR.z), '').pos, label: 'The ship\u2019s computer' }] : []; }
}
