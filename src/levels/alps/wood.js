import * as THREE from 'three';
import { clamp, damp, dampAngle, fbm, lerp, noise2, rng, smooth, wrapAngle, TAU } from '../../core/util.js';
import { Kit } from '../../world/kit.js';
import { scatter } from '../../world/plants.js';
import { canvasTexture } from '../../world/textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Fox, Owl, Squirrel } from '../../entities/wild.js';
import { Pup } from '../../entities/pup.js';
import { Stance } from '../../entities/stance.js';
import { halo } from '../farm/cottage.js';
import { Toy } from '../toy.js';
import { boulder, spruce, pine } from './nature.js';
import { paints, perches } from './bits.js';
import { FOXWAY, PLACES } from './layout.js';

const V = THREE.Vector3, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + (b - a) * Math.random();

/** The old wood in the south-west. Somebody lights candles in there, and deeper in somebody else needs help. */
export class Wood extends Toy {
  constructor(level) {
    super(level, 'wood'); this.paid = {}; this.t = 0; this.fir = this.#fir(); this.hollow = new Hollow(this); this.den = new Den(this); this.pup = this.game.pup ||= new Pup(this.game); this.fox = new Vixen(this); this.#perch(); this.#carving();
  }
  /** Points for something that only happens once. */
  once(key, points, label, pos) { if (this.paid[key]) return false; this.paid[key] = true; this.earn(points, label, pos); return true; }
  /** Somebody in here could still go with her */
  get buddy() { return !this.den.out && !this.fox.old && !this.game.pockets.has('pup'); }
  markers() { const G = PLACES.glade, H = this.level.heightAt; return [...(this.den.out || this.fox.old ? [] : [{ pos: this.fox.pos.clone().setY(this.fox.pos.y + 0.8), label: 'A fox, looking for help' }]), ...(this.open ? [] : [this.cat.pos.distanceTo(this.box) < 14 ? { pos: this.box, label: 'A parcel under the tree' } : { pos: new V(G.x, H(G.x, G.z) + 1, G.z), label: 'Something is shining in there' }]), ...(this.hollow.robbed ? [] : [{ pos: this.hollow.pos, label: 'A hollow tree' }])]; }

