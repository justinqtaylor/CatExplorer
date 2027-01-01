import * as THREE from 'three';
import { Toy } from '../toy.js';
import PLAN from './lab.json';
import { DECK, P, where } from './plan.js';
import { place } from './furnish.js';
import { lab } from './below.js';
import { Later } from './later.js';
import { PROBES } from './picture.js';
import { medal } from './cameos.js';
import { CARD, Chair, Lens, Sen } from './sen.js';
import FACE from './people/sen_face.avif?url';

// Deck 3, the laboratory, and the last one that opens. One large room: the examination table right behind the door, a long bench and a warm computer to the right, a bed and a chair on rails to the left.
// What stands where is in lab.json, the deck itself comes from tools/ship/lab.py, and what one does there is in sen.js.

const V = THREE.Vector3, PI = Math.PI, K = DECK.lab, Y = K.y;
const free = (game) => game.noted('hom_done') && game.noted('cab_in');
export const cards = (game) => (free(game) && game.noted('lab_call') ? [CARD()] : []);
const SAY = { captain: ['This is the captain. The laboratory\u2019s open now, too, and Dr. Sen would like to meet the cat.'], sen: ['It\u2019s only a checkup. Everybody gets one, and it doesn\u2019t hurt.'] };

// What each kind of thing is made of: [x, z, half width, half depth, from, to, tag] in its own frame, with its back at +z
const legs = (w, d, h) => [-1, 1].flatMap((s) => [-1, 1].map((r) => [s * (w / 2 - 0.05), r * (d / 2 - 0.05), 0.025, 0.025, 0, h, 'nocam']));
const SHAPE = {
  exam: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h + 0.005]], scale: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0, d / 2 + 0.02, 0.13, 0.03, 0.28, 0.43, 'nocam']],
  glass: (w, h, d) => [[0, -0.06, w / 2, d / 2 + 0.05, 0, 0.89], [0, 0.065, w / 2, d / 2 - 0.065, 0.89, h]],
  bench: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [0, d / 2 - 0.08, w / 2 - 0.05, 0.085, 1.32, 1.93, 'nocam'], [-0.55, 0.02, 0.07, 0.10, h, h + 0.30, 'nocam'], [0.05, 0.02, 0.17, 0.17, h, h + 0.25, 'nocam'], [0.91, 0.02, 0.38, 0.11, h, h + 0.40, 'nocam'], [-1.45, -0.02, 0.17, 0.05, h, h + 0.15, 'nocam']],
  stool: (w, h) => [[0, 0, w / 2 - 0.03, w / 2 - 0.03, h - 0.07, h, 'nocam'], [0, 0, 0.04, 0.04, 0, h - 0.07, 'nocam'], [0, 0, 0.12, 0.12, 0, 0.02, 'nocam']],
  machine: (w, h, d) => [[0, 0, w / 2, d / 2, 0, h], [-0.10, -0.02, 0.40, 0.28, h, h + 0.055, 'soft']],
  bed: (w, h, d) => [[0, 0, w / 2, d / 2, 0.30, h, 'soft'], ...[-1, 1].map((s) => [s * w / 2, 0, 0.03, d / 2, 0, s > 0 ? 1.0 : 0.86, 'nocam'])],
  watch: (w, h) => [[0, 0, 0.22, 0.18, 0, 0.13, 'nocam'], [0, 0.06, 0.04, 0.04, 0, h, 'nocam'], [0, 0, w / 2, 0.17, 0.92, h, 'nocam']],
  swing: (w, h, d) => [[0, 0, w / 2, d / 2, 0, 0.06], ...[-1, 1].flatMap((s) => [[s * 0.26, 0, 0.03, d / 2 - 0.05, 0.10, 0.23, 'nocam'], [0, s * (d / 2 - 0.06), 0.28, 0.035, 0.06, 0.25, 'nocam']]), [w / 2 - 0.06, d / 2 - 0.10, 0.03, 0.03, 0, 1.25, 'nocam']],
  seeds: (w, h, d) => [[0, 0, w / 2, d / 2, h - 0.04, h], [0, 0, w / 2 - 0.05, d / 2 - 0.05, 0.22, 0.48, 'nocam'], [-0.06, 0.06, 0.88, 0.22, h, h + 0.08, 'nocam'], [0, 0.06, w / 2 - 0.03, 0.13, h + 0.59, h + 0.67, 'nocam'], ...legs(w, d, h - 0.04)],
  screen: (w, h, d) => [[0, 0, w / 2, d / 2 - 0.04, 0.05, h]], wait: (w, h) => [[0, 0.02, w / 2, 0.24, 0.33, 0.43], [0, 0.29, w / 2, 0.06, 0.43, h, 'nocam']],
};
/** What stops her */
export function beds(add) { for (const o of PLAN.things) for (const [x, z, hx, hz, y0, y1, tag = o.k] of SHAPE[o.k]?.(...o.size) || [[0, 0, o.size[0] / 2, o.size[2] / 2, 0, o.size[1]]]) { const k = lab(o.id, x, 0, z), u = Y + (o.lift || 0), b = add({ x: k.at.x, z: k.at.z, hx, hz, yaw: k.yaw, bottom: u + y0, top: u + y1, tag }); if (tag === 'soft') b.foot = 'soft'; } }

