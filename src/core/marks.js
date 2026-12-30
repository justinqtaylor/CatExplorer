import * as THREE from 'three';
import { clamp } from './util.js';

// The labels over things: what F shows, the place a quest leads to, an open portal. Each stands over its thing, and what is outside the picture stands at the edge of it with an arrow.
// Nothing that is written lies on anything else that is written. So everything on the screen is a box here, and every label looks for the nearest height where there is room: a longer stalk if
// that is further up, or its point moves down with it. All of it is measured in the units of the display and not in those of the window, see Hud.draw.

const $ = (id) => document.getElementById(id), v = new THREE.Vector3(), GAP = 5, POINT = 13; // between two boxes, and from a label down to its point, as in style.css
const pen = document.createElement('canvas').getContext('2d'), wide = new Map();
/** What it says. A name that ends with a question mark needs no comma after it. */
const words = (m) => `${m.label}${/[?!.]$/.test(m.label) ? '' : ','} ${Math.round(m.d)} m`;
/** How wide that gets: [the text, how high the label is]. The quest has larger letters. */
function size(m, text) { const big = m.cls === 'beacon', k = (big ? '*' : '') + text; let w = wide.get(k); if (!w) { if (wide.size > 900) wide.clear(); pen.font = big ? '600 23px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif' : '17px "Segoe UI", system-ui, sans-serif'; wide.set(k, (w = pen.measureText(text).width)); } return [w, big ? 36 : 30]; }

export class Marks {
  constructor(hud) { this.hud = hud; this.pool = []; this.taken = []; this.went = new Map(); }

