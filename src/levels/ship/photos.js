import * as THREE from 'three';
import { CatModel } from '../../entities/catModel.js';
import { Toy } from '../toy.js';
import CABINS from './cabins.json';
import { DECK } from './plan.js';
import { place } from './furnish.js';
import { brightAt } from './light.js';
import farm from '../farm/farm.jpg';
import alps from '../alps/alps.jpg';
import beach from '../beach/beach.jpg';
import market from '../market/market.jpg';

// Four pictures from Earth that hang beside the doors of the cabins, from four people who never met before the ship left. In every one of them there is a cat, and she looks like the one who is standing in front of it.
// Nobody explains it. The girl notices it, too, once the cat has looked at all four. cab_f0 to cab_f3: which of them she has looked at.

const V = THREE.Vector3, PI = Math.PI, W = 0.42, H = 0.33, PW = 700, PH = 550, LOW = 1.60, X = -(CABINS.door.w / 2 + 0.56);
// side: where it hangs. cut: which part of the picture, [x, y, width]. at: where the cat sits in the print, and how high she is. turn: which way she looks. light: what falls on her
const LIST = [
  { side: 1, img: farm, cut: [60, 70, 520], at: [214, 300, 62], turn: 0.7, pose: 'sit', light: [1.08, 1.0, 0.88], k: 1.15, words: 'The farm, in May', who: 'Ruth\u2019s picture', text: 'Her grandparents\u2019 farm in Ireland.' },
  { side: -1, img: alps, cut: [90, 60, 520], at: [470, 352, 66], turn: -0.8, pose: 'sit', light: [0.92, 1.0, 1.14], k: 1.0, words: 'First snow', who: 'Renzo\u2019s picture', text: 'A hut in the Alps. He was a cook there for one winter.' },
  { side: 2, img: beach, cut: [40, 120, 400], at: [196, 268, 50], turn: 1.1, pose: 'sit', light: [1.12, 1.03, 0.86], k: 1.35, words: 'Salt Cay', who: 'Captain Okoro\u2019s picture', text: 'Her last vacation before the ship left.' },
  { side: -2, img: market, cut: [90, 100, 440], at: [310, 366, 62], turn: 0.35, pose: 'stand', light: [1.22, 0.92, 0.62], k: 0.62, words: 'Sibiu, at Christmas', who: 'Noor\u2019s picture', text: 'The Christmas market in the city where she grew up.' },
];
export const CARD = () => ({ id: 'photos', name: 'Four pictures from Earth', hint: 'On the wall of the passage in front of the cabins, next to the doors', cap: 12, got: 0 });
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export class Photos extends Toy {
  constructor(level) { super(level, 'photos'); const G = this.game; this.rest = 0; this.list = LIST.map((k, i) => { const q = place([k.side, CABINS.wall[0] - 0.018, X], 'cabins', LOW), c = document.createElement('canvas'); c.width = PW; c.height = PH; return { ...k, i, c, on: new V(q.x, q.y, q.z), yaw: q.yaw + PI, pos: new V(q.x, q.y - 0.75, q.z), seen: G.noted('cab_f' + i) }; }); }
  get count() { return this.list.filter((o) => o.seen).length; }
  join(group) {
    const oak = new THREE.MeshStandardMaterial({ color: 0x5b3115, roughness: 0.5 }), bar = (w, h, x, y) => new THREE.BoxGeometry(w, h, 0.026).translate(x, y, 0.004), t = 0.026;
    for (const o of this.list) {
      const g = new THREE.Group(); o.tex = new THREE.CanvasTexture(o.c); o.tex.colorSpace = THREE.SRGBColorSpace; o.tex.anisotropy = 8; const x = o.c.getContext('2d'); x.fillStyle = '#e8dfc9'; x.fillRect(0, 0, PW, PH); g.add(new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: o.tex, roughness: 0.42 })));
      for (const b of [bar(W + 2 * t, t, 0, (H + t) / 2), bar(W + 2 * t, t, 0, -(H + t) / 2), bar(t, H, (W + t) / 2, 0), bar(t, H, -(W + t) / 2, 0)]) g.add(new THREE.Mesh(b, oak)); g.position.copy(o.on); g.rotation.set(0, o.yaw, [0.012, -0.018, 0.02, -0.008][o.i]); g.name = 'picture from Earth'; group.add(g);
    }
  }
  /** What the cat wears and who she is. If that changes, the pictures do, too */
  get now() { const G = this.game; return G.who + JSON.stringify(G.outfit?.now ?? ''); }
  /** One of them after the other, so that nothing stops for it */
  async #paints() {
    this.busy = true; const key = (this.key = this.now), G = this.game; try {
      const look = G.who; if (this.model?.look !== look) this.model = { look, m: new CatModel({ look, shells: G.player.model.fur?.geometry.instanceCount || 0 }) }; const M = this.model.m; G.outfit?.mirror?.dress(M, G.level.env);
      for (const o of this.list) { o.pic ||= await load(o.img); await new Promise((ok) => setTimeout(ok, 30)); if (this.key !== key) break; this.#print(o, this.#cat(M, o)); o.tex.needsUpdate = true; o.ready = true; }
    } catch (e) { console.warn('The pictures from Earth could not be made', e); } this.busy = false;
  }
  /** The cat alone, on nothing. She stands in Juno's cabin for it, because the light on board is everywhere the same thing (light.js) */
  #cat(m, o) {
    const r = this.game.renderer, n = 256, S = (this.scene ||= new THREE.Scene()), T = (this.t ||= new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, samples: 4 })), cam = (this.cam ||= new THREE.PerspectiveCamera(16, 1, 0.1, 20)), at = place([0, 8.8, 0.2], 'cabins'), px = new Uint16Array(n * n * 4), half = THREE.DataUtils.fromHalfFloat, c = document.createElement('canvas'); c.width = c.height = n; S.add(m.group); m.group.position.set(at.x, at.y, at.z); m.group.rotation.y = at.yaw + PI + o.turn; m.lookT.yaw = -o.turn * 0.6; m.lookT.pitch = 0.05; for (let i = 0; i < 60; i++) m.update(1 / 30, { pose: o.pose, speed: 0, grounded: true });
    const f = new V(-Math.sin(at.yaw), 0, -Math.cos(at.yaw)); cam.position.set(at.x, at.y + 0.72, at.z).addScaledVector(f, 2.9); cam.lookAt(at.x, at.y + 0.30, at.z); cam.updateMatrixWorld(); const was = r.getRenderTarget(), tm = r.toneMapping, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0); r.setRenderTarget(T); r.clear(); r.render(S, cam); r.readRenderTargetPixels(T, 0, 0, n, n, px); r.setRenderTarget(was); r.setClearColor(col, al); r.toneMapping = tm; m.group.removeFromParent();
    const g = c.getContext('2d'), d = g.createImageData(n, n), k = 2.6 * (0.2 / Math.max(0.02, brightAt(new V(at.x, at.y + 0.4, at.z)))) ** 0.7 * o.k; let y0 = n, y1 = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = ((n - 1 - y) * n + x) * 4, j = (y * n + x) * 4, a = Math.min(1, half(px[i + 3])); if (a > 0.3) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); } for (let q = 0; q < 3; q++) d.data[j + q] = 255 * (1 - Math.exp((-half(px[i + q]) * k * o.light[q]) / Math.max(a, 0.05))) ** (1 / 2.2); d.data[j + 3] = 255 * a; } g.putImageData(d, 0, 0); return { c, y0, y1 };
  }
  /** An old print: a white edge, colors that have faded, and a few words below */
  #print(o, cat) {
    const c = document.createElement('canvas'), w = (c.width = 640), h = (c.height = 440), x = c.getContext('2d', { willReadFrequently: true }), s = o.cut[2]; x.imageSmoothingQuality = 'high'; x.drawImage(o.pic, o.cut[0], o.cut[1], s, (s * h) / w, 0, 0, w, h);
    const [cx, cy, high] = o.at, k = high / Math.max(20, cat.y1 - cat.y0), n = 256 * k, g = x.createRadialGradient(0, 0, 0, 0, 0, high * 0.5); g.addColorStop(0, 'rgba(12,10,14,.55)'); g.addColorStop(1, 'rgba(12,10,14,0)'); x.save(); x.translate(cx, cy - 2); x.scale(1, 0.26); x.fillStyle = g; x.fillRect(-high, -high, high * 2, high * 2); x.restore(); x.drawImage(cat.c, cx - n / 2, cy - cat.y1 * k, n, n);
    const d = x.getImageData(0, 0, w, h), P = d.data; let r = 7; for (let i = 0; i < P.length; i += 4) { r = (r * 16807) % 2147483647; const grain = (r / 2147483647 - 0.5) * 13, px = ((i / 4) % w) / w - 0.5, py = Math.floor(i / 4 / w) / h - 0.5, edge = 1 - 0.55 * (px * px + py * py), l = P[i] * 0.3 + P[i + 1] * 0.59 + P[i + 2] * 0.11; P[i] = (l + (P[i] - l) * 0.74) * 0.86 * edge + 33 + grain; P[i + 1] = (l + (P[i + 1] - l) * 0.74) * 0.83 * edge + 26 + grain; P[i + 2] = (l + (P[i + 2] - l) * 0.70) * 0.74 * edge + 25 + grain; } x.putImageData(d, 0, 0);
    const y = o.c.getContext('2d'); y.fillStyle = '#ebe3cf'; y.fillRect(0, 0, PW, PH); y.drawImage(c, 30, 30); y.fillStyle = '#33384a'; y.font = '40px "Bradley Hand", "Segoe Print", Noteworthy, cursive'; y.textAlign = 'center'; y.save(); y.translate(PW / 2, 522); y.rotate(-0.012); y.fillText(o.words, 0, 0); y.restore();
  }
  #looks(o) {
    const G = this.game, news = !o.seen; this.rest = 0.8; G.found({ icon: 'letter', title: o.who, text: o.text, art: `<img class="pass" alt="" src="${o.c.toDataURL('image/jpeg', 0.9)}">`, read: `${o.text} There\u2019s a cat in the picture.`, then: () => { if (!news) return; this.earn(3, 'A picture from Earth', o.pos.clone().setY(o.pos.y + 0.4)); if (this.count < 4) return; G.audio.fanfare?.(); const C = this.level.crew; C.minds(C.juno, [['juno', 'You\u2019ve seen the pictures next to the cabins, haven\u2019t you? There\u2019s a cat in all four of them.'], ['juno', 'I asked everybody. They didn\u2019t even know each other back then.'], ['juno', 'She looks just like you.']]); } }); if (news) { o.seen = true; G.note('cab_f' + o.i); }
  }
  target(p) { if (p.host || this.rest > 0 || this.level.drift.floating) return null; for (const o of this.list) { if (!o.ready) continue; const d = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z); if (d < 1.25) return { pos: o.pos, label: 'Look at the picture', range: 1.7, weight: o.seen ? 0.7 : 0.1, act: () => this.#looks(o) }; } return null; }
  update(dt) { this.rest -= dt; if (!this.busy && this.key !== this.now) this.#paints(); }
  markers() { return this.list.filter((o) => !o.seen).map((o) => this.level.lead(o.pos.clone(), 'A picture on the wall')); }
}