/** The stars behind the round window over the bed, see outside.js */
function pane(level, group) {
  const O = level.picture.outside.disc, q = PROBES.lab[2], { vertexShader, fragmentShader, uniforms } = O.material, m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, depthWrite: false, uniforms: { ...uniforms, uCube: q.cube, uCubeK: q.k, uProbe: { value: q.at }, uRoom: { value: q.room } } }), d = new THREE.Mesh(new THREE.CircleGeometry(PLAN.pane.r + 0.03, 40), m), k = place([PLAN.pane.on[0], P.hull + 0.18, PLAN.pane.on[1]], 'lab', PLAN.pane.y); d.position.set(k.x, k.y, k.z); d.rotation.y = k.yaw + PI; d.renderOrder = -3; d.name = 'round window'; group.add(d);
}
/** Two sheets on the wall: the letters one has to read from far away, and next to them how a cat is put together, which she has drawn herself */
function sheets(group) {
  const put = (w, h, draw, on, y) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.round(w * 1000); c.height = Math.round(h * 1000); x.fillStyle = '#e9e4d2'; x.fillRect(0, 0, c.width, c.height); draw(x, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })), q = place(on, 'lab', y); m.position.set(q.x, q.y, q.z); m.rotation.y = q.yaw + PI; m.name = 'sheet on the wall'; group.add(m); };
  put(0.52, 0.80, (x, w) => { x.fillStyle = '#1b1c1d'; x.textAlign = 'center'; x.textBaseline = 'middle'; let y = 118; for (const [t, s] of [['K', 190], ['I T', 130], ['T I W', 92], ['A K E S', 68], ['O R T N P', 50], ['L C E H U D', 38], ['P W A N S O K', 29]]) { x.font = `700 ${s}px Arial, Helvetica, sans-serif`; x.fillText(t, w / 2, y); y += s * 0.52 + 46; } }, [1, P.hull - 0.040, -2.35], 1.72);
  put(0.90, 0.62, (x, w, h) => {
    x.strokeStyle = x.fillStyle = '#2b3b58'; x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; const go = (p, f) => { x.beginPath(); const q = new Path2D(p); f ? x.fill(q) : x.stroke(q); };
    go('M300 250C360 214 520 214 590 240C640 256 660 300 652 350L640 470M620 350L606 470M300 250C272 268 268 300 276 340L284 470M320 350L316 470M316 350C420 384 540 380 620 350M300 250C286 214 262 196 232 192C196 188 164 210 160 244C158 274 186 292 220 292C246 292 266 286 280 276M176 206L170 160L206 192M236 192L256 152L270 204M650 270C720 250 742 190 716 130C708 110 690 112 690 130'); x.beginPath(); x.arc(190, 236, 7, 0, 7); x.fill();
    x.font = '30px "Bradley Hand", "Segoe Print", Noteworthy, cursive'; x.textAlign = 'left'; x.lineWidth = 2; const note = (t, a, b, c, d) => { x.fillText(t, a, b); x.beginPath(); x.moveTo(c, d); x.lineTo(a > c ? a - 8 : a + x.measureText(t).width + 8, b - 10); x.stroke(); }; note('whiskers', 24, 330, 172, 262); note('ears: 2', 330, 120, 262, 176); note('spine: very flexible', 400, 178, 470, 222); note('tail', 780, 150, 726, 160); note('paws: 4', 400, 530, 324, 474); x.font = '36px "Bradley Hand", "Segoe Print", Noteworthy, cursive'; x.fillText('The cat', 40, 66);
  }, [2, P.hull - 0.040, -1.35], 1.70);
}

