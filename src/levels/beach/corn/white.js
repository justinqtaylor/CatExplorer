import * as THREE from 'three';
import { photo } from '../../../photo/state.js';
import { shared } from '../../../world/materials.js';
import { SEA } from '../layout.js';
import { SPOT } from './place.js';
import { Gate, HUE } from './gate.js';
import { ReverieMusic } from '../../reverie/music.js';

// The other side: white in every direction, without an edge. It lies high above the ring in the brush, in the same scene, so nothing has to be loaded and the island below stays as it is until she comes back.
// While she is here the island stands still. Its update() and a few other things are replaced by those here, and put back when she leaves.

/** How high above the sea it is, and how far from the ring one can get: whoever goes on is held there, as if the ground went along with him. */
export const HIGH = SEA + 1400, ROOM = 24;
/** The light in there, in the simple picture and in Photo. */
const LIGHT = { plain: { sun: 1.55, hemi: 1.55, env: 0.42, expose: 0.80, dome: 3.6, ring: 0.34 }, real: { sun: 1.15, hemi: 0.4, env: 0.5, expose: 0.92, dome: 2.05, ring: 0.45, open: 1.55 } };
const DOWN = new THREE.Vector3(-0.16, 0.97, -0.19).normalize(), F = new THREE.Vector3(), W = new THREE.Color(1, 1, 1);

