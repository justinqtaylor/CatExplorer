import { clamp } from '../../core/util.js';
import { COAST } from './truth.js';
import { inside } from './island.js';
import { NAMES } from './minimap.js';

// Where she wants to go herself: a mark that is put on the big map with a click (bigmap.js). As long as it is there, it is the goal. The log marks it on the ground and on both maps instead of the quest she follows (core/log.js),
// and when she gets there it goes away by itself, and the quest is marked again. It is kept with the settings, so it is still there tomorrow.

export class Aim {
  constructor(level) {
    this.level = level; this.game = level.game; this.spot = null; const s = this.game.settings.aim; if (s && Number.isFinite(s.x) && Number.isFinite(s.z)) this.#put(s);
    const me = this; this.quest = null; this.is = { id: 'spot', get title() { return me.name ? `To: ${me.name}` : 'Your destination'; }, next: () => 'Follow the mark. Press B to change it', marks: () => [{ x: me.spot.x, z: me.spot.z, near: 1, label: me.name || 'Your destination' }] }; if (this.spot) this.quest = this.is;
  }
  #put(s) { const n = NAMES[s.n]; this.spot = n ? { x: n[1], z: n[2], n: s.n } : { x: s.x, z: s.z }; this.name = n ? n[0] : ''; this.r = n ? clamp(n[4] || 40, 14, 40) : 9; }
  /** `n`: the number of a place in NAMES. Without it, it is the ground at (x, z). What lies in the sea is moved to the nearest shore. */
  set(x, z, n) { if (n == null) [x, z] = ashore(x, z); this.#put({ x, z, n }); this.quest = this.is; this.game.settings.aim = { ...this.spot }; this.game.save(); }
  clear() { if (!this.spot) return; this.spot = this.quest = null; this.name = ''; delete this.game.settings.aim; this.game.save(); }
  /** How far away it is, in meters. */
  get far() { const p = this.game.player.pos; return Math.hypot(p.x - this.spot.x, p.z - this.spot.z); }
  update() {
    const G = this.game, s = this.spot; if (!s || G.state !== 'play' || G.going || this.far > this.r || G.player.pos.y - this.level.heightAt(s.x, s.z) > 14 /* not from the plane */) return;
    const name = this.name; this.clear(); G.hud.notice({ icon: 'flag', small: 'You are there', big: name || 'Your destination', gain: 5 });
  }
}

/** The nearest place on the main island, a few steps in from the water. */
function ashore(x, z) {
  if (inside(COAST, x, z) > 2) return [x, z]; let bx = x, bz = z, d = 1e18; for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) { const [ax, az] = COAST[j], ex = COAST[i][0] - ax, ez = COAST[i][1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)), px = ax + ex * t, pz = az + ez * t, k = (px - x) ** 2 + (pz - z) ** 2; if (k < d) { d = k; bx = px; bz = pz; } }
  for (const r of [7, 4, 2]) { let best = null, deep = 0; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, u = bx + Math.cos(a) * r, v = bz + Math.sin(a) * r, k = inside(COAST, u, v); if (k > deep) { deep = k; best = [u, v]; } } if (best) return best; } return [bx, bz];
}
