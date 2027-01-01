import * as THREE from 'three';
import { Toy } from '../toy.js';
import { Kit, Plot } from '../race/kit.js';
import { brown } from '../race/lot.js';
import { K } from './matter.js';

// The road between the town and Race Point Beach. It is too long and too empty to walk, so at the sign she follows it, and is there.

const BY = 'catexplorer.by';
/** Did she just come over that road? From where */
export const cameBy = (id) => { try { if (sessionStorage.getItem(BY) === id) { sessionStorage.removeItem(BY); return true; } } catch { /* then she begins where she always does */ } return false; };

/** ends: [{ x, z, r, label, to, sign: { x, z, turn, lines, w, h } }] */
export class Away extends Toy {
  constructor(level, ends) {
    super(level, 'road'); this.ends = ends; const kit = new Kit(level); for (const e of ends) { const S = e.sign; if (!S) continue; const P = new Plot(kit, S.x, S.z, S.turn, level.heightAt(S.x, S.z)), a = S.w / 2; for (const s of [-1, 1]) P.both(s * (a - 0.22) - 0.07, s * (a - 0.22) + 0.07, -0.02, 0.12, -0.4, 0.75 + S.h, '#6b5138', K.board, 'thin'); P.cube(-a, a, -0.07, -0.02, 0.62, 0.62 + S.h, '#4a3626', K.board); for (const [side, v] of [['S', -0.07], ['N', 0.12]]) if (side === 'S') P.board(side, 0, v - 0.005, 0.62, S.w, S.h, 'road' + S.x, brown(S.lines, { size: S.size || 0.24 }), 260); } kit.finish();
  }
  target(p) { for (const e of this.ends) { const d = Math.hypot(p.pos.x - e.x, p.pos.z - e.z); if (d < e.r && !this.gone) { const y = this.level.heightAt(e.x, e.z); return { pos: (e.pos ||= p.pos.clone()).set(e.x, y + 0.6, e.z), label: e.label, range: e.r, weight: 2, act: () => this.go(e) }; } } return null; }
  go(e) { if (this.gone) return; this.gone = true; const G = this.game; e.then?.(); G.hud.fade(true, '#1b2917'); this.level.later(0.7, () => { try { sessionStorage.setItem(BY, this.level.id); } catch { /* then she begins where she always does */ } G.go(e.to); }); }
  markers() { return this.ends.map((e) => ({ pos: new THREE.Vector3(e.x, this.level.heightAt(e.x, e.z) + 1.2, e.z), label: e.name })); }
}
