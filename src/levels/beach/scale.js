import * as THREE from 'three';
import { clamp, damp, TAU } from '../../core/util.js';
import { CATS } from '../../core/chooser.js';
import { Toy } from '../toy.js';

// The scale beside the check-in counter. Whoever steps on it is weighed: the hand swings past the mark, comes back and settles. It is for hand luggage, so it goes up to 20 pounds.
// What she wears counts, and what she has in her mouth, but not what she has put away. Whoever comes along with her is curious about it: when she has stepped down again, they try it as well.

export const SCALE_ACTIVITY = { id: 'scale', name: 'The luggage scale', hint: 'Inside the airport terminal, at the end of the counter. Step up and hold still', cap: 5 };
/** Pounds. The dial goes once round and no further. */
export const POUNDS = { cali: 9.5, tabby: 10.2, pup: 6.4, kevin: 14.6 }, FULL = 20;
/** What she can have on or in her mouth, and what to call it. The bag is empty here, and the things in it come on top. */
const WORN = { collar: [0.3, 'a gold collar'], hat: [0.2, 'a Santa hat'], straw: [0.1, 'a straw hat'], scarf: [0.2, 'a red scarf'] }, BAG = 0.3, MOUTH = 0.1, CHICK = 0.1;
const SHOP = { peas: 0.9, beef: 0.7, milk: 0.9, sugar: 0.9, crack: 0.4, bread: 0.8, tea: 0.2, beans: 0.9, rice: 1 }, BUDDY = { pup: 'The fox pup', kevin: 'Kevin' };
const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const V = THREE.Vector3, HALF = Math.PI / 2, tmp = new V();

/** The face: 20 pounds once round, a line for every half. */
function face() {
  const S = 512, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; g.fillStyle = '#ece8da'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); const r = S / 2;
  const v = g.createRadialGradient(0, 0, r * 0.5, 0, 0, r); v.addColorStop(0, 'rgba(120,96,50,0)'); v.addColorStop(1, 'rgba(120,96,50,.2)'); g.fillStyle = v; g.fillRect(-r, -r, S, S);
  g.strokeStyle = '#26282a'; for (let i = 0; i < 40; i++) { const l = i % 10 ? (i % 2 ? 14 : 24) : 38; g.lineWidth = i % 10 ? (i % 2 ? 3 : 5) : 8; g.beginPath(); g.moveTo(0, -r * 0.93); g.lineTo(0, -r * 0.93 + l); g.stroke(); g.rotate(TAU / 40); }
  g.fillStyle = '#26282a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 64px Arial, Helvetica, sans-serif'; for (const n of [0, 5, 10, 15]) { const a = (n / FULL) * TAU; g.fillText(n, Math.sin(a) * r * 0.63, -Math.cos(a) * r * 0.63 + 4); }
  g.font = '600 30px Arial, Helvetica, sans-serif'; g.fillText('POUNDS', 0, r * 0.29); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** What she has on her, and in her mouth, as [pounds, name]. The doctor on the ship needs it as well (ship/sen.js) */
export const burden = (G) => { const m = G.player.model, l = G.outfit.now.filter((k) => WORN[k]).map((k) => WORN[k]); if (m.held) l.push([MOUTH, 'something in her mouth']); return l; };

