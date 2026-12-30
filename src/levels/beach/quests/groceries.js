import * as THREE from 'three';
import { clamp, dampAngle, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { Islander } from '../../../entities/islander.js';
import { cotton, takeBag, wearBag } from '../../../entities/saddlebag.js';
import { Spot, V, piece } from '../isle/base.js';
import { FIELD, rbox, toWorld } from '../plane.js';
import { TownKit, boxGeo } from '../town/parts.js';
import { HAS, makeFinds } from './finds.js';
import { NAMES } from './things.js';

// In the shade beside the terminal a man sits with two empty boxes. His shopping has come over from Grand Turk, but not all the way: the cargo door opened while the plane flew once round the island.
// He ties a bag on the cat, with a pocket on each side, and whatever she brings goes back into the box. What there is to find, and where, is in finds.js.

export const GROCERY_ACTIVITY = { id: 'groceries', name: 'Two empty boxes', hint: 'A man sits next to the airport terminal, on the side of the gate', cap: 30 };
/** What is remembered: she has the bag, she has brought this thing, all of it is back. */
const ASKED = 'gro', DONE = 'grodone', GAVE = (k) => 'grb_' + k;
const KINDS = Object.keys(NAMES), NEED = KINDS.length, WHO = 'The man with the boxes', tmp = new V(), tmp2 = new V();
const LOOK = { who: 'shopper', tone: 'deep', old: 0.6, stout: 1.05, cut: 0.1, hair: { tint: [0.2, 0.19, 0.18], cut: 0.085 }, brow: [0.08, 0.075, 0.07], top: { color: '#d9a63a', print: '' }, bottom: { color: '#4b5140', print: '' }, size: 1.03 };
const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const SAY = {
  call: ['Good day, cat. Are you busy?', 'You again. Sit down a minute.'], bring: 'What have you got there?',
  tell: ['You’re wondering why I have two empty boxes. My shopping comes over from Grand Turk on the plane.', 'Today there was a donkey on the runway, so the pilot went round the whole island once more, and on the way the cargo door came open.', 'Nine things fell out, from one end of the island to the other. With my bad knee I can only walk as far as that gate.', 'But you go everywhere. I have a bag here, sewn out of a flour sack, with a pocket on each side, like the ones the donkeys used to carry.'],
  hold: 'Hold still.',
  tied: ['There. People have told me where they saw something come down. I’ve marked it for you, more or less.', 'Bring them one at a time or all together. I’m not going anywhere.'],
  none: ['Nothing yet? There’s no hurry. Most of it won’t spoil.', 'Look around where people saw something fall. They weren’t close enough to say exactly where.', 'I just checked the boxes again. They’re still empty.'],
  look: 'Let me see what you have there.',
  got: { peas: 'Pigeon peas! Then I can make peas and rice on Sunday.', beef: 'The corned beef. You could drop that tin from the moon.', milk: 'The milk powder. It got wet outside, but the lid kept it dry inside.', sugar: 'The sugar. It’s a bit lighter than it was when I paid for it.', crack: 'The crackers. Those are teeth marks, but I won’t ask whose.', bread: 'The bread! Most of it, anyway.', tea: 'The tea. There are thorns in the box, so I’ll look before I pour.', beans: 'The red beans. There’s sand all round the rim, but the can hasn’t leaked.', rice: 'The rice. There’s a hole in the bag, but most of it is still in there.' },
  left: (n) => (n === 1 ? 'One more, and I can go home and cook.' : `${NUMBERS[n]} still out there.`),
  all: ['That’s all nine! I didn’t think I’d get everything back.', 'Now let me have the bag back. And this is for you. It was on the box when it left Grand Turk.'],
  later: ['My cousin is coming with the cart to take me home. He said he’d be here soon, but that was a while ago.', 'I’m making peas and rice on Sunday. Come by if you like.', 'I’ve told the pilot to look at that door.'],
};
/** Where people saw something come down: the middle of the circle, a little beside the place itself, and how wide it is. */
const SEEN = { peas: [1772, 2374, 48], beef: [1162, 1147, 28], milk: [914, 446, 55], sugar: [122, 1846, 48], crack: [-1922, 352, 60], bread: [-3028, 124, 48], tea: [-578, 922, 42], beans: [-2528, 602, 42], rice: [-640, 176, 50] };
/** His places, in his own frame: x is to his left. */
const COOLER = [0.63, -0.1, 0.38], TABLE = [0.5, 0.6, 0.27], TRAY = [0.47, 0.35, 0.2], HALF = Math.PI / 2;
/** Where each thing goes in the box: x along it, z across, and its turn. */
const SLOTS = { bread: [-0.095, -0.105, HALF], rice: [-0.125, 0.012, HALF], crack: [-0.13, 0.132, 0], milk: [0.09, -0.105, 0.6], tea: [0.182, -0.115, 0.1], peas: [0.012, 0.022, 0.4], beans: [0.1, 0.012, 2.2], beef: [0.182, -0.018, 1.5], sugar: [0.045, 0.118, 0.1] };

/** Corrugated cardboard, that has been wet once and dried again, and what is printed on it. */
let board = null; function cardboard(env) {
  if (board) return board; const S = 512, c = document.createElement('canvas'), g = c.getContext('2d'), R = rng(12); c.width = S; c.height = S; const D = g.createImageData(S, S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const n = noise2(i * 0.012, j * 0.012) * 0.6 + noise2(i * 0.05 + 7, j * 0.05) * 0.4, f = 0.94 + 0.05 * Math.sin((i / S) * TAU * 64) * 0.4 + (n - 0.5) * 0.2 + (R() - 0.5) * 0.06; D.data.set([190 * f, 148 * f, 98 * f, 255], (i + j * S) * 4); } g.putImageData(D, 0, 0);
  // The lower half is for the long sides: arrows, and where it is going
  g.fillStyle = 'rgba(50,38,30,.78)'; g.font = '700 58px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText('GDT', 34, 372); g.fillText('SLX', 202, 372); g.lineWidth = 7; g.strokeStyle = 'rgba(50,38,30,.78)'; g.beginPath(); g.moveTo(160, 352); g.lineTo(192, 352); g.moveTo(181, 341); g.lineTo(193, 352); g.lineTo(181, 363); g.stroke(); g.font = '600 25px Arial, Helvetica, sans-serif'; g.fillText('KEEP DRY', 36, 412); for (const x of [392, 446]) { g.beginPath(); g.moveTo(x, 330); g.lineTo(x + 20, 358); g.lineTo(x + 8, 358); g.lineTo(x + 8, 392); g.lineTo(x - 8, 392); g.lineTo(x - 8, 358); g.lineTo(x - 20, 358); g.closePath(); g.fill(); } g.fillRect(364, 402, 112, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (board = new THREE.MeshStandardMaterial({ map: t, roughness: 0.94, side: THREE.DoubleSide, envMap: env || null, envMapIntensity: 0.55 }));
}
/** An open box, w × d × h: four walls, a floor, and flaps that hang outside. `burst`: one corner has given way. */
function carton(env, [w, d, h], burst = false) {
  const g = new THREE.Group(), m = cardboard(env), T = 0.005, wall = (len, hh, print) => { const o = new THREE.BoxGeometry(len, hh, T, 8, 4, 1), P = o.attributes.position, N = o.attributes.normal, U = o.attributes.uv; for (let i = 0; i < P.count; i++) { const u = P.getX(i) / len + 0.5, v = P.getY(i) / hh + 0.5, out = print && N.getZ(i) > 0.5; U.setXY(i, out ? u : u * 0.8, out ? 0.02 + v * 0.44 : 0.52 + v * 0.44); P.setZ(i, P.getZ(i) + 0.004 * Math.sin(u * Math.PI) * v); } o.computeVertexNormals(); return o; };
  const put = (geo, x, y, z, ry = 0, rx = 0) => { const o = piece(geo, m, g, x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); return o; }; put(wall(w, d, false), 0, T / 2, 0, 0, HALF);
  for (const s of [-1, 1]) { const lean = burst && s > 0 ? 0.5 : 0; put(wall(w, h, true).translate(0, h / 2, 0), 0, 0, s * (d / 2), s < 0 ? Math.PI : 0, lean); put(wall(d, h, true).translate(0, h / 2, 0), s * (w / 2), 0, 0, s * HALF, burst && s > 0 ? 0.16 : 0); }
  // The flaps, folded down to the outside
  for (const s of [-1, 1]) { if (!(burst && s > 0)) { put(wall(w - 0.01, 0.13, false).translate(0, 0.065, 0), 0, h, s * (d / 2 + 0.004), s < 0 ? Math.PI : 0, 2.72 - 0.2 * s); } put(wall(d - 0.01, 0.13, false).translate(0, 0.065, 0), s * (w / 2 + 0.004), h, 0, s * HALF, burst && s > 0 ? 1.5 : 2.62 + 0.14 * s); } return g;
}
/** Slats on four posts, bottom up. */
function slats(k, c, R, [x, z], w, h, d, ry) { const cs = Math.cos(ry), sn = Math.sin(ry), at = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs], put = (m, g, u, y, v, r = 0) => { const [a, b] = at(u, v); k.add(m, g, a, y, b, 0, ry + r); }, j = () => (R() - 0.5) * 0.01, n = Math.max(2, Math.round(h / 0.1)), q = Math.round(d / 0.12); for (const a of [-1, 1]) for (const b of [-1, 1]) put(c.brown, boxGeo(0.032, h - 0.014, 0.032, 1, true), a * (w / 2 - 0.026), (h - 0.014) / 2, b * (d / 2 - 0.026)); for (let i = 0; i < n; i++) { const y = ((i + 0.5) * h) / n - 0.004; for (const s of [-1, 1]) { put(i % 2 ? c.grey : c.weathered, boxGeo(w, h / n - 0.016, 0.012, 1, true), j(), y, s * (d / 2 - 0.004)); put(i % 2 ? c.weathered : c.grey, boxGeo(0.012, h / n - 0.016, d - 0.02, 1, true), s * (w / 2 - 0.004), y, j()); } } for (let i = 0; i < q; i++) put(i % 3 ? c.weathered : c.grey, boxGeo(w + 0.006, 0.014, d / q - 0.007, 1, true), j(), h - 0.007, -d / 2 + ((i + 0.5) * d) / q); }

