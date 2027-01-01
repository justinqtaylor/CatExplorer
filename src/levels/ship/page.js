import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { Scene, wait } from './scene.js';

// Everything that happens in front of the girl with the notebook: where the cat sits down with her, how one looks at the two of them and at the open pages, and the paw that is put on something (when.js, how.js, why.js).

const V = THREE.Vector3, PI = Math.PI;

/** What her paw leaves behind for a moment */
function pad() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(74,52,36,1)'; const o = (a, b, w, h, r) => { x.beginPath(); x.ellipse(a, b, w, h, r, 0, 7); x.fill(); }; o(64, 84, 24, 19, 0); o(47, 92, 11, 11, 0); o(81, 92, 11, 11, 0); o(26, 58, 9, 13, -0.45); o(49, 36, 10, 15, -0.12); o(79, 36, 10, 15, 0.12); o(102, 58, 9, 13, 0.45); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/** What goes round something she could choose: a band with a dark edge on both sides, and a little color inside. It is always equally wide, however large the thing is (see `band`) */
const TURN = 72, LOOPS = [[-9, 0.70, 0.06, 0.01, 0.20], [-1.5, 0.70, 0.06, 0.01, 0.20], [-1.5, 0.02, 0.01, 0.01, 0.9], [-1, 0.02, 0.01, 0.01, 0.9], [-1, 0.62, 0.015, 0.005, 1], [0.4, 0.62, 0.015, 0.005, 1], [0.4, 0.02, 0.01, 0.01, 0.9], [0.9, 0.02, 0.01, 0.01, 0.9]];
function hoop(k = 1) { const g = new THREE.BufferGeometry(), C = [], I = [], n = TURN + 1; LOOPS.forEach(([, r, a, b, o], j) => { for (let i = 0; i < n; i++) k < 1 ? C.push(0.05, 0.06, 0.08, j > 3 && j < 6 ? k : 0) : C.push(r, a, b, o); if (j % 2) for (let i = 0; i < TURN; i++) { const p = (j - 1) * n + i, q = j * n + i; I.push(p, q, p + 1, p + 1, q, q + 1); } }); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(LOOPS.length * n * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new V(), 2); return g; }
/** a, b: half as wide and half as high as it is, w: how wide the band is, in meters */
function band(m, a, b, w) { const P = m.geometry.attributes.position; let i = 0; for (const [k] of LOOPS) for (let j = 0; j <= TURN; j++) { const t = (j / TURN) * PI * 2; P.setXYZ(i++, Math.cos(t) * (k < -5 ? 0 : a + k * w), 0, Math.sin(t) * (k < -5 ? 0 : b + k * w)); } P.needsUpdate = true; }

/** The next one to the right or left (x), or further down or up (y) */
function nearest(l, k, x, y) { const [a, b] = l[k].at; let best = k, m = 1e9; l.forEach((o, i) => { const dx = o.at[0] - a, dy = o.at[1] - b, on = dx * x + dy * y, off = Math.abs(dx * y) + Math.abs(dy * x); if (i !== k && on > 1 && on + off * 2 < m && on > off * 0.6) { m = on + off * 2; best = i; } }); return best; }

