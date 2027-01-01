import * as THREE from 'three';
import { clamp, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { world } from './air.js';
import { R, apart, at, heightTo, onIce } from './ball.js';
import { coverAt } from './cover.js';
import { greenMaterial, speedwell } from './seedlook.js';

// Follow her own tracks. The moss keeps every step, hers and those of whoever goes with her, and the hooves too when she rides. Her first way out from the shuttle is remembered. When she has been on the other side of the world, a small blue flower has come up in every one of those first prints.
// Whichever way she goes on from there, it leads back to them, and they lead to the place where she jumped out of the hatch. Some of the large animals stand there around it, and lower their heads.

const V = THREE.Vector3, v = new V(), w = new V(), n = new V(), f = new V(), r = new V(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new V(0, 1, 0), ID = 'planet:tracks', OPEN = -1e3, SHUT = 1e9;
/** How many prints are kept, how far the first way is followed, how many of its prints at most, so far away is the other side of the world, and how near the hatch she has to come at the end */
const KEPT = 1500, LONG = 118, MOST = 800, OTHER = 560, HOME = 3.4;
/** So far apart are two prints when that way is drawn once more from what was saved, and so far apart the places are that are saved */
const PACE = 0.3, SAVED = 8, ROW = 40;

/** Pressed into the ground: nothing is painted, what lies there only gets darker, and lighter on the wall that faces the sun. So it fits on every ground and in every light. */
const pressed = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uEye: world.uEye, uSunB: world.uSunB, uMirror: world.uMirror },
  vertexShader: `attribute vec2 foot; varying vec2 vP, vSun; varying float vK, vHoof; uniform vec3 uEye, uSunB; uniform float uMirror;
    void main(){ vec3 b = (instanceMatrix*vec4(position, 1.)).xyz; vP = position.xz*2.; vHoof = foot.x; vSun = vec2(dot(normalize(instanceMatrix[0].xyz), uSunB), dot(normalize(instanceMatrix[2].xyz), uSunB))*smoothstep(-.05, .15, dot(normalize(b), uSunB)); vK = foot.y*(1. - smoothstep(20., 44., distance(b, uEye)));
      gl_Position = vK <= 0. || uMirror > .5 ? vec4(2., 2., 2., 1.) : projectionMatrix*viewMatrix*modelMatrix*vec4(b, 1.); }`,
  fragmentShader: `varying vec2 vP, vSun; varying float vK, vHoof;
    float pad(vec2 p, vec2 c, vec2 r){ vec2 d = (p - c)/r; return max(0., 1. - dot(d, d)); }
    float deep(vec2 p){ if (vHoof > .5) { float l = length(p*vec2(1.12, 1.)); return smoothstep(.92, .70, l)*(1. - .55*smoothstep(.62, .30, length(p + vec2(0., .12))))*(1. - .8*smoothstep(.07, .02, abs(p.x))*step(0., p.y)); }
      float m = pad(p, vec2(0., -.26), vec2(.46, .36)); m = max(m, pad(p, vec2(-.55, .14), vec2(.19, .25))); m = max(m, pad(p, vec2(-.20, .48), vec2(.18, .27))); m = max(m, pad(p, vec2(.20, .48), vec2(.18, .27))); m = max(m, pad(p, vec2(.55, .14), vec2(.19, .25))); return smoothstep(.0, .55, m); }
    void main(){ float d = deep(vP), e = .07; vec2 g = vec2(deep(vP + vec2(e, 0.)) - deep(vP - vec2(e, 0.)), deep(vP + vec2(0., e)) - deep(vP - vec2(0., e))); vec3 c = mix(vec3(1.), vec3(.40,.38,.33), d)*clamp(1. + dot(g, vSun)*.42, .6, 1.5); gl_FragColor = vec4(mix(vec3(1.), c, vK), 1.); }` });

