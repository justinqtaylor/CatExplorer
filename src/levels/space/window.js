import * as THREE from 'three';
import { clamp, damp } from '../../core/util.js';
import { Figure, fetchFigure } from '../ship/figure.js';

// What one sees through the large round window of the commons: the room, and the girl who stands on the bench behind the glass.
// She is the same Juno as on board (../ship/figure.js). The room is a picture of the real commons, without anybody in it, taken from just behind the glass (light values, half as bright, 100 degrees high);
// the shader below finds out where a look hits the floor, the ceiling or a wall, and takes the color from there, so that the room has depth when the shuttle moves.
// All of it is a small scene of its own. It is drawn before the big one, only the part of the screen that the pane covers, into a picture that lies on the pane.

const FILES = import.meta.glob('./data/commons.webp', { eager: true, query: '?url', import: 'default' }), V = THREE.Vector3, M4 = THREE.Matrix4;
const FLOOR = 18.4, MID = FLOOR + 1.56, R = 1.09, GLASS = 13.04, BENCH = FLOOR + 0.47, HER = new V(-0.06, BENCH, 12.58), v = new V(), v4 = new THREE.Vector4(), crop = new M4(), all = new M4(), TIP = new THREE.Euler();
const ROOM = /* glsl */`
uniform sampler2D tRoom; uniform float uLit; varying vec3 vP;
void main() {
  vec3 o = cameraPosition, d = normalize(vP - o); d.z = min(d.z, -1e-3); if (abs(d.y) < 1e-3) d.y = d.y < 0. ? -1e-3 : 1e-3; vec3 a = o + d*((12.66 - o.z)/d.z); float m = (1.1 - a.z)/d.z;
  m = min(m, ((d.y < 0. ? 18.4 : 21.4) - a.y)/d.y);
  float A = dot(d.xz, d.xz), B = dot(a.xz, d.xz), C = dot(a.xz, a.xz), D = B*B - A*(C - 14.4), E = B*B - A*(C - 166.); if (D > 0. && -B - sqrt(D) > 0.) m = min(m, (-B - sqrt(D))/A); if (E > 0.) m = min(m, (-B + sqrt(E))/A);
  vec3 x = a + d*max(m, 0.) - vec3(0., 19.96, 12.62); vec2 p = x.xy/max(-x.z, .05)/1.1918; p.x /= 1.42222;
  gl_FragColor = vec4(texture2D(tRoom, clamp(p*.5 + .5, .002, .998), 1.1).rgb*vec3(4.9, 4.3, 3.6)*uLit, 1.);
}`;
const PANE = /* glsl */`
uniform sampler2D tIn; uniform mat4 uSeen; varying vec3 vP; varying vec2 vQ;
void main() {
  vec4 c = uSeen*vec4(vP, 1.); vec3 g = texture2D(tIn, clamp(c.xy/c.w*.5 + .5, .001, .999)).rgb; float r = length(vQ), face = abs(normalize(cameraPosition - vP).z);
  g *= .93*smoothstep(1., .955, r)*.75 + .23; g += vec3(.020, .026, .034)*(1. - face)*3. + vec3(.010, .013, .017)*smoothstep(.35, .0, abs(vQ.x*.6 + vQ.y - .55)); // the glass itself: a thin shine, more of it from the side
  gl_FragColor = vec4(g, 1.);
}`;
const PASS = 'varying vec3 vP; varying vec2 vQ; void main(){ vP = (modelMatrix*vec4(position, 1.)).xyz; vQ = uv*2. - 1.; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }';