export class PageScene extends Scene {
  constructor(level, id) {
    super(level, id); this.jar = true; this.crew = level.crew; this.book = level.inquiry.book; this.mark = 0; this.ink = new V();
    // The red ring round what she could choose, and the print of her paw. There is one of each on board
    if (!level.paw) { const mat = (o) => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, ...o }), make = (g, m, n) => { const k = new THREE.Mesh(g.type === 'PlaneGeometry' ? g.rotateX(-PI / 2) : g, m); m.side = THREE.DoubleSide; k.userData.noWall = true; k.visible = false; k.frustumCulled = false; k.renderOrder = n; level.scene.add(k); return k; }; level.paw = { ring: make(hoop(), mat({ vertexColors: true, toneMapped: false }), 4), all: Array.from({ length: 6 }, () => make(hoop(0.5), mat({ vertexColors: true }), 3)), print: make(new THREE.PlaneGeometry(0.026, 0.026), mat({ map: pad() }), 3) }; }
    this.ring = level.paw.ring; this.hoops = level.paw.all; this.print = level.paw.print;
  }
  /** The next step: its note, its points, and what the girl writes down */
  steps(notes, quest, k, points, label, pos, word) { if (this.n >= k) return false; this.n = k; this.game.note(notes[k - 1]); if (points) this.earn(points, label, pos); this.calm(); if (k < notes.length) this.level.log.moved(quest); if (word) this.level.later(1.2, () => this.game.hud.notice({ icon: 'quest', small: 'Juno has written it down', big: word, gain: 4 })); return true; }
  /** With every step the engines give her some time for the next one */
  calm() { const D = this.level.drift; if (D.phase === 'way') D.t = Math.min(D.t, D.wait - 45); }
  /** Can she sit down with somebody now? Not with something in her mouth that belongs to somebody else */
  idles(p) { const L = this.level, D = L.drift; return !p.host && !(this.rest > 0) && !D.floating && D.phase === 'way' && !L.dinner.has && !L.lint?.has && ![L.inquiry, L.when, L.how, L.why].some((q) => q && q !== this && q.has); }

  // ---- the two of them
  with(p, tale) { const s = this.crew.juno, at = (x, z) => s.f.world(new V(x, 0, z)); this.begin(p, s, tale, { seat: at(0.42, 1.14), by: [at(0.9, 1.3), at(-0.9, 1.3)], watch: [at(-1.0, 1.5), at(-0.2, 2.35)], shot: this.both(s) }); this.crew.part(at(0.42, 1.14)); s.puts = 'knees'; }
  /** The two of them from the side, her knees with the notebook on them, or a place on the open pages in front of the cat. How far away */
  both(s) { return { yaw: s.f.yaw + 1.38, pitch: 0.17, dist: 2.9, at: s.f.world(new V(0.20, 0.30, 0.55)) }; }
  lap(s) { return { at: s.f.world(new V(0.02, 0.44, 0.24)), dist: 1.5, pitch: 0.42, yaw: s.home.yaw + 1.05 }; }
  open(s, x, y, dist) { return { at: this.spot(x, y, new V(), 0.02), dist, pitch: 1.12, yaw: s.f.yaw - 0.06 }; }
  /** A place on the pages while they lie turned round in front of the cat. up: how high over the floor, or else where the paper is */
  spot(x, y, out, up) { this.book.spot(x, y, out); return this.crew.juno.f.world(out.set(out.x - 0.10, up ?? out.y + 0.010, out.z + 0.67)); }
  /** What she puts down goes out of her mouth and onto the page: mesh, where to (in millimeters), how it lies there. each: with every picture, from 0 to 1 */
  *lays(m, x, y, { up = 0.014, turn = new THREE.Quaternion(), size = 1, secs = 0.6, each } = {}) {
    const B = this.book; this.cat.swat(); B.group.attach(m); const from = m.position.clone(), q0 = m.quaternion.clone(), s0 = m.scale.x, to = B.spot(x, y, new V()).setY(up); let k = 0; this.game.audio.rustle?.(0.1);
    yield (dt) => { k = Math.min(1, k + dt / secs); const u = smooth(0, 1, k); m.position.lerpVectors(from, to, u); m.position.y += Math.sin(u * PI) * 0.05; m.scale.setScalar(s0 + (size - s0) * u); m.quaternion.slerpQuaternions(q0, turn, u); each?.(u); return k >= 1; };
  }

  // ---- her paw on something
  /** She puts her paw on something, until `done`. spots: [{ at, r, label, says, then }] in millimeters. cols: how many stand next to each other, or 0 if they lie anywhere: then each key goes to the nearest one in that direction. bare: without the print of her paw. on: where a place is in the room, if it is not one on the page. yaw: which way is up there */
  /** A line that does not have to be clicked away first: whoever already goes on to the next place with W or S has read it. keep: it stays on the screen all the same */
  #until(said, keep) { let was = null; return (dt, input) => { if (said()) return true; const m = input.move, k = [m.x, m.y].map((v) => (Math.abs(v) > 0.5 ? Math.sign(v) : 0)), goes = !!was && (k.some((v, i) => v && v !== was[i]) || !!input.zoom); was = k; if (!goes || !this.tell.on?.line) return false; if (keep) { this.tell.on = null; this.tell.word = 0; } else this.tell.stop(); this.keyed = true; return true; }; }
  *picks_(p, ask, spots, cols, done, { on = (x, y, o) => this.spot(x, y, o), yaw = this.crew.juno.f.yaw, hint, bare, all } = {}) {
    const R = this.ring, I = this.ink, lay = () => { const k = spots[this.mark]; this.size = k.r; on(k.at[0], k.at[1], I); (this.eyes ||= new V()).copy(I); }; this.mark = clamp(this.mark, 0, spots.length - 1); this.picks = true; lay(); R.position.copy(I); R.rotation.y = yaw; R.visible = true; R.material.opacity = 0; this.rounds(spots[this.mark].r, 1); if (all) spots.forEach((k, i) => { const o = this.hoops[i]; if (!o) return; on(k.at[0], k.at[1], o.position); o.rotation.y = yaw; band(o, k.r[0] / 1000, k.r[1] / 1000, this.#wide() * 0.45); o.material.opacity = 0.8; o.visible = true; }); this.game.hud.hint(hint || (cols > 1 ? 'W A S D goes from one to the next, and a click puts her paw there' : 'W and S go from line to line, and a click puts her paw there'), 5); this.keyed = false; yield this.#until(this.say([ask], null, { last: 'Choose' }), true);
    while (!done()) {
      let push = this.keyed ? [0, 0] : [1, 1], t = this.keyed ? 0.2 : 0; this.keyed = false; yield (dt, input) => { // one step for each press of a key
        t += dt; const m = input.move, x = Math.abs(m.x) > 0.5 ? Math.sign(m.x) : 0, y = Math.abs(m.y) > 0.5 ? Math.sign(m.y) : 0, n = spots.length, z = Math.sign(input.zoom || 0); let k = this.mark; if (!cols) { if ((x && x !== push[0]) || (y && y !== push[1])) k = nearest(spots, k, x, -y); } else if (y && y !== push[1]) { const to = k - y * cols; if (to >= 0 && to < n) k = to; else if (to >= n && Math.floor(k / cols) < Math.floor((n - 1) / cols)) k = n - 1; } if (x && x !== push[0] && cols > 1 && Math.floor((k + x) / cols) === Math.floor(k / cols) && k + x < n && k + x >= 0) k += x; if (z) k = clamp(k + z, 0, n - 1); push = [x, y];
        if (k !== this.mark) { this.mark = k; this.game.audio.tick(1); lay(); } if (this.game.state === 'play') this.game.hud.prompt(spots[k].label); this.idle = t > 12; if (t < 0.25 || !input.hit('act')) return false; this.idle = false; p.swat(); return true;
      }; yield wait(0.18); this.level.sound.tap(); const k = spots[this.mark]; this.print.position.copy(I); this.print.scale.setScalar(clamp((this.shot?.dist || 0.5) / 0.55, 1, 2.6)); this.print.rotation.y = yaw - 0.25 + (this.mark % 3) * 0.2; this.stamp = bare ? 0 : 3.2; yield wait(0.45); k.then?.(); this.game.hud.hush(); if (k.says) yield this.#until(this.say([k.says], null, { last: 'Continue' }));
    } R.visible = false; for (const o of this.hoops) o.visible = false; this.picks = false;
  }
  /** The ring is as large as what it goes round. k: at once, or a little further each time */
  rounds(r, k) { const S = (this.now_ ||= [0, 0]); for (const i of [0, 1]) S[i] += (r[i] / 1000 - S[i]) * k; band(this.ring, S[0], S[1], this.#wide()); }
  /** How wide the band has to be so that one sees it well from where one looks at it */
  #wide() { return clamp((this.shot?.dist || 0.6) * 0.0062, 0.0018, 0.0095); }
  /** She writes, and a click puts all of it there at once */
  written() { const B = this.book; return (dt, input) => { if (input?.hit('act')) B.hurry = true; return !B.busy; }; }
  /** Time to read what is there, or until a click */
  reads(secs) { let t = 0; return (dt, input) => (t += dt) > secs || (t > 0.4 && !!input?.hit('act')); }
  /** She has got up, or it is over */
  clears() { this.game.hud.hush(); this.ring.visible = this.print.visible = false; for (const o of this.hoops) o.visible = false; this.stamp = 0; }
  paws(dt) {
    const R = this.ring; if (this.on && R.visible) { R.material.opacity = damp(R.material.opacity, this.tell.on ? 0.8 : 0.86 + 0.14 * Math.sin(this.level.time * 4), 8, dt); R.position.lerp(this.ink, 1 - Math.exp(-14 * dt)); this.rounds(this.size, 1 - Math.exp(-14 * dt)); } if (this.stamp > 0) { this.stamp -= dt; this.print.material.opacity = 0.62 * smooth(0, 1.4, this.stamp); this.print.visible = this.stamp > 0; }
  }
}
