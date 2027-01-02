import * as THREE from 'three';
import { clamp, damp, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { shut } from '../model.js';
import { ends, face, look, paw, rest, STILL } from './hand.js';

// The old probe, far out. It was sent ahead to take pictures of the planet, and one day it went quiet. The way in is as wide as a cat in a bubble, and the shuttle has to wait outside.
// Inside a plug has come loose and drifts on its cable. When it is back in its socket the lamps go on, and then the camera on top needs a paw as well: there is frost on it. The shapes are in tools/space/probe.py, and the measures below are the same as there.

const V = THREE.Vector3, Q = THREE.Quaternion, v = new V(), w = new V(), n = new V(), l = new V(), q = new Q(), D = Math.PI / 180, X = new V(1, 0, 0);
export const AT = new V(Math.sin(330 * D) * 165, 30, Math.cos(330 * D) * 165);
const NEST = new V(0, -1.215, -1.42), SOCKET = new V(1.14, 0.02, 1.35), LAMP = new V(1.155, 0.145, 1.35), ROOT = new V(0.99, -0.82, 1.62), EYE = new V(0, 1.97, 1.9), LONG = 1.5, LIGHT = 0.55;
/** How it lies there: tipped over a little, and from the back of it one sees the ship through the round opening */
const LIE = (() => { const o = new Q().setFromEuler(new THREE.Euler(20 * D, 150 * D, 7 * D, 'YXZ')), a = new V(0, 0.98, 4.37).normalize().applyQuaternion(o); return o.premultiply(new Q().setFromUnitVectors(a, new V(0, 8, 0).sub(AT).normalize())); })(), BACK = LIE.clone().invert();
const out = (p, o = new V()) => o.copy(p).applyQuaternion(LIE).add(AT), into = (p, o) => o.copy(p).sub(AT).applyQuaternion(BACK);
/** What is round, as boxes [from the middle, to, from the back, to]: the wall, the back, the ring in the middle, the lip, its dish */
const ROUND = [[1.13, 1.79, -3.0, 3.0], [0, 1.2, -3.0, -2.5], [0.90, 1.2, -0.066, 0.066], [0.92, 1.2, 2.86, 3.06], [0, 0.24, -4.9, -2.95], [0, 1.3, -4.02, -3.68]];
/** And what isn't: the middle, half its size, how it is turned */
const turned = (x, y, z) => new Q().setFromEuler(new THREE.Euler(x, y, z)).invert(), BOXES = [[[5.0, 0, -0.6], [0.92 * 1.72 + 0.86, 0.05, 1.18]], [[-5.0, 0, -0.6], [2.5, 0.05, 1.18]], [[6.45, -0.36, -0.6], [0.86, 0.06, 1.18], turned(0.30, 0, -0.62)], [[-1.777, 0, 3.917], [1.08, 1.08, 0.05], turned(0, -128 * D, 0)], ...[[70, 1.7, 0.8, 1.0, 0.26], [112, -0.9, 0.6, 1.3, 0.20], [248, 1.2, 0.9, 0.8, 0.22], [300, -1.6, 0.7, 1.1, 0.24], [205, -1.9, 0.5, 0.7, 0.30]].map(([a, z, x, y, h]) => [[Math.cos(a * D) * (1.75 + h * 0.4), Math.sin(a * D) * (1.75 + h * 0.4), z], [x / 2, h / 2, y / 2], turned(0, 0, a * D - Math.PI / 2)])].map(([c, h, k]) => ({ c: new V(...c), h: new V(...h), q: k, b: k?.clone().invert() }));
BOXES[0].c.x = 4.1; BOXES[0].h.x = 1.72;
const ASK = ['Tern 2, this is Noor. There\u2019s something on my screen, far out and a little to the right of the big planet.', 'I think it\u2019s the old probe. It was sent here ahead of us to take pictures of the big planet. It worked for a while, and then it went quiet.', 'There\u2019s nobody on board, it\u2019s just a camera and a lot of wires. The shuttle won\u2019t fit through the opening. Could you go in and have a look?'];

export class Probe extends Toy {
  constructor(outside) {
    const L = outside.level; super(L, 'probe'); this.o = outside; const G = this.game; this.isIn = G.noted('o_probe_in'); this.isOn = G.noted('o_plug'); this.done = G.noted('o_lens'); this.glow = { value: this.isOn ? LIGHT : 0.09 }; this.lit = { value: this.isOn ? 1 : 0.015 };
    const g = (this.group = new THREE.Group()); g.position.copy(AT); g.quaternion.copy(LIE); L.scene.add(g); g.add(outside.make('probe')); const inside = { key: 'belly', glow: this.glow, lit: this.lit, dark: '1., .93, .80' }; this.belly = outside.make('belly', inside); this.eye = outside.make('eye'); this.eye.position.copy(EYE); this.eye.rotation.y = this.done ? -Math.PI / 2 : this.isOn ? -Math.PI / 2 : 2.3; g.add(this.belly, this.eye);
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), new THREE.MeshBasicMaterial({ color: 0x010101 })); this.hole.position.z = 2.9; /* from far away one doesn't see in */ this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff2010 })); this.lamp.position.copy(LAMP); g.add(this.hole, this.lamp);
    // The plug, and its cable
    this.plug = outside.make('plug', { ...inside, key: 'plug', glow: (this.shine = { value: 0 }) }); g.add(this.plug); this.p = new V(0.30, -0.16, 1.62); this.v = new V(0.02, 0.03, -0.01); this.home = this.p.clone(); this.turn = new Q().setFromEuler(new THREE.Euler(0.4, 0.9, 0.5)); this.plug.quaternion.copy(this.turn); if (this.isOn) { this.p.copy(SOCKET); this.plug.quaternion.identity(); } this.#cable(); this.where = out(this.p); this.frost = this.#rime(); this.eye.add(this.frost); this.frost.visible = !this.done; this.left = 3;
    outside.lamp(out(l.set(0.62, 0.14, 1.42)), 0xff5030, 0.14, () => !this.isOn); outside.lamp(out(l.set(0, 0.55, 1.35)), 0xffe6c4, 3.2, () => this.isOn && this.lit.value > 0.5); outside.lamp(out(l.set(0, 0.50, -1.35)), 0xffe6c4, 2.6, () => this.isOn);
    L.solids.push((p, o) => this.far(p, o)); const free = () => this.o.free, near = () => this.lp.z > -0.7 && this.isInside; this.lp = new V(0, 0, 99); this.lens = out(this.#lens(l)); this.bed = out(l.copy(NEST).setY(NEST.y + 0.3));
    L.outside.push({ pos: this.where, r: 2.2, on: () => !this.isOn && near() && free(), label: () => (this.tried ? 'Push again' : 'Push the plug in'), act: (walk) => this.#push(walk) });
    L.outside.push({ pos: this.lens, r: 1.9, on: () => this.isOn && this.asks && !this.done && !this.isInside && free(), label: () => (this.left < 3 ? 'Wipe again' : 'Wipe the lens'), act: (walk) => this.#wipe(walk) });
    L.outside.push({ pos: this.bed, r: 1.3, on: () => this.isInside && this.lp.z < -0.4 && free(), label: () => 'Lie down', act: (walk) => rest(G, walk, { pos: out(NEST), q: LIE, view: new V(0, 6, 0), near: 0.85, off: out(l.set(0, 0.9, -1.2)) }) });
    L.log.add({ id: 'space:probe', title: 'The old probe', from: 'Noor', act: 'probe', about: 'There\u2019s an old probe far out, a little to the right of the big planet. It was sent ahead of the ship to take pictures, and then it went quiet.', begun: () => (L.after && G.noted('o_probe_ask')) || this.isIn, done: () => this.done, next: () => this.#next(), marks: () => this.#marks() }); this.asks = this.isOn;
  }
  #lens(o) { const a = this.eye.rotation.y; return o.set(EYE.x + Math.cos(a) * 0.43, EYE.y + 0.16, EYE.z - Math.sin(a) * 0.43); }
  #next() { if (this.isOn) return 'Wipe the frost off the white camera on top of the probe'; const W = this.o.walk, at = W?.on && W.float.c.distanceTo(AT) < 40; if (!at) return 'Fly to the old probe, far out and a little to the right of the big planet. Stop in front of it and go outside'; return this.isInside ? 'Push the loose plug into the socket with the small red light' : 'Go in through the round opening'; }
  #marks() { const W = this.o.walk; if (!W?.on || W.float.c.distanceTo(AT) > 40) return [{ x: AT.x, y: AT.y, z: AT.z, near: 9, label: 'The old probe' }]; const p = this.isOn ? this.lens : this.isInside ? this.where : out(l.set(0, 0, 3.1), w); return [{ x: p.x, y: p.y, z: p.z, near: this.isOn || this.isInside ? 0.9 : 1.2, label: this.isOn ? 'The camera with the frost on it' : this.isInside ? 'The loose plug' : 'The way in' }]; }
  /** How far p is from the nearest solid part of it, and in `o` the way that leads away from there */
  far(p, o) {
    into(p, l); const m = l.length(); if (m > 13) { o?.copy(p).sub(AT).normalize(); return m - 8.4; } const r = Math.hypot(l.x, l.y), ux = l.x / (r || 1), uy = l.y / (r || 1); let d = 1e9, gr = 1, gz = 0, box = null;
    for (const [r0, r1, z0, z1] of ROUND) { const a = r < r0 ? r - r0 : r > r1 ? r - r1 : 0, b = l.z < z0 ? l.z - z0 : l.z > z1 ? l.z - z1 : 0; let k; if (a || b) { k = Math.hypot(a, b); if (k < d) { d = k; gr = a / k; gz = b / k; } } else { const e = [r0 > 0 ? r - r0 : 1e9, r1 - r, l.z - z0, z1 - l.z], i = e.indexOf(Math.min(...e)); k = -e[i]; if (k < d) { d = k; gr = i === 0 ? -1 : i === 1 ? 1 : 0; gz = i === 2 ? -1 : i === 3 ? 1 : 0; } } }
    n.set(ux * gr, uy * gr, gz); { const k = v.copy(l).sub(EYE).setY(l.y - EYE.y - 0.16).length() - 0.42; if (k < d) { d = k; n.copy(v).divideScalar(k + 0.42 || 1); } }
    if (r > 1.6 || l.z > 3) for (const b of BOXES) { v.copy(l).sub(b.c); if (b.q) v.applyQuaternion(b.q); w.set(v.x - clamp(v.x, -b.h.x, b.h.x), v.y - clamp(v.y, -b.h.y, b.h.y), v.z - clamp(v.z, -b.h.z, b.h.z)); let k = w.length(); if (k < 1e-5) { const e = [b.h.x - Math.abs(v.x), b.h.y - Math.abs(v.y), b.h.z - Math.abs(v.z)], i = e.indexOf(Math.min(...e)); k = -e[i]; w.set(0, 0, 0).setComponent(i, Math.sign(v.getComponent(i)) || 1); } else w.divideScalar(k); if (k < d) { d = k; n.copy(w); if (b.b) n.applyQuaternion(b.b); } }
    o?.copy(n).applyQuaternion(LIE); return d;
  }
  /** The cable from the wall to the plug: a tube that is laid anew whenever the plug moves */
  #cable() {
    const A = 44, B = 9, g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < A - 1; i++) for (let k = 0; k < B; k++) { const a = i * B + k, b = i * B + ((k + 1) % B); I.push(a, b, a + B, b, b + B, a + B); } g.setIndex(I); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(A * B * 3), 3));
    const m = new THREE.MeshStandardMaterial({ color: 0x9a2c12, roughness: 0.62 }); m.onBeforeCompile = (s) => { s.uniforms.uGlow = this.glow; s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform float uGlow;\n#include <common>').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb*(.012 + uGlow*.62)*(.75 + .25*normal.y);'); shut(s, '1.'); }; m.customProgramCacheKey = () => 'probecable'; this.cord = new THREE.Mesh(g, m); this.cord.frustumCulled = false; this.cord.castShadow = this.cord.receiveShadow = false; this.group.add(this.cord);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.09, 20), new THREE.MeshStandardMaterial({ color: 0x6d6d68, metalness: 0.7, roughness: 0.4 })); foot.position.copy(ROOT); foot.quaternion.setFromUnitVectors(new V(0, 1, 0), v.set(-ROOT.x, -ROOT.y, 0).normalize()); this.group.add(foot); this.#lay();
  }
  #lay() {
    const g = this.cord.geometry, P = g.attributes.position, N = g.attributes.normal, B = 9, A = P.count / B, T = this.level.time || 0, a = ROOT, u = v.set(-0.77, 0.64, 0), b = (this.b ||= new V()).set(-0.165, 0, 0).applyQuaternion(this.plug.quaternion).add(this.p), e = (this.e ||= new V()).copy(X).applyQuaternion(this.plug.quaternion), slack = Math.max(0, LONG - a.distanceTo(b)), k = 0.55 + slack * 1.9, t = (this.t3 ||= new V()), s = (this.s ||= new V()).set(0.3, 0.2, 0.9), h = (this.h ||= new V()), c = w;
    for (let i = 0; i < A; i++) { const x = i / (A - 1), x2 = x * x, x3 = x2 * x, y = Math.sin(x * Math.PI) * 0.025, q0 = 2 * x3 - 3 * x2 + 1, q1 = x3 - 2 * x2 + x, q2 = -2 * x3 + 3 * x2, q3 = x3 - x2; c.set(0, 0, 0).addScaledVector(a, q0).addScaledVector(u, q1 * k).addScaledVector(b, q2).addScaledVector(e, q3 * k); c.x += y * Math.sin(T * 0.7 + x * 7); c.z += y * Math.cos(T * 0.53 + x * 6) + Math.sin(x * Math.PI) * slack * 0.22; t.set(0, 0, 0).addScaledVector(a, 6 * x2 - 6 * x).addScaledVector(u, (3 * x2 - 4 * x + 1) * k).addScaledVector(b, 6 * x - 6 * x2).addScaledVector(e, (3 * x2 - 2 * x) * k).normalize(); s.addScaledVector(t, -s.dot(t)).normalize(); h.crossVectors(t, s);
      for (let j = 0; j < B; j++) { const f = (j / B) * Math.PI * 2, C = Math.cos(f), S = Math.sin(f), o = i * B + j; n.set(s.x * C + h.x * S, s.y * C + h.y * S, s.z * C + h.z * S); N.setXYZ(o, n.x, n.y, n.z); P.setXYZ(o, c.x + n.x * 0.0145, c.y + n.y * 0.0145, c.z + n.z * 0.0145); } } P.needsUpdate = N.needsUpdate = true;
  }
  /** Frost on the glass of the camera */
  #rime() {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; x.translate(S / 2, S / 2); x.beginPath(); x.arc(0, 0, S * 0.49, 0, 7); x.clip(); const g = x.createRadialGradient(0, 0, 0, 0, 0, S / 2); g.addColorStop(0, 'rgba(225,236,244,.74)'); g.addColorStop(0.7, 'rgba(236,244,250,.88)'); g.addColorStop(1, 'rgba(248,252,255,.98)'); x.fillStyle = g; x.fillRect(-S, -S, S * 2, S * 2); x.lineCap = 'round';
    for (let i = 0; i < 70; i++) { let a = R() * 6.283, r = S * (0.5 - 0.42 * R() * R()), px = Math.cos(a) * r, py = Math.sin(a) * r, d = a + Math.PI + (R() - 0.5) * 1.2; for (let j = 0; j < 9; j++) { const e = 5 + R() * 8, qx = px + Math.cos(d) * e, qy = py + Math.sin(d) * e; x.strokeStyle = `rgba(255,255,255,${0.35 + 0.5 * R()})`; x.lineWidth = 1.6 - j * 0.13; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); for (const o of [-1, 1]) { x.moveTo(px, py); x.lineTo(px + Math.cos(d + o * 1.05) * e * 0.8, py + Math.sin(d + o * 1.05) * e * 0.8); } x.stroke(); px = qx; py = qy; d += (R() - 0.5) * 0.3; } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.CircleGeometry(0.104, 40), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05 })); m.position.set(0.427, 0.16, 0); m.rotation.y = Math.PI / 2; m.renderOrder = 1; return m;
  }
  #ask(dt) {
    const G = this.game, L = this.level; if (!L.after || this.asked || this.isIn || G.noted('o_probe_ask') || !G.noted('o_ice')) return; this.since = (this.since || 0) + dt; const one = G.noted('o_paw') || this.o.panes.done; if (!this.o.calm(dt, this, one ? 18 : 40) || !(one || this.since > 300)) return;
    this.asked = true; L.radio.say(...ASK.map((t) => ['Noor', t]), 0.3, () => { if (this.isIn) return; G.note('o_probe_ask'); L.log.began('space:probe'); });
  }
  #enters() {
    const G = this.game, L = this.level, asked = G.noted('o_probe_ask'); this.isIn = true; G.note('o_probe_in'); this.earn(3, 'Just the right size', this.o.walk.float.c); if (asked) L.log.moved('space:probe'); else L.log.began('space:probe');
    if (!this.isOn) L.radio.say(0.8, ...(asked || this.asked ? [] : [['Noor', 'Wait, where are you? Is that the old probe? It went quiet a long time ago.']]), ['Tomek', 'It\u2019s all plugs and cables in there. Have a look and see if something\u2019s come loose.']);
  }
  /** The first time it slips off, and the second time it goes in */
  #push(walk) {
    const G = this.game, L = this.level, A = G.audio; this.held = true; paw(G, walk, this.where, () => {
      A.thud(); const from = this.p.clone(), turn = this.plug.quaternion.clone(), good = !!this.tried, off = good ? 0 : 0.10; let t = 0; this.tried = true; this.fly = (dt) => { t += dt; const k = smooth(0, good ? 0.5 : 0.36, t); this.p.lerpVectors(from, l.copy(SOCKET).add(v.set(-off * 0.9, -off * 0.6, off * 0.5)), k); this.p.x -= Math.sin(k * Math.PI) * 0.10; this.plug.quaternion.slerpQuaternions(turn, q.identity(), Math.min(1, k * (good ? 1.3 : 0.8))); if (k < 1) return true; this.held = false; if (good) { this.#on(walk); return false; } A.tick(1); A.thud(); this.v.set(-0.55, -0.12, 0.30); this.spin = 1; return false; };
    }, { push: 0.45, long: () => (this.isOn ? 1.9 : 0.95), view: out(l.set(0.9, 0.05, this.lp.z > 1.35 ? 0.1 : 2.65)), each: () => { this.o.show(out(this.p, w), 0.62); this.o.near(1.5); } }); // from the side, so that one sees where it goes
  }
  #on(walk) {
    const G = this.game, L = this.level, A = G.audio; this.isOn = true; G.note('o_plug'); this.p.copy(SOCKET); this.plug.quaternion.identity(); this.went = 0; A.tick(1); A.thud(); A.tone({ f: 92, t: 3.0, g: 0.035, type: 'sawtooth', wet: 0.2, a: 0.5 }); this.earn(4, 'It\u2019s in', this.where); L.log.moved('space:probe');
    L.radio.say(2.2, ['Noor', 'It\u2019s on, and I\u2019m getting something!'], ['Noor', 'It\u2019s all white, though. I think there\u2019s frost on the camera, which is the white box on top, on the outside. Can you get it off?'], () => { this.asks = true; });
  }
  #wipe(walk) {
    const G = this.game, L = this.level, A = G.audio; paw(G, walk, this.lens, () => {
      if (this.done) return; A.ice(0.25); this.left--; G.particles?.sparkle?.(this.lens, 5, [2.2, 2.4, 2.6], 0.14); if (this.left) return; this.done = true; G.note('o_lens'); this.earn(5, 'Clean again', this.lens); L.later(1.0, () => { A.gain(5); L.log.ended('space:probe'); }); walk.does = null;
      L.radio.say(1.6, ['Noor', 'That\u2019s better, now I can see a nose. Hello, you!'], ['Noor', 'It still has all of its old pictures, too. Stars, and the big planet from very far away.'], ['Noor', 'The last one\u2019s gray and fuzzy, and I don\u2019t know what that is.'], 0.6, ['Noor', 'Thank you, I\u2019ll show them to everybody.']);
      // She stays in front of it for a moment, and it looks at her
      const B = walk.float, end = {}; let t = 0; L.later(0.7, () => { if (!walk.on || walk.does) return; walk.does = (dt, p, input) => { t += dt; B.steer(dt, STILL); face(B, this.lens, dt, 2.5); return t < 3.5 && !ends(end, input, t, 0.6); }; });
    }, { push: 0.3, long: 0.6 });
  }
  /** Back into the shuttle: out through the opening first. Any key of hers stops it */
  #lead(walk) { const B = walk.float, end = {}; let t = 0; walk.does = (dt, p, input) => { t += dt; if (ends(end, input, t, 0.4)) { walk.home = null; return false; } into(B.c, l); if (l.z > 3.9 || t > 15) return false; const r = Math.hypot(l.x, l.y); out(l.set(0, 0, l.z + (r > 0.45 && l.z < 0.6 ? 0.25 : 1.3)), w).sub(B.c); B.v.lerp(w.multiplyScalar(2.6 / Math.max(w.length(), 0.3)), 1 - Math.exp(-3.5 * dt)); look(this.game, B, v.copy(B.c).add(B.v), dt, 2.2, 1.2); B.steer(dt, STILL); return true; }; }
  #drift(dt) {
    if (this.fly) { if (!this.fly(dt)) this.fly = null; this.#lay(); return; } const p = this.p, u = this.v, T = this.level.time; u.addScaledVector(l.copy(this.home).sub(p), 0.55 * dt); u.x += Math.sin(T * 0.6) * 0.012 * dt; u.y += Math.sin(T * 0.47 + 1) * 0.014 * dt; u.multiplyScalar(Math.exp(-0.45 * dt));
    if (this.isInside && !this.held) { const B = this.o.walk.float; into(B.c, l); v.copy(p).sub(l); const m = v.length(), over = B.size + 0.07 - m; if (over > 0 && m > 1e-3) { v.divideScalar(m); p.addScaledVector(v, over * 0.5); const k = u.dot(v); if (k < 0.25) u.addScaledVector(v, 0.25 - k); } } p.addScaledVector(u, dt); const r = Math.hypot(p.x, p.y); if (r > 1.0) { p.x *= 1.0 / r; p.y *= 1.0 / r; const k = (u.x * p.x + u.y * p.y); if (k > 0) { u.x -= p.x * k * 1.4; u.y -= p.y * k * 1.4; } } p.z = clamp(p.z, 0.4, 2.5);
    this.spin = damp(this.spin || 0, 0, 0.8, dt); q.setFromEuler(new THREE.Euler(0.4 + Math.sin(T * 0.31) * 0.5, 0.7 + Math.sin(T * 0.23) * 0.6, 0.3 + Math.sin(T * 0.37 + 2) * 0.4)); this.plug.quaternion.slerp(q, 1 - Math.exp(-(0.6 + this.spin * 2) * dt)); this.#lay();
  }
  update(dt) {
    this.#ask(dt); const W = this.o.walk, on = !!W?.on, cam = this.game.camera.position.distanceTo(AT), T = this.level.time; this.belly.visible = this.plug.visible = this.cord.visible = this.lamp.visible = cam < 45; this.hole.visible = !this.belly.visible; if (on) into(W.float.c, this.lp); else this.lp.set(0, 0, 99); this.isInside = on && Math.hypot(this.lp.x, this.lp.y) < 1.2 && this.lp.z > -2.7 && this.lp.z < 2.75; if (cam > 60) return;
    if (this.isInside) { if (this.lp.z < 2.2) this.o.inside = true; if (!this.isIn && this.lp.z < 2.0 && !W.busy) this.#enters(); if (W.home && !W.does) this.#lead(W); }
    if (!this.isOn) { this.#drift(dt); out(this.p, this.where); } this.plug.position.copy(this.p); if (this.went !== undefined) { this.went += dt; const t = this.went, f = t < 0.35 ? 0 : t < 0.46 ? 0.6 : t < 0.8 ? 0.04 : t < 0.9 ? 0.4 : t < 1.2 ? 0.1 : 1; this.lit.value = Math.max(0.015, f); this.glow.value = 0.09 + (LIGHT - 0.09) * f * smooth(0, 1.8, t + 0.6); if (t > 2.2) this.went = undefined; } this.shine.value = this.glow.value * 0.9 + 0.02;
    const b = smooth(0.5, 0.9, 0.5 + 0.5 * Math.sin(T * 2.6)); if (this.isOn) this.lamp.material.color.setRGB(0.1, 1.5, 0.35); else this.lamp.material.color.setRGB(0.25 + 2.2 * b, 0.02 + 0.10 * b, 0.01 + 0.05 * b);
    if (this.isOn && !(this.went < 3)) { /* the camera: first it looks to the front, and once it can see, at her */ let to = -Math.PI / 2; if (this.done && on && this.lp.lengthSq() < 200 && !this.isInside) to = Math.atan2(-(this.lp.z - EYE.z), this.lp.x - EYE.x); const e = this.eye.rotation, d = Math.atan2(Math.sin(to - e.y), Math.cos(to - e.y)); this.turning = damp(this.turning || 0, clamp(d * 1.5, -0.9, 0.9), 4, dt); e.y += this.turning * dt; out(this.#lens(l), this.lens); }
    if (this.frost.visible) { const m = this.frost.material; m.opacity = damp(m.opacity, this.done ? 0 : [0, 0.34, 0.68, 1][this.left], 7, dt); if (this.done && m.opacity < 0.01) this.frost.visible = false; }
  }
  markers() { return this.done ? [] : [{ pos: this.isOn ? this.lens : AT, label: 'The old probe' }]; }
}