export class Lounge {
  constructor(level) { this.level = level; this.waves = false; this.light = 1; this.now = 1; this.t = 0; this.h = 0; this.x = 0; this.look = new V(0, MID, 30); }
  async load(r) {
    const L = this.level, q = L.game.settings.quality, low = q === 'low', S = (this.scene = new THREE.Scene()), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); S.add(m); return m; }; this.low = low;
    const pic = await createImageBitmap(await (await fetch(FILES['./data/commons.webp'])).blob(), { colorSpaceConversion: 'none', imageOrientation: 'flipY' }), t = new THREE.Texture(pic); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    this.lit = { value: 1 }; const room = add(new THREE.BoxGeometry(400, 400, 400), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: PASS, fragmentShader: ROOM, uniforms: { tRoom: { value: t }, uLit: this.lit } }), 0, 0, 0); room.renderOrder = -9; room.frustumCulled = false;
    // The bench under the window, and the wall that the window sits in
    const mat = (color, roughness = 0.9, side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color, roughness, side }), box = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z), green = mat(0x2c7566), wood = mat(0x9a5226, 0.6); for (const i of [-1, 0, 1]) { const c = add(new THREE.CapsuleGeometry(0.055, 0.94, 6, 16).rotateZ(Math.PI / 2).scale(1, 1, 5.2), green, i * 1.06, BENCH - 0.055, 12.36); c.scale.x = 1; } box(3.2, 0.36, 0.56, wood, 0, FLOOR + 0.18, 12.36);
    add(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.36, 72, 1, true).rotateX(Math.PI / 2), mat(0xb9ab95, 0.85, THREE.BackSide), 0, MID, GLASS - 0.18); add(new THREE.TorusGeometry(R + 0.045, 0.045, 10, 72), wood, 0, MID, GLASS - 0.38);
    this.lamps = [[new THREE.HemisphereLight(0xffe0ba, 0x8a6a4a, 1), 0.85], [new THREE.DirectionalLight(0xffd9a8, 1), 5.6], [new THREE.DirectionalLight(0xffcf98, 1), 3.6]]; this.lamps[1][0].position.set(-1.6, 2.3, -2.2); this.lamps[2][0].position.set(2.2, 1.5, -1.7); this.front = new THREE.DirectionalLight(0xc4d6ee, 0.3); this.front.position.set(0.4, 0.5, 3); S.add(...this.lamps.map((l) => l[0]), this.front);
    await fetchFigure('juno', r, !L.photo); const f = (this.f = new Figure('juno')); f.pos.copy(HER); f.play('rest', true); f.bow = 0.05; f.low(low); S.add(f.group); this.pose(0.01);
    const n = L.photo ? 1024 : low ? 512 : 768; this.rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.eye = new THREE.PerspectiveCamera(); this.eye.matrixAutoUpdate = false; this.seen = { value: new M4() };
    const p = (this.pane = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.ShaderMaterial({ vertexShader: PASS, fragmentShader: PANE, uniforms: { tIn: { value: this.rt.texture }, uSeen: this.seen } }))); p.position.set(0, MID, GLASS); p.userData.noWall = true; L.scene.add(p);
    this.rim = Array.from({ length: 16 }, (_, i) => new V(Math.cos(i * Math.PI / 8) * R * 1.03, MID + Math.sin(i * Math.PI / 8) * R * 1.03, GLASS)); const old = r.getRenderTarget(); r.setRenderTarget(this.rt); await r.compileAsync(S, this.eye); r.setRenderTarget(old);
  }
  /** The engines are off while the shuttle is out, so she floats a little above the bench. One hand lies on the glass and holds her there. The other one hangs in the air, or waves */
  pose(dt) {
    const f = this.f, e = f.S.eyes.y; this.h = damp(this.h, this.waves ? 1 : 0, this.waves ? 4 : 2, dt); const h = this.h, x = Math.sin(this.t * 6.4) * h; f.look = this.look; f.glad = this.waves ? 1 : 0.35;
    const A = (this.A ||= { L: { at: new V(), z: new V(0.16, 0.98, 0.10), y: new V(0.05, 0.12, -1) }, R: { at: new V(), z: new V(), y: new V() } }); const up = 0.10 + Math.sin(this.t * 0.55) * 0.022; f.pos.y = HER.y + up; f.free = 1; f.tip.setFromEuler(TIP.set(0.05 + Math.sin(this.t * 0.42) * 0.03, 0, Math.sin(this.t * 0.37 + 1) * 0.045)); A.L.at.set(0.185, e * 0.80 + 0.10 - up, GLASS - HER.z - 0.035); f.arms.L = A.L; f.curl.L = [0.05, 0.1, 0.8];
    if (h > 0.03) { A.R.at.set(-0.25 + 0.07 * x, e * 0.62 + e * 0.46 * h, 0.16 + 0.05 * (1 - h)); A.R.z.set(0.32 * x, 0.25 + 0.75 * h, 0.12 + 0.5 * (1 - h)); A.R.y.set(0, 0.1 + 0.6 * (1 - h), -1 + 1.2 * (1 - h)); f.arms.R = A.R; f.curl.R = [0.1 + 0.15 * (1 - h), 0.15, 0.5 * h]; } else { f.arms.R = null; f.curl.R = [0.3, 0.25, 0.1]; } f.update(dt);
  }
  update(dt) {
    const L = this.level, d = this.far = L.flight.pos.distanceTo(this.pane.position); this.now = damp(this.now, this.light, 26, dt); this.lit.value = this.now; for (const [l, k] of this.lamps) l.intensity = k * this.now; this.front.intensity = 0.3 + (L.tern?.head.intensity ? 1.5 * clamp(1.4 - d / 14) : 0); if (d > 60) return;
    this.t += dt; const c = L.cat?.pos && L.cat.pos.distanceTo(this.pane.position) < 60 ? L.cat.pos : L.flight.pos; this.look.set(c.x, c.y, Math.max(c.z, GLASS + 0.6)); this.f.low(this.low || d > 26); this.pose(Math.min(dt, 0.05));
  }
  /** The view of the big camera, cut down to the pane. Called right before the big picture is drawn */
  see(r, camera) {
    if (this.drawn && (this.far > 60 || camera.position.z < GLASS + 0.03)) return; camera.updateMatrixWorld(); all.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
    for (const p of this.rim) { v4.set(p.x, p.y, p.z, 1).applyMatrix4(all); if (v4.w < 0.02) { x0 = y0 = -1; x1 = y1 = 1; break; } const x = v4.x / v4.w, y = v4.y / v4.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } x0 = Math.max(-1, x0); y0 = Math.max(-1, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1); if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return;
    const sx = 2 / (x1 - x0), sy = 2 / (y1 - y0), E = this.eye; crop.set(sx, 0, 0, -sx * (x0 + x1) / 2, 0, sy, 0, -sy * (y0 + y1) / 2, 0, 0, 1, 0, 0, 0, 0, 1); E.matrix.copy(camera.matrixWorld); E.matrixWorld.copy(camera.matrixWorld); E.matrixWorldInverse.copy(camera.matrixWorldInverse); E.projectionMatrix.multiplyMatrices(crop, camera.projectionMatrix); E.projectionMatrixInverse.copy(E.projectionMatrix).invert(); this.seen.value.multiplyMatrices(E.projectionMatrix, E.matrixWorldInverse);
    const old = r.getRenderTarget(), s = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, E); r.setRenderTarget(old); r.shadowMap.autoUpdate = s; this.drawn = true;
  }
}
