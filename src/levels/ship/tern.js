import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { DECK, P } from './plan.js';
import { material } from './matter.js';
import { PROBES } from './picture.js';
import { RAIL } from './light.js';

// What can be seen of Tern 1 through the round window on the evening of the farewell, in this order, and none of it makes a sound:
// pass()   she flies by from right to left, so near that one can see him behind the glass of the cabin. He waves, and the lamp goes off and on twice. Then she flies away, until only a point of light is left of her, and that crosses the planet and is gone behind its edge
// emerge() the point of light comes out on the other side
// home()   it comes nearer and grows. She brakes, and the lamp goes off and on once
// light()  and that is where the white light is

const V = THREE.Vector3, W = P.window, PANE = new V(0, DECK.commons.y + W.y, P.hull + 0.38), FAR = 15.75, COME = 5.6, LAMP = [2.62, -0.13, 0], a = new V(), b = new V(), c = new V(), UP = new V(0, 1, 0);
/** The window of the cabin on the hull, and which way it looks */
const POD = new V(1.79, 0.165, -0.905), OUT = new V(0.36, 0.09, -0.93).normalize();
/** In seconds after she has got to the middle: he waves, and then her lamp is off and on, twice */
const WAVE = [-0.9, 2.5], WINK = [[2.7, 3.15], [3.75, 4.2]], OVER = 5.0, ONCE = [17.4, 17.9];
/** How long the point of light takes to cross the planet, and to come home */
const CROSS = 10, HOME = 19.6;

// A light, as an eye sees it: a core and a glow around it. uAt: a place (w = 1) or a direction (w = 0). uHow: how bright the core is and how wide, how bright the glow is and how wide. In meters, or for a direction in radians
const VS = /* glsl */`uniform vec4 uAt; uniform float uSize; varying vec2 vQ; void main(){ vQ = position.xy*uSize; vec4 q = uAt.w > .5 ? viewMatrix*uAt : vec4(mat3(viewMatrix)*uAt.xyz*29., 1.); q.xy += vQ*(uAt.w > .5 ? 1. : 29.); gl_Position = projectionMatrix*q; }`;
const FS = /* glsl */`uniform vec4 uHow; uniform vec3 uTint; uniform float uSize; varying vec2 vQ; void main(){ float r = length(vQ), e = smoothstep(uSize, uSize*.5, r); vec3 c = (uTint*uHow.x*exp(-r*r/(uHow.y*uHow.y)) + uTint*vec3(1., .93, .82)*uHow.z*(.7*exp(-r/uHow.w) + .3*exp(-r*r/(uHow.w*uHow.w))))*e; float h = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); gl_FragColor = vec4(max(c + (h - .5)*.004*e, 0.), 1.); }`;
export function glare(scene) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uAt: { value: new THREE.Vector4() }, uSize: { value: 1 }, uHow: { value: new THREE.Vector4(0, 0.01, 0, 0.1) }, uTint: { value: new THREE.Color(1, 0.96, 0.88) } }, vertexShader: VS, fragmentShader: FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 3; m.userData.noWall = true; m.visible = false; scene.add(m); return m; }