export class Lab extends Toy {
  constructor(level) {
    super(level, 'lab'); const G = this.game; this.free = free(G); this.been = G.noted('lab_in'); this.here = false; this.deck = new Later(level, 'lab', [-2, 0, 1.6], 7.0, 1.55); this.sen = new Sen(level, this); this.lens = new Lens(level, this.sen); this.chair = new Chair(level, this.sen); this.toys = [this.sen, this.lens, this.chair]; this.air = G.noted('lab_call') ? null : [['captain', SAY.captain[0]], ['sen', SAY.sen[0]]]; this.gap = 30;
    level.log.add({ id: 'ship:lab', title: 'The laboratory', from: 'the captain', act: 'sen', about: 'The laboratory is open now, too. Dr. Sen works there, and she\u2019s waiting for you.', begun: () => K.open && G.noted('lab_call'), done: () => G.noted('met_sen'), next: () => (this.here ? 'Hop up onto the examination table, straight across from the door' : 'Take the lift to the laboratory. It\u2019s between the cargo hold and the cabins'), marks: () => { const k = level.lead(this.sen.seat.clone().setY(this.sen.seat.y + 0.3), 'Dr. Sen'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.3, label: k.label }]; } });
  }
  get answers() { return this.toys.some((t) => t.answers); }
  async start() { this.deck.start(); if (this.free && this.game.noted('lab_call')) { await this.#fetch(false); this.#open(); } }
  async #fetch(calm) {
    const L = this.level, D = await this.deck.fetch(calm), g = D.group; pane(L, g); sheets(g); this.chair.join(g); const s = await this.sen.join(g); g.traverse((o) => { if (o.isMesh) o.userData.noWall = true; }); L.crew.faces.sen = medal('none', `<defs><clipPath id="cameo-sen"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${FACE}" x="0" y="0" width="100" height="120" clip-path="url(#cameo-sen)"/>`);
    if (calm) { const r = this.game.renderer; for (const o of [g, s.f.group]) { const was = o.visible; o.visible = true; await Promise.race([r.compileAsync(o, this.game.camera, L.scene), new Promise((ok) => setTimeout(ok, 8000))]); o.visible = was; } } L.crew.list.push(s);
  }
  #open() { this.deck.open(); if (this.game.noted('lab_call')) this.#list(); }
  #list() { const L = this.level; if (!L.activities.some((a) => a.id === 'sen')) L.activities.push(CARD()); L.log.all = null; }
  /** First the captain and then the doctor, over the loudspeaker, as soon as nobody else is talking */
  #calls(dt) {
    if (!K.open || !this.air || (this.gap -= dt) > 0) return; const L = this.level, G = this.game, C = L.crew; if (G.state !== 'play' || G.hud.open || (this.cat.host && !this.cat.host.holds) || L.home.on || L.asking || L.parting || L.cabins.has || L.drift.phase !== 'way' || C.list.some((s) => s.word > 0)) { this.gap = 1; return; }
    if (this.here && this.air.length > 1) this.air = []; const k = this.air.shift(); if (!k) { this.air = null; G.note('lab_call'); this.#list(); if (!G.noted('met_sen')) L.log.began('ship:lab'); return; }
    L.sound.speaker(); const cap = k[0] === 'captain', t = Math.max(1.6, G.audio.murmur(k[1], cap ? C.captain.P.voice : C.sen.P.voice, true)); G.hud.say(cap ? 'The captain, over the loudspeaker' : 'Dr. Sen, over the loudspeaker', k[1], t + 2.8, { portrait: C.faces[k[0]] }); this.gap = t + 1.6; C.quiet = Math.max(C.quiet, t + 4);
  }
  target(p) { if (!K.open || Math.abs(p.pos.y - Y - 1.4) > 1.7) return null; let best = null, least = 1e9; for (const t of this.toys) { const k = t.target(p), d = k && k.pos.distanceTo(p.pos) + (k.weight || 0); if (k && d < least) { least = d; best = k; } } return best; }
  update(dt) {
    const L = this.level, G = this.game; if (!this.free && free(G)) this.free = true; if (this.free && !K.open && !this.soon && (this.wait = (this.wait ?? 60) - dt) < 0 && L.drift.phase === 'way' && !L.asking && !L.parting && !L.home.on && !this.cat.host && !L.cabins.has) { this.soon = true; this.gap = 1; this.#fetch(true).then(() => this.#open(), (e) => { console.error(e); this.failed = true; }); }
    if (!K.open) return; this.#calls(dt); const p = this.cat.pos; this.here = where(p.x, p.y + 0.3, p.z) === 'lab'; this.deck.sees(); for (const t of this.toys) t.update(dt);
    if (!this.been && this.here) { this.been = true; G.note('lab_in'); if (this.air) { this.air = null; G.note('lab_call'); this.#list(); L.log.began('ship:lab'); } G.treat(2, 'The laboratory', p.clone().setY(p.y + 0.5)); }
  }
  markers() { if (!K.open || !this.game.noted('lab_call')) return []; return this.toys.flatMap((t) => t.markers()); }
}
