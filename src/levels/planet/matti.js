import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { Figure } from '../ship/figure.js';
import { radio } from '../ship/guests.js';
import { Telling } from '../ship/talk.js';
import { Toy } from '../toy.js';
import { lit } from './air.js';
import { R, apart } from './ball.js';
import FACE from './matti.jpg?url';

// Matti is alive. The front of Tern 1 is an escape pod that launches by itself. Its small thrusters brought him to the planet, its round back wall took the heat on the way down, and the parachute opened in the air. Since then he has been sitting beside the flat stone at the highest point, pressing the button of his broken radio twice whenever the ship comes over.
// mat_seen: he has called out to her. mat_found: she has talked to him. mat_home: he is on board again (ship/home.js), and then only the escape pod and the parachute are left up here.
// Once she has talked to him he waits at the stone for as long as something can still be done there with his pencil. Otherwise he goes and sits down in Tern 2, while she is somewhere else, and flies up with her.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, v = new V(), w = new V(), UP = new V(0, 1, 0), VOICE = 132;
/** Beside the stone, in its own frame (story.js): where he sits, where the escape pod lies and which way her nose points, and the middle of the parachute */
const HIM = [-2.75, 1.5], POD = [-6.1, -1.9, -0.62], CLOTH = [-9.2, 1.9, 2.9], SEAT = 0.40;
const PORTRAIT = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="cameo-matti"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${FACE}" x="0" y="0" width="100" height="120" clip-path="url(#cameo-matti)"/><ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`;
const SAID = {
  call: 'Hello? Over here!',
  meet: [
    ['Matti', 'It\u2019s you! Did you fly down here all by yourself?'],
    ['Matti', 'I\u2019m all right. My shoulder hurts a little, but I can walk.'],
    ['Matti', 'There was a bang behind me, and the escape pod launched with me inside. Its thrusters are too small to get back to the ship, so I steered for this little world and opened the parachute once I was down in the air.'],
    ['Matti', 'The microphone\u2019s broken, only the button still works. I\u2019ve been pressing it twice every time the ship comes over.'],
    ['Captain Okoro', 'Matti, this is the bridge. Is that really you?'],
    ['Matti', 'Yes, it\u2019s me. I can hear you, too, over the cat\u2019s radio.'],
    ['Captain Okoro', 'We\u2019ve been looking for you. Are you hurt?'],
    ['Matti', 'Only my shoulder.'],
    ['Dario', 'It\u2019s good to hear your voice.'],
    ['Renzo', 'I\u2019ve still got your bowl on the table. I\u2019ll make you some fresh soup.'],
    ['Matti', 'Here, take this copy of my map. It goes all the way around this world.'],
  ],
  stone: [['Matti', 'And you\u2019ve brought my pencil! It belongs on the flat stone, where the map ends.']],
  some: [['Matti', 'And you\u2019ve brought my pencil! It belongs on the flat stone, but the map isn\u2019t finished yet.'], ['Matti', 'Go and look at a few more of the places I\u2019ve drawn. I\u2019ll wait for you up here.']],
  none: [['Matti', 'My pencil\u2019s still out there somewhere. It must be drifting beside the ship, over the roof of the bridge.'], ['Matti', 'I\u2019ll walk down to Tern 2 and wait for you there. Take your time and have a look around first.']],
  done: [['Matti', 'I\u2019ve heard you finished my map, and I like the name.'], ['Matti', 'I\u2019ll walk down to Tern 2 and wait for you there. Then we can fly home.']],
  wait: [['Matti', 'Take your time, I\u2019m fine up here.']], put: [['Matti', 'The pencil goes on the flat stone, right where the lines on the map meet.']],
  seat: [['Matti', 'I\u2019ve made myself comfortable in here, so we can fly whenever you like.']],
};
const VOICES = { Matti: VOICE, 'Captain Okoro': 172, Dario: 110, Renzo: 124 };

export class Matti extends Toy {
  /** high(a, b): how high the ground is beside the stone, over its middle. base: from the stone to the ball */
  constructor(level, story, make, high) {
    super(level, 'matti'); const G = this.game; this.story = story; this.tell = new Telling(level); this.t = 0; this.rest = 0; this.i = 0; this.press = 4; this.base = story.group.matrix.clone(); this.high = high; this.mid = this.#at(HIM[0], 1, HIM[1], new V()); if (this.found) this.i = SAID.meet.length; /* they only meet once */
    this.wreck = new THREE.Group(); this.wreck.name = 'wreck'; level.globe.add(this.wreck); this.#pod(make); this.#cloth(); if (!G.noted('mat_home')) this.#him(); this.high = null;
    level.log.add({ id: 'planet:matti', title: 'The clicking radio', from: 'Juno', main: true, first: true, about: 'Matti\u2019s radio clicks twice, again and again, and the clicks are coming from this world. Somebody has to be pressing the button.', begun: () => G.noted('map_on') && !!this.f, done: () => this.found, next: () => 'Go up to the highest point, where the clicks are coming from', marks: () => [{ ...this.#mark(), near: 6, label: 'The clicks' }] });
    // He sits in Tern 2 already, and everybody on board is waiting
    level.log.add({ id: 'planet:home', title: 'Bring Matti home', from: 'Captain Okoro', main: true, watch: true, about: 'Matti\u2019s waiting in Tern 2, and everybody on board is waiting for him.', begun: () => !!this.f && this.found && !this.stays, done: () => G.noted('mat_home'), next: () => 'Climb into Tern 2 and fly up with Matti', marks: () => { const m = level.compass.at(level.landing.top, 'home', new V()); return [{ x: m.x, y: m.y, z: m.z, near: 7, label: 'Tern 2, with Matti in it' }]; } });
  }
  get found() { return this.game.noted('mat_found'); }
  /** Has he said all he says when they meet? The map is the last of it, see worldmap.js */
  get met() { return this.i >= SAID.meet.length; }
  /** Does she know that he is alive? Also when he is at home already */
  get known() { return this.found || !this.f; }
  get face() { return PORTRAIT; }
  /** One sentence that is not clicked away: he says it himself if he sits beside the stone, or else over the radio */
  says(text) { const here = this.f && this.spot === 'stone', R = this.story.radio; if (!here) R.say(['Matti', text]); else R.say(() => { const t = this.game.audio.murmur(text, VOICE, true) || 1.6; this.game.hud.say('Matti', text, t + 1.6, { portrait: PORTRAIT }); R.t = t + 1.4; this.speaks = t; }); }
  /** Is there still something for him to do at the stone? */
  get stays() { const G = this.game; return !this.found || (G.noted('o_pencil') && !G.noted('map_paid')) || !!this.tell.on; }
  #mark() { const m = this.level.compass.at(this.mid, 'matti', new V()); return { x: m.x, y: m.y, z: m.z }; }
  #at(a, up, b, out) { return out.set(a, this.high(a, b) + up, b).applyMatrix4(this.base); }
  /** A group on the ball, upright beside the stone and turned by yaw. lean: how far it follows the slope there, 0 to 1 */
  #stand(a, b, yaw, up = 0, lean = 0, r = 0.8) {
    const g = new THREE.Group(), q = new Q().setFromRotationMatrix(this.base), h = this.high; this.#at(a, up, b, g.position); if (lean) { v.set(h(a - r, b) - h(a + r, b), 2 * r, h(a, b - r) - h(a, b + r)).normalize(); q.multiply(new Q().slerp(new Q().setFromUnitVectors(UP, v), lean)); } g.quaternion.copy(q).multiply(new Q().setFromAxisAngle(UP, yaw)); return g;
  }

  // ---- what is left of Tern 1
  /** The front half of the shuttle, as it came loose: the same shapes as Tern 2, cut off where two rows of plates meet, with a plain round wall at the back that is black from the bang */
  #pod(make) {
    const CUT = -0.955, g = (this.pod = this.#stand(POD[0], POD[1], POD[2], 0.98, 0.8, 1.1)); g.quaternion.multiply(new Q().setFromEuler(new THREE.Euler(0.07, 0, -0.20))); this.wreck.add(g); g.updateMatrixWorld(true);
    for (const part of ['boat', 'tern']) { const o = make(part, part === 'tern' ? { key: 'wreck', both: true, lit: { value: 0 }, glow: { value: 0.05 } } : {}); for (const m of [...o.children]) { if (m.material.defines?.INK) continue; m.geometry = cut(m.geometry, CUT, part === 'boat'); m.castShadow = part === 'boat'; g.add(m); } }
    // The shape of the hull, as in tools/space/boat.py
    const X = [-2.42, -2.30, -2.10, -1.9, 0.8, 1.02], K = [0.74, 0.87, 0.96, 1, 1, 0.955], hull = (z, a, out = 0) => { let i = 1; while (i < 5 && X[i] < z) i++; const f = K[i - 1] + (K[i] - K[i - 1]) * clamp((z - X[i - 1]) / (X[i] - X[i - 1])), c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7) ** (-1 / 2.7) * f; return [(1.17 + out) * k * c, (1.12 + out) * k * s, z]; };
    const wall = (rows, n = 56) => { const pos = [], ix = []; for (const [z, r, out = 0] of rows) for (let i = 0; i <= n; i++) { const p = hull(z, (i / n) * 2 * PI, out); pos.push(p[0] * r, p[1] * r, p[2]); } for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(ix); o.computeVertexNormals(); return o; };
    const soot = lit(new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.2, side: THREE.DoubleSide }), 'soot', { color: 'vec4 so = texture2D(uNoise, vP.xy*.9 + .37), sp = texture2D(uNoise, vP.yx*4.1); diffuseColor.rgb = mix(vec3(.018,.016,.015), vec3(.155,.140,.125), smoothstep(.42, .80, so.r*.65 + sp.g*.45 - .20*length(vP.xy))); if (!gl_FrontFacing) { diffuseColor.rgb = mix(vec3(.235,.225,.205), vec3(.155,.145,.130), so.r)*(1. - .45*smoothstep(.55, 1.1, length(vP.xy))); }' });
    const back = new THREE.Mesh(wall([[CUT + 0.05, 1, 0.004], [CUT - 0.03, 1, 0.030], [CUT - 0.07, 1, 0.012], [CUT - 0.07, 0.90], [CUT - 0.02, 0.86], [CUT - 0.02, 0.42], [CUT - 0.05, 0.40], [CUT - 0.05, 0.001]]), soot); back.castShadow = back.receiveShadow = true; back.userData.noWall = true; g.add(back);
    { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '700 108px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TERN 1', 256, 68, 480); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { const k = Math.random(); x.globalAlpha = 0.25 + 0.6 * Math.random(); x.fillRect(Math.random() * 512, Math.random() * 128, 1 + 9 * k * k, 1 + 2 * Math.random()); } const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.245), lit(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.055, 0.13, 0.27), alphaMap: null, map: null, roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'name1', { uniforms: { tName: { value: t } }, vertHead: 'varying vec2 vN;', vert: 'vN = uv;', head: 'varying vec2 vN; uniform sampler2D tName;', color: 'diffuseColor.a = texture2D(tName, vN).a*.92; if (diffuseColor.a < .02) discard;' })); m.position.set(1.186, 0.12, 0.02); m.rotation.y = PI / 2; m.renderOrder = 1; m.userData.noWall = true; m.receiveShadow = true; g.add(m); }
    const solid = mergeOf(wall([[CUT - 0.07, 0.001], [CUT - 0.07, 1], [0.8, 1], [1.02, 1], [1.95, 0.62], [1.95, 0.001]], 18)); this.level.things.later('pod', solid, g);
  }
  /** The parachute lies where the wind has left it, over the rock beside the pod, with its lines still tied to it */
  #cloth() {
    const [cx, cz, S] = CLOTH, n = 72, rows = 20, pos = [], col = [], ix = [], h = this.high, A = [0.62, 0.155, 0.030], B = [0.62, 0.60, 0.53], ground = (a, b) => h(a, b);
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * PI, k = j / rows, r = S * k * (1 + 0.10 * Math.sin(a * 2 + 0.6) + 0.06 * Math.sin(a * 5)), x = cx + Math.cos(a) * r * 1.15, z = cz + Math.sin(a) * r, fold = Math.abs(Math.sin(a * 8 + 1.4 * Math.sin(k * 5 + a))) ** 1.5 * 0.17 * smooth(0.05, 0.5, k) * (1 - 0.45 * smooth(0.8, 1, k)), air = 0.30 * Math.exp(-((x - cx - 0.8) ** 2 + (z - cz + 0.4) ** 2) / 0.9) + 0.16 * Math.exp(-((x - cx + 1.1) ** 2 + (z - cz - 0.9) ** 2) / 0.5); pos.push(x, ground(x, z) + 0.035 + fold + air * (1 - k * 0.5) + (j === rows ? -0.05 : 0), z); const gore = Math.floor((i / n) * 12) % 2, c = k < 0.10 || gore ? B : A; col.push(...c); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); { const N = g.attributes.normal; for (let j = 0; j <= rows; j++) { const a = j * (n + 1), b = a + n; v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
    const G = new THREE.Group(); this.base.decompose(G.position, G.quaternion, G.scale); const m = new THREE.Mesh(g, lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide }), 'cloth1', { color: 'vec4 cn = texture2D(uNoise, vP.xz*.55); diffuseColor.rgb *= .80 + .34*cn.g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.13,.09), .30*smoothstep(.55,.85,texture2D(uNoise, vP.xz*.21 + .4).r));', bump: 'normal = leanN(triG(vP*3.1, sides3(normalize(vNO)))*.10);' })); m.castShadow = m.receiveShadow = true; m.userData.noWall = true; G.add(m); this.wreck.add(G); this.level.things.later('cloth', g, G);
    // The lines
    const cord = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.50, 0.47, 0.40), roughness: 0.9 }), to = this.pod.position.clone().applyMatrix4(this.base.clone().invert()), rope = []; lit(cord, 'cord1');
    for (let i = 0; i < 7; i++) { const a = -0.75 + i * 0.27, x1 = cx + Math.cos(a) * S * 1.05, z1 = cz + Math.sin(a) * S * 0.95, x0 = to.x - 0.55 + i * 0.02, z0 = to.z + 0.85, P = []; for (let k = 0; k <= 9; k++) { const u = k / 9, x = x1 + (x0 - x1) * u + Math.sin(u * 7 + i) * 0.16 * Math.sin(u * PI), z = z1 + (z0 - z1) * u + Math.cos(u * 5 + i * 2) * 0.16 * Math.sin(u * PI); P.push(new V(x, ground(x, z) + 0.014 + smooth(0.86, 1, u) * 0.75 + smooth(0.10, 0, u) * 0.05, z)); } rope.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 28, 0.0065, 5)); }
    for (const r of rope) { const k = new THREE.Mesh(r, cord); k.castShadow = true; k.userData.noWall = true; G.add(k); }
  }

  // ---- himself
  #him() {
    const f = (this.f = new Figure('matti')), g = (this.place = this.#stand(HIM[0], HIM[1], 0)); this.wreck.add(g); g.add(f.group); f.S.don.value = 1; f.sit = SEAT; f.play('chair', true); f.yaw = 0.55; f.glad = 0.15;
    // He sits on the box with the tools out of the cabin
    const box = (this.box = new THREE.Group()), skin = lit(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.55, 0.17, 0.035), roughness: 0.55 }), 'box1', { color: 'float bw = smoothstep(.60,.80, texture2D(uNoise, vP.xz*2.3 + vP.y*1.7).r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30,.27,.24), bw*.6);' }), gray = lit(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.10, 0.105, 0.11), roughness: 0.6 }), 'box2'), put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.noWall = true; box.add(m); return m; };
    put(round(0.58, SEAT - 0.06, 0.38, 0.03), skin, 0, SEAT / 2 - 0.05, 0); for (const x of [-0.19, 0.19]) put(round(0.045, SEAT - 0.045, 0.395, 0.012), gray, x, SEAT / 2 - 0.05, 0); put(round(0.6, 0.03, 0.40, 0.012), gray, 0, SEAT - 0.10, 0); box.rotation.y = 0.55; box.position.set(0, 0, -0.02); g.add(box); this.low = this.#ground(g);
    this.radio = radio(); f.hold('L', this.radio, new V(0.006, -0.040, 0.060), new Q().setFromEuler(new THREE.Euler(PI / 2 - 0.25, 0, 0))); f.curl.L = [0.7, 0.6, 0]; f.curl.R = [0.45, 0.4, 0.3];
    const c = new THREE.CylinderGeometry(0.27, 0.30, 1.25, 10); c.translate(0, 0.62, 0); this.body = this.level.things.later('matti', c, g)[0]; this.spot = 'stone'; f.update(0.01);
  }
  /** The ground is not flat: the box stands on its highest corner, and his feet reach down to it */
  #ground(g) { const inv = this.base.clone().invert(), at = g.position.clone().applyMatrix4(inv), h = (x, z) => this.high(at.x + x, at.z + z) - at.y, c = Math.cos(0.55), s = Math.sin(0.55), foot = (x, z) => h(x * c + z * s, -x * s + z * c); return { L: foot(0.12, 0.42), R: foot(-0.12, 0.38) }; }
  /** Over to Tern 2, or back, while nobody can see either place */
  #moves() {
    const L = this.level, to = this.stays ? 'stone' : 'tern'; if (this.spot === to || this.tell.on || L.landing.mode !== 'still') return; if (apart(L.top, this.story.peak) < 48 || apart(L.top, L.landing.top) < 16) return; this.#to(to);
  }
  #to(to) {
    const L = this.level, f = this.f; this.spot = to; this.box.visible = to === 'stone'; f.done = false; this.near = 99;
    if (to === 'tern') { L.landing.boat.add(f.group); f.pos.set(0.50, -0.99, 0.12); f.yaw = 0; f.sit = 0.03; f.group.scale.setScalar(1); } else { this.place.add(f.group); f.pos.set(0, 0, 0); f.yaw = 0.55; f.sit = SEAT; } { /* and what stops her goes into the ground, or comes out again */ const g = this.place; this.body.move(g.position.clone().addScaledVector(v.copy(g.position).normalize(), to === 'stone' ? 0 : -1.5), g.quaternion.clone()); } f.update(0.01);
  }
  /** Is he with her in the shuttle when she flies up? If he was still at the stone, he has hurried down: the picture is on the shuttle then, and he is in it */
  boards() { if (this.f && this.found && this.spot !== 'tern') this.#to('tern'); }

  // ---- what he says
  get #list() { const G = this.game, S = SAID; if (this.i < S.meet.length) return [...S.meet.slice(this.i), ...this.#then()]; if (this.spot === 'tern') return S.seat; return this.i === S.meet.length && !this.told ? this.#then() : G.noted('o_pencil') && !G.noted('map_name') ? (this.story.n >= 5 ? S.put : S.wait) : this.#then(); }
  #then() { const G = this.game, S = SAID; return G.noted('map_name') ? S.done : !G.noted('o_pencil') ? S.none : this.story.n >= 5 ? S.stone : S.some; }
  talk() {
    const T = this.tell, L = this.#list, G = this.game, first = this.i, all = SAID.meet.length; this.story.radio.list.length = 0; const at = () => L[Math.max(0, (T.on?.i || 1) - 1)]; G.hud.hush();
    T.begin(L.map((l) => l[1]), { who: () => at()[0], heard: () => { const [who] = at(); T.on.voice = VOICES[who]; this.lips = who === 'Matti'; if (who !== 'Matti') G.audio.hiss({ f0: 2400, f1: 1500, t: 0.12, g: 0.03, q: 1.4 }); const n = first + T.on.i; if (first < all && n <= all) this.i = Math.max(this.i, n - 1); if (n >= 2) this.#finds(); if (n > all) { this.told = true; this.i = Math.max(this.i, all); } }, face: () => (at()[0] === 'Matti' ? PORTRAIT : this.story.horn), end: () => { this.i = Math.max(this.i, all); this.told = true; this.rest = 1.2; this.level.log.moved?.('planet:map'); }, left: () => { this.rest = 0.8; } });
  }
  #finds() { const G = this.game, L = this.level; if (this.found) return; G.note('mat_found'); G.treat(15, 'Matti is alive', w.copy(this.head).setY(this.head.y + 0.5).clone()); L.log.ended('planet:matti'); G.audio.trill?.(); }
  target(p) {
    if (!this.f || p.host) return null; if (this.tell.on) return { pos: p.pos, label: null, range: 9, weight: -9, act: () => this.tell.click() }; if (this.spot !== 'stone' || this.rest > 0 || this.near > 2.6 || this.level.cavern.k || this.story.tell.on || this.story.end || (this.story.down && !this.game.noted('map_name'))) return null; return { pos: this.head.clone().setY(this.head.y - 0.5), label: this.found ? 'Talk to Matti' : 'Go to Matti', range: 2.8, weight: -0.3, act: () => this.talk() };
  }
  markers() { return !this.f || this.found ? [] : [{ pos: this.level.compass.at(this.mid, 'matti', new V()), label: 'The clicks' }]; }

  update(dt) {
    const f = this.f, L = this.level, p = this.cat, G = this.game, T = this.tell, far = apart(L.top, this.story.peak); this.t += dt; this.wreck.visible = far < 130 && !L.cavern.in; this.rest = Math.max(0, this.rest - dt); if (!f) return;
    if (!this.placed) { /* when the world is loaded: whoever has been found sits in Tern 2, unless she is up at the stone and he still has something to do there */ this.placed = true; if (this.found && !(this.stays && far < 48)) { this.#to('tern'); this.sat = L.landing.mode !== 'still'; } }
    if (T.on && (p.host || this.near > 5)) T.stop(); T.update(dt); this.#moves(); const here = this.spot === 'stone', way = here ? far : apart(L.top, L.landing.top); f.group.visible = way < 110; if (way > 45 && !(L.landing.mode !== 'still' && !here)) { this.near = 99; return; }
    // Where she is, as his own frame has it
    f.group.parent.updateWorldMatrix(true, false); const inv = (this.inv ||= new THREE.Matrix4()).copy(f.group.parent.matrixWorld).invert(), her = (this.her ||= new V()).copy(p.pos).setY(p.pos.y + 0.28).applyMatrix4(inv); f.joint('Head', (this.head ||= new V())); this.head.applyMatrix4(f.group.parent.matrixWorld); this.near = L.cavern.k || !here ? 99 : p.pos.distanceTo(w.copy(f.pos).applyMatrix4(f.group.parent.matrixWorld)); const sees = here ? far < 16 : true;
    f.low(way > 14); f.look = sees ? (this.eyes ||= new V()).copy(her) : (this.eyes ||= new V()).set(-2, 9, 7); this.speaks = Math.max(0, (this.speaks || 0) - dt); { const S = T.on ? T : this.story.tell; f.talk = this.speaks > 0 || (S.on && this.lips && S.word > 0) ? 1 : 0; } f.glad = damp(f.glad, this.found || (sees && this.called) ? 0.75 : 0.15, 2, dt);
    // He turns to her as far as one turns on a box, and looks up at the sky while he is alone
    if (here) { const at = sees ? Math.atan2(her.x, her.z) : 0.3; f.yaw = damp(f.yaw, clamp(at, 0.55 - 0.6, 0.55 + 0.6), 2.2, dt); for (const [s, x, z] of [['L', 0.12, 0.42], ['R', -0.12, 0.38]]) f.legs[s] = this.#foot(s, x, this.low[s] + 0.085, z); this.#hands(dt); } else { for (const [s, x] of [['L', 0.10], ['R', -0.10]]) f.legs[s] = this.#foot(s, x, 0.10, 0.62); this.#hand('L', 0.13, 0.34, 0.34, [-0.3, -0.25, 0.9], [0.2, 1, 0.2]); this.#hand('R', -0.13, 0.32, 0.36, [0.3, -0.25, 0.9], [-0.2, 1, 0.2]); }
    f.update(Math.min(dt, 0.05)); if (here) this.#clicks(dt, way);
    if (!here && !this.sat && L.landing.mode === 'still' && way < 7 && !p.host && G.state === 'play' && !G.hud.open && !this.story.radio.busy && !L.cavern.k) { this.sat = true; this.says(SAID.seat[0][1]); }
    // He calls out to her as soon as he sees her
    if (here && !this.found && !this.called && far < 14 && !p.host && G.state === 'play' && !G.hud.open && !this.story.radio.busy && !L.cavern.k) { this.called = true; if (!G.noted('mat_seen')) G.note('mat_seen'); G.audio.murmur(SAID.call, VOICE, true); G.hud.say(G.noted('met_matti') ? 'Matti' : 'The man in the orange jacket', SAID.call, 4, { portrait: PORTRAIT }); this.wave = 3.2; }
  }
  #foot(s, x, y, z) { const A = (this['f' + s] ||= { at: new V(), z: new V(0, 0, 1), y: new V(0, 1, 0) }); A.at.set(x, y, z); return A; }
  #hand(s, x, y, z, along, back, curl) { const A = (this['h' + s] ||= { at: new V(), z: new V(), y: new V() }); A.at.set(x, y, z); A.z.set(...along); A.y.set(...back); this.f.arms[s] = A; if (curl) this.f.curl[s] = curl; }
  /** The radio in his left hand on his knee, or higher while he presses the button. The other arm waves, or rests on the other knee, close to him, because the shoulder hurts */
  #hands(dt) {
    this.up = damp(this.up || 0, this.pressing ? 1 : 0, 5, dt); this.wave = Math.max(0, (this.wave || 0) - dt); const u = this.up, W = (this.waves = damp(this.waves || 0, this.wave > 0 ? 1 : 0, 5, dt)), s = Math.sin(this.t * 7) * W; this.#hand('L', 0.15 - 0.03 * u, 0.62 + 0.36 * u, 0.36 - 0.06 * u, [-0.45, 0.35 + 0.35 * u, 0.7], [0.5, 0.5, 0.6 - 0.2 * u]);
    if (W > 0.04) this.#hand('R', -0.30 - 0.07 * s, 0.62 + 0.62 * W, 0.34 - 0.10 * W, [0.30 * s, 0.9, 0.15], [0, 0.1, -1], [0.1, 0.15, 0.45]); else this.#hand('R', -0.13, 0.60, 0.38, [0.12, -0.18, 1], [-0.1, 1, 0.15], [0.35, 0.35, 0.3]);
  }
  /** Twice, and then for a while nothing. One hears it from the small speaker, the nearer the louder, until she has found him */
  #clicks(dt, far) {
    const A = this.game.audio, lamp = this.radio.lamp.material.color; if (this.found) { this.pressing = false; lamp.setHex(0x14301c); return; } this.press -= dt; const t = this.press; this.pressing = t < 1.1; const on = (t < 0.5 && t > 0.36) || (t < 0.12 && t > -0.02); if (on !== this.lit) { this.lit = on; if (on) { lamp.setRGB(0.5, 3.2, 0.9); const g = smooth(42, 3, far); if (g > 0.02) { A.hiss({ f0: 2300, t: 0.05, g: 0.10 * g, q: 0.8 }); A.tone({ f: 1500, f1: 820, t: 0.03, g: 0.05 * g, type: 'square' }); } } else lamp.setHex(0x14301c); } if (t < -0.6) this.press = this.called ? 60 : 7;
  }
}
const mergeOf = (g) => { g.computeBoundingSphere(); return g; };
/** A box with rounded edges */
function round(x, y, z, r) { const g = new THREE.BoxGeometry(x, y, z, 6, 6, 6), P = g.attributes.position, N = g.attributes.normal, h = [x / 2 - r, y / 2 - r, z / 2 - r]; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); w.set(clamp(v.x, -h[0], h[0]), clamp(v.y, -h[1], h[1]), clamp(v.z, -h[2], h[2])); v.sub(w); const flat = v.lengthSq() < 1e-10; if (!flat) { v.normalize(); N.setXYZ(i, v.x, v.y, v.z); P.setXYZ(i, w.x + v.x * r, w.y + v.y * r, w.z + v.z * r); } } return g; }
/** Only what lies in front of z: a triangle stays if its middle does. What stuck out over the cut is gone as well. The nearer to the cut, the blacker */
function cut(g, z, outside) {
  const o = new THREE.BufferGeometry(), P = g.attributes.position, I = g.index.array, ix = []; for (const n in g.attributes) o.setAttribute(n, g.attributes[n]); for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], m = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3, up = Math.max(P.getY(a), P.getY(b), P.getY(c)); if (m > z && !(outside && up > 1.135 && m < 0.06)) ix.push(a, b, c); } o.setIndex(ix);
  if (g.attributes.tint) { const T = g.attributes.tint, t = T.clone(); for (let i = 0; i < T.count; i++) { const a = Math.atan2(P.getY(i), P.getX(i)), d = P.getZ(i) - z, k = 1 - 0.86 * Math.exp(-((Math.max(0, d) / (0.30 + 0.16 * Math.sin(a * 3 + 1) + 0.10 * Math.sin(a * 11))) ** 2)); for (let c = 0; c < 3; c++) t.setComponent(i, c, T.getComponent(i, c) * k); } o.setAttribute('tint', t); } o.computeBoundingSphere(); o.computeBoundingBox(); return o;
}
