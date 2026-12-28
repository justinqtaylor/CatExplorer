import * as THREE from 'three';
import { damp, dampAngle } from '../../core/util.js';
import { Glow } from '../beach/glow.js';
import { Toy } from '../toy.js';
import { Telling } from './talk.js';
import { place } from './furnish.js';
import { TABLET } from './cameos.js';
import { LOG } from './words.js';

// The ship's log, on the tablet that lies on the table with the ship that is being built. Whoever is on watch writes it on the bridge, and here everybody can read it as it is right now: what is new appears by itself.
// It comes from the same workshop as the consoles (panels.js): a gray metal case with rubber corners and a handle, three keys, and a screen with amber letters.

const V = THREE.Vector3, W = 0.30, H = 0.205, SW = 0.214, SH = 0.152, CW = 704, CH = 500, AMBER = '#ffc27a', DIM = '#a87434', MONO = 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace';
const say = (x, t, a, b, c, size, how = 'left', thick = 500) => { x.fillStyle = c; x.textAlign = how; x.textBaseline = 'middle'; x.font = `${thick} ${size}px ${MONO}`; x.fillText(t, a, b); };

/** The paint of the case: gray, lighter where hands have been, scratched, dark in the corners */
function paint() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 352; const x = c.getContext('2d'); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; x.fillStyle = '#7c817a'; x.fillRect(0, 0, 512, 352); for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(40,42,38,.05)' : 'rgba(210,212,204,.05)'; x.beginPath(); x.arc(r() * 512, r() * 352, 2 + r() * 13, 0, 7); x.fill(); }
  for (let i = 0; i < 70; i++) { const a = r() * 512, b = r() * 352, t = r() * 6.3, l = 4 + r() ** 3 * 70; x.strokeStyle = r() < 0.7 ? 'rgba(205,205,196,.35)' : 'rgba(38,38,34,.4)'; x.lineWidth = 0.6 + r(); x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); }
  for (let i = 0; i < 120; i++) { const e = r() * 4, u = r(), d = r() ** 2 * 9; x.fillStyle = 'rgba(196,197,190,.75)'; const [a, b] = e < 1 ? [u * 512, d] : e < 2 ? [u * 512, 352 - d] : e < 3 ? [d, u * 352] : [512 - d, u * 352]; x.beginPath(); x.ellipse(a, b, 1 + r() * 5, 0.8 + r() * 2, r() * 3, 0, 7); x.fill(); }
  x.fillStyle = '#e8dfc6'; x.fillRect(412, 262, 88, 22); x.fillStyle = '#1d1d22'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 14px Helvetica, Arial, sans-serif'; x.fillText('SHIP\u2019S LOG', 456, 274); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Flat, with round corners: from its middle, x to the right, y up, z out of it */
function slab(w, h, d, r, b, hole) {
  const round = (o, w, h, r) => { const a = w / 2, c = h / 2; o.moveTo(-a + r, -c); o.lineTo(a - r, -c); o.absarc(a - r, -c + r, r, -Math.PI / 2, 0); o.lineTo(a, c - r); o.absarc(a - r, c - r, r, 0, Math.PI / 2); o.lineTo(-a + r, c); o.absarc(-a + r, c - r, r, Math.PI / 2, Math.PI); o.lineTo(-a, -c + r); o.absarc(-a + r, -c + r, r, Math.PI, Math.PI * 1.5); return o; }, s = round(new THREE.Shape(), w - 2 * b, h - 2 * b, r); if (hole) s.holes.push(new THREE.Path(round(new THREE.Path(), hole[2], hole[3], 0.006).getPoints(6).map((p) => p.add(new THREE.Vector2(hole[0], hole[1]))).reverse()));
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, b); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5); return g;
}

