import * as THREE from 'three';
import { clamp, damp, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { HOLES } from '../hull.js';
import { shut } from '../model.js';
import { ends, face, look, paw, STILL } from './hand.js';
import D from './crawl.json';
import NAMES from '../data/names.webp';

// The flap under the hull. Behind it a crawlway goes up and around inside the slanted plates, and at its end there is a small room that is on none of the plans: the people who built the ship have signed the wall there. Prints of paws in blue paint lead to it.
// It is dark in there, with a few old lamps. In the room she finds a switch. The shapes and the line through the middle of it are in tools/space/outside.py, which also writes crawl.json. It is as wide as the bubble with two friends in it.

const V = THREE.Vector3, v = new V(), w = new V(), n = new V(), M = new THREE.Matrix4(), HINGE = new V(0, -5.90, 2.865), R = 0.885, OPEN = 1.50, LIGHT = 0.62;
const LINE = D.line.map(([x, y, z, r]) => ({ p: new V(x, y, z), r })), ROOM = new THREE.Matrix4().compose(new V(...D.room.at), new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), D.room.turn), new V(1, 1, 1)), BACK = ROOM.clone().invert(), HALF = new V(...D.room.half);
LINE.unshift({ p: new V(0, -6.7, 4.15), r: 0.66 }); // a little below the ring, so that a long bubble doesn't catch on its edge
/** A place in the room: x to the left of somebody who looks at the wall with the names, z toward it */
export const inRoom = (x, y, z) => new V(x, y, z).applyMatrix4(ROOM);
const WALL = HALF.z + 0.055, SIGN = [2.10, 1.3125], MINE = inRoom(-0.02, -0.355, WALL), LAMP = inRoom(D.switch[0] + 0.02, 0.155, D.switch[2]);
const ASK = ['Tern 2, this is the bridge. Since you\u2019re already outside, could you look at something for us?', 'There\u2019s a flap under the hull, right above the white tanks. It has a yellow ring around it, and it isn\u2019t on any of our plans.', 'It takes us half a day to get somebody into a suit. You could just go in and see where it leads.'];