  /** A Christmas tree with real candles, a long way from anybody. */
  #fir() {
    const L = this.level, G = PLACES.glade, P = paints(L), H = L.terrain.heightAt, at = new V(G.x - 2.2, 0, G.z + 1.8); at.y = H(at.x, at.z) - 0.06; const K = spruce(5, { h: 6.6 }), g = new THREE.Group(); g.position.copy(at); for (const n of ['wood', 'needles', 'snow']) { const m = scatter(K[n], L.treeMats[n], [{ x: 0, y: 0, z: 0, s: 1 }]); g.add(m); } L.scene.add(g); L.physics.addCylinder({ x: at.x, z: at.z, r: K.r, top: at.y + 5, bottom: at.y - 1, tag: 'trunk' }); L.lowTrees.push({ x: at.x, y: at.y, z: at.z, r: K.r, skirt: K.skirt * 0.9, dressed: true });
    const spots = perches([K.needles, K.snow], 74, 0.75, 6.0, 5), item = (geo, mat, list) => { const m = scatter(geo, mat, list, { cast: true }); g.add(m); return m; }, put = (q, dy = 0, out = 0, o = {}) => ({ x: q.pos.x + Math.cos(q.out) * out, y: q.pos.y + dy, z: q.pos.z + Math.sin(q.out) * out, s: 1, ry: -q.out + Math.PI / 2, ...o });
    const candles = spots.filter((_, i) => i % 5 < 3), rest = spots.filter((_, i) => i % 5 >= 3); item(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 10).translate(0, 0.055, 0), new THREE.MeshStandardMaterial({ color: 0xfff3d8, roughness: 0.5, emissive: 0xff9a3c, emissiveIntensity: 0.12 }), candles.map((q) => put(q))); item(new THREE.CylinderGeometry(0.034, 0.026, 0.012, 14), P.brass, candles.map((q) => put(q)));
    this.flames = item(new THREE.SphereGeometry(0.012, 10, 8).scale(1, 2.5, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.3, 0.75) }), candles.map((q) => put(q, 0.14))); this.flames.castShadow = false;
    const pts = new THREE.BufferGeometry().setFromPoints(candles.map((q) => new V(q.pos.x, q.pos.y + 0.14, q.pos.z))), spare = halo(L, new V(0, -99, 0), 0.1); this.shine = new THREE.Points(pts, new THREE.PointsMaterial({ map: spare.material.map, color: new THREE.Color(1.6, 0.8, 0.26), size: 0.62, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); spare.removeFromParent(); g.add(this.shine);
    // Straw stars, wooden hearts and apples
    const ray = (r, w, n) => mergeGeometries(Array.from({ length: n }, (_, i) => new THREE.BoxGeometry(r * 2, w, 0.006).rotateZ((i * Math.PI) / n).translate(0, 0, (i - n / 2) * 0.003))), star = ray(0.1, 0.012, 6), heart = new THREE.ExtrudeGeometry(new THREE.Shape().moveTo(0, -0.07).bezierCurveTo(-0.11, 0.01, -0.07, 0.075, 0, 0.035).bezierCurveTo(0.07, 0.075, 0.11, 0.01, 0, -0.07), { depth: 0.012, bevelEnabled: false });
    item(star, P.straw, rest.filter((_, i) => i % 3 === 0).map((q) => put(q, -0.09, 0.03))); item(heart, P.red, rest.filter((_, i) => i % 3 === 1).map((q) => put(q, -0.08, 0.03))); item(new THREE.SphereGeometry(0.05, 18, 14).scale(1, 0.92, 1), new THREE.MeshStandardMaterial({ color: 0xc01822, roughness: 0.22, envMap: L.env, envMapIntensity: 0.7 }), rest.filter((_, i) => i % 3 === 2).map((q) => put(q, -0.055, 0.02)));
    const top = new THREE.Mesh(ray(0.24, 0.026, 8), P.straw); top.position.set(0, 6.72, 0); top.rotation.y = Math.atan2(PLACES.glade.x + 6 - at.x, PLACES.glade.z - 3 - at.z); top.castShadow = true; g.add(top); this.topGlow = halo(L, new V(at.x, at.y + 6.72, at.z), 1.5);
    // One parcel
    const px = at.x + 1.75, pz = at.z - 1.35, k = new Kit(null, { x: px, y: H(px, pz) - 0.03, z: pz, yaw: 0.6 }), ribbon = P.white; k.add(P.red, new THREE.BoxGeometry(0.36, 0.22, 0.36), 0, 0.11, 0); for (const [w, d] of [[0.37, 0.05], [0.05, 0.37]]) k.add(ribbon, new THREE.BoxGeometry(w, 0.225, d), 0, 0.111, 0); k.finish(L.scene);
    const lid = new Kit(null, { x: px, y: k.o.y + 0.22, z: pz, yaw: 0.6 }); lid.add(P.red, new THREE.BoxGeometry(0.4, 0.06, 0.4), 0, 0.03, 0); for (const [w, d] of [[0.41, 0.055], [0.055, 0.41]]) lid.add(ribbon, new THREE.BoxGeometry(w, 0.064, d), 0, 0.031, 0); for (const s of [-1, 1]) lid.add(ribbon, new THREE.TorusGeometry(0.055, 0.014, 8, 20).scale(1, 0.62, 1.5), s * 0.055, 0.085, 0, 0, 0.3 * s, s * 0.5); lid.finish(L.scene); this.lid = lid.group; this.box = new V(px, k.o.y + 0.25, pz);
    return { pos: at, top, light: new V(at.x + 1.6, at.y + 2.6, at.z - 1.6) };
  }
  #unwrap(p) {
    this.open = 0.001; p.yaw = Math.atan2(this.box.x - p.pos.x, this.box.z - p.pos.z); p.swat(); const G = this.game, L = this.level; G.audio.rustle(0.3); L.later(0.25, () => { G.particles.straw(this.box, 26, 0.6, 0.25); G.particles.sparkle(this.box, 22, [2.4, 1.9, 0.9], 0.8); G.audio.gain(5); });
    L.later(0.95, () => { this.earn(5, 'It was for you after all', this.box); if (G.pockets.has('hat')) { G.hud.hint('Only a ribbon this time, because you already have the hat', 4); L.secrets.find('hat'); return; } G.found({ icon: 'hat', title: 'You found a Santa hat!', text: 'It is knitted, and exactly the size of a cat. Somebody lights these candles every evening, and must have left it here for you.', then: () => { G.keep('hat'); p.happy = 3; L.secrets.find('hat'); } }); });
  }

  /** A dead tree with a tenant. */
  #perch() {
    const L = this.level, x = -62.2, z = 55.4, y = L.terrain.heightAt(x, z), k = new Kit(L.physics, { x, y, z, yaw: 0.5 }), bark = L.M.bark; const trunk = new THREE.CylinderGeometry(0.1, 0.19, 3.5, 18, 14), P = trunk.attributes.position; for (let i = 0; i < P.count; i++) { const h = P.getY(i) / 3.5 + 0.5, a = Math.atan2(P.getZ(i), P.getX(i)), f = 1 + (noise2(Math.cos(a) * 3 + 9, h * 7 + Math.sin(a) * 3) - 0.5) * 0.5; P.setXYZ(i, P.getX(i) * f + Math.sin(h * 3) * 0.12, P.getY(i) + (h > 0.95 ? noise2(a * 2 + 9, 4) * 0.35 : 0), P.getZ(i) * f); } trunk.computeVertexNormals(); k.add(bark, trunk, 0, 1.6, 0);
    const bough = (a, r) => k.add(bark, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(a.map((q) => new V(...q))), 14, r, 9)); bough([[0.05, 1.7, 0], [0.4, 1.96, 0.02], [0.9, 2.05, 0], [1.4, 2.06, -0.03], [1.75, 2.18, -0.1]], 0.043); bough([[0.1, 2.5, 0], [-0.3, 2.85, 0.1], [-0.55, 3.25, 0.15]], 0.03); bough([[0.08, 2.2, 0], [0.1, 2.5, -0.4], [0.25, 2.85, -0.6]], 0.022); k.add(paints(L).snow, new THREE.CapsuleGeometry(0.035, 0.35, 6, 10).rotateZ(Math.PI / 2).scale(1, 0.6, 1), 0.5, 2.03, 0.01, 0, 0, 0.2); k.cylinder(0, 0, 0.18, 3.2, -0.5, 'nocam'); k.finish(L.scene);
    const w = k.world(1.15, 2.098, -0.01); this.owl = new Owl({ env: L.env }); this.owl.group.position.copy(w); this.owl.group.rotation.y = Math.atan2(-58 - x, 60.5 - z); L.scene.add(this.owl.group); this.owlAt = w; this.stare = 0;
  }
  /** Cut into the bark of the biggest pine, long ago. */
  #carving() {
    const L = this.level, x = -86.4, z = 60.2, y = L.terrain.heightAt(x, z) - 0.1, K = pine(9, { h: 9 }), toward = Math.atan2(PLACES.glade.x + 2 - x, PLACES.glade.z - 1 - z); for (const n of ['wood', 'needles', 'snow']) { const m = scatter(K[n], L.treeMats[n], [{ x: 0, y: 0, z: 0, s: 1 }]); m.position.set(x, y, z); L.scene.add(m); } L.physics.addCylinder({ x, z, r: K.r, top: y + 6, bottom: y - 1, tag: 'nocam' });
    const map = canvasTexture(512, 512, (g) => { const heart = () => { g.beginPath(); g.moveTo(256, 470); g.bezierCurveTo(10, 300, 40, 60, 170, 70); g.bezierCurveTo(230, 74, 250, 120, 256, 150); g.bezierCurveTo(262, 120, 282, 74, 342, 70); g.bezierCurveTo(472, 60, 502, 300, 256, 470); }; g.clearRect(0, 0, 512, 512); g.lineCap = g.lineJoin = 'round'; for (const [c, w, o] of [['rgba(24,14,8,.9)', 30, -5], ['rgba(214,196,170,.5)', 24, 6], ['#8a6442', 23, 1], ['rgba(40,24,14,.75)', 8, -7]]) { g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.save(); g.translate(o * 0.5, o); heart(); g.stroke(); g.lineWidth = w * 0.86; const s = (d) => g.stroke(new Path2D(d)); s('M196 190V300q-4 44-46 34'); s('M382 214q-52-44-84 14t10 96q40 26 78-14'); s('M254 238v42M233 259h42'); g.restore(); } });
    map.colorSpace = THREE.SRGBColorSpace; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5, 14, 14), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 })); mesh.receiveShadow = true;
    // Pressed onto the trunk point by point
    const T = new THREE.Mesh(K.wood, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), p = mesh.geometry.attributes.position, o = new V(), d = new V(-Math.sin(toward), 0, -Math.cos(toward)), side = new V(Math.cos(toward), 0, -Math.sin(toward)); let mid = 0, seen = 0, near = 0; for (let u = -1.6; u <= 1.6; u += 0.05) { ray.set(o.set(0, 1.15, 0).addScaledVector(side, u).addScaledVector(d, -4), d); const h = ray.intersectObject(T, false)[0]; if (h) { mid += u; near += h.distance - 4; seen++; } } mid /= seen || 1; near /= seen || 1; for (let i = 0; i < p.count; i++) { o.set(0, 1.15 + p.getY(i) * 0.84, 0).addScaledVector(side, mid + p.getX(i) * 0.8).addScaledVector(d, -4); ray.set(o, d); const h = ray.intersectObject(T, false)[0]; if (h) o.copy(h.point).addScaledVector(d, -0.012); else o.addScaledVector(d, 4 + near); p.setXYZ(i, o.x, o.y, o.z); } mesh.geometry.computeVertexNormals(); mesh.position.set(x, y, z); L.scene.add(mesh); this.mark = new V(x + side.x * mid + d.x * (near - 0.1), y + 1.1, z + side.z * mid + d.z * (near - 0.1));
  }

  target(p) {
    const H = this.den.target(p) || this.hollow.target(p); if (H) return H; const F = this.fox;
    if (!this.open && flat(p.pos, this.box) < 2) return { pos: this.box, label: 'Unwrap the parcel', range: 2, weight: -0.6, act: () => this.#unwrap(p) };
    if (flat(p.pos, this.mark) < 1.3) return { pos: this.mark, label: 'Look at the carving', range: 1.3, act: () => { this.game.hud.banner('Cut into the bark, long ago', 'J \u2665 C', 'Somebody was very happy here', 4.5); this.game.particles.hearts(tmp.copy(this.mark), 6); this.game.audio.gain(3); this.once('mark', 2, 'Everlasting', this.mark); this.level.secrets.find('carving'); } };
    if (F.home && (this.den.out || F.old) && p.pos.distanceTo(F.pos) < 1.5) return { pos: tmp.copy(F.pos).setY(F.pos.y + 0.45).clone(), label: 'Touch noses with the fox', range: 1.5, act: () => { p.yaw = Math.atan2(F.pos.x - p.pos.x, F.pos.z - p.pos.z); F.dull = 0; this.game.audio.trill(); this.game.particles.hearts(tmp.copy(F.pos).setY(F.pos.y + 0.75), 4); p.happy = 2; if (!this.once('nose', 3, 'A cold, polite nose', F.pos)) this.game.hud.pop(0, 'Sniff', F.pos); } };
    return null;
  }
  update(dt) {
    const p = this.cat, L = this.level, d = flat(p.pos, PLACES.wood); this.t += dt; if (this.open && this.open < 1) { this.open = Math.min(1, this.open + dt * 1.6); const u = this.open, g = this.lid; g.position.set(this.box.x + u * 0.55, this.box.y - 0.03 + Math.sin(u * Math.PI) * 0.7 - u * 0.19, this.box.z - u * 0.4); g.rotation.set(u * 5.6, 0.6 + u, u * 0.35); }
    if (!this.safe && (this.den.out || this.fox.old)) { this.safe = true; this.activity.hint = 'South-west of the hut. The pup is safe, but there is still an owl, and a hollow tree'; }
    this.fox.update(dt, p); this.den.update(dt, p); this.hollow.update(dt, p); const near = d < 70; this.owl.group.visible = near; if (!near) return;
    const fl = 0.9 + 0.12 * Math.sin(this.t * 9) * Math.sin(this.t * 5.3); this.shine.material.opacity = fl * lerp(0.62, 1, L.weather.amount); this.topGlow.material.opacity = 0.28 + 0.2 * L.weather.amount + 0.05 * Math.sin(this.t * 2); this.fir.top.rotation.y += dt * 0.08;
    // Whoever looks away first has lost
    const o = this.owlAt, od = flat(p.pos, o), still = od < 5.5 && p.speed < 0.25 && !p.host && this.game.state === 'play'; const face = still ? Math.abs(wrapAngle(Math.atan2(o.x - p.pos.x, o.z - p.pos.z) - p.yaw)) < 0.9 : false; this.stare = face ? this.stare + dt : 0; this.hootT = Math.max(0, (this.hootT || 0) - dt);
    if (od < (p.speed > 4 ? 4.5 : 9) && !this.greeted && L.weather.phase !== 'storm') { this.greeted = true; this.hootT = 1.6; this.#hoot(); L.later(1.4, () => this.game.hud.hint('An owl! Keep quite still and look at it, and whoever blinks first loses', 5)); } if (this.stare > 3.2 && !this.won) { this.won = true; this.hootT = 1.8; this.#hoot(); this.once('owl', 3, 'The owl blinked first', o); }
    if (still && face) p.gaze = o; else if (p.gaze === o) p.gaze = null; this.owl.update(dt, { look: od < 14 ? tmp.copy(p.pos).setY(p.pos.y + 0.4) : null, hoot: clamp(this.hootT) }); if (od < 30 && Math.random() < dt * 0.05) { this.hootT = 1.6; this.#hoot(0.4); }
  }
  #hoot(g = 1) { const A = this.game.audio; for (const [t, f, l] of [[0, 392, 0.32], [0.62, 370, 0.5]]) { A.tone({ f, f1: f * 0.94, t: l, g: 0.09 * g, delay: t, wet: 1, a: 0.06 }); A.tone({ f: f * 2, f1: f * 1.9, t: l, g: 0.012 * g, delay: t, wet: 1, a: 0.06 }); } }
}

/** A vixen who has been waiting for somebody small and brave. She goes ahead, looks round, and does not leave anybody behind. */
class Vixen {
  constructor(wood) {
    this.w = wood; const L = (this.level = wood.level); this.fox = new Fox({ env: L.env }); this.g = this.fox.group; this.g.rotation.order = 'YXZ'; L.scene.add(this.g); this.way = FOXWAY.map(([x, z]) => new V(x, 0, z)); this.i = 0; this.pos = this.way[0].clone(); this.yaw = 2.2; this.v = 0; this.mode = 'sit'; this.home = false; this.dull = 0; this.step = 0; this.cry = 2; this.look = new V();
    // On a later visit the pup is long gone travelling, and she is at home
    if (wood.game.pockets.has('pup')) { this.home = this.old = true; this.i = this.way.length - 1; this.pos.copy(this.way[this.i]); this.yaw = PLACES.den.yaw; } this.pos.y = L.terrain.heightAt(this.pos.x, this.pos.z); this.flag = { pos: this.pos, label: 'Follow the fox' };
  }
  #call(d) { const k = rnd(0.95, 1.05), A = this.level.game.audio; for (const t of [0, 0.3]) A.voice({ pitch: [560 * k, 820 * k, 600 * k], form1: [800, 1300, 900], form2: [2300, 2700, 2200], t: 0.2, g: 0.17 * smooth(34, 5, d), delay: t }); }
  update(dt, p) {
    const L = this.level, H = L.terrain.heightAt, G = L.game, D = this.w.den, d = flat(p.pos, this.pos); this.g.visible = d < 130; if (d > 130) { this.#point(false); return; } const foul = L.weather.amount > 0.6 && this.v < 0.1, play = G.state === 'play'; let pose = 'sit', want = 0, look = d < 24 ? this.look.copy(p.pos).setY(p.pos.y + 0.35) : null;
    if (!this.home) {
      if (d < 17 && !this.told && play) { this.told = true; this.#call(d); G.hud.hint('A fox! She looks at you, and then at the dark end of the wood. She wants you to follow her', 5.5); }
      if (this.mode === 'sit' && d < 6 && !foul && play) { this.mode = 'go'; this.#call(d); } if (this.mode === 'go' && d > 11) this.mode = 'sit'; if (this.told && this.mode === 'sit' && (this.cry -= dt) < 0 && d < 34 && play) { this.cry = rnd(3.5, 6); this.#call(d); }
      if (this.mode === 'go') { const t = this.way[this.i + 1], q = flat(t, this.pos), a = Math.atan2(t.x - this.pos.x, t.z - this.pos.z); want = clamp(p.speed + 0.9 + (5 - d) * 0.5, 2.2, 6.2); this.yaw = dampAngle(this.yaw, a, 5, dt); if (q < 0.45) { this.i++; if (this.i === this.way.length - 1) this.home = true; } look = null; }
      else if (look && d < 14) this.yaw = dampAngle(this.yaw, Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 1.8, dt); pose = this.v > 0.15 || this.mode === 'go' ? 'stand' : 'sit';
    } else {
      // At home: she worries about the hole until somebody has been down there
      const at = D.out ? this.w.pup.pos : D.mouth, dm = flat(p.pos, D.mouth); if (!D.out && !this.old && play && dm < 7.5 && !this.told2) { this.told2 = true; this.#call(d); G.hud.hint('Her den! Her pup is too scared to come out, and she does not fit through the hole, but you would', 6.5); }
      if (!D.out && !this.old && (this.cry -= dt) < 0 && d < 20 && play && !p.host) { this.cry = rnd(4, 8); this.w.pup.whine(smooth(20, 3, d)); } look = D.out && d > 3.5 && flat(at, this.pos) > 9 ? look : (this.look.copy(at).setY(at.y + (D.out ? 0.25 : 0.1)), this.look); if (d < 2.2 && !p.host) look = this.look.copy(p.pos).setY(p.pos.y + 0.35);
      this.yaw = dampAngle(this.yaw, Math.atan2(look ? look.x - this.pos.x : Math.sin(D.yaw), look ? look.z - this.pos.z : Math.cos(D.yaw)), 1.6, dt); this.dull = d > 7 && (D.out || this.old) ? this.dull + dt : 0; pose = this.dull > 14 ? 'sleep' : 'sit';
      if (this.old && play && d < 5 && G.pup?.on && flat(G.pup.pos, this.pos) < 6 && this.w.once('pup', 8, 'A family visit', this.pos)) { G.audio.gain(6); G.hud.hint('She sniffs her pup from nose to tail. Grown, she says, and well looked after', 5); G.particles.hearts(tmp.copy(this.pos).setY(this.pos.y + 0.8), 6); }
      if (D.back && play && d < 5 && !this.asked) { this.asked = true; G.hud.hint('Her pup is at home with her. Press Esc if you want to take it along again', 5); }
    }
    this.#point(play && this.told && !D.out && !this.old && d < 60); if (foul) { pose = 'sleep'; look = null; } this.v = damp(this.v, want, 6, dt); if (this.v > 0.02) { this.pos.x += Math.sin(this.yaw) * this.v * dt; this.pos.z += Math.cos(this.yaw) * this.v * dt; } this.pos.y = H(this.pos.x, this.pos.z); const S = (this.stand ||= new Stance(L, 0.17, 0.228, 0.054, { sink: 0.005, up: 0.3, reach: 0.15 })).update(dt, this.pos.x, this.pos.y, this.pos.z, this.yaw, { moved: this.v * dt, lying: pose === 'sleep' });
    this.g.position.set(this.pos.x, S.y, this.pos.z); this.g.rotation.set(S.pitch, this.yaw, S.roll); this.fox.update(dt, { speed: this.v, pose, look, soles: S.soles }); if (this.v > 0.4 && (this.step -= this.v * dt) < 0) { this.step = 0.19; this.odd = !this.odd; const k = this.odd ? 0.055 : -0.055; L.trail.dent(this.pos.x + Math.cos(this.yaw) * k, this.pos.z - Math.sin(this.yaw) * k, 0.04, 0.05, this.yaw, 0.85); }
  }
  /** A sign over her head, unless something more important has one. */
  #point(on) { const L = this.level; if (this.home) { this.flag.pos = this.w.den.sign; this.flag.label = 'The den'; } if (on && !L.beacon) L.beacon = this.flag; else if (!on && L.beacon === this.flag) L.beacon = null; }
}

/** A hole under a mound in the darkest corner of the wood, just wide enough for a cat. */
class Den {
  constructor(wood) {
    this.w = wood; const L = (this.level = wood.level), P = PLACES.den, y = L.terrain.heightAt(P.x, P.z) - 0.05, g = (this.g = new THREE.Group()), M = L.treeMats; this.yaw = P.yaw; g.position.set(P.x, y, P.z); g.rotation.y = this.yaw; L.scene.add(g); this.at = new V(P.x, y, P.z); this.mouth = this.world(0, 0.25, BIG + 0.1); this.sign = this.world(0, 1.0, BIG); this.out = false; const R = rng(23);
    const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; }; add(mound(), L.snowMat);
    // Dug earth: the way in with its lip, and what has been thrown out in front
    const BROWN = [0x3b3128, 0x2c251f, 0x4a3f34], earth = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, side: THREE.DoubleSide }); add(burrow(), earth); const clods = [], G = new THREE.IcosahedronGeometry(1, 1), q = G.attributes.position; for (let i = 0; i < q.count; i++) { tmp.fromBufferAttribute(q, i); tmp.multiplyScalar(0.72 + 0.56 * noise2(tmp.x * 2 + 9, tmp.y * 2 + tmp.z * 3 + 9)); q.setXYZ(i, tmp.x, tmp.y, tmp.z); } G.computeVertexNormals();
    const H = (x, z) => { const w = this.world(x, 0, z); return L.terrain.heightAt(w.x, w.z) - y; }; for (let i = 0; i < 150; i++) { const u = R() ** 0.8, x = R.range(-1, 1) * (0.24 + u * 0.62), z = BIG + u * 1.5; clods.push({ x, y: H(x, z) + 0.002, z, s: R.range(0.004, 0.02) * (1.3 - u * 0.7), sy: 0.55, rx: R() * 6, ry: R() * 6, color: BROWN[i % 3] }); } g.add(scatter(G, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), clods, { cast: true }));
    const dirt = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4, 16, 14).rotateX(-Math.PI / 2).translate(0, 0, BIG + 0.72), new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, map: canvasTexture(256, 256, (c) => { c.clearRect(0, 0, 256, 256); const r = rng(5); for (let i = 0; i < 1500; i++) { const u = r() ** 1.1, x = 128 + (r() + r() - 1) * (30 + u * 78), Y = 34 + u * 175, k = 34 + r() * 26; c.fillStyle = `rgba(${k * 1.12},${k * 0.94},${k * 0.78},${0.42 * (1 - u) ** 1.4 + 0.02})`; c.beginPath(); c.ellipse(x, Y, 1.5 + r() * 7, 1 + r() * 4, r() * 3, 0, 7); c.fill(); } }) })), dp = dirt.geometry.attributes.position; dirt.material.map.colorSpace = THREE.SRGBColorSpace; for (let i = 0; i < dp.count; i++) dp.setY(i, H(dp.getX(i), dp.getZ(i)) + 0.012); dirt.geometry.computeVertexNormals(); dirt.receiveShadow = true; g.add(dirt);
    // An old pine stands on top and holds the roof up with its roots; two of them frame the way in
    const K = pine(14, { h: 11, lean: 0.05, dead: false }), TX = 0.12, TZ = -0.7, TY = dome(TX, TZ) - 0.16; for (const n of ['wood', 'needles', 'snow']) { const m = scatter(K[n], M[n], [{ x: 0, y: 0, z: 0, s: 1.2, ry: 2.4 }]); m.position.set(TX, TY, TZ); g.add(m); }
    const root = (pts, r0, r1, sides = 9) => { const n = pts.length * 5, C = new THREE.CatmullRomCurve3(pts.map((a) => new V(...a))), geo = new THREE.TubeGeometry(C, n, 1, sides), P2 = geo.attributes.position, c = new Float32Array(P2.count * 3).fill(0.8), sd = R() * 50; for (let i = 0; i < P2.count; i++) { const row = Math.floor(i / (sides + 1)), t = row / n; C.getPointAt(t, eye2); tmp.fromBufferAttribute(P2, i).sub(eye2); tmp.multiplyScalar(lerp(r0, r1, t ** 0.7) * (0.75 + 0.5 * noise2(row * 0.6 + sd, (i % (sides + 1) % sides) * 0.9))); P2.setXYZ(i, eye2.x + tmp.x, eye2.y + tmp.y, eye2.z + tmp.z); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals(); return add(geo, M.wood); };
    for (const [a, len, r] of [[0.235, 2.62, 0.15], [-0.25, 2.72, 0.17], [0.8, 2.6, 0.13], [-0.95, 2.5, 0.12], [1.75, 2.45, 0.14], [-1.9, 2.4, 0.13], [2.9, 2.5, 0.14]]) { const ex = Math.sin(a) * len, ez = Math.cos(a) * len, pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8, w = Math.sin(t * Math.PI) * (a > 0 ? 1 : -1) * (Math.abs(a) < 0.5 ? 0.3 : 0.12) + (noise2(i * 0.9 + a * 7, 3) - 0.5) * 0.16 * t * (1 - t) * 4, x = lerp(TX + Math.sin(a) * 0.2, ex, t) + Math.cos(a) * w, z = lerp(TZ + Math.cos(a) * 0.2, ez, t) - Math.sin(a) * w; pts.push([x, dome(x, z) + (t < 0.1 ? 0.12 : 0.02 + 0.05 * (1 - t)) - smooth(0.85, 1, t) * 0.1, z]); } root(pts, r, 0.035); }
    // Thin ones hang down over the hole
    for (let i = 0; i < 11; i++) { const x = -0.27 + i * 0.054 + R.range(-0.02, 0.02), y0 = HOLE.h * Math.sqrt(1 - (x / HOLE.w) ** 2) + 0.01, l = R.range(0.05, 0.19), z = Math.sqrt(girth2(0, y0) ** 2 - x * x), s = R.range(-0.03, 0.03); root([[x, y0 + 0.02, z - 0.06], [x, y0 - 0.01, z + 0.03], [x + s, y0 - l * 0.5, z + 0.05], [x + s * 1.8, y0 - l, z + 0.03]], R.range(0.006, 0.013), 0.002, 5); }
    const B = boulder(3); for (const [k, m] of [['rock', M.rock], ['snow', M.snow]]) g.add(scatter(B[k], m, [{ x: -2.05, y: -0.3, z: -0.75, s: 2.3, ry: 0.7 }], { cast: true }));
    L.physics.addCylinder({ x: P.x, z: P.z, r: 2.0, top: y + 0.95, bottom: y - 1, tag: 'nocam' }); const rk = this.world(-2.05, 0, -0.75), tr = this.world(TX, 0, TZ); L.physics.addCylinder({ x: rk.x, z: rk.z, r: 0.95, top: y + 1.2, bottom: y - 1, tag: 'nocam' }); L.physics.addCylinder({ x: tr.x, z: tr.z, r: 0.5, top: y + 7, bottom: y - 1 }); this.view = { yaw: this.yaw + 0.42, pitch: 0.2, dist: 3.4, dip: 0.1, look: this.world(0, 0.35, BIG) };
  }
  world(x, y, z) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), P = this.g.position; return new V(P.x + x * c + z * s, P.y + y, P.z - x * s + z * c); }
  target(p) { return this.out || this.w.fox.old || !this.w.fox.home || flat(p.pos, this.mouth) > 1.6 ? null : { pos: this.mouth, label: 'Crawl in and fetch the pup', range: 1.6, weight: -0.8, act: () => { this.t = 0; this.from = p.pos.clone(); this.y0 = p.yaw; this.step = 0; p.attach(this); this.w.game.audio.rustle(0.2); } }; }
  /** In, nose to nose in the dark, and out again with somebody behind you. */
  control(dt, p) {
    const t = (this.t += dt), G = this.level.game, pup = this.w.pup, k = (a, b) => smooth(a, b, t), into = k(0.7, 1.9), back = k(3.5, 4.9), z = lerp(lerp(BIG + 0.85, BIG - 1.05, into), BIG + 1.25, back), side = back * 0.45; p.pos.lerpVectors(this.from, this.world(side, 0.03, z), k(0, 0.7)); if (t > 0.7) { const H = this.level.terrain.heightAt(p.pos.x, p.pos.z); p.pos.y = lerp(this.g.position.y + 0.06, H, smooth(BIG - 0.15, BIG + 0.45, z)); }
    p.yaw = dampAngle(p.yaw, t < 3 ? this.yaw + Math.PI : this.yaw, t < 3 ? 7 : 5, dt); p.pose = t < 0.5 || t > 4.6 ? 'walk' : 'stalk'; p.hostSpeed = (t > 0.6 && t < 1.8) || (t > 3.4 && t < 4.9) ? 1.4 : 0; p.happy = 1;
    pup.pos.copy(this.world(0, 0.03, lerp(lerp(BIG - 0.42, 0.8, into), BIG + 0.4, k(4.2, 5.5)))); if (t > 4.2) { const H = this.level.terrain.heightAt(pup.pos.x, pup.pos.z); pup.pos.y = lerp(pup.pos.y, H, smooth(BIG - 0.15, BIG + 0.35, flat(pup.pos, this.at))); }
    const say = (n, at, f) => { if (this.step === n && t > at) { this.step++; f(); } }; say(0, 1.9, () => pup.whine(0.9)); say(1, 2.4, () => { G.audio.trill(); G.particles.hearts(this.world(0, 0.75, BIG), 3); }); say(2, 3.1, () => pup.yip()); say(3, 4.4, () => pup.yip());
    if (t < 5.5) return true; this.#fetched(p, pup); return false;
  }
  #fetched(p, pup) {
    const G = this.level.game; this.out = true; p.vel.set(0, 0, 0); pup.follow(pup.pos.clone(), this.yaw); this.level.beacon === this.w.fox.flag && (this.level.beacon = null); G.audio.fanfare(); G.particles.sparkle(this.world(0, 0.5, BIG + 0.6), 26); this.w.once('pup', 8, 'Somebody small and brave', p.pos);
    this.level.later(1.5, () => G.found({ icon: 'pup', title: 'A fox pup is coming with you!', text: 'Its mother has sniffed you from nose to tail and decided that you will do. From now on the pup goes wherever you go: over rocks, down slopes and through portals. Press M and it answers.', then: () => { G.keep('pup'); this.level.later(3, () => G.hud.hint('It has decided to be a cat, and nobody has the heart to tell it', 4.5)); } }));
  }
  released(p) { p.yaw = this.yaw; }
  /** Until then it sits just inside and looks out. And so it does later on, whenever it stays at home. */
  update(dt, p) {
    const pup = this.w.pup; if (this.out || this.w.fox.old) {
      if (pup.on) { if (this.back) { this.back = false; pup.pos.copy(this.world(0, 0, BIG + 0.35)); pup.pos.y = this.level.terrain.heightAt(pup.pos.x, pup.pos.z); } return; } // called again: out it comes
      if (!this.level.game.buddies.home('pup') || pup.bye || (!this.back && flat(p.pos, this.at) < 45 && !pup.unseen(this.mouth))) return; this.back = true; // nobody sees it slip in
    }
    const near = flat(p.pos, this.at) < 45; pup.group.visible = near; if (!near) return; if (p.host !== this) pup.pos.copy(this.world(0, 0.03, BIG - 0.42)); pup.rest(dt, this.yaw, p.host === this && this.t > 1.2 && this.t < 3.6 ? null : p, p.host === this && this.t > 4.2);
  }
}

