import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CatModel } from '../entities/catModel.js';
import { damp } from './util.js';

/** Its size on the page, see #mirror in style.css, and how far away the cat sits or stands: [height of the camera, its distance, the height it looks at]. */
const W = 190, H = 236, FROM = { sit: [0.74, 2.06, 0.442], stand: [0.86, 3.5, 0.37] };
/** From the light in the picture to the colors on the page. The first line on the page is the last one in the picture. */
const film = () => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tPic: { value: null }, uDim: { value: 1.1 } }, vertexShader: 'varying vec2 vU; void main(){ vU = vec2(uv.x, 1. - uv.y); gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'uniform sampler2D tPic; uniform float uDim; varying vec2 vU; void main(){ vec2 q = vU - vec2(.5, .55); vec4 p = texture2D(tPic, vU); float a = clamp(p.a, 0., 1.); vec3 c = p.rgb / max(a, .004) * (1. - dot(q, q)*uDim); c = clamp((c*(2.51*c + .03))/(c*(2.43*c + .59) + .14), 0., 1.); gl_FragColor = vec4(mix(1.055*pow(c, vec3(1./2.4)) - .055, c*12.92, step(c, vec3(.0031308))), a); }' });

/**
 * A small picture of the cat on the pause screen, turning a little to either side, so that she can see what she chooses. It is a cat of its own in a room of its own, drawn by the game's
 * renderer into a small texture and copied onto the page from there. Everything is made when it is needed for the first time, and kept: nothing is drawn unless the picture can be seen.
 */