export class Crawl extends Toy {
  constructor(outside, names) {
    const L = outside.level; super(L, 'crawl'); this.o = outside; const G = this.game; this.done = G.noted('o_paw'); this.isOpen = G.noted('o_flap'); this.isLit = G.noted('o_lamp'); this.flap = outside.flap; this.turn = this.isOpen ? OPEN : 0; this.flap.position.copy(HINGE); this.flap.rotation.x = this.turn;
    this.glow = { value: 0.42 }; this.shine = { value: this.isLit ? LIGHT : 0 }; this.lit = { value: this.isLit ? 1 : 0.02 }; const tube = outside.make('crawl', { key: 'crawl', glow: this.glow, dark: '1., .74, .46' }), room = outside.make('nook', { key: 'nook', glow: this.shine, lit: this.lit, dark: '1., .90, .74' }); this.inside = new THREE.Group(); this.inside.add(tube, room); L.scene.add(this.inside);
    const lever = (this.lever = outside.make('lever', { key: 'crawl', glow: this.glow, dark: '1., .74, .46' })); lever.matrixAutoUpdate = true; lever.position.copy(inRoom(D.switch[0] + 0.095, 0, D.switch[2])); lever.rotation.order = 'YXZ'; lever.rotation.y = D.room.turn - Math.PI / 2; this.inside.add(lever); this.swing = this.isLit ? 1 : 0;
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff8a20 })); this.lamp.position.copy(LAMP); this.eye = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0x200000 })); this.eye.position.copy(inRoom(-HALF.x + 0.11, HALF.y - 0.10, -HALF.z + 0.25)); this.inside.add(this.lamp, this.eye); this.#wall(names);
    for (const p of D.lamps) outside.lamp(new V(...p), 0xffb876, 3.2); outside.lamp(LAMP.clone().add(v.copy(inRoom(0, 0, 0)).sub(LAMP).multiplyScalar(0.25)), 0xffa050, 1.1, () => !this.isLit); outside.lamp(inRoom(0.1, 0.75, -0.45), 0xffe2bd, 3.4, () => this.isLit); outside.lamp(new V(0.9, -6.9, 4.9), 0xffd9a8, 7);
    HOLES.push((p, out) => this.room(p, out)); L.solids.push((p, out) => this.far(p, out));
    L.outside.push({ pos: new V(0, -6.0, 4.35), r: 2.1, on: () => !this.isOpen && this.o.free, label: () => (this.turn > 0.02 ? 'Pull again' : 'Pull at the flap'), act: (walk) => this.#pull(walk) });
    L.outside.push({ pos: LAMP.clone(), r: 1.9, on: () => this.isOpen && !this.isLit && this.o.free, label: () => 'Bat the lever', act: (walk) => this.#switch(walk) });
    L.outside.push({ pos: MINE, r: 1.9, on: () => this.isLit && !this.done && this.told && this.o.free, label: () => 'Put a paw on the wall', act: (walk) => this.#sign(walk) });
    L.log.add({ id: 'space:crawl', title: 'The flap under the hull', from: 'Captain Okoro', act: 'crawl', about: 'There\u2019s a flap with a yellow ring under the hull that isn\u2019t on any of the plans. Somebody should find out where it leads.', begun: () => (L.after && G.noted('o_flap_ask')) || this.isOpen, done: () => this.done, next: () => this.#next(), marks: () => this.#marks() }); this.told = this.isLit;
  }
  /** What they painted on the wall, and beside the last print, once it is there, hers: her bubble is warm and damp, and where she touches the cold wall a little frost is left */
  #wall(names) {
    const deep = this.game.settings.quality === 'low' ? '1.7' : '1.25' /* the paint looks paler there */, dim = (m, tone) => { m.onBeforeCompile = (s) => { s.uniforms.uShine = this.shine; s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform float uShine;\n#include <common>').replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb = pow(max(diffuseColor.rgb, 0.), vec3(${deep}));`).replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb*vec3(1., .90, .74)*uShine*${tone};`); shut(s, '1.'); }; m.customProgramCacheKey = () => 'names' + tone + deep; return m; }, put = (map, at, wide, high, turn, tone) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), dim(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tone)); m.position.copy(at); m.rotation.order = 'YXZ'; m.rotation.y = D.room.turn + Math.PI; m.rotation.z = turn; m.renderOrder = 1; m.receiveShadow = false; this.inside.add(m); return m; };
    put(names, inRoom(0, 0.115, WALL - 0.002), SIGN[0], SIGN[1], 0, '.85'); this.print = put(frost(), MINE.clone().add(v.copy(inRoom(0, 0, 0)).sub(inRoom(0, 0, 1)).multiplyScalar(0.003)), 0.20, 0.20, -0.16, '.9'); this.print.visible = this.done; this.print.material.opacity = this.done ? 1 : 0;
  }
  #next() { const W = this.o.walk; if (!W?.on) return 'Fly to the yellow ring under the hull, right above the white tanks. Stop there and go outside'; if (!this.isOpen) return 'Pull the flap in the yellow ring open'; if (!this.isLit) return this.#deep() > 9 ? 'There\u2019s a lever next to the small orange light. Bat it' : 'Go in and follow the blue paw prints'; return 'Put your paw on the wall, next to the other print'; }
  #marks() { const W = this.o.walk; if (!W?.on || !this.isOpen) return [{ x: 0, y: -6.3, z: 3.75, near: W?.on ? 1 : 3.5, label: 'The flap in the yellow ring' }]; if (this.#deep() < 0.5) return [{ x: 0, y: -5.6, z: 3.75, near: 0.1, label: 'The open flap' }]; const at = this.isLit ? MINE : LAMP; return this.#deep() > 9 ? [{ x: at.x, y: at.y, z: at.z, near: this.isLit ? 2.6 : 0.6, label: this.isLit ? 'The wall with the names' : 'A small orange light' }] : []; }
  /** How far along the crawlway she is, in meters. Less than nothing: she is not in it */
  #deep() { const c = this.o.walk?.float?.c; if (!c || this.room(c, n) < 0.2) return -1; let best = 0, bd = 1e9; for (let i = 0; i < LINE.length; i++) { const d = LINE[i].p.distanceToSquared(c); if (d < bd) { bd = d; best = i; } } return bd > 1.2 ? 12 : best * 0.1 - 0.8; }
  /** How much room there is around p inside of it, and in `out` the way toward its middle */
  room(p, out) {
    if (!this.isOpen || p.y > 0 || p.y < -6.8 || p.x * p.x + p.z * p.z > 82) return -1e9; let e = -1e9; for (let i = 1; i < LINE.length; i++) { const a = LINE[i - 1], b = LINE[i]; w.copy(b.p).sub(a.p); const t = clamp(v.copy(p).sub(a.p).dot(w) / w.lengthSq(), 0, 1); v.copy(a.p).addScaledVector(w, t).sub(p); const l = v.length(), k = a.r + (b.r - a.r) * t - l; if (k > e) { e = k; out.copy(v).divideScalar(l || 1); } }
    v.copy(p).applyMatrix4(BACK); let k = 1e9, x = 0, y = 0, z = 0; for (const c of ['x', 'y', 'z']) { const d = HALF[c] - Math.abs(v[c]); if (d < k) { k = d; x = y = z = 0; const s = -Math.sign(v[c]); if (c === 'x') x = s; else if (c === 'y') y = s; else z = s; } }
    for (const [c, h] of D.solid) { const qx = clamp(v.x, c[0] - h[0], c[0] + h[0]), qy = clamp(v.y, c[1] - h[1], c[1] + h[1]), qz = clamp(v.z, c[2] - h[2], c[2] + h[2]), l = Math.hypot(v.x - qx, v.y - qy, v.z - qz); if (l < k) { k = l; if (l > 1e-4) { x = (v.x - qx) / l; y = (v.y - qy) / l; z = (v.z - qz) / l; } } }
    if (k > e) { e = k; out.set(x, y, z).transformDirection(ROOM); } return e;
  }
  /** The flap itself, closed or hanging down */
  far(p, out) { const y = p.y - HINGE.y, z = p.z - HINGE.z; if (Math.abs(y) > 5 || Math.abs(z) > 6 || Math.abs(p.x) > 5) { out?.set(0, -1, 0); return Math.max(3, Math.hypot(p.x, y, z) - 9); /* it was 3 everywhere, and the shuttle crept along as if there was always something in front of it */ } const s = Math.sin(this.turn), c = Math.cos(this.turn), along = z * c - y * s, over = y * c + z * s, qx = clamp(p.x, -R, R), qa = clamp(along, 0, R * 2), dx = p.x - qx, da = along - qa, l = Math.hypot(dx, da, over); if (out) { const k = l || 1; out.set(dx / k, (over * c - da * s) / k, (da * c + over * s) / k); if (l < 1e-4) out.set(0, -c, -s); } return l - 0.04; }
  #ask(dt) { const G = this.game, L = this.level; if (!L.after || this.asked || this.isOpen || G.noted('o_flap_ask') || !G.noted('o_ice') || !this.o.calm(dt, this, 14)) return; this.asked = true; L.radio.say(...ASK.map((t) => ['Captain Okoro', t]), 0.3, () => { if (this.isOpen) return; G.note('o_flap_ask'); L.log.began('space:crawl'); }); }
  /** It has not been moved for years: the first pull only loosens it */
  #pull(walk) {
    const G = this.game, L = this.level, A = G.audio; paw(G, walk, v.set(0, -6.0, 4.35).clone(), () => {
      A.creak(); A.thud(); if (this.want === undefined) { this.want = 0.10; return; } if (this.want > 0.5) return; this.want = OPEN; A.whump(0.5); this.isOpen = true; const asked = G.noted('o_flap_ask'); G.note('o_flap'); this.earn(2, 'It opens', walk.float.c); if (!asked) L.log.began('space:crawl'); else L.log.moved('space:crawl'); L.radio.say(0.9, ['Tomek', asked ? 'It\u2019s open? Good, but go slowly, because we don\u2019t know what\u2019s in there.' : 'Did you just open something? I\u2019ve got a flap here that isn\u2019t on my plans.']);
    }, { push: 1.5, long: () => (this.isOpen ? 2.2 : 0.9) });
  }
  #switch(walk) {
    const G = this.game, L = this.level, A = G.audio; paw(G, walk, LAMP.clone(), () => {
      if (this.isLit) return; this.isLit = true; G.note('o_lamp'); this.went = 0; A.tick(1); A.thud(); A.tone({ f: 100, t: 2.6, g: 0.035, type: 'sawtooth', wet: 0.2, a: 0.4 }); const B = walk.float, mid = inRoom(0.08, -0.16, WALL), stand = inRoom(1.03, -0.70, -0.05), ahead = inRoom(1.36, -0.42, WALL); let t = 0; this.reading = true;
      // While somebody reads the names aloud she floats at the edge of the picture, so that the whole wall can be seen. Any key of hers ends that, and a click goes to the wall
      L.later(0.9, () => { walk.does = (dt, p, input) => { t += dt; const m = input.move; if (t > 1 && this.told && input.hit('act')) { this.#sign(walk); return true; } B.v.lerp(v.copy(stand).sub(B.c).multiplyScalar(0.9).clampLength(0, 0.9), 1 - Math.exp(-2.5 * dt)); B.steer(dt, STILL); face(B, MINE, dt, 2.4); look(G, B, ahead, dt, 1.8); this.o.show(mid, 0.74); return this.reading && t < 60 && !(t > 1 && Math.hypot(m.x, m.y) > 0.4); }; });
      L.later(6, () => { this.told = true; }); this.earn(4, 'The light still works', B.c); L.log.moved('space:crawl');
      L.radio.say(3.2, ['Tomek', 'Captain, a camera just came on. I didn\u2019t know we had one down there.'], ['Captain Okoro', 'I can see it, and that\u2019s a lot of names.'], 0.4, ['Captain Okoro', 'They\u2019re the people who built this ship. They told us they\u2019d signed her somewhere, but they wouldn\u2019t say where.'], ['Noor', 'There\u2019s one at the bottom with a paw print next to it.'], ['Captain Okoro', 'Olive! I remember her, she was the cat at the shipyard.'], (this.hint = ['Noor', 'There\u2019s still some room on that wall.']), 1.2, () => { this.reading = false; });
    }, { push: 0.6, long: 1.0 });
  }
  /** Back into the shuttle: from in here she follows the crawlway out first, otherwise she would press against the wall. Any key of hers stops it */
  #lead(walk) {
    const B = walk.float; let i = 0, bd = 1e9; LINE.forEach((o, k) => { const d = o.p.distanceToSquared(B.c); if (d < bd) { bd = d; i = k; } }); const out = new V(0, -7.4, 4.3), end = {}; let t = 0; walk.does = (dt, p, input) => {
      t += dt; if (ends(end, input, t, 0.4)) { walk.home = null; return false; } const to = i > 1 ? LINE[i].p : out; v.copy(to).sub(B.c); const l = v.length(); if (i > 1 && l < 0.75) i = Math.max(1, i - 3); else if (i <= 1 && l < 0.5) return false; B.v.lerp(v.multiplyScalar(3.6 / Math.max(l, 0.3)), 1 - Math.exp(-3.5 * dt)); look(this.game, B, w.copy(B.c).add(B.v), dt, 2.2, 1.2); B.steer(dt, STILL); return t < 20;
    };
  }
  /** Her own print, beside the other one */
  #sign(walk) {
    const G = this.game, L = this.level, A = G.audio; paw(G, walk, MINE, () => {
      if (this.done) return; this.done = true; G.note('o_paw'); L.radio.list = L.radio.list.filter((x) => x !== this.hint); A.ice(0.2); A.trill(); this.print.visible = true; this.earn(6, 'Two paws on the wall', MINE); L.later(1.2, () => { A.gain(5); L.log.ended('space:crawl'); }); L.radio.say(2.4, ['Captain Okoro', 'Now there are two of them, and that looks good.'], ['Captain Okoro', 'Thank you, I\u2019ll leave the camera on.']);
      // She drifts aside, so that one can see it
      const B = walk.float, stand = inRoom(-0.80, -0.08, -0.15), at = inRoom(-0.46, -0.12, WALL); let t = 0; L.later(1.0, () => { walk.does = (dt, p, input) => { t += dt; const m = input.move; B.v.lerp(v.copy(stand).sub(B.c).multiplyScalar(0.9).clampLength(0, 0.8), 1 - Math.exp(-2.5 * dt)); B.steer(dt, STILL); look(G, B, at, dt, 1.6); return t < 4 && !(t > 1 && Math.hypot(m.x, m.y) > 0.4); }; });
    }, { push: 0.35, long: 1.0 });
  }
  update(dt) {
    this.#ask(dt); const W = this.o.walk, on = !!W?.on, c = W?.float?.c; this.inside.visible = on && this.isOpen && c.distanceToSquared(LINE[30].p) < 625; if (on) { const d = this.#deep(); if (d > 0.5) this.o.inside = true; if (d >= 0 && W.home && !W.does) this.#lead(W); } const T = this.level.time;
    if (this.want !== undefined && this.turn < this.want) { this.speed = Math.min(1.6, (this.speed || 0) + dt * 1.4); this.turn = Math.min(this.want, this.turn + this.speed * dt); this.flap.rotation.x = this.turn; if (this.turn === this.want) { this.speed = 0; if (this.isOpen) this.game.audio.thud(); } }
    if (!on) return; if (this.isLit) { if (this.went !== undefined) { this.went += dt; const t = this.went, f = t < 0.25 ? 0 : t < 0.38 ? 0.7 : t < 0.7 ? 0.05 : t < 0.8 ? 0.5 : t < 1.05 ? 0.12 : 1; this.shine.value = LIGHT * f * smooth(0, 1.6, t + 0.6); this.lit.value = Math.max(0.02, f); if (t > 2) this.went = undefined; } else { this.shine.value = LIGHT; this.lit.value = 1; } }
    this.swing = damp(this.swing, this.isLit ? 1 : 0, 14, dt); this.lever.rotation.x = 0.55 - this.swing * 1.1; const b = 0.5 + 0.5 * Math.sin(T * 2.2); if (this.isLit) this.lamp.material.color.setRGB(0.1, 1.2, 0.3); else this.lamp.material.color.setRGB(0.7 + 1.5 * b, 0.22 + 0.45 * b, 0.02); this.eye.material.color.setRGB(this.isLit ? 1.6 : 0.03, 0, 0); if (this.done && this.print.material.opacity < 1) this.print.material.opacity = Math.min(1, this.print.material.opacity + dt * 0.7);
  }
  markers() { return this.done ? [] : [{ pos: this.isOpen && this.o.walk?.on ? LAMP : v.set(0, -6.0, 3.75).clone(), label: 'The flap under the hull' }]; }
}
/** A print of a paw in frost: white needles, dense at its edge */
function frost() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); let s = 7; const R_ = () => (s = (s * 16807) % 2147483647) / 2147483647, pads = [[0, 0.24, 0.62, 0.46, 0], [-0.72, -0.36, 0.25, 0.35, -0.35], [-0.27, -0.81, 0.25, 0.36, -0.1], [0.30, -0.81, 0.25, 0.36, 0.1], [0.75, -0.35, 0.25, 0.35, 0.35]], K = S * 0.40; x.translate(S / 2, S * 0.54); x.lineCap = 'round';
  for (const [px, py, rx, ry, t] of pads) { const g = x.createRadialGradient(px * K, py * K, 0, px * K, py * K, rx * K * 1.1); g.addColorStop(0, 'rgba(232,242,250,.55)'); g.addColorStop(0.8, 'rgba(240,248,255,.8)'); g.addColorStop(1, 'rgba(240,248,255,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(px * K, py * K, rx * K, ry * K, t, 0, 7); x.fill(); for (let i = 0; i < 260; i++) { const a = R_() * 6.283, r = Math.sqrt(R_()), q = r > 0.75 ? 9 : 6, ex = Math.cos(a) * rx * r, ey = Math.sin(a) * ry * r, X = (px + ex * Math.cos(t) - ey * Math.sin(t)) * K, Y = (py + ex * Math.sin(t) + ey * Math.cos(t)) * K, b = a + (R_() - 0.5) * 1.6; x.strokeStyle = `rgba(248,252,255,${0.35 + 0.6 * R_()})`; x.lineWidth = 0.7 + R_(); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(b) * q * R_() * 1.6, Y + Math.sin(b) * q * R_() * 1.6); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export async function loadNames() { const t = await new THREE.TextureLoader().loadAsync(NAMES); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