export class Logbook extends Toy {
  constructor(level) {
    const q = place([0, 6.86, 1.24], 'commons', 0.4425); super(level, 'logbook'); this.at = new V(q.x, q.y + 0.04, q.z); this.tell = new Telling(level); this.exit = 'Step back'; this.stands = true; this.rest = 0; this.view = { yaw: 0.12, pitch: 0.92, dist: 0.92, dip: 0.3, fov: 40, look: new V(q.x + 0.07, q.y - 0.12, q.z + 0.03) }; this.spot = new V(q.x + 0.45, 0, q.z + 0.42); this.#build(q); this.glow = new Glow(level.scene, undefined, { r: 0.17, k: 0.8 }); this.page = -1; this.slide = 1; this.#draw();
  }
  /** What is in it by now, and what she has not read yet */
  get list() { return LOG.filter((e) => !e.from || this.game.noted(e.from)); }
  get fresh() { const all = this.game.noted('logbook'); return this.list.filter((e) => !this.game.noted(e.note) && (e.from || !all)); }
  #build(q) {
    const m = (this.m = new THREE.Group()), mat = (color, roughness, metalness = 0, map = null) => new THREE.MeshStandardMaterial({ color, roughness, metalness, map }), add = (g, k, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, k); o.position.set(x, y, z); o.userData.noWall = true; m.add(o); return o; }, gray = mat(0xffffff, 0.55, 0.15, paint()), black = mat(0x1b1c1d, 0.85), steel = mat(0x9a9d9c, 0.35, 0.6), X = -0.026, sq = [X, 0.004, SW + 0.004, SH + 0.004];
    add(slab(W, H, 0.017, 0.012, 0.0025, sq), [gray, mat(0x7c817a, 0.55, 0.15)]); add(new THREE.PlaneGeometry(W - 0.02, H - 0.02), black, 0, 0, 0.0095); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(slab(0.027, 0.027, 0.0225, 0.007, 0.004), black, a * (W / 2 - 0.0105), b * (H / 2 - 0.0105), -0.0028);
    // A handle at the top, three keys on the right, screws, and the stand behind it
    const bar = new THREE.CatmullRomCurve3([[-0.062, 0.096], [-0.060, 0.112], [-0.048, 0.121], [0, 0.123], [0.048, 0.121], [0.060, 0.112], [0.062, 0.096]].map(([a, b]) => new V(a, b, 0.008))); add(new THREE.TubeGeometry(bar, 40, 0.0052, 10), steel); [0xc9a13b, 0xd9d3c0, 0xa5443a].forEach((c, i) => { add(slab(0.022, 0.018, 0.006, 0.003, 0.0014), mat(c, 0.6), 0.1165, 0.046 - i * 0.026, 0.0155); }); for (const [a, b] of [[-0.142, 0], [0.1165, -0.030], [0, -0.094]]) add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.001, 12).rotateX(Math.PI / 2), steel, a, b, 0.0172); add(new THREE.BoxGeometry(0.11, 0.074, 0.003).translate(0, -0.037, 0), steel, 0, 0.070, -0.001).rotation.x = 1.05;
    const c = document.createElement('canvas'); c.width = CW; c.height = CH; this.pen = c.getContext('2d'); this.face = new THREE.CanvasTexture(c); this.face.anisotropy = 8; this.face.colorSpace = THREE.NoColorSpace;
    add(new THREE.PlaneGeometry(SW, SH), new THREE.ShaderMaterial({ uniforms: { uMap: { value: this.face } }, vertexShader: 'varying vec2 vU; varying vec3 vP, vN; void main(){ vU = uv; vP = (modelMatrix*vec4(position, 1.)).xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }', fragmentShader: `varying vec2 vU; varying vec3 vP, vN; uniform sampler2D uMap;
    void main(){ vec3 c = texture2D(uMap, vU).rgb; c = c*c; vec2 q = vU - .5; float px = fwidth(vU.y)*250.; c *= mix(1., .84 + .16*cos(vU.y*250.*6.2832), smoothstep(.7, .2, px)); c *= 1. - dot(q, q)*.6; vec3 d = normalize(vP - cameraPosition), n = normalize(vN); float f = pow(1. - abs(dot(d, n)), 4.); vec3 r = reflect(d, n);
      gl_FragColor = vec4(c*1.5 + vec3(.010, .007, .004) + vec3(.30, .28, .25)*smoothstep(.55, .95, r.y)*(.02 + .5*f), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), X, 0.004, 0.0125);
    // It leans on its stand, its lower edge toward whoever stands in front of the table. Under it a soft shadow, and in front of it a little of its own light on the wood
    const T = (this.lies = new THREE.Group()), tilt = 0.40; T.position.set(q.x, q.y, q.z); T.rotation.y = 0.24; T.add(m); m.rotation.x = -Math.PI / 2 + tilt; m.position.set(0, (H / 2) * Math.sin(tilt) + 0.003, 0); this.level.scene.add(T);
    const blob = (inner, w, h, z, how) => { const k = document.createElement('canvas'); k.width = k.height = 64; const p = k.getContext('2d'), G = p.createRadialGradient(32, 32, 4, 32, 32, 32); G.addColorStop(0, inner); G.addColorStop(1, inner.replace(/[\d.]+\)$/, '0)')); p.fillStyle = G; p.fillRect(0, 0, 64, 64); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(k), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...how })); o.position.set(0, 0.0012, z); o.userData.noWall = true; T.add(o); }; blob('rgba(0,0,0,.62)', 0.40, 0.30, -0.005, {}); blob('rgba(255,170,80,.9)', 0.42, 0.24, 0.17, { blending: THREE.AdditiveBlending, opacity: 0.10 });
  }
  /** The list with what is new, or the entry that she is reading. `o`: how far it has been swiped to the side */
  #sheet(i, o) {
    const x = this.pen, L = this.list, F = this.fresh; x.save(); x.translate(o, 0); if (i < 0) L.slice(-7).forEach((e, k) => { const y = 112 + k * 52, n = F.includes(e); if (n) { x.fillStyle = AMBER; x.beginPath(); x.arc(30, y, 7, 0, 7); x.fill(); } say(x, e.at, 52, y, n ? AMBER : DIM, 30, 'left', 700); say(x, e.row, 158, y, n ? AMBER : DIM, 28); });
    else { const e = this.now[i], words = e.text.replace(/^Day 4018\. /, '').split(' '); say(x, e.at, 26, 124, AMBER, 60, 'left', 700); let l = '', y = 192; x.font = `500 28px ${MONO}`; for (const w of words) { if (x.measureText(l + w).width > CW - 60) { say(x, l, 28, y, AMBER, 28); l = ''; y += 38; } l += w + ' '; } say(x, l, 28, y, AMBER, 28); }
    x.restore();
  }
  #draw() {
    const x = this.pen, n = this.fresh.length, i = this.page, u = this.slide; x.fillStyle = '#080503'; x.fillRect(0, 0, CW, CH); if (u < 1) { const k = u * u * (3 - 2 * u); this.#sheet(this.last, -CW * k); this.#sheet(i, CW * (1 - k)); } else this.#sheet(i, 0);
    x.fillStyle = '#080503'; x.fillRect(0, 0, CW, 70); say(x, 'SHIP\u2019S LOG', 22, 36, AMBER, 32, 'left', 700); say(x, i < 0 && n ? `${n} NEW` : 'DAY 4018', CW - 22, 36, i < 0 && n && this.beat ? AMBER : DIM, 28, 'right', 700); x.fillStyle = DIM; x.fillRect(20, 66, CW - 40, 2); if (i >= 0) { x.fillStyle = '#080503'; x.fillRect(0, CH - 54, CW, 54); say(x, `${i + 1} / ${this.now.length}`, CW / 2, CH - 28, DIM, 26, 'center'); say(x, i + 1 < this.now.length ? '>' : ' ', CW - 30, CH - 28, AMBER, 32, 'right', 700); } this.face.needsUpdate = true;
  }
  #turn(i) { if (i === this.page) return; this.last = this.page; this.page = i; this.slide = 0; this.level.sound.tap(); }
  /** What is new comes first. If she has read all of it, the whole day from the beginning */
  open(p) {
    const F = this.fresh; this.now = F.length ? F : this.list; this.t = 0; this.free = this.done = false; this.goes = p.pos.z > this.at.z + 0.34 && Math.abs(p.pos.y - this.floor) < 0.2; this.game.hud.hush(); p.attach(this); p.swat();
    this.tell.begin(this.now.map((e) => e.text), { who: () => 'The ship\u2019s log', face: () => TABLET, next: 'Swipe to the next entry', heard: (t) => { const i = this.now.findIndex((e) => e.text === t); if (i > 0) this.cat.swat(); this.#turn(i); }, end: () => { this.done = true; this.#read(); } });
  }
  get floor() { return this.at.y - 0.4825; }
  target(p) { const d = p.pos.distanceTo(this.at); return p.host || this.rest > 0 || this.level.drift.floating || d > 1.45 ? null : { pos: this.at, label: 'Read the ship\u2019s log', range: 1.45, weight: d < 1.05 ? -1.2 : 0, act: () => this.open(p) }; }
  /** She stands beside it and reads. Any step or the space bar, and she is on her way again */
  control(dt, p, input, mv) {
    this.t += dt; const T = this.tell, dx = this.spot.x - p.pos.x, dz = this.spot.z - p.pos.z, d = Math.hypot(dx, dz), go = this.goes && d > 0.02 && this.t < 3; p.hostSpeed = go ? Math.min(0.8, 0.15 + d * 2) : 0; if (go) { const m = Math.min(d, p.hostSpeed * dt); p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; } p.pose = go ? 'walk' : 'stand';
    p.yaw = dampAngle(p.yaw, go && d > 0.25 ? Math.atan2(dx, dz) : Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z), 7, dt); (p.gaze ||= new V()).copy(this.at); T.update(dt, input); if (T.on && this.t > 0.3 && input.hit('act')) T.click(); if (mv.mag < 0.2) this.free = true; return !(this.done || (this.t > 0.5 && (input.hit('jump') || (this.free && mv.mag > 0.4))));
  }
  released(p) { this.tell.stop(); p.gaze = null; p.hostSpeed = 0; p.vel.set(0, 0, 0); this.rest = 0.6; this.ease = 1.6; this.#turn(-1); }
  #read() { const G = this.game, first = !G.noted('logbook'); for (const e of this.now) if (!G.noted(e.note)) G.note(e.note); this.#turn(-1); if (first && G.noted('logbook')) { if (!G.noted('cr_captain')) G.note('bridge'); this.earn(5, 'So that\u2019s what they know', this.at); } }
  update(dt) {
    this.rest -= dt; const R = this.game.rig; if ((this.ease -= dt) > 0 && !this.cat.host && R.idle > 0.8) R.pitch = damp(R.pitch, 0.36, 3, dt);
    const p = this.cat.pos, near = Math.abs(p.y - this.at.y) < 3 && p.distanceTo(this.at) < 9; this.lies.visible = Math.abs(this.game.camera.position.y - this.at.y) < 5; this.glow.at(this.at, !this.game.noted('logbook') && !this.tell.on && near && !this.level.parting && p.distanceTo(this.at) > 2, dt); if (!near) return;
    if (this.slide < 1) { this.slide = Math.min(1, this.slide + dt * 3.4); this.#draw(); } else if ((this.wait = (this.wait || 0) - dt) < 0) { this.wait = 0.9; const n = this.fresh.length; if (n || n !== this.were) { this.beat = !this.beat; this.were = n; this.#draw(); } }
  }
  markers() { return [this.level.lead(this.at, 'The tablet on the table with the ship')]; }
}