// The mound: a dome of snow with an opening in front (a = 0), and a tunnel of earth that goes in there
const HOLE = { w: 0.36, h: 0.5 }, BIG = 2.3, TALL = 1.15, eye2 = new V();
const girth2 = (a, y) => BIG * Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / TALL) ** 2)) * (1 + (y > 0 ? (noise2(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7 + y + 5) - 0.5) * 0.34 * smooth(0.1, 0.7, Math.abs(wrapAngle(a))) : 0) + 0.13 * Math.exp(-Math.max(0, y) * 8) * smooth(0.2, 0.7, Math.abs(wrapAngle(a)))) + (y < 0 ? -y * 1.4 : 0);
/** How high the mound is at one place. */
const dome = (x, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z); let lo = 0, hi = TALL; if (r > girth2(a, 0)) return 0; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (girth2(a, m) > r) lo = m; else hi = m; } return lo; };
function mound() {
  const N = 110, M = 34, p = [], ix = []; for (let j = 0; j <= M; j++) { const v = j / M, y = v < 0.12 ? lerp(-0.3, 0, v / 0.12) : TALL * Math.sin(((v - 0.12) / 0.88) * Math.PI * 0.5) ** 1.15, h = Math.max(0, y), w = h < HOLE.h ? HOLE.w * Math.sqrt(1 - (h / HOLE.h) ** 2) : 0; for (let i = 0; i <= N; i++) { const g = Math.asin(Math.min(1, w / Math.max(0.4, girth2(0, h)))), a = g + (i / N) * (TAU - 2 * g), r = girth2(a, y); p.push(Math.sin(a) * r, y, Math.cos(a) * r); } }
  const W = N + 1; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; ix.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((p.length / 3) * 2).fill(0), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function burrow() {
  const N = 48, M = 25, p = [], c = [], ix = []; const lip = [[1.44, -0.03], [1.3, 0.035], [1.12, 0.075], [0.95, 0.03]]; // a rim of loose earth around the hole comes first
  for (let j = 0; j <= M; j++) { if (j < 4) { const [k, out] = lip[j]; for (let i = 0; i <= N; i++) { const a = -0.25 + (i / N) * (Math.PI + 0.5), b = 1 + (noise2(i * 0.42 + 3, j * 0.4 + 3) - 0.5) * [0.34, 0.26, 0.16, 0.08][j] + (noise2(i * 1.1, j + 20) - 0.5) * 0.07, x = Math.cos(a) * HOLE.w * k * b, y = Math.max(-0.02, Math.sin(a) * HOLE.h * k * b), t = 0.55 + 0.9 * noise2(i * 1.9, j * 3 + 1); p.push(x, y, Math.sqrt(Math.max(0, girth2(0, y) ** 2 - x * x)) + out * (0.5 + noise2(i * 0.9, j + 7))); c.push(0.05 * t, 0.039 * t, 0.029 * t); } continue; }
    const v = (j - 4) / (M - 4), z = lerp(BIG + 0.03, 0.5, v), k = 1 + 0.04 * Math.sin(v * 21) + smooth(0.25, 1, v) * 0.35, dark = lerp(0.1, 1, smooth(0.5, 0, v)) ** 1.3; for (let i = 0; i <= N; i++) { const a = -0.25 + (i / N) * (Math.PI + 0.5), b = 1 + (noise2(i * 0.38 + 3, v * 9 + 3) - 0.5) * 0.14, y = Math.sin(a) * HOLE.h * 1.02 * k * b, t = 0.75 + 0.5 * noise2(i * 1.7, v * 30); p.push(Math.cos(a) * HOLE.w * 1.03 * k * b, Math.max(-0.02, y), Math.min(z, girth2(0, Math.max(0, y)) + 0.03)); c.push(0.05 * dark * t, 0.038 * dark * t, 0.028 * dark * t); } }
  const W = N + 1; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; ix.push(a, d, b, b, d, e); } // the end wall and the floor
  const n0 = p.length / 3; for (let i = 0; i <= N; i++) { const q = (M * W + i) * 3; p.push(p[q], p[q + 1], p[q + 2]); c.push(0.004, 0.003, 0.002); } p.push(0, 0.2, 0.42); c.push(0.004, 0.003, 0.002); for (let i = 0; i < N; i++) ix.push(n0 + i, n0 + i + 1, n0 + N + 1); ix.push(n0 + N, n0, n0 + N + 1); const f = p.length / 3; for (let j = 0; j <= 10; j++) for (let i = 0; i <= 6; i++) { const v = j / 10, dark = lerp(0.08, 1, smooth(0.5, 0, v)) ** 1.3; p.push(lerp(-0.42, 0.42, i / 6), 0.062 + noise2(i, j) * 0.018, lerp(BIG + 0.12, 0.5, v)); c.push(0.055 * dark, 0.043 * dark, 0.032 * dark); } for (let j = 0; j < 10; j++) for (let i = 0; i < 6; i++) { const a = f + j * 7 + i; ix.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/** An old tree with a door in it. Good against the weather, if you do not mind who lives upstairs. */
class Hollow {
  exit = 'Climb out';
  constructor(wood) {
    this.w = wood; const L = (this.level = wood.level), P = PLACES.hollow, y = L.terrain.heightAt(P.x, P.z) - 0.12; this.yaw = Math.atan2(-70 - P.x, 62.5 - P.z); const g = new THREE.Group(); g.position.set(P.x, y, P.z); g.rotation.y = this.yaw; L.scene.add(g); this.g = g; this.at = new V(P.x, y + 0.12, P.z); this.pos = this.world(0, 0.6, 0.95); const bark = L.M.bark.clone(); bark.side = THREE.DoubleSide; bark.color.set(0xd8d2cc); const Q = paints(L);
    const wall = new THREE.Mesh(shell(), bark); wall.castShadow = wall.receiveShadow = true; g.add(wall); const rim = new THREE.Mesh(this.#rim(), L.snowMat); rim.castShadow = rim.receiveShadow = true; g.add(rim); L.physics.addCylinder({ x: P.x, z: P.z, r: 1.12, top: y + 4.6, bottom: y - 1, tag: 'nocam' }); L.nooks.push({ x: P.x, z: P.z, y: y + 0.2, r: 1.45, name: 'The hollow tree' });
    // Dry leaves, a hoard of hazelnuts, and something knitted
    const R = rng(12), floor = new THREE.Mesh(new THREE.CircleGeometry(0.98, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a3522, roughness: 1 })); floor.position.y = 0.15; floor.receiveShadow = true; g.add(floor); const nuts = [], leaves = []; for (let i = 0; i < 90; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.3; nuts.push({ x: -0.42 + Math.cos(a) * r, y: 0.16 + (0.3 - r) * 0.55 * R(), z: -0.42 + Math.sin(a) * r, s: R.range(0.85, 1.2), rx: R() * 6, ry: R() * 6 }); } for (let i = 0; i < 130; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.9; leaves.push({ x: Math.cos(a) * r, y: 0.158 + R() * 0.03, z: Math.sin(a) * r, s: R.range(0.7, 1.3), rx: R.range(-0.4, 0.4), ry: R() * 6, rz: R.range(-0.4, 0.4), color: [0x8a5426, 0x6d4422, 0xa06a2c][i % 3] }); }
    g.add(scatter(new THREE.SphereGeometry(0.021, 10, 8).scale(1, 1.15, 1), new THREE.MeshStandardMaterial({ color: 0x9a5f2a, roughness: 0.45 }), nuts), scatter(new THREE.CircleGeometry(0.05, 7).scale(1, 0.65, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), leaves));
    const s = (this.sock = new THREE.Group()), tube = (pts, r0, r1) => { const c = new THREE.CatmullRomCurve3(pts.map((q) => new V(...q))), t = new THREE.TubeGeometry(c, 26, 1, 16), p = t.attributes.position; for (let i = 0; i <= 26; i++) { const o = c.getPointAt(i / 26), r = lerp(r0, r1, i / 26) * (i === 26 ? 0.3 : 1) * (1 + 0.04 * Math.sin(i * 2.4)); for (let j = 0; j <= 16; j++) { const n = i * 17 + j; p.setXYZ(n, o.x + (p.getX(n) - o.x) * r, o.y + (p.getY(n) - o.y) * r, o.z + (p.getZ(n) - o.z) * r); } } t.computeVertexNormals(); return new THREE.Mesh(t, Q.wool); }; s.add(tube([[0, 0.3, 0], [0.01, 0.2, 0], [0.02, 0.1, 0.01], [0.09, 0.055, 0.02], [0.19, 0.05, 0.03], [0.25, 0.055, 0.03]], 0.062, 0.056)); const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 10, 24).rotateX(Math.PI / 2), Q.red); cuff.position.y = 0.3; s.add(cuff); s.position.set(0.38, 0.15, -0.3); s.rotation.set(-0.25, -0.5, 0.1); s.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(s); this.robbed = false;
    // The landlady sits on a stub over the door
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 0.5, 14).rotateX(Math.PI / 2 - 0.12), bark); stub.position.set(0.12, 1.86, 1.1); stub.castShadow = true; g.add(stub); this.sq = new Squirrel({ env: L.env }); this.sq.group.position.copy(this.world(0.12, 1.97, 1.2)); this.sq.group.rotation.y = this.yaw + 0.15; L.scene.add(this.sq.group); this.cross = 0;
    this.view = { yaw: this.yaw + 0.22, pitch: 0.1, dist: 2.7, dip: 0.1, look: this.world(0, 0.62, 0.3) }; this.lookT = new V();
  }
  world(x, y, z) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), P = this.g.position; return new V(P.x + x * c + z * s, P.y + y, P.z - x * s + z * c); }
  /** Snow along the broken top. */
  #rim() { const n = 90, p = [], ix = []; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, t = top(a), R = girth(a, t), r = R - thick(a, t); for (const [q, h] of [[R + 0.03, -0.05], [R + 0.01, 0.09], [(R + r) / 2, 0.15], [r - 0.01, 0.08], [r - 0.02, -0.04]]) p.push(Math.sin(a) * q, t + h * (0.75 + noise2(a * 5 + 9, 2) * 0.6), Math.cos(a) * q); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((p.length / 3) * 2).fill(0), 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
  target(p) { return this.rest > 0 || flat(p.pos, this.pos) > 1.3 ? null : { pos: this.pos, label: 'Squeeze into the hollow tree', range: 1.3, weight: -0.3, act: () => { this.t = 0; this.from = p.pos.clone(); this.y0 = p.yaw; p.attach(this); this.w.game.audio.rustle(0.2); } }; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), G = this.level.game, u = smooth(0, 0.8, t), turn = smooth(0.7, 1.5, t), seat = this.world(0.02, 0.17, 0.12); p.pos.lerpVectors(this.from, seat, u); p.yaw = dampAngle(p.yaw, turn > 0 ? this.yaw : this.yaw + Math.PI, 6, dt); p.pose = t < 0.8 ? 'stalk' : t < 1.5 ? 'stand' : 'loaf'; p.happy = 1; p.hostSpeed = 0;
    if (t > 1.6 && this.w.once('hollow', 3, 'Dry, dark and smells of nuts', p.pos)) G.audio.gain(3);
    if (t > 2.4 && !this.robbed) { this.robbed = true; this.sock.visible = false; this.cross = 6; G.audio.squeak(); if (!G.pockets.has('sock')) G.found({ icon: 'sock', title: 'You found a grey sock!', text: 'It is full of hazelnuts, and it is not the squirrel\u2019s size. Somebody in a hut must have the other one.', then: () => { G.keep('sock'); G.hud.hint('The squirrel would like a word with you', 4); } }); }
    if (t > 1.6 && (mv.mag > 0.4 || input.hit('jump') || (input.hit('act') && t > 3))) { p.yaw = this.yaw; p.pos.copy(this.world(0, 0.2, 1.36)); p.vel.set(Math.sin(this.yaw) * 2, 1.6, Math.cos(this.yaw) * 2); return false; } return true;
  }
  released() { this.rest = 1; }
  update(dt, p) {
    this.rest = Math.max(0, (this.rest || 0) - dt); const d = flat(p.pos, this.at), near = d < 60; this.sq.group.visible = near; if (!near) return; this.cross = Math.max(0, this.cross - dt); const A = this.level.game.audio; if (((d < 5 && !p.host) || this.cross > 0) && (this.chat = (this.chat || 0) - dt) < 0) { this.chat = this.cross > 0 ? 0.55 : rnd(2.5, 6); for (let i = 0; i < 4; i++) A.tone({ f: 1900 + Math.random() * 500, f1: 1200, t: 0.05, g: 0.035 * smooth(12, 2, d), delay: i * 0.085, type: 'square' }); }
    const G = this.sq.group; G.position.y = this.g.position.y + 1.97 + (this.cross > 0 ? Math.abs(Math.sin(this.cross * 9)) * 0.05 : 0); this.sq.update(dt, { pose: this.level.weather.amount > 0.6 ? 'sleep' : 'sit', look: d < 9 ? this.lookT.copy(p.pos).setY(p.pos.y + 0.35) : null });
  }
}