export class White {
  constructor(corn) {
    this.corn = corn; this.level = corn.level; this.game = corn.game; this.on = false; this.group = new THREE.Group(); this.group.visible = false; const L = (this.light = photo.on ? LIGHT.real : LIGHT.plain), s = this.level.scene;
    // The ring is easy to find: a wide, faint bow of color stands round it, like the one round the sun in thin clouds
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 30), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uTime: shared.uTime, uLum: { value: L.dome }, uTo: { value: new THREE.Vector3(0, 0, 1) }, uEye: { value: 1 } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTo; uniform float uTime, uLum; ${HUE}
        void main(){ vec3 d = normalize(vD); float t = uTime, a = acos(clamp(dot(d, uTo), -1., 1.)); float m = n2(d.xy*2.1 + vec2(t*.021, d.z*1.7)) , n = n2(d.zy*2.4 + vec2(d.x*1.9, -t*.017)); vec3 c = vec3(.972, .980, 1.0)*(.955 + .045*smoothstep(-.6, .9, d.y)); c *= mix(vec3(1.), .55 + .9*bow(abs(fract(m*.6 + n*.45)*2. - 1.)), .12*smoothstep(.35, .7, m)); float ring = (a - .60)/.26; if (ring > 0. && ring < 1.) c *= mix(vec3(1.), .52 + .92*bow(ring), .26*sin(ring*3.1416)*(.75 + .5*n)); c *= 1. + .02*exp(-a*3.); c += (h2(gl_FragCoord.xy + fract(t)) - .5)*.006; gl_FragColor = vec4(c*uLum, 1.); }` }));
    this.dome.renderOrder = -20; this.dome.frustumCulled = false; this.group.add(this.dome);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x4b5168, opacity: 0.32, fog: false })); this.floor.material.depthWrite = true; this.floor.receiveShadow = true; this.floor.renderOrder = -10; this.floor.position.y = HIGH; this.group.add(this.floor);
    // The soft dark right under whoever stands here: [half as wide, half as long, how dark]
    const soft = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.spots = [[0.24, 0.46, 0.42], [0.58, 1.05, 0.40]].map(([w, l, k]) => { const m = new THREE.Mesh(soft, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uK: { value: k } }, vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec2 vQ; uniform float uK; void main(){ float r = dot(vQ, vQ), a = pow(max(0., 1. - r), 2.2)*uK; if (a < .002) discard; gl_FragColor = vec4(.17, .18, .25, a); }' })); m.userData = { w, l, k }; m.renderOrder = -9; this.group.add(m); return m; });
    this.gate = new Gate(this.group, SPOT, () => HIGH, { lum: L.dome * L.ring }); s.add(this.group);
    this.under = { ground: () => ({ y: HIGH, col: null }), ceiling: () => Infinity, resolve: () => false, normal: (p, n) => n.set(0, 1, 0), solid: (x, y, z, pad) => y < HIGH + pad };
  }
  /** The island goes away and this is there instead. */
  enter() {
    if (this.on) return; this.on = true; const L = this.level, G = this.game, s = L.scene, p = G.player, me = this; this.was = { under: L.physics.under, toys: L.toys, beacon: L.beacon, dust: L.dust, sun: [L.sun.intensity, L.sun.color.clone()], hemi: [L.hemi.intensity, L.hemi.color.clone(), L.hemi.groundColor.clone()], env: s.environmentIntensity, fog: s.fog.density, open: photo.light?.U.uGIopen.value.clone() };
    L.physics.under = this.under; L.toys = [this.corn]; L.beacon = null; L.dust = [1, 1, 1]; L.update = (dt) => me.live(dt); L.ambience = () => ({ sea: 0, stream: 0, height: -0.5, wind: 0, birds: 0, indoor: 0, clock: 0, fire: 0 }); L.below = () => {}; L.footing = () => 'sand'; L.log.update = () => {}; G.hud.task(null); this.#sound(true);
    G.travel = async (to) => { if (G.going) return; G.resume(); G.input.enabled = false; G.hud.fade(true, '#e9dcc8'); await new Promise((f) => setTimeout(f, 450)); if (p.host) p.release(); me.leave(); return G.travel(to); };
    // Whoever goes along with her waits outside
    G.buddies.update = () => { for (const q of shared.uPals.value) q.w = 0; }; for (const k of G.buddies.all) { const b = G[k]; if (b?.on) b.group.visible = false; }
    // Every lamp stays, however far below it is: shaders are made for a certain number of lights, and would all have to be made again
    const lamps = []; s.traverseVisible((o) => { if (o.isLight && o.parent !== s) lamps.push(o); }); const all = (this.whole = s.children), keep = new Set([L.sun, L.sun.target, L.hemi, G.particles.points, this.group, this.corn.group, ...Object.values(G.cats).filter((c) => c === p.model).map((c) => c.group)]); s.children = [...all.filter((o) => keep.has(o) || o.isLight), ...lamps]; s.remove = (...l) => { for (const o of l) { THREE.Scene.prototype.remove.call(s, o); const i = all.indexOf(o); if (i >= 0) all.splice(i, 1); if (o.parent === s) o.parent = null; } return s; };
    const E = this.light; L.sun.intensity = E.sun; L.sun.color.copy(W); L.hemi.intensity = E.hemi; L.hemi.color.copy(W); L.hemi.groundColor.set(0.93, 0.93, 0.96); s.environmentIntensity = E.env; s.fog.density = 0; if (photo.light) photo.light.U.uGIopen.value.set(E.open, E.open, E.open * 1.03); this.group.visible = true; this.gate.last = null; this.t = 0;
  }
  /** And back again: everything as it was. */
  leave() {
    if (!this.on) return; this.on = false; this.#sound(false); const L = this.level, G = this.game, s = L.scene, o = this.was; for (const c of s.children) if (c.parent === s && !this.whole.includes(c)) this.whole.push(c); s.children = this.whole; this.whole = null; delete s.remove; for (const k of ['update', 'ambience', 'below', 'footing']) delete L[k]; delete L.log.update; delete G.travel; delete G.buddies.update;
    L.physics.under = o.under; L.toys = o.toys; L.beacon = o.beacon; L.dust = o.dust; [L.sun.intensity] = o.sun; L.sun.color.copy(o.sun[1]); [L.hemi.intensity] = o.hemi; L.hemi.color.copy(o.hemi[1]); L.hemi.groundColor.copy(o.hemi[2]); s.environmentIntensity = o.env; s.fog.density = o.fog; if (o.open) photo.light.U.uGIopen.value.copy(o.open); this.group.visible = false; this.look(false); for (const k of G.buddies.all) { const b = G[k]; if (b?.on) b.join(0.9); }
  }
  /** In here there are wide, slow chords instead of the tunes of the island */
  #sound(on) { const A = this.game.audio; if (!A.ctx || on === !!this.isle) return; if (on) { this.isle = A.score; A.score = new ReverieMusic(A.ctx, A.musicBus, A.musicWet, A.noise); A.score.mood(1); } else { A.score.end(); A.score = this.isle; this.isle = null; } }
  /** Glow and dark corners belong to a picture with a sun in it. */
  look(white) { const G = this.game, V = G.composer?.passes.find((q) => q.uniforms?.uV); if (G.bloom) G.bloom.strength = white ? 0.02 : 0.22; if (V) V.uniforms.uV.value = white ? 0.05 : 0.3; }
  /** One frame in the white, in place of BeachLevel.update(). */
  live(dt) {
    const L = this.level, G = this.game, p = G.player, cam = G.camera; if (p.pos.y < HIGH - 60) { this.leave(); return L.update(dt); } L.time += dt; this.t += dt; shared.uTime.value = L.time; this.corn.update(dt); if (!this.on) return false; shared.uCat.value.copy(p.pos);
    const f = L.sun.target.position, px = 76 / L.sun.shadow.mapSize.x; cam.getWorldDirection(F); f.set(p.pos.x + F.x * 9, HIGH, p.pos.z + F.z * 9); this.sm ||= new THREE.Matrix4().lookAt(DOWN, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.si ||= this.sm.clone().invert(); f.applyMatrix4(this.si); f.x = Math.round(f.x / px) * px; f.y = Math.round(f.y / px) * px; f.applyMatrix4(this.sm); L.sun.position.copy(f).addScaledVector(DOWN, 120); if (photo.on) { photo.followSun(L.sun); photo.light.U.uGIc.value = 0; }
    L.chart.small.hidden = true; G.renderer.toneMappingExposure = this.light.expose; this.look(true); p.model.skylight(L.env, 1); this.dome.position.copy(cam.position); this.floor.position.x = p.pos.x; this.floor.position.z = p.pos.z; const g = this.gate; this.dome.material.uniforms.uTo.value.set(g.x - cam.position.x, HIGH + 0.5 - cam.position.y, g.z - cam.position.z).normalize(); if (this.corn.a) this.#under(this.spots[1], this.corn.a.pos, this.corn.a.yaw, this.corn.a.inside); this.#under(this.spots[0], p.host ? null : p.pos, p.yaw, !p.host); return false;
  }
  #under(m, at, yaw, on) { m.visible = !!on; if (!on) return; const { w, l, k } = m.userData, up = Math.max(0, at.y - HIGH), b = 1 + up * 0.5; m.position.set(at.x, HIGH + 0.004, at.z); m.rotation.y = yaw; m.scale.set(w * b, 1, l * b); m.material.uniforms.uK.value = k * Math.exp(-up * 0.7); }
  /** Nobody gets lost. Whoever is ROOM metres away from the ring stays that far away, however long he runs. Gives back how far he was put back. */
  hold(pos, out, room = ROOM) { const g = this.gate, x = pos.x - g.x, z = pos.z - g.z, d = Math.hypot(x, z); out.set(0, 0, 0); if (d <= room) return out; const k = room / d - 1; out.set(x * k, 0, z * k); pos.x += out.x; pos.z += out.z; return out; }
}