export class Groceries extends Spot {
  constructor(level) {
    toWorld(49.98, 0, -35.35, tmp); super(level, 'groceries', tmp.x, tmp.z); const y = this.at.y, yaw = FIELD.yaw + HALF - 0.32, { c, paint } = level.town.mats, k = (this.k = new TownKit(level.physics, { x: this.at.x, y, z: this.at.z, yaw })), R = rng(23), H = 0.4, low = (x, z) => level.heightAt(...k.world(x, 0, z).toArray().filter((_, i) => i !== 1)) - y; this.yaw = yaw; this.low = low; if (!this.game.noted('grodone')) cotton();
    slats(k, c, R, [0, 0], 0.44, H, 0.4, 0.05); slats(k, c, R, [TABLE[0], TABLE[1]], 0.36, TABLE[2], 0.5, 0.1);
    // A cooler, for what does not like the sun. The lid has gone yellow
    const [cx, cz, ch] = COOLER, blue = paint(0x2f6a9c, 0.42), lid = paint(0xe6e1cf, 0.46), put = (m, g, x, yy, z) => { g.rotateY(-0.06); k.add(m, g, cx + x, yy, cz + z); }; put(blue, rbox(0.36, ch - 0.07, 0.56, 0, 0, 0, 0.025), 0, (ch - 0.07) / 2, 0); put(lid, rbox(0.385, 0.072, 0.585, 0, 0, 0, 0.022), 0, ch - 0.036, 0); put(lid, rbox(0.37, 0.022, 0.57, 0, 0, 0, 0.008), 0, 0.02, 0); for (const s of [-1, 1]) { put(lid, rbox(0.12, 0.024, 0.03, 0, 0, 0, 0.008), 0, 0.235, s * 0.292); } put(paint(0x9b9d9b, 0.4), rbox(0.012, 0.06, 0.05, 0, 0, 0, 0.004), 0.19, ch - 0.075, 0);
    k.solid(0.4, 0.6, cx, cz, ch, 0, -0.06, 'nocam'); k.solid(0.38, 0.52, TABLE[0], TABLE[1], TABLE[2] + TRAY[2], 0, 0.1, 'nocam'); k.cylinder(0, 0.08, 0.25, 1.3, 0, 'nocam'); k.finish(level.scene); level.fade(k.group, 0, 130);
    // The box that is being filled, and the one that burst
    const E = level.env, near = (o, r) => { k.group.add(o); if (r) level.fade(o, 0, r); return o; }; this.box = near(carton(E, TRAY)); this.box.position.set(TABLE[0], TABLE[2] + 0.002, TABLE[1]); this.box.rotation.y = HALF + 0.1; const b = near(carton(E, [0.5, 0.36, 0.3], true)); b.position.set(-0.66, low(-0.66, 0.42) + 0.004, 0.42); b.rotation.y = -0.5; k.group.updateMatrixWorld(true); const q = k.world(-0.66, 0, 0.42); level.physics.addCylinder({ x: q.x, z: q.z, r: 0.24, top: y + 0.3, bottom: y - 0.1, tag: 'nocam' });
    this.g = new Islander(E, LOOK, 'sit'); this.g.group.position.set(this.at.x, y + H - 0.39 * LOOK.size + 0.012, this.at.z); this.g.group.rotation.y = yaw; level.scene.add(this.g.group);
    this.pos = k.world(cx, ch, cz); this.view = { yaw: yaw + 0.55, pitch: 0.2, dist: 2.75, dip: 0.3, look: k.world(0.3, 0.62, 0.2) }; this.pat = [new V(), new V()]; this.talk = 0; this.wave = 0; this.on = 0; this.said = {}; this.i0 = 0;
    this.finds = makeFinds(level, this); this.by = Object.fromEntries(this.finds.map((f) => [f.kind, f])); this.bag = KINDS.filter((n) => this.game.noted(HAS(n)) && !this.brought(n)); for (const n of KINDS) if (this.brought(n)) this.#lay(n); this.owed = this.over && !this.game.pockets.has('tag');
    level.log.add({ id: 'groceries', act: 'groceries', title: 'Groceries from Grand Turk', from: 'The man beside the airport terminal', about: 'His shopping came over on the plane, but on the way round the island the cargo door opened. Nine things fell out, all over Salt Cay.', begun: () => this.asked, done: () => this.over, count: () => [NEED - this.out.length, NEED], marks: () => this.#marks(), next: () => (!this.out.length ? 'Take the last of it to the man beside the airport terminal' : this.bag.length ? `${this.bag.length === 1 ? 'One thing is' : this.bag.length + ' things are'} in the bag, ${this.out.length} still to find` : `${this.out.length} still to find. Search where people saw something come down`) });
  }
  get asked() { return this.game.noted(ASKED); }
  get over() { return this.game.noted(DONE); }
  brought(k) { return this.game.noted(GAVE(k)); }
  /** Not found yet. */
  get out() { return KINDS.filter((k) => !this.game.noted(HAS(k))); }
  /** The nearest place first, and the one that has been in front for a while stays there. */
  #marks() { const p = this.cat.pos, l = this.out.map((k) => { const [x, z, r] = SEEN[k]; return { k, x, z, r, label: 'Something came down here', d: Math.hypot(x - p.x, z - p.z) * (k === this.lead ? 0.75 : 1) }; }).sort((a, b) => a.d - b.d); this.lead = l[0]?.k; return [...l.map(({ x, z, r, label }) => ({ x, z, r, label })), { x: this.at.x, z: this.at.z, label: WHO }]; }

  // ---- The bag ----
  /** Called by the thing that she has just taken. */
  stow(f) {
    const G = this.game; this.bag.push(f.kind); this.#pack(); G.audio.rustle(0.25); this.earn(2, NAMES[f.kind], f.at.distanceTo(this.cat.pos) < 60 ? tmp.copy(this.cat.pos).setY(this.cat.pos.y + 0.4).clone() : undefined); this.level.log.moved('groceries');
    this.level.later(2.4, () => { if (G.state !== 'play') return; const n = this.out.length; if (!n) G.hud.hint('That was the last of them. The man at the airport is waiting', 6); else if (NEED - n === 1) G.hud.hint(`${n} more. The next place is marked on the map`, 5); });
  }
  #pack() { const w = this.cat.model.worn?.bag; if (!w) return; const l = this.bag.map((k) => this.by[k].o); for (const o of l) o.visible = true; w.fill(l); }
  /** Whoever walks about has it on. */
  #wear() { const G = this.game, m = this.cat.model, want = this.asked && !this.over; for (const o of Object.values(G.cats || {})) if (o.worn?.bag && (o !== m || !want)) takeBag(o); if (want && m.worn && !m.worn.bag) { wearBag(m, this.level.env); this.#pack(); } }
  /** One thing in its place in the box. */
  #lay(k) { const o = this.by[k].o, [x, z, a] = SLOTS[k]; this.box.add(o); o.visible = true; o.scale.setScalar(1); o.rotation.set(0, a, 0); o.position.set(x, 0.006, z); }

  // ---- Talking ----
  speak(text, next) { const G = this.game; this.talk = Math.max(1.4, G.audio.murmur(text, 112, true) || 0); if (!G.audio.ctx) this.talk = 2; return G.hud.say(WHO, text, this.talk + 2.4, { portrait: CAMEO, next }); }
  pick(k) { const L = SAY[k], n = (this.said[k] = (this.said[k] ?? -1) + 1); return L[n % L.length]; }
  /** A line is a text; anything else is something he does, a function that says when it is finished. */
  #begin() {
    let l; if (!this.asked) l = [...SAY.tell.slice(this.i0), (dt) => this.#tie(dt), ...SAY.tied]; else if (this.over) l = [this.pick('later')]; else if (!this.bag.length) l = [this.pick('none')]; else { const now = [...this.bag], best = ['bread', 'sugar', 'peas', 'milk', 'crack', 'beans', 'tea', 'rice', 'beef'].filter((k) => now.includes(k)).slice(0, 2); l = [(dt) => this.#unload(dt), ...best.map((k) => SAY.got[k])]; const n = NEED - KINDS.filter((k) => this.brought(k)).length - now.length; if (n) l.push(SAY.left(n)); else l.push(...SAY.all, () => this.#end()); }
    this.play = { l, i: 0, wait: 0.35, tell: !this.asked };
  }
  #tell(dt) {
    const S = this.play; if (!S) return; if (S.line) { S.age += dt; return; } if ((S.wait -= dt) > 0) return; if (S.i >= S.l.length) { this.play = null; this.ready = 0; return; } const now = S.l[S.i]; if (typeof now === 'function') { if (now(dt)) { S.i++; S.wait = 0.25; } return; }
    const more = S.i < S.l.length - 1; if (S.tell && S.i + this.i0 < SAY.tell.length) S.at = S.i + this.i0; S.i++; S.full = this.speak(now, more ? 'Continue' : 'Done'); S.line = true; S.age = 0;
  }
  #shut(more) { const S = this.play; if (S) { S.line = false; S.wait = more ? 0 : 0.3; } this.talk = 0; this.game.audio.hushSpeech(); if (more) this.game.hud.linger(); else this.game.hud.hush(); }
  #next() { const S = this.play; if (!S?.line) return; if (S.age < S.full) { S.age = S.full; this.game.hud.sayAll(); return; } this.#shut(S.i < S.l.length && typeof S.l[S.i] !== 'function'); }
  /** He ties the bag on her. */
  #tie(dt) {
    if (!this.tw) this.speak(SAY.hold); this.work = 'tie'; const t = (this.tw = (this.tw || 0) + dt), G = this.game; if (t > 1.5 && !this.tied) { this.tied = true; G.note(ASKED); this.#wear(); G.audio.rustle(0.35); this.level.log.began('groceries'); } if (t < 2.8) return false; this.work = null; this.tw = 0; return true;
  }
  /** Everything goes out of the bag and into the box, one after the other. */
  #unload(dt) {
    if (!this.un) this.speak(SAY.look); const U = (this.un ||= { t: -0.9, k: null, secs: clamp(1.15 - this.bag.length * 0.06, 0.62, 1.1) }); this.work = 'unload'; U.t += dt; if (U.t < 0) return false; if (!U.k) { if (!this.bag.length) { this.work = null; this.un = null; return true; } U.k = this.bag.shift(); U.t = 0; const f = this.by[U.k], o = f.o, side = this.cat.model.worn?.bag?.pockets[0]; o.updateWorldMatrix(true, false); if (o.parent && side) o.getWorldPosition(tmp); else tmp.copy(this.cat.pos).setY(this.cat.pos.y + 0.45); this.#pack(); U.from = tmp.clone(); U.from.y = Math.max(U.from.y, this.cat.pos.y + 0.3); const [x, z, a] = SLOTS[U.k]; U.to = this.box.localToWorld(new V(x, 0.31, z)); U.a = a; this.level.scene.add(o); o.scale.setScalar(1); o.visible = true; this.game.audio.rustle(0.14); this.game.note(GAVE(U.k)); }
    const u = U.t / U.secs, o = this.by[U.k].o, go = smooth(0, 0.62, u); this.pat[0].copy(U.from); this.pat[0].y += 0.06; this.pat[1].copy(U.to); this.pat[1].y += 0.05; this.#stroke(clamp(u) * 0.98); if (u < 0.62) { o.position.lerpVectors(U.from, U.to, go); o.position.y += Math.sin(go * Math.PI) * 0.07 - 0.06; o.rotation.set(0, this.k.yaw + this.box.rotation.y + U.a, 0); }
    else { if (!U.down) { U.down = true; this.#lay(U.k); U.h = o.position.y; U.y = 0.25; U.v = 0; } U.v -= 9.8 * dt; U.y = Math.max(0, U.y + U.v * dt); o.position.y = U.h + U.y; if (!U.y && !U.hit) { U.hit = true; this.game.audio.tone({ f: 300, f1: 190, t: 0.06, g: 0.1, type: 'triangle' }); } } if (u >= 1) { o.position.y = U.h; U.k = null; U.down = U.hit = false; U.t = 0; } return false;
  }
  #stroke(u) { const g = this.g.real || this.g; g.stroke = u; }
  /** All nine: the bag comes off, and there is something for her. */
  #end() { const G = this.game; if (this.over) return true; G.note(DONE); this.#wear(); G.audio.rustle(0.3); this.earn(12, 'All nine of them', this.pos); G.audio.gain(8); G.particles.sparkle(tmp.copy(this.pos).setY(this.pos.y + 0.5), 26); this.level.log.ended('groceries'); G.found({ icon: 'tag', title: 'A luggage tag', text: 'It went from Grand Turk to Salt Cay, once round the island and out of the door.', then: () => { G.keep('tag'); this.cat.happy = 4; } }); this.level.later(1.5, () => G.award('groceries')); return true; }

  // ---- The seat on the cooler ----
  markers() { return [{ pos: tmp2.copy(this.at).setY(this.at.y + 1.45).clone(), label: WHO }]; }
  target(p) { return this.rest > 0 || p.pos.distanceTo(this.pos) > 2.6 ? null : { pos: this.pos, label: this.asked && !this.bag.length || this.over ? 'Sit with him' : 'Talk to him', range: 2.6, weight: -0.2, act: () => this.#sit(p) }; }
  #sit(p) { this.from = p.pos.clone(); this.t = 0; this.t1 = 0; this.began = false; this.ready = 0; p.attach(this); this.game.audio.jump(); this.game.hud.hush(); }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.5, t), S = this.play; p.pos.lerpVectors(this.from, this.pos, u); p.pos.y += Math.sin(u * Math.PI) * 0.26; const busy = !!this.work; p.yaw = dampAngle(p.yaw, this.yaw + (busy ? 0.02 : -0.28), u < 1 ? 7 : 4, dt); p.hostSpeed = 0; p.pose = t < 0.5 ? 'rise' : t < 0.9 || busy ? 'stand' : 'sit'; p.happy = 1; this.on = t > 0.9 ? 1 : 0; p.gaze = busy ? this.pat[1] : this.g.facing(tmp2);
    if (!this.began && t > 1.1) { this.began = true; this.#begin(); } this.#tell(dt); if (this.work === 'tie') { const s = Math.sin(p.yaw), c = Math.cos(p.yaw), y = p.pos.y + 0.47; this.pat[0].set(p.pos.x + s * 0.09, y, p.pos.z + c * 0.09); this.pat[1].set(p.pos.x - s * 0.1, y - 0.01, p.pos.z - c * 0.1); this.#stroke(((this.tw || 0) * 0.62) % 1); }
    if (t > 0.6 && input.hit('act')) { if (S?.line) { this.#next(); return true; } if (!this.play && this.began && t > 1.6) return this.#off(p); } return t > 0.8 && (mv.mag > 0.4 || input.hit('jump')) ? this.#off(p) : true;
  }
  #off(p) { const a = this.yaw + 1.15; p.yaw = a; p.vel.set(Math.sin(a) * 2.5, 3, Math.cos(a) * 2.5); return false; }
  /** Whatever he had in his hand goes into the box. The rest stays in the bag, and what he has not said yet, he says next time. */
  released(p) {
    p.gaze = null; this.on = 0; this.rest = 1; const S = this.play, U = this.un, over = S && S.l.some((f, i) => i >= S.i && typeof f === 'function' && !S.tell) && !this.bag.length && !this.out.length; if (S?.tell && !this.asked) this.i0 = Math.min(S.at || 0, SAY.tell.length - 2); if (S?.line) this.#shut(false); else if (this.work) { this.game.audio.hushSpeech(); this.game.hud.hush(); } if (U?.k) this.#lay(U.k); this.play = null; this.un = null; this.work = null; this.tw = 0; if (over && !this.over) this.#end(); else this.#pack();
  }

  /** He calls when she comes by. Inside the terminal she has to stay a moment before he notices her through the window. */
  #hears(d, dt) { const inside = this.level.places?.[0]?.indoors(this.cat.pos) > 0.2; this.heed = d < (inside ? 9 : 16) ? (this.heed || 0) + dt : 0; return this.heed > (inside ? 6 : 0.4); }
  update(dt) {
    this.#wear(); this.rest -= dt; this.talk -= dt; this.wave -= dt; const p = this.cat, d = this.far, G = this.game, live = G.state === 'play', on = p.host === this; if (live && this.owed) { this.owed = false; G.keep('tag'); } /* the page was closed before she had it */ this.g.group.visible = d < 90; if (d > 90) { this.hailed = false; return; }
    if (live && !on && d > 30) this.hailed = false; if (live && !on && !this.hailed && !p.host && !this.level.strip?.now /* the plane can't land and the man in the fire truck needs her, see wide/runway.js */ && this.#hears(d, dt) && !this.level.busy && (!this.asked || this.bag.length || this.over)) { this.hailed = true; if (!this.over || !this.waved) { this.waved = true; this.wave = 2.4; } if (!this.over) this.speak(this.asked ? SAY.bring : this.pick('call')); }
    const mood = this.work ? 'pet' : this.wave > 0 && !on ? 'wave' : 'sit', s = { mood, talk: this.talk > 0 ? 1 : 0, cat: d < 10 ? tmp.copy(p.pos).setY(p.pos.y + (this.work ? 0.2 : 0.35)).clone() : null, pat: this.work ? this.pat : null }; if (d < 24) this.g.update(dt, s); else if ((this.lag = (this.lag || 0) + dt) > 0.1) { this.g.update(this.lag, s); this.lag = 0; }
  }
}
export const groceryToys = (level) => { const g = new Groceries(level); return [g, ...g.finds]; };

/** The man for the dialogue box: the yellow wall behind him, and one of its shutters. */
const CAMEO = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="gc"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath><linearGradient id="gw" x2="0" y2="1"><stop offset="0" stop-color="#e9cf86"/><stop offset="1" stop-color="#d9bb6c"/></linearGradient><linearGradient id="gs" x2="1"><stop offset="0" stop-color="#7a4a31"/><stop offset=".45" stop-color="#673c26"/><stop offset="1" stop-color="#482819"/></linearGradient></defs>
  <ellipse cx="50" cy="60" rx="41" ry="51" fill="url(#gw)"/><g clip-path="url(#gc)"><path d="M72 4h30v66H72z" fill="#2f62ae"/><path d="M79.5 4v66M87 4v66M72 18h30M72 56h30" stroke="#224a86" stroke-width="1.4"/><path d="M4 92h92" stroke="#efe6cd" stroke-width="9"/>
  <path d="M4 126c0-22 17-31 46-31s46 9 46 31z" fill="#d9a02c"/><path d="M23 103c-3 7-4 14-4 22M77 103c3 7 4 14 4 22" stroke="#a9761b" stroke-width="1.6" fill="none"/><path d="M40 78h20v14c-2 10-18 10-20 0z" fill="#432516"/><path d="M39 88l11 15 11-15 6 6-9 15-8-8-8 8-9-15z" fill="#e8b23c" stroke="#a9761b" stroke-width="1.1" stroke-linejoin="round"/><path d="M50 102v24" stroke="#a9761b" stroke-width="1.1"/><circle cx="50" cy="111" r="1.2" fill="#f7ecd0"/><circle cx="50" cy="119" r="1.2" fill="#f7ecd0"/>
  <path d="M28.5 50c-4.5-2-6.5 1.5-5.5 6.5 1 4.5 3.5 7.5 6.5 7.5zM71.5 50c4.5-2 6.5 1.5 5.5 6.5-1 4.5-3.5 7.5-6.5 7.5z" fill="#54301e"/><path d="M50 22c14.5 0 22 10 22 26 0 9-1.2 17-4.5 23.5-3.5 7-10 11.5-17.5 11.5s-14-4.5-17.5-11.5C29.2 65 28 57 28 48c0-16 7.5-26 22-26z" fill="url(#gs)"/>
  <path d="M28.6 54c-2.2-8-1.8-17 2.4-23 .8 3 .6 6-.2 9-.8 4.5-.8 9-.2 14zM71.4 54c2.2-8 1.8-17-2.4-23-.8 3-.6 6 .2 9 .8 4.5.8 9 .2 14z" fill="#b5b1a8"/><path d="M41 28.5q8-4 16-1" stroke="#9a6a4c" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
  <path d="M38.5 38.5q11.5-2.4 23 0M40.5 34.8q9.5-1.8 19 0M34 57.5l-2.2.4M66 57.5l2.2.4M42.2 63.5q-3.2 2.5-4 6M57.8 63.5q3.2 2.5 4 6" stroke="#371d12" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".75"/>
  <path d="M50 47c-1.4 5.5-7 8-7 12.2 0 3.6 3 4.8 7 4.8s7-1.2 7-4.8C57 55 51.4 52.5 50 47z" fill="#80503a"/><path d="M44.4 61.8q5.6 4 11.2 0" stroke="#38201a" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <path d="M40.5 70.5q9.5 5.5 19 0-3.5 6-9.5 6t-9.5-6z" fill="#6d3029"/><path d="M41.5 70.6q8.5 4.2 17 0" stroke="#efe6d8" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M39.5 70q5-2.6 10.5-1.5 5.5-1.1 10.5 1.5" stroke="#87473b" stroke-width="1.7" fill="none" stroke-linecap="round"/>
  <g fill="#f1e8da"><path d="M34.5 51.5q5-4.8 10 0-5 3.4-10 0zM55.5 51.5q5-4.8 10 0-5 3.4-10 0z"/></g><g fill="#24120a"><circle cx="39.8" cy="51" r="2.3"/><circle cx="60.2" cy="51" r="2.3"/></g><g fill="#fff"><circle cx="39.1" cy="50.2" r=".7"/><circle cx="59.5" cy="50.2" r=".7"/></g><path d="M34 51.7q5.3-5.3 10.8-.3M55.2 51.4q5.5-5 10.8.3" stroke="#2c160d" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M35.5 55.4q4 2.2 8 .2M56.5 55.6q4 2 8-.2" stroke="#371d12" stroke-width="1" fill="none" stroke-linecap="round" opacity=".7"/>
  <path d="M33 45.5q5-4 11.8-1.7M55.2 43.8q6.8-2.3 11.8 1.7" stroke="#4a413a" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>
  <g fill="none"><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#5a3614" stroke-width="7"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#e2b45a" stroke-width="4.5"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#fff0c0" stroke-width="1.2" stroke-dasharray="1 5" stroke-linecap="round"/></g></svg>`;
