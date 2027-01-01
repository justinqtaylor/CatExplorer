import * as THREE from 'three';
import { canvasTexture } from '../../world/textures.js';
import { Toy } from '../toy.js';
import { PLACES } from './layout.js';

const V = THREE.Vector3;

/** What Urs writes when he has been home for Christmas. The rule of alps/lines.js counts here, too: somebody who knows only English understands every line. */
const LETTER = [
  'Dear Büsi,',
  'The train left at seven minutes past nine. It was four minutes late, and I said nothing.',
  'All the way down I practised what to say. Then Vreni opened the door and said: \u201cYou are late, and the soup is hot.\u201d That was all.',
  'The plate was there, and it is blue. In eleven years I never asked her about it.',
  'She still has real candles on the tree. I stood next to it with a bucket, as when we were small.',
  'I told her about you. She asked how tall you are, and began to knit.',
  'In January I go back up, and in summer she comes to visit. So I am making a second chair.',
  'Come in when you like, you do not need to knock.',
  'Urs',
];
/** How close she has to be, and how far in front of the doorway it lies. */
const REACH = 1.5, OUT = 1.9;

/** The front of the envelope: his handwriting, and a stamp with a mountain. */
const front = () => canvasTexture(512, 352, (g) => {
  g.fillStyle = '#f6efdc'; g.fillRect(0, 0, 512, 352); g.strokeStyle = 'rgba(120, 90, 50, .35)'; g.lineWidth = 5; g.strokeRect(4, 4, 504, 344);
  g.fillStyle = '#b3222c'; g.fillRect(392, 28, 92, 108); g.fillStyle = '#cfe6f5'; g.fillRect(400, 36, 76, 92); g.fillStyle = '#5b6270'; g.beginPath(); g.moveTo(400, 118); g.lineTo(434, 56); g.lineTo(450, 82); g.lineTo(458, 72); g.lineTo(476, 118); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(434, 56); g.lineTo(423, 77); g.lineTo(433, 73); g.lineTo(444, 74); g.fill();
  g.strokeStyle = 'rgba(30, 40, 70, .6)'; g.lineWidth = 4; for (const r of [34, 44]) { g.beginPath(); g.arc(372, 100, r, 0, 7); g.stroke(); }
  g.fillStyle = '#0b1636'; g.font = 'italic bold 50px Georgia, serif'; g.fillText('For the cat', 96, 214); g.fillText('Salt Cay', 130, 274);
});

/** The letter Urs promised (see alps/urs.js). It has come through the ring of ice and lies on the ground in front of the old stone doorway. It stays there, so that it can be read again. */
export class Letter extends Toy {
  constructor(level) { super(level, 'letter'); this.t = 0; if (this.game.past.has('promise') || this.game.pockets.has('letter')) this.come(); }
  get read() { return this.game.pockets.has('letter'); }
  come() {
    if (this.g) return; const L = this.level, P = PLACES.portal, s = Math.sin(P.yaw), c = Math.cos(P.yaw), x = P.x + s * OUT + c * 0.25, z = P.z + c * OUT - s * 0.25, y = L.heightAt(x, z), e = 0.2; this.pos = new V(x, y + 0.05, z);
    // It lies as the ground does, and turned so that the writing can be read by somebody who walks up to the doorway
    const up = new V(L.heightAt(x - e, z) - L.heightAt(x + e, z), 2 * e, L.heightAt(x, z - e) - L.heightAt(x, z + e)).normalize(), paper = new THREE.MeshStandardMaterial({ color: 0xf6efdc, roughness: 0.9 }), face = new THREE.MeshStandardMaterial({ map: front(), roughness: 0.9 }), m = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.316), [paper, paper, face, paper, paper, paper]);
    m.castShadow = m.receiveShadow = true; this.g = new THREE.Group(); this.g.position.set(x, y + 0.016, z); this.g.quaternion.setFromUnitVectors(new V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), P.yaw + 0.22)); this.g.add(m); L.scene.add(this.g); this.mark = { pos: this.pos, label: 'A letter', low: true };
  }
  target(p) { return this.g && p.pos.distanceTo(this.pos) < REACH ? { pos: this.pos, label: this.read ? 'Read the letter again' : 'Open the letter', range: REACH, act: () => this.#open(p) } : null; }
  #open(p) {
    const G = this.game, L = this.level; p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); G.audio.rustle(0.2); if (!this.read) G.audio.fanfare();
    G.found({ icon: 'letter', title: 'A letter from Urs', text: '', read: LETTER.join(' '), art: `<div class="pass letter">${LETTER.map((t) => `<div>${t}</div>`).join('')}</div>`, then: () => G.keep('letter') });
  }
  update(dt) {
    const G = this.game, L = this.level; if (!this.g) return; if (this.read) { if (L.beacon === this.mark) L.beacon = null; return; } if (!L.beacon || (L.beacon.quest && L.beacon.quest !== 'spot')) L.beacon = this.mark; if (G.state !== 'play') return;
    if (!this.told && G.playT > 5.5) { this.told = true; G.hud.hint('There is post for you! A letter lies outside the old stone doorway', 6); }
    if ((this.t -= dt) < 0) { this.t = 2.4; if (G.player.pos.distanceTo(this.pos) < 40) G.particles.sparkle(this.pos, 5); }
  }
}