// The tree itself: a tube with a pointed gap in front (a = 0), wide at the foot, broken off at the top
const top = (a) => 4.1 + (noise2(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5) - 0.4) * 2.6, thick = (a, y) => 0.2 + 0.05 * noise2(a * 3 + 9, y * 2 + 9), gap = (y) => (y < 1.5 ? 0.58 * Math.sqrt(1 - (y / 1.5) ** 2) : 0);
const girth = (a, y) => { const f = Math.exp(-y * 1.5), roots = 0.5 + 0.5 * Math.sin(a * 5 + 0.6); return 0.98 + f * (0.22 + 0.5 * roots ** 2) - y * 0.035 + (fbm(Math.cos(a) * 4 + 9 + y * 0.3, Math.sin(a) * 4 + 9, 3) - 0.5) * 0.32 + Math.sin(a * 23 + Math.sin(y * 2.2 + a * 3) * 1.8) * 0.018; };
function shell() {
  const N = 150, M = 46, p = [], uv = [], ix = [], at = (i, j, inner) => { const v = j / M, y0 = v * 4.1, g = gap(y0), a = g + (i / N) * (TAU - 2 * g), y = v < 0.55 ? y0 : lerp(y0, top(a) * v, smooth(0.55, 1, v)), r = girth(a, y) - (inner ? thick(a, y) : 0); p.push(Math.sin(a) * r, y, Math.cos(a) * r); uv.push(a * 0.62, y * 0.5); };
  for (const inner of [false, true]) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) at(i, j, inner); const W = N + 1, off = W * (M + 1); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; ix.push(a, b, c, b, d, c); const q = off; ix.push(q + a, q + c, q + b, q + b, q + c, q + d); }
  // The thickness of the wall shows at the edges of the gap
  for (let j = 0; j < M; j++) { if (gap((j / M) * 4.1) <= 0) break; const a = j * W, c = a + W, a2 = a + N, c2 = c + N; ix.push(a, c, off + a, c, off + c, off + a, a2, off + a2, c2, c2, off + a2, off + c2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