  /** What lies over the picture just now, as [left, top, right, bottom]. */
  #busy(W) {
    const H = this.hud, l = (this.taken = []), on = (id, yes = true) => { const e = $(id); return yes && e.classList.contains('on') && e.offsetWidth ? e : null; }, box = (e, x) => e && l.push([x, e.offsetTop, x + e.offsetWidth, e.offsetTop + e.offsetHeight]), left = (e) => box(e, e?.offsetLeft), mid = (e) => box(e, e && e.offsetLeft - e.offsetWidth / 2);
    const h = $('hint'), k = $('keys'), way = on('way'), say = on('say'), b = performance.now() < H.titled && $('banner'), it = on('item'); if (H.hintT > 0 || H.fading > 0) mid(h); /* it is still there while it fades */ mid($('meter')); for (const id of ['timer', 'prompt', 'goal']) mid(on(id)); left(on('award')); left(way); if (!way && !k.classList.contains('off') && k.offsetHeight) left(k); if (say) (H.root.classList.contains('radio') ? left : mid)(say);
    if (it?.lastElementChild) { const e = it.lastElementChild; l.push([it.offsetLeft, it.offsetTop, it.offsetLeft + e.offsetLeft + e.offsetWidth, it.offsetTop + it.offsetHeight]); }
    if (b) for (const e of b.children) if (e.offsetHeight && e.textContent) l.push([W / 2 - e.offsetWidth / 2, b.offsetTop + e.offsetTop, W / 2 + e.offsetWidth / 2, b.offsetTop + e.offsetTop + e.offsetHeight]);
    // The small map and the quest under it fill a corner. Whatever would lie there goes beside it
    const m = $('minimap'), t = $('task'), q = H.tq && t.offsetWidth ? t : null, c = m?.offsetWidth ? m : null; this.corner = q || c ? { r: Math.max(q ? q.offsetLeft + q.offsetWidth : 0, c ? c.offsetLeft + c.offsetWidth : 0), b: q ? q.offsetTop + q.offsetHeight : c.offsetTop + c.offsetHeight } : null;
  }
  /** The nearest free height for a box between l and r that would like to begin at `top`, or null. `key`: it stays on the side it went to last time, or it would jump to and fro. */
  #room(key, l, r, top, h, lo, hi) {
    const col = this.taken.filter((o) => l < o[2] + GAP && r > o[0] - GAP), ok = (t) => t >= lo && t + h <= hi && !col.some((o) => t < o[3] + GAP && t + h > o[1] - GAP); let at = clamp(top, lo, Math.max(lo, hi - h)); if (ok(at)) return at;
    const was = this.went.get(key); let best = null, bd = 1e9; for (const o of col) for (const t of [o[1] - GAP - h, o[3] + GAP]) { if (!ok(t)) continue; const way = Math.sign(t - at), d = Math.abs(t - at) * (way > 0 ? 1.4 : 1) - (was === way ? 34 : 0); if (d < bd) { bd = d; best = t; } } if (best !== null) this.now.set(key, Math.sign(best - at)); return best;
  }
  #put(m, text, cls, x, y, up, turn) {
    const e = (this.pool[this.n] ||= $('markers').appendChild(document.createElement('div'))); this.n++; if (e.textContent !== text) e.textContent = text; e.className = `${m.cls || ''} ${cls}`; e.style.display = ''; e.style.left = x; e.style.top = y + 'px'; e.style.setProperty('--up', up + 'px'); if (turn !== undefined) e.style.setProperty('--turn', turn.toFixed(2) + 'rad');
  }

  /** list: [{ pos, label, d, cls }]. `cls` is empty for what F shows, or 'done', 'buddy', 'beacon' (the quest), 'portal'. H: how high the picture is. */
  draw(list, camera, H) {
    this.n = 0; this.now = new Map(); if (list.length) { const W = (innerWidth * H) / innerHeight, sides = [[], []], first = (m) => (m.cls && m.cls !== 'done' ? 0 : 1); this.#busy(W); const C = this.corner; list.sort((a, b) => first(a) - first(b) || a.d - b.d); // the important ones choose their place before the others
      for (const m of list) {
        v.copy(m.pos); v.y += 0.5; v.applyMatrix4(camera.matrixWorldInverse); const a = Math.atan2(v.x, -v.z), ahead = v.z < 0; v.applyMatrix4(camera.projectionMatrix); if (!ahead || Math.abs(v.x) >= 0.97 || Math.abs(v.y) >= 1) { if (m.cls !== 'done') sides[a > 0 ? 1 : 0].push({ m, a }); continue; }
        const text = words(m), [tw, h] = size(m, text), w = tw / 2 + 11; let x = clamp((v.x * 0.5 + 0.5) * W, w + 9, W - w - 9), y = (0.5 - v.y * 0.5) * H; if (C && x - w < C.r + 8 && y - POINT - h < C.b + 8) x = C.r + 9 + w;
        const top = y - POINT - h, t = this.#room(m.label, x - w, x + w, top, h, 8, H - 8); if (t === null || (first(m) && (t - top > 150 || top - t > 260))) continue; const up = Math.round(top - t); if (up < 0) y -= up; this.taken.push([x - w, t, x + w, t + h]); this.#put(m, text, '', x + 'px', y, Math.max(0, up));
      }
      // What is outside the picture, or behind her, is at the edge on that side: the further round, the lower down
      sides.forEach((l, s) => {
        const last = (k) => first(k.m) * 1e6 + k.m.d; l.sort((p, q) => last(p) - last(q)); l.length = Math.min(l.length, l.some((k) => k.m.cls) ? 5 : 4); l.sort((p, q) => Math.abs(p.a) - Math.abs(q.a)); let lo = !s && C ? C.b + 8 : 8;
        for (const { m, a } of l) { const text = words(m), [tw, h0] = size(m, text), h = h0 + 4, w = tw + 53, x = s ? W - 20 - w : 20, y = H * (0.4 + 0.32 * clamp((Math.abs(a) - 0.6) / 2.5)), t = this.#room(m.label, x, x + w, y - h / 2, h, lo, H - 8) ?? this.#room(m.label, x, x + w, y - h / 2, h, !s && C ? C.b + 8 : 8, H - 8); if (t === null) continue; lo = t + h + GAP; this.taken.push([x, t, x + w, t + h]); this.#put(m, text, s ? 'edge right' : 'edge', s ? 'auto' : '20px', t + h / 2, 0, a); }
      });
    }
    this.went = this.now; for (let i = this.n; i < this.pool.length; i++) this.pool[i].style.display = 'none';
  }
}
