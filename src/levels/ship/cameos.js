import * as THREE from 'three';
import { brightAt } from './light.js';

/** For what has no face: the tablet with the ship's log, and a voice from the telephone */
export const medal = (back, inside) => `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><ellipse cx="50" cy="60" rx="41" ry="51" fill="${back}"/>${inside}<ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`;
export const TABLET = medal('#4b5650', '<path d="M38 31q0-6 6-6h12q6 0 6 6" stroke="#a9aca9" stroke-width="4" fill="none"/><rect x="17" y="32" width="66" height="54" rx="6" fill="#858a82"/><rect x="23" y="38" width="46" height="42" rx="2" fill="#120b05"/><path d="M28 46h22" stroke="#ffc27a" stroke-width="3"/><path d="M28 55h34M28 62h30M28 69h33" stroke="#c98a45" stroke-width="2.4"/><rect x="73" y="42" width="6" height="6" rx="1" fill="#c9a13b"/><rect x="73" y="52" width="6" height="6" rx="1" fill="#d9d3c0"/><rect x="73" y="62" width="6" height="6" rx="1" fill="#a5443a"/>');
/** A voice from the loudspeaker */
export const HORN = medal('#4a5560', '<path d="M34 50h10l14-12v36L44 62H34z" fill="#efe6d0"/><path d="M65 46c4 5 4 15 0 20M72 40c7 9 7 23 0 32" stroke="#efe6d0" stroke-width="4" fill="none" stroke-linecap="round"/>');
/** Two arrows, for the buttons in the lift */
export const LIFT = medal('#4b5a63', '<path d="M50 24l17 22H56v8H44v-8H33zM50 96L33 74h11v-8h12v8h11z" fill="#f3ead2"/>');
export const PHONE = medal('#b8705c', '<g transform="rotate(-28 50 60)"><path d="M41 30h18c5 0 7 3 7 8s-3 8-7 8h-3v28h3c4 0 7 3 7 8s-2 8-7 8H41c-5 0-7-3-7-8s2-8 7-8V46c-5 0-7-3-7-8s2-8 7-8z" fill="#26262a"/><path d="M40 35h16M40 85h16M46 48v24" stroke="#55555c" stroke-width="2" stroke-linecap="round"/></g>');

/** The screen over the keyboard on the bridge */
export const SCREEN = medal('#3f4a4c', '<rect x="16" y="32" width="68" height="50" rx="4" fill="#7d8583"/><rect x="21" y="37" width="58" height="40" rx="2" fill="#120b05"/><path d="M27 45h26M27 52h18M27 59h42M27 66h38" stroke="#ffc27a" stroke-width="2.8"/><path d="M68 63v6" stroke="#ffe0b0" stroke-width="3"/><path d="M30 90h40l5 9H25z" fill="#cfc7b2"/>');
export const STRIP = medal('#5c4a45', '<path d="M33 18h34v80q-17-9-34 0z" fill="#efe6d0"/><path d="M33 30h34M33 46h34M33 62h34M33 78h34" stroke="#c9bda0" stroke-width="1.4"/><path d="M58 20v18l-16 4 16 4v20l-16 4 16 4v18" stroke="#a8332a" stroke-width="2.6" fill="none"/>');

const V = new THREE.Vector3(), eye = new THREE.Vector3(), way = new THREE.Vector3();
/** A small picture of everybody's face, taken once before the level begins, for the frame in which their words appear */
export function cameos(level, list) {
  const r = level.game.renderer, w = 200, h = 240, t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(12.5, w / h, 0.1, 60), px = new Uint16Array(w * h * 4), c = document.createElement('canvas'), g = c.getContext('2d'), half = THREE.DataUtils.fromHalfFloat, out = {}, on = list.map((s) => s.f.group.visible); c.width = w; c.height = h; for (const s of list) s.f.group.visible = false;
  for (const s of list) {
    const f = s.f, held = f.look, bow = f.bow, was = f.yaw; if (s.P.walks || s.P.turned || s.deck === 'hold') f.yaw += Math.PI; /* whoever stands in front of a shelf turns round for the picture */ f.bow = 0; f.group.visible = true; f.low(false); f.joint('Head', eye); const yaw = f.yaw; way.set(Math.sin(yaw), 0, Math.cos(yaw)); f.look = V.copy(eye).addScaledVector(way, 2).setY(eye.y + 0.08).clone(); f.glad = 0.45; for (let i = 0; i < 30; i++) f.update(0.06, 0); f.joint('Head', eye).setY(eye.y + 0.075); level.shared.uCat.value.copy(eye).setY(90);
    cam.position.copy(eye).addScaledVector(way, 1.62).add(V.set(way.z, 0, -way.x).multiplyScalar(0.26)); cam.position.y += 0.04; cam.lookAt(eye); cam.updateMatrixWorld(); const k = (s.deck === 'bridge' ? 2.7 : 1.75) * (0.2 / Math.max(0.02, brightAt(eye))) ** 0.7; /* most of the light on the bridge comes from the screens, which this does not know */ r.setRenderTarget(t); r.clear(); r.render(level.scene, cam); r.readRenderTargetPixels(t, 0, 0, w, h, px); r.setRenderTarget(null);
    const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, j = 0; j < 4; j++) d.data[o + j] = j > 2 ? 255 : 255 * (1 - Math.exp(-half(px[i + j]) * k * [0.95, 1, 1.18][j])) ** (1 / 2.2); g.putImageData(d, 0, 0); f.look = held; f.bow = bow; f.yaw = was; f.glad = 0.12; f.group.visible = false;
    out[s.who] = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="cameo-${s.who}"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${c.toDataURL('image/jpeg', 0.9)}" x="0" y="0" width="100" height="120" clip-path="url(#cameo-${s.who})"/><ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`;
  } t.dispose(); list.forEach((s, i) => { s.f.group.visible = on[i]; }); return out;
}