export class Scale extends Toy {
  /** `at`: where the platform is, `turn`: how the terminal stands, `dial`: the middle of the face, both in the world. */
  constructor(level, at, dial, turn) {
    super(level, 'scale'); this.at = at; this.turn = turn; this.dial = dial; this.show = 0; this.v = 0; this.t = 0; this.half = 0.31; const g = (this.g = new THREE.Group()), env = { envMap: level.env, envMapIntensity: 0.4 }; g.position.copy(dial); g.rotation.y = turn + HALF;
    const put = (geo, m, z = 0, to = g) => { const o = new THREE.Mesh(geo, m); o.position.z = z; o.receiveShadow = true; to.add(o); return o; }, red = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.5, ...env }), black = new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.5, ...env });
    put(new THREE.CircleGeometry(0.168, 48), new THREE.MeshStandardMaterial({ map: face(), roughness: 0.6, ...env })); put(new THREE.TorusGeometry(0.172, 0.011, 10, 56), new THREE.MeshStandardMaterial({ color: 0xb9bcbd, roughness: 0.35, metalness: 0.75, ...env }), 0.004);
    const s = new THREE.Shape(); s.moveTo(-0.006, -0.04); s.lineTo(0.006, -0.04); s.lineTo(0.0045, 0.1); s.lineTo(0, 0.142); s.lineTo(-0.0045, 0.1); s.closePath(); this.hand = put(new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false }), red, 0.007); put(new THREE.CylinderGeometry(0.013, 0.015, 0.012, 20).rotateX(HALF), black, 0.009); level.scene.add(g);
  }
  /** How far somebody at (x, y, z) stands on it, from 0 to 1. */
  over(x, y, z) { const dx = x - this.at.x, dz = z - this.at.z, c = Math.cos(this.turn), s = Math.sin(this.turn), up = y - this.at.y; return up < -0.06 || up > 0.05 ? 0 : clamp((this.half + 0.1 - Math.max(Math.abs(dx * c - dz * s), Math.abs(dx * s + dz * c))) / 0.12); }
  /** What she has on her, as [pounds, name]. */
  get extra() {
    const G = this.game, m = this.cat.model, L = this.level.toys, chick = L.find((t) => t.id === 'lostchick'), shop = L.find((t) => t.id === 'groceries' && t.bag), l = G.outfit.now.filter((k) => WORN[k]).map((k) => WORN[k]);
    if (m.worn?.bag) { const n = shop?.bag.length || 0; l.push([BAG + (shop?.bag || []).reduce((a, k) => a + (SHOP[k] || 0.7), 0), n ? 'a bag of groceries' : 'an empty bag']); } if (m.held) l.push([MOUTH, 'something in her mouth']); if (chick?.state === 'ride') l.push([CHICK, 'a chick on her back']); return l;
  }
  /** Who is on it now: `sum` in pounds, `who` and `text` for the words. */
  get load() {
    const G = this.game, p = this.cat, on = [], her = p.host || !p.grounded ? 0 : this.over(p.pos.x, p.pos.y, p.pos.z); let sum = 0; if (her) { const l = this.extra; sum += her * ((POUNDS[G.who] || CATS[G.who].pounds) + l.reduce((a, [n]) => a + n, 0)); on.push({ k: G.who, name: CATS[G.who].name, with: l.map((q) => q[1]) }); }
    for (const b of G.buddies.pack) { const k = b === G.pup ? 'pup' : b === G.kevin ? 'kevin' : null, u = k && this.over(b.x, b.pos.y, b.z); if (u) { sum += u * POUNDS[k]; on.push({ k, name: BUDDY[k], with: [] }); } } return { sum, on };
  }
  markers() { return [{ pos: this.dial.clone(), label: 'The scale' }]; }
  update(dt) {
    const G = this.game, p = this.cat, near = Math.abs(p.pos.x - this.at.x) + Math.abs(p.pos.z - this.at.z) < 40; if (this.g.visible !== near) this.g.visible = near; if (!near) { this.went = null; return; }
    // A spring with a little friction. A jump makes it swing further
    const { sum, on } = this.load, who = on.map((o) => o.k + o.with).join('+'), want = Math.min(sum, FULL); if (!p.grounded) this.fall = Math.min(0, p.vel.y); if (on.length > (this.many || 0)) { this.v -= clamp(this.fall || 0, -7, 0) * 5; this.fall = 0; G.audio.tone({ f: 190, f1: 120, t: 0.09, g: 0.1, type: 'triangle' }); } this.many = on.length; if (!on.length) this.said = '';
    for (let k = 0; k < 2; k++) { this.v += ((want - this.show) * 60 - this.v * 4.6) * (dt / 2); this.show = clamp(this.show + this.v * (dt / 2), -0.3, FULL); } if (Math.abs(want - this.show) < 0.03 && Math.abs(this.v) < 0.05) { this.show = want; this.v = 0; } this.hand.rotation.z = -(this.show / FULL) * TAU;
    // It has come to rest: that is what they weigh
    this.t = who && who !== this.said && Math.abs(want - this.show) < 0.12 && Math.abs(this.v) < 0.4 && (this.was === who || !(this.was = who)) ? this.t + dt : 0; if (this.t > 0.35) { this.said = who; this.t = 0; this.#tell(sum, on); } this.#visit(dt, on);
  }
  /** The words for it. */
  #tell(sum, on) {
    const G = this.game, l = sum.toFixed(1), one = on.length < 2, names = list(on.map((o, i) => (i ? o.name.replace(/^The /, 'the ') : o.name))), more = on.flatMap((o) => o.with); G.audio.tone({ f: 1320, t: 0.12, g: 0.05 }); if (on.some((o) => CATS[o.k]) && this.activity.got < this.activity.cap) this.earn(5, 'On the scale', tmp.copy(this.at).setY(this.at.y + 0.1));
    G.hud.hint(sum > FULL + 0.05 ? `${names}: more than the scale can show` : `${names} ${one ? 'weighs' : 'weigh'} ${l} pounds${one ? '' : ' together'}${more.length ? `, with ${list(more)}` : ''}`, 5);
  }
  /** Whoever is with her has watched all this, and wants to know as well. Each of them once a visit, while she stands by. */
  #visit(dt, on) {
    const G = this.game, p = this.cat, B = G.buddies, by = Math.hypot(p.pos.x - this.at.x, p.pos.z - this.at.z); if (!on.length && this.tried && by < 3.2 && by > 0.75 && !p.host && p.speed < 0.6 && G.state === 'play') this.quiet = (this.quiet || 0) + dt; else this.quiet = 0; if (on.some((o) => CATS[o.k])) this.tried = true; if (by > 12) { this.tried = false; this.went = null; }
    if (this.quiet < 1.4 || B.pairs?.now) return; this.went ||= new Set(); const b = B.pack.find((o) => (o === G.pup || o === G.kevin) && !this.went.has(o) && !o.job && !o.act && !o.held && !(o.fear > 0) && o.gone <= 0); if (!b) return; this.went.add(b); this.quiet = 0;
    const how = { speed: 0, look: this.dial }; let t = 0, up = 0, lost = 0; b.roam((h) => { t += h; const d = Math.hypot(b.pos.x - this.at.x, b.pos.z - this.at.z); if (!up && d > 0.09) { lost = b.walk(this.at, Math.max(0.5, Math.min(1.5, d * 2.2)), h) ? 0 : lost + h; how.speed = 1.2; how.pose = undefined; return lost > 0.6 || t > 7 ? null : how; } up += h; how.speed = 0; how.pose = up > 0.35 && up < 4 ? 'sit' : 'stand'; b.pos.y = this.at.y; return up > 4.4 ? null : how; }, 9);
  }
}