/** Half the pane of that window, and how far behind it he sits */
const HALF = [0.27, 0.235], DEEP = 0.34;
/** He himself behind the glass of the cabin, because he is not on board any more. It is taken anew for every frame while she passes, from where the camera really is and through the real frame of the window: so one looks past the frame into a room, and he moves against what is behind him */
class Cabin {
  constructor(level, soul) { this.level = level; this.f = soul.f; this.rt = new THREE.WebGLRenderTarget(512, 446, { type: THREE.HalfFloatType, samples: 4 }); this.cam = new THREE.PerspectiveCamera(25, 512 / 446, 0.1, 30); this.cam.matrixAutoUpdate = true; this.room = inside(); this.at = new V(0, -30, 0); this.eye = new V(); this.t = 0; }
  /** pane: the window on her hull, so that its place is known */
  take(dt, wave, pane) {
    const { f, cam, at, eye } = this, r = this.level.game.renderer, car = RAIL.uCar.value, was = car.clone(), main = RAIL.uMain.value, e = f.S.eyes.y, high = at.y + e - 0.17; this.t += dt; pane.updateWorldMatrix(true, false); eye.copy(this.level.game.camera.position); pane.worldToLocal(eye); eye.z = Math.max(eye.z, 0.6); this.aside = damp(this.aside ?? 0, clamp(eye.x / eye.z, -0.8, 0.8) * DEEP * 0.75 + 0.03, 0.8, dt);
    f.pos.copy(at); f.pos.x += this.aside; f.yaw = 0.12; f.sit = null; f.rise = 0; f.free = 0; f.S.don.value = 1; f.S.solid.value = 1; f.glad = 0.9; f.look = b.set(at.x + clamp(eye.x / eye.z, -0.7, 0.7) * 3, at.y + e + clamp(eye.y / eye.z, -0.3, 0.3) * 3, at.z + 3).clone(); f.play('rest'); const x = Math.sin(this.t * 6.6); this.up = damp(this.up || 0, wave ? 1 : 0, 5, dt);
    if (this.up > 0.03) { f.arms.R = { at: new V(-0.25 + 0.055 * x, e * 0.78 + e * 0.16 * this.up, 0.20), z: new V(0.30 * x, 1, 0.08), y: new V(0, 0.1, -1) }; f.curl.R = [0.1, 0.15, 0.5]; } else delete f.arms.R; f.update(dt);
    cam.position.set(at.x + eye.x, high + eye.y, at.z + DEEP + eye.z); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld(); const n = eye.z * 0.8, k = n / eye.z; cam.near = n; cam.far = eye.z + 4; cam.projectionMatrix.makePerspective((-HALF[0] - eye.x) * k, (HALF[0] - eye.x) * k, (HALF[1] - eye.y) * k, (-HALF[1] - eye.y) * k, n, cam.far, cam.coordinateSystem); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); this.room.position.set(at.x, high, at.z + DEEP); this.room.updateMatrixWorld(true);
    const on = f.group.visible, t0 = r.getRenderTarget(), clear = r.autoClear; f.group.visible = true; f.group.updateMatrixWorld(true); car.set(at.x + 0.50, at.y + e + 0.40, at.z + 0.34, 0.62); RAIL.uMain.value = 1; r.autoClear = true; r.setRenderTarget(this.rt); r.render(this.room, cam); r.autoClear = false; r.render(f.group, cam); r.autoClear = clear; r.setRenderTarget(t0); car.copy(was); RAIL.uMain.value = main; f.group.visible = on;
  }
}
/** What is around him: the seat with its headrest and belts, the far wall with a round window in it, ribs, and small lamps. The middle of the pane is 0, and it goes back from there */
function inside() {
  const g = new THREE.Group(), L = new V(0.55, 0.62, 0.56).normalize(), box = (w, h, d, x, y, z, c, lit) => { const G = new THREE.BoxGeometry(w, h, d).toNonIndexed(), n = G.attributes.normal, p = G.attributes.position, q = new THREE.Color(c), a = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const s = lit ? 1 : (0.42 + 0.75 * Math.max(0, n.getX(i) * L.x + n.getY(i) * L.y + n.getZ(i) * L.z)) * clamp(1.2 + (z + p.getZ(i)) * 0.25, 0.5, 1); a.set([q.r * s, q.g * s, q.b * s], i * 3); } G.setAttribute('color', new THREE.BufferAttribute(a, 3)); const m = new THREE.Mesh(G, M); m.position.set(x, y, z); g.add(m); return m; }, M = new THREE.MeshBasicMaterial({ vertexColors: true });
  box(4.4, 3.2, 0.05, 0, 0, -1.75, 0xa89a7c); box(4.4, 0.05, 1.8, 0, 0.62, -0.9, 0x857a63); box(4.4, 0.05, 1.8, 0, -0.95, -0.9, 0x4a453a); for (const x of [-1.5, -0.85, 0.85, 1.5]) box(0.07, 1.7, 0.09, x, -0.1, -1.68, 0x3a352b); box(4.4, 0.05, 0.10, 0, 0.30, -1.68, 0x3a352b);
  box(0.50, 0.86, 0.13, 0, -0.52, -DEEP - 0.27, 0x23262a); box(0.29, 0.21, 0.10, 0, 0.08, -DEEP - 0.27, 0x2d3136); for (const x of [-0.08, 0.08]) box(0.025, 0.14, 0.025, x, -0.06, -DEEP - 0.28, 0x8a8a84);
  for (const [x, y, c, s] of [[-0.52, 0.12, 0xffb347, 0.030], [-0.52, 0.04, 0x7fd6a0, 0.030], [-0.52, -0.04, 0x7fd6a0, 0.030], [0.55, 0.10, 0xe8e2d0, 0.034], [0.55, -0.02, 0xffb347, 0.030], [1.1, 0.05, 0x7fd6a0, 0.03], [-1.15, 0.0, 0xe8e2d0, 0.034]]) { box(s + 0.05, s + 0.04, 0.03, x, y, -1.66, 0x1d1b18); box(s, s * 0.7, 0.02, x, y, -1.64, c, true); } box(1.0, 0.022, 0.05, 0.1, 0.52, -1.2, 0xfff0d0, true);
  return g;
}
/** A round-cornered window: its frame, and the pane in it */
function porthole(map) {
  const [w, h] = HALF, r = 0.09, path = (s, p) => { const x = w + s, y = h + s, k = r + s; p.moveTo(-x + k, -y); p.lineTo(x - k, -y); p.absarc(x - k, -y + k, k, -Math.PI / 2, 0); p.lineTo(x, y - k); p.absarc(x - k, y - k, k, 0, Math.PI / 2); p.lineTo(-x + k, y); p.absarc(-x + k, y - k, k, Math.PI / 2, Math.PI); p.lineTo(-x, -y + k); p.absarc(-x + k, -y + k, k, Math.PI, Math.PI * 1.5); return p; };
  const ring = path(0.038, new THREE.Shape()); ring.holes.push(path(0, new THREE.Path())); const g = new THREE.Group(), frame = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.07, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.045), new THREE.MeshBasicMaterial({ color: 0x1c1e20 })), G = new THREE.ShapeGeometry(path(0.004, new THREE.Shape()), 8), P0 = G.attributes.position, uv = G.attributes.uv; for (let i = 0; i < P0.count; i++) uv.setXY(i, P0.getX(i) / (2 * w) + 0.5, P0.getY(i) / (2 * h) + 0.5);
  const pane = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map })); g.add(frame, pane); for (const o of g.children) o.userData.noWall = true; g.position.copy(POD); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(a.crossVectors(UP, OUT).normalize(), b.crossVectors(OUT, a), OUT)); return g;
}