export class Tracks extends Toy {
  constructor(level) {
    super(level, 'tracks'); const G = this.game; this.done = G.noted('tracks'); this.met = this.done || G.noted('tracks_met'); this.begun = this.met || G.noted('tracks_far'); this.gone = this.count = this.t = this.rest = 0; this.way = []; this.last = 1e9; this.herd = [];
    { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), own = new THREE.InstancedBufferAttribute(new Float32Array(KEPT * 2), 2); g.setAttribute('foot', own); const m = (this.prints = new THREE.InstancedMesh(g, pressed(), KEPT)); m.count = 0; m.frustumCulled = false; m.renderOrder = 1; level.globe.add(m); }
    this.mat = greenMaterial([1, 0.02, 0, 1], { at: level.meadow.cat, way: level.meadow.way }, true); level.trail = this; // whoever walks behind her calls `dent`, see entities/follower.js
    for (const k of G.progress.notes) if (/^trk\w+$/.test(k)) this.#read(k.slice(3)); if (this.begun) { if (!this.trail) this.#guess(); this.#grow(); if (!this.done) this.#call(true); }
    level.log.add({ id: ID, title: 'Follow her own tracks', from: 'The moss around the shuttle', act: 'tracks', quiet: true /* it begins far away, and whatever she is doing there goes on */, about: 'Moss keeps a pawprint for a long time. Her first ones begin at the hatch of the shuttle, and since then she\u2019s been on the other side of the world.', begun: () => this.begun, done: () => this.done, next: () => (this.met ? 'Follow them to where they begin, at the hatch of the shuttle' : `Go on, whichever way she likes. All of them lead back to her own tracks${this.cat.host ? '' : '. It\u2019s quicker on one of the large animals'}`), marks: () => this.markers().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: 5, label })) });
  }
  get foot() { return (this.hatch ||= this.level.landing.foot.clone().normalize()); }
  /** First the flower that is nearest to her, and then the place where the tracks begin */
  markers() { if (!this.begun || this.done) return []; const C = this.level.compass, d = this.met ? this.foot : this.trail[this.#near().i].d; return [{ pos: C.place(d, this.met ? 1.5 : 0.5, this, new V()), label: this.met ? 'Where her tracks begin, at the hatch' : 'Her own tracks' }]; }

  // ---- Prints ----
  /** For the ones that follow her: how wide and long the foot is, and how deep */
  dent(x, z, wide, long, yaw = 0, deep = 1) { this.#press(x, z, yaw, long * 3.1, 0, deep); }
  /** One print, x and z as everybody calls them now. Gives back where on the ball it is, if the ground takes one: no rock, no water, no salt, no ice. */
  #press(x, z, yaw, size, hoof, k) {
    const L = this.level, F = L.frame, y = L.heightAt(x, z); if (y < 0.08 || L.cavern.k) return null; L.physics.normalAt(x, z, n); if (n.y < 0.86) return null; f.set(Math.sin(yaw), 0, Math.cos(yaw)); f.addScaledVector(n, -f.dot(n)).normalize(); r.crossVectors(n, f); const way = F.ballWay(f.x, f.y, f.z, new V()), up = F.ballWay(n.x, n.y, n.z, new V()), d = F.ball(x, y, z, new V()); if (onIce(v.copy(d).normalize())) return null; /* whoever digs in one place would make it blacker and blacker */ const L6 = (this.fresh ||= []); if (L6.some((o) => o.distanceTo(d) < size * 0.4)) return null; L6.push(d.clone()); if (L6.length > 6) L6.shift(); d.addScaledVector(up, lift(v)); F.ballWay(r.x, r.y, r.z, r);
    this.#put(d, r, up, way, size, hoof, k); return { d: d.clone().normalize(), way, hoof };
  }
  #put(d, side, up, way, size, hoof, k) { const m = this.prints, i = this.count++ % KEPT; M.makeBasis(v.copy(side).multiplyScalar(size), up, w.copy(way).multiplyScalar(size)).setPosition(d); m.setMatrixAt(i, M); m.count = Math.min(KEPT, this.count); const a = m.instanceMatrix, b = m.geometry.attributes.foot; b.setXY(i, hoof, k); a.addUpdateRange(i * 16, 16); b.addUpdateRange(i * 2, 2); a.needsUpdate = b.needsUpdate = true; }
  /** Her steps, and those of the one she rides */
  #steps(dt) {
    const L = this.level, p = this.cat, D = L.corn?.chase ? L.corn.rider : null, H = L.herd, a = D || (H.chase ? H.rider : null); if (p.host ? !a || a.up : !p.grounded || p.surface) return; const speed = a ? a.v : p.speed; if (speed < 0.4) return; this.gone += speed * dt; const pace = a ? 0.62 : clamp(0.21 + speed * 0.03, 0.24, 0.42); if (this.gone < pace) return; this.gone = 0; this.odd = !this.odd; const at0 = D ? D.pos : a ? H.feet : p.pos, yaw = D ? D.yaw : a ? a.f.yawFor(L.frame, a.yaw) : p.yaw, big = D ? 0.55 : a?.size, s = (this.odd ? 1 : -1) * (a ? 0.17 * big : 0.058); if (!a && Math.abs(p.pos.y - L.heightAt(p.pos.x, p.pos.z)) > 0.08) return;
    const o = this.#press(at0.x + Math.cos(yaw) * s, at0.z - Math.sin(yaw) * s, yaw, a ? 0.21 * big : 0.125, a ? 1 : 0, 1); if (o && !this.trail) this.#remember(o);
  }

  // ---- Her first way ----
  /** From the hatch to wherever she goes first. What was only a detour is left out: as soon as she comes to a place where she has been, the round between is forgotten. */
  #remember(o) {
    const W = this.way, away = apart(o.d, this.foot); if (!W.length && away > 14) return; for (let i = 0; i < W.length - 24; i++) if (apart(W[i].d, o.d) < 1.5) { W.length = i + 1; break; } W.push(o); if (away < LONG && W.length < MOST) return; this.trail = W; this.#write();
  }
  /** Where it goes is saved, every few steps. After a new start the prints between are made anew. */
  #write() { const T = this.trail, s = []; let hoof = 35; for (let i = 0, d = null; i < T.length; i++) if (!d || i === T.length - 1 || apart(d, T[i].d) >= SAVED) { d = T[i].d; if (T[i].hoof && hoof === 35) hoof = Math.min(34, s.length); const c = (x) => clamp(Math.round((x + 160) * 2), 0, 639); s.push((c(Math.atan2(d.z, d.y) * R - 8) * 640 + c(Math.asin(d.x) * R - 8)).toString(36).padStart(4, '0')); } this.game.note('trk' + hoof.toString(36) + s.join('')); }
  #read(s) { const hoof = parseInt(s[0], 36), P = (s.slice(1).match(/..../g) || []).map((k) => { const n = parseInt(k, 36); return at(Math.floor(n / 640) / 2 - 160 + 8, (n % 640) / 2 - 160 + 8); }); if (P.length > 1) this.#draw(P, hoof); }
  /** Whoever began before the moss kept anything: straight out from the hatch */
  #guess() { this.#draw(Array.from({ length: 14 }, (_, i) => at(10 + i * 8.3, 10 - i * 1.1)), 35); }
  #draw(P, hoof) {
    const line = new THREE.CatmullRomCurve3(P), long = line.getLength(), T = [], many = Math.round((long * R) / PACE); for (let i = 0; i <= many; i++) { const u = i / many, d = line.getPointAt(u).normalize(), way = line.getTangentAt(u).addScaledVector(d, -line.getTangentAt(u).dot(d)).normalize(), side = new V().crossVectors(d, way), isHoof = u * (P.length - 1) >= hoof - 0.5, h = isHoof ? 0.17 : 0.058; if (isHoof && i % 2) continue; d.addScaledVector(side, ((T.length % 2 ? 1 : -1) * h) / R).normalize(); const y = heightTo(d.x, d.y, d.z); if (y < 0.1) continue; T.push({ d, way, hoof: isHoof ? 1 : 0 }); this.#put(v2.copy(d).multiplyScalar(R + y + lift(d)), side, d, way, isHoof ? 0.21 : 0.125, isHoof ? 1 : 0, 1); }
    this.trail = T;
  }

  // ---- What grows in it ----
  /** One flower in every print. Until she finds them only a few are open, enough to be seen. */
  #grow() {
    const T = this.trail, N = T.length, g = speedwell(this.level.things.low ? 0 : 1), k = new Float32Array(N), G = (this.flowers = new THREE.Group()), at = new Float32Array(N * 16); this.birth = k;
    T.forEach((o, i) => { const s = 0.9 + 0.4 * ((i * 0.618) % 1); q.setFromUnitVectors(UP, o.d).multiply(q2.setFromAxisAngle(UP, i * 2.4)); M.compose(v2.copy(o.d).multiplyScalar(R + heightTo(o.d.x, o.d.y, o.d.z) - 0.004).addScaledVector(o.way, 0.02 * Math.sin(i * 1.7)), q, w.setScalar(s)); M.toArray(at, i * 16); k[i] = this.met || i % 4 === 0 ? OPEN : SHUT; });
    for (let i = 0; i < N; i += ROW) { const n = Math.min(ROW, N - i), own = g.clone(), m = new THREE.InstancedMesh(own, this.mat, n); own.setAttribute('birth', new THREE.InstancedBufferAttribute(k.subarray(i, i + n), 1)); own.setAttribute('shade', new THREE.InstancedBufferAttribute(new Float32Array(n * 2).fill(1), 2)); m.instanceMatrix = new THREE.InstancedBufferAttribute(at.subarray(i * 16, (i + n) * 16), 16); m.receiveShadow = true; m.mid = T[i + (n >> 1)].d; G.add(m); } this.level.globe.add(G); this.#far();
  }
  /** They are drawn in rows, and only those that are not far away. */
  #far() { if (this.flowers) for (const m of this.flowers.children) m.visible = apart(m.mid, this.level.top) < 62; }
  #near() { let i = 0, m = 9; const t = this.level.top; for (let k = 0; k < this.trail.length; k++) { const d = this.trail[k].d.distanceToSquared(t); if (d < m) { m = d; i = k; } } return { i, m: Math.sqrt(m) * R }; }

  // ---- What happens ----
  #begin() { const G = this.game; if (!this.trail) { if (this.way.length > 60) { this.trail = this.way; this.#write(); } else this.#guess(); } this.begun = true; G.note('tracks_far'); this.#grow(); this.gather = 1; this.level.log.began(ID); /* when something else ends, the card goes to what she was doing before, and to this one last */ G.settings.quests = [ID, ...G.settings.quests.filter((k) => k !== ID)]; G.save(); G.hud.hint('This is the other side of the world. From here every way leads back to her own tracks', 7); }
  /** She has come upon the first of them. From there on they open, one after the other, in both directions and faster than she walks. */
  #meet(i) { const G = this.game, t = this.level.time; this.met = true; G.note('tracks_met'); this.trail.forEach((o, k) => { if (this.birth[k] === SHUT) this.birth[k] = t - 1.6 + (Math.abs(k - i) * PACE) / 13; /* they have come up already, and only open now */ }); for (const m of this.flowers.children) m.geometry.attributes.birth.needsUpdate = true; this.last = i; this.rest = apart(this.level.top, this.foot) < 16 ? 4.5 : 1; /* time to read */ this.earn(6, 'Her own pawprints', this.cat.pos); G.hud.hint('These are her own pawprints. Something has grown in every one of them', 6); this.#lead(); }
  /** She has to know now where they begin, whatever she was following before. That comes back when this has ended, or when she has gone somewhere else. */
  #lead() { const L = this.level.log, was = L.followed; if (was?.id === ID) return; if (was) L.back = { id: was.id, q: ID, far: 260 }; L.follow(ID); }
  #end() {
    const G = this.game, A = G.audio, k = this.activity; this.done = true; this.ended = 0; this.level.log.ended(ID); /* before the last points, or the log forgets which one she was following */ this.earn(Math.max(10, k.cap - k.got), 'Back where she began', this.cat.pos); G.note('tracks'); [294, 370, 440, 587].forEach((h, i) => A.tone({ f: h, t: 2.2, g: 0.034, delay: 0.25 + i * 0.32, wet: 1, a: 0.3 })); this.cat.happy = 6;
    for (const [i, o] of this.herd.entries()) if (o.a.called) o.a.called.bow = -0.4 - i * 0.55; G.hud.hint('This is where she began, and the large animals are waiting for her', 7);
  }

  /** Up to four of the animals from the meadow stand in half a circle around the place in front of the hatch, and leave a gap where the tracks come in. She is far away while they are put there. */
  #call(first) {
    const H = this.level.herd, foot = this.foot, out = foot.clone().sub(v.copy(this.level.landing.home.position).normalize()); out.addScaledVector(foot, -out.dot(foot)).normalize(); const side = new V().crossVectors(foot, out), T = this.trail, o = T[Math.min(T.length - 1, 22)].d, come = Math.atan2(o.dot(side), o.dot(out)), spot = (a, m) => foot.clone().addScaledVector(out, (Math.cos(a) * m) / R).addScaledVector(side, (Math.sin(a) * m) / R).normalize();
    const free = H.list.filter((a) => a !== H.rider && !a.mother && !a.child && !a.called && a !== H.night && a !== H.shore && apart(H.spot(a, 0).normalize(), foot) < 400 && (first || a.far > 150)).slice(0, 4), slots = [-1.25, -0.42, 0.42, 1.25].map((a) => { const d = wrapAngle(a - come); return Math.abs(d) < 0.62 ? come + (d < 0 ? -0.62 : 0.62) : a; }); this.herd = free.map((a, i) => ({ a, kin: a.kin, home: a.home.clone(), i }));
    for (const { a, i } of this.herd) { const w0 = slots[i], m = 5 + (i % 2) * 0.7; H.bring(a, (k) => spot(w0 + (k % 3) * 0.05 * (k % 2 ? 1 : -1), m + k * 0.12), foot); H.send(a, this.level.herd.spot(a, 0).normalize(), foot); a.called.stays = a.called.there = true; }
  }
  /** They go back to the meadow. */
  #part() { for (const { a, kin, home } of this.herd) if (a.called?.stays) { a.called = null; a.kin = kin; a.home.copy(home); a.act = 'walk'; a.t = 14; } this.herd = []; }

  update(dt) {
    const L = this.level, G = this.game; if (G.state === 'title' || G.state === 'choose') return; this.#steps(dt); if (L.landing.mode !== 'still' && !this.trail) this.way.length = 0;
    if (this.done && this.herd.length && (this.ended += dt) > 24) this.#part(); if ((this.t -= dt) > 0) return; const step = 0.2 - this.t; this.t = 0.2; this.#far(); if (this.done) return; this.rest -= step; const away = apart(L.top, this.foot);
    if (!this.begun) { if (away > OTHER && !this.cat.host?.isLanding && G.state === 'play') this.#begin(); return; } if (this.gather && away > 150) { this.gather = 0; this.#call(); }
    if (away > LONG + 60) return; const { i, m } = this.#near(); if (!this.met) { if (m < 2.6) this.#meet(i); return; } if (m < 2.6 && i < this.last - 11) { this.last = i; G.audio.tone({ f: [294, 330, 370, 440, 494, 587][Math.floor((1 - i / this.trail.length) * 5.99)], t: 1.3, g: 0.020, wet: 1, a: 0.08 }); } if (away < HOME && this.rest <= 0 && G.state === 'play') this.#end();
  }
}
const v2 = new V(), q2 = new THREE.Quaternion();
/** So high a print lies: where moss grows, over its tips, or one would not see it */
const lift = (d) => 0.006 + 0.020 * coverAt(d.x, d.y, d.z, 0);