export class Mirror {
  /** @param own a size of its own, and whom to show if it is not the cat that is being played */
  constructor(game, dress, { w = W, h = H, own } = {}) { this.game = game; this.dress = dress; this.w = w; this.h = h; this.own = own; this.pose = 'sit'; this.cats = {}; this.t = 0; this.by = 0; this.turn = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; }
  /** The pause screen has been opened, with a new canvas in it. */
  open(canvas) {
    this.canvas = canvas; this.t = this.by = 0; delete this.last; canvas.width = this.w * 2; canvas.height = this.h * 2; // twice as fine as the page, so that whiskers come out clean on any screen
    // She can be turned by hand, too
    this.held = null; canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); this.held = e.clientX; }; canvas.onpointermove = (e) => { if (this.held === null) return; this.by += (e.clientX - this.held) * 0.014; this.held = e.clientX; }; canvas.onpointerup = canvas.onpointercancel = () => { this.held = null; };
  }
  #room() {
    const r = this.game.renderer, S = (this.scene = new THREE.Scene()), walls = new THREE.Scene(), box = (c, k, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); walls.add(m); };
    // What gold and eyes reflect: a dim room with a big window on one side, a small one on the other, and a pale ceiling
    box(0x8c8474, 0.55, 8, 6, 8, 0, 1, 0); box(0xfff3dd, 7, 0.1, 3, 3, -3.6, 2, 1.6); box(0xdfeaff, 3.2, 0.1, 2, 1.6, 3.6, 1.6, -0.5); box(0xffffff, 1.6, 4, 0.1, 4, 0, 3.8, 0); const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(walls, 0.03, 0.1, 20).texture; pm.dispose(); walls.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    S.environment = this.env; S.background = new THREE.Color(0x707c5c);
    const sun = new THREE.DirectionalLight(0xfff0da, 2.6), c = sun.shadow.camera; sun.position.set(-1.0, 2.3, 1.3); sun.target.position.set(0, 0.3, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.004; sun.shadow.radius = 3; c.left = c.bottom = -0.75; c.right = c.top = 0.75; c.near = 0.5; c.far = 5; const back = new THREE.DirectionalLight(0xd9e6ff, 1.1); back.position.set(1.6, 1.2, -1.4); S.add(sun, sun.target, back, new THREE.HemisphereLight(0xffffff, 0x9a8f78, 0.7));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28 })); floor.receiveShadow = true; S.add(floor);
    this.camera = new THREE.PerspectiveCamera(24, this.w / this.h, 0.1, 10); this.quad = new FullScreenQuad(film());
  }
  /** The same cat as in the game, made of the same shapes and pictures. */
  #cat(k) {
    let m = this.cats[k]; if (!m) { const fur = (this.game.cats[k] || this.game.player.model).fur; m = this.cats[k] = new CatModel({ look: k, shells: fur ? fur.geometry.instanceCount : 0 }); m.group.traverse((o) => { if (o.material?.isMeshStandardMaterial) o.material.envMap = this.env; }); m.lookT.pitch = 0.04; for (let i = 0; i < 90; i++) m.update(1 / 30, { pose: 'sit', speed: 0, grounded: true }); }
    if (this.shown !== m) { this.shown?.group.removeFromParent(); this.scene.add(m.group); this.shown = m; this.ready = false; } return m;
  }
  /** One of the cats has changed, or is gone. */
  drop(k) { const m = this.cats[k]; if (!m) return; delete this.cats[k]; m.group.removeFromParent(); if (this.shown === m) this.shown = null; m.group.traverse((o) => o.material?.dispose()); }
  /** One picture, if there is somebody to see it. The next one waits until this one has arrived. */
  draw(dt) {
    const c = this.canvas; if (!c?.isConnected || this.broken) return; this.t += dt; if (this.busy) return; const b = c.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) return;
    try { this.#draw(c); } catch (e) { this.broken = true; c.hidden = true; console.warn('The picture of the cat cannot be shown', e); }
  }
  /** One picture of the cat as she is dressed now, with nothing around her, for somebody who wants to draw her. turn: which way she sits. gaze: where she looks, seen from there. from: as in FROM */
  async shot({ pose = 'sit', turn = 0, gaze = [0, 0], from = [0.72, 2.9, 0.34] } = {}) {
    const G = this.game, r = G.renderer, w = this.w * 2, h = this.h * 2; if (!this.scene) this.#room(); const m = this.#cat(G.who), S = this.scene, s = r.shadowMap, a = (this.a ||= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 })), b = (this.b ||= new THREE.WebGLRenderTarget(w, h, { depthBuffer: false })); this.dress(m, this.env); S.background = null;
    m.group.rotation.y = turn; m.group.position.set(0, 0, 0); m.lookT.yaw = gaze[0]; m.lookT.pitch = gaze[1]; this.camera.position.set(0, from[0], from[1]); this.camera.lookAt(0, from[2], 0); let old = r.getRenderTarget(); r.setRenderTarget(a); const ready = r.compileAsync(S, this.camera); r.setRenderTarget(old); await ready; for (let i = 0; i < 70; i++) m.update(1 / 24, { pose, speed: 0, grounded: true, happy: false });
    const auto = s.autoUpdate, c = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), u = this.quad.material.uniforms; old = r.getRenderTarget(); r.setClearColor(0, 0); s.autoUpdate = false; s.needsUpdate = true; r.setRenderTarget(a); r.clear(); r.render(S, this.camera); s.autoUpdate = auto; s.needsUpdate = false; u.tPic.value = a.texture; u.uDim.value = 0; r.setRenderTarget(b); r.clear(); this.quad.render(r); r.setRenderTarget(old); r.setClearColor(c, ca); const img = new ImageData(w, h); await r.readRenderTargetPixelsAsync(b, 0, 0, w, h, img.data); return img;
  }
  #draw(canvas) {
    const G = this.game, r = G.renderer, w = canvas.width, h = canvas.height; if (!this.scene) this.#room(); const m = this.#cat(this.own?.() || G.who), old = r.getRenderTarget(), s = r.shadowMap, auto = s.autoUpdate; this.dress(m, this.env);
    if (!this.a) { this.a = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.b = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); }
    const dt = Math.min(0.1, this.t - (this.last ?? this.t)); this.last = this.t; this.turn = damp(this.turn, this.by + (this.calm ? 0.35 : this.pose === 'stand' ? Math.sin(this.t * 0.4) * 0.5 + 1.1 : Math.sin(this.t * 0.55 + 0.35) * 0.95), 6, dt); m.group.rotation.y = this.turn; m.group.position.set(-Math.sin(this.turn) * 0.1, 0, -Math.cos(this.turn) * 0.1); m.update(dt, { pose: this.pose, speed: 0, grounded: true }); const [up, far, at] = FROM[this.pose]; this.camera.position.set(0, up, far); this.camera.lookAt(0, at, 0);
    // The first time, the graphics card gets to know everything before it is asked to draw it
    r.setRenderTarget(this.a); if (!this.ready) { this.busy = true; r.compileAsync(this.scene, this.camera).catch(() => {}).then(() => { this.busy = false; this.ready = true; }); r.setRenderTarget(old); return; }
    s.autoUpdate = false; s.needsUpdate = true; r.render(this.scene, this.camera); s.autoUpdate = auto; s.needsUpdate = false; this.quad.material.uniforms.tPic.value = this.a.texture; r.setRenderTarget(this.b); this.quad.render(r); r.setRenderTarget(old);
    const img = (this.img ||= new ImageData(w, h)); this.busy = true; r.readRenderTargetPixelsAsync(this.b, 0, 0, w, h, img.data).then(() => { if (canvas.isConnected) { canvas.getContext('2d').putImageData(img, 0, 0); canvas.classList.add('on'); } }).catch(() => { this.broken = true; canvas.hidden = true; }).finally(() => { this.busy = false; });
  }
}