export class Tern {
  constructor(level) {
    this.level = level; const pic = level.picture; this.from = pic.outside.disc.material.uniforms.uFrom; this.group = new THREE.Group(); this.t = this.sky = this.flash = -1; this.at = new V(); this.way = new V(0, 0, 1); this.cabin = new Cabin(level, level.crew.matti);
    for (const n of ['tern', 'ternsign']) { const p = pic.world.loose[n], o = new THREE.Mesh(p.list[0], material(p, PROBES.commons[1], undefined, this.from)); o.renderOrder = n === 'tern' ? 0 : 1; o.userData.noWall = true; this.group.add(o); }
    this.group.add((this.pane = porthole(this.cabin.rt.texture))); this.group.visible = false; level.scene.add(this.group); this.lamp = glare(level.scene); this.star = glare(level.scene);
  }
  /** Drawn once before the level begins, so that nothing stands still when she comes */
  warm() { const r = this.level.game.renderer, t = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 60), G = this.group, l = [G, this.star, this.lamp], M = this.level.crew.matti, S = M.f.S, d = S.don.value; const p = M.f.pos.clone(), y = M.f.yaw, s = M.f.sit; this.cabin.take(0.01, true, this.pane); delete M.f.arms.R; M.f.pos.copy(p); M.f.yaw = y; M.f.sit = s; S.don.value = d; M.f.done = false; M.f.look = null; cam.position.set(0, PANE.y, FAR - 9); cam.lookAt(0, PANE.y, FAR); G.position.set(0, PANE.y, FAR); for (const o of l) o.visible = true; cam.updateMatrixWorld(); r.setRenderTarget(t); r.render(this.level.scene, cam); r.setRenderTarget(null); for (const o of l) o.visible = false; t.dispose(); }
  get planet() { return this.level.picture.outside.mat.uPlanet.value; }
  /** Where the line from the eye through the middle of the pane gets to out there */
  #aim(cam, out) { a.copy(PANE).sub(cam); const k = (FAR - cam.z) / Math.max(1.2, a.z); return out.set(clamp(cam.x + a.x * k, -3.4, 3.4), clamp(cam.y + a.y * k, PANE.y - 1.2, PANE.y + 0.8), FAR); }
  /** A place in the sky beside the planet: x to the right and y up from its middle, in its radii */
  #beside(x, y, out) { const q = this.planet, s = Math.acos(q.w); a.set(q.x, q.y, q.z); b.crossVectors(a, UP).normalize(); c.crossVectors(b, a); return out.copy(a).addScaledVector(b, x * s).addScaledVector(c, y * s).normalize(); }
  /** And a place in the pane as one sees it from here: x to the right, y up from its middle, in meters */
  #through(x, y, out) { return out.set(-x, PANE.y + y, PANE.z).sub(this.level.game.camera.position).normalize(); }
  pass() { this.t = 0; this.off = null; this.winked = this.done = this.hid = false; this.sky = -1; this.#aim(this.level.game.camera.position, this.at); this.group.visible = true; }
  emerge() { this.t = -1; this.sky = 0; this.how = 'emerge'; this.group.visible = false; }
  home() { this.t = -1; this.sky = 0; this.how = 'home'; this.once = this.braking = this.there = false; this.group.visible = false; }
  stop() { this.t = this.sky = -1; this.group.visible = this.star.visible = this.lamp.visible = false; }
  /** From here on it is over. Where the lamp was a moment ago, or on a dark piece of the sky if nobody has seen it */
  light() {
    if (!(this.sky >= 0 && this.how === 'home')) { const q = this.planet, sun = this.level.picture.outside.sun; let best = -1; for (const [x, y] of [[-0.02, 0.34], [0.2, 0.05], [-0.12, -0.42], [0.36, -0.2], [0.5, 0.2], [0.05, -0.2]]) { this.#through(x, y, a); const k = Math.min(Math.acos(clamp(a.x * q.x + a.y * q.y + a.z * q.z, -1, 1)) - 0.115, a.angleTo(sun) - 0.05, 0.12); if (k > best + 0.005) { best = k; this.way.copy(a); } } }
    this.sky = -1; this.flash = 0;
  }
  /** Shows the point of light. i: how bright, g: the glow around it */
  #shine(i, wide, g, broad, seen, tint = [1, 0.95, 0.85]) { const u = this.star.material.uniforms, px = 0.9 / (this.level.game.renderer.domElement.height || 900); u.uAt.value.set(this.way.x, this.way.y, this.way.z, 0); u.uHow.value.set(i, Math.max(wide, px * 1.5), g, Math.max(broad, px * 3)); u.uSize.value = Math.max(broad * 7, wide * 3, px * 8); u.uTint.value.setRGB(...tint); this.star.visible = seen && i + g > 0.002; }
  update(dt) {
    const seen = this.level.picture.outside.disc.visible; this.#flies(dt, seen); this.#far(dt, seen); this.#flashes(dt, seen);
  }
  /** Everything between her turning away and the brakes: only a point of light */
  #far(dt, seen) {
    if (this.sky < 0) return; const t = (this.sky += dt), w = this.way; if (this.how === 'cross') {
      const k = clamp(t / CROSS), x = lerp(1.75, -1.02, k * (0.75 + 0.25 * k)), gone = smooth(1, 0.94, k); this.#beside(x, 0.30 + 0.13 * Math.sin(k * 2.6), b); if (t < 2.5) w.lerp(b, 1 - Math.exp(-3.2 * dt)).normalize(); else w.copy(b); this.#shine((6 - 2.2 * k) * gone, 0.0023, (0.95 - 0.35 * k) * gone, 0.0105, seen); if (k >= 1) { this.hid = this.done = true; this.sky = -1; this.star.visible = false; } return;
    }
    if (this.how === 'emerge') { const k = smooth(0, 12, t); this.#beside(1.0 + 0.32 * k, 0.12, w); const up = smooth(0, 1.6, t); this.#shine(3.4 * up, 0.0021, 0.6 * up, 0.0095, seen); return; }
    // Home: out of the sky beside the planet into the middle of the pane, wherever somebody looks through it from
    const k = clamp(t / HOME), u = k * k * (3 - 2 * k); this.#beside(1.32 + 0.5 * k, 0.12 - 0.35 * k, b); this.#through(-0.02, -0.06, c); b.lerp(c, u * 0.8).normalize(); if (t < 0.1) w.copy(b); else w.lerp(b, 1 - Math.exp(-(1 + 2 * k) * dt)).normalize(); this.braking = t > 13.2; const off = t > ONCE[0] && t < ONCE[1], n = off ? 0 : 1, fire = smooth(13.2, 14.2, t) * (0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 17)); this.once = t > ONCE[1]; this.there = t >= HOME;
    this.#shine((2.4 + 4 * k * k) * n + fire * 0.7, 0.0018 + 0.0031 * k * k, (0.42 + 0.55 * k * k) * n + fire * 0.35, 0.006 + 0.016 * k * k, seen, off ? [0.62, 0.78, 1] : [1, 0.95, 0.85]);
  }
  /** White, without a sound, and it fades slowly. For as long as it is there it shines into the room and on the edge of the planet */
  #flashes(dt, seen) {
    const S = RAIL.uStar.value, O = this.level.picture.outside.mat.uBurst.value; if (this.flash < 0) return; const t = (this.flash += dt), up = smooth(0, 0.10, t), hot = up * (Math.exp(-t * 0.95) + 0.16 * Math.exp(-t * 0.28)), end = smooth(13, 9, t), g = hot * end; S.set(this.way.x, this.way.y, this.way.z, seen ? g * 20 : 0); O.set(this.way.x, this.way.y, this.way.z, g);
    this.#shine(26 * g + 0.6 * smooth(12.5, 7, t) * up, 0.012 + 0.05 * smooth(0, 0.5, t) * Math.exp(-t * 0.5), 5.5 * g + 0.05 * end * up, 0.05 + 0.12 * smooth(0, 2.2, t), seen, [1, 0.97, 0.93]); if (t > 13) { this.flash = -1; this.star.visible = false; S.w = O.w = 0; }
  }
  #flies(dt, seen) {
    if (this.t < 0) return; const { group: G, at } = this, t = (this.t += dt), k = clamp(t / COME), s = t - COME, cam = this.level.game.camera.position; if (k < 0.8) { this.#aim(cam, a); for (const i of ['x', 'y']) at[i] = damp(at[i], a[i], 2.5, dt); }
    if (s < OVER) { const u = 1 - k; G.position.set(at.x - POD.x + 0.12 - 9.5 * u * u - 1.6 * u + 0.07 * Math.max(0, s), at.y - 0.17 - 1.2 * u * u + Math.sin(t * 0.6) * 0.02, at.z - 0.4 * u); G.rotation.set(0.05 + 0.12 * u, 0.16 * u + 0.05, 0.03, 'YXZ'); }
    else {
      // Then she turns away from the ship and flies straight out, toward the planet, and one sees her get small
      const q = s - OVER, A = (this.off ||= this.#beside(1.75, 0.34, new V())), n = smooth(0, 3.4, q), w = 0.05 + (Math.atan2(-A.z, A.x) - 0.05) * n, up = Math.asin(A.y) * n, go = 0.1 + 0.7 * smooth(0, 2, q) + 6 * Math.max(0, q - 1.8); G.rotation.set(0.05 - n * (1 - n), w, 0.03 * (1 - n) + up, 'YXZ'); G.position.x += Math.cos(w) * Math.cos(up) * go * dt; G.position.y += Math.sin(up) * go * dt; G.position.z -= Math.sin(w) * Math.cos(up) * go * dt;
      if (q > 7.2 && this.sky < 0 && !this.hid) { this.sky = 0; this.how = 'cross'; this.way.copy(G.position).sub(cam).normalize(); } if (q > 8.5) G.visible = false; if (q > 7.2) this.t = q > 8.5 ? -1 : this.t;
    }
    const away = s > OVER ? smooth(OVER, OVER + 2.4, s) : 0, off = WINK.some(([x, y]) => s > x && s < y) ? 0 : 1; G.visible = seen && this.t >= 0; if (s > OVER - 0.6) this.winked = true; if (G.visible && s < OVER + 2) this.cabin.take(dt, s > WAVE[0] && s < WAVE[1], this.pane);
    // Her lamp is at the front, so it is gone from sight when she turns away, and what is left is the glow of the engines
    G.updateMatrixWorld(true); const u = this.lamp.material.uniforms; a.set(...LAMP).applyMatrix4(G.matrixWorld); if (away) a.lerp(b.set(-2.7, 0, 0).applyMatrix4(G.matrixWorld), smooth(0.35, 0.6, away)); u.uAt.value.set(a.x, a.y, a.z, 1); const l = off * (away ? Math.abs(1 - 2 * smooth(0.2, 0.75, away)) : 1); u.uHow.value.set(7 * l, 0.075, 0.55 * l, 0.16); u.uSize.value = 1.1; this.lamp.visible = G.visible;
  }
}
