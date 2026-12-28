// From a picture on the player's computer to a recipe. The picture is made smaller here, sent once to be read, and kept nowhere.
import { hex, rgb, tidy } from './recipe.js';

const SIDE = 1400, WHITE = [238, 232, 223];
/** Opens a picture the right way up, as { canvas, url }. Drawing it anew also leaves out what a camera writes into its files, such as the place. */
export async function openPicture(file) {
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { const url = URL.createObjectURL(file), i = new Image(); i.src = url; try { await i.decode(); b = i; } catch { throw new Error('unreadable'); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); } }
  const w = b.naturalWidth || b.width, h = b.naturalHeight || b.height, k = Math.min(1, SIDE / Math.max(w, h)), canvas = document.createElement('canvas'); canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); if (Math.min(canvas.width, canvas.height) < 64) throw new Error('unreadable');
  const x = canvas.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, canvas.width, canvas.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, canvas.width, canvas.height); b.close?.(); return { canvas, url: canvas.toDataURL('image/jpeg', 0.88) };
}

/** Asks what the pictures show. Throws an Error whose message is one of the words in screen.js. */
export async function askClaude(pictures, where, signal) {
  let r; try { r = await fetch(where, { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pictures: pictures.map(({ canvas, url }) => ({ data: url.slice(url.indexOf(',') + 1), width: canvas.width, height: canvas.height })) }) }); } catch (e) { throw e.name === 'AbortError' ? e : new Error('offline'); }
  const out = await r.json().catch(() => null); if (!r.ok || !out?.answer) throw new Error(out?.why || 'failed'); return out.answer;
}

/** The color of the picture around some points: the middle of what lies there, without the darkest and the brightest hairs. */
function sample(pictures, points, r) {
  const all = []; for (const p of points || []) { const c = pictures[p.picture]?.canvas; if (!c || !(p.x >= 0 && p.y >= 0 && p.x < c.width && p.y < c.height)) continue; const x0 = Math.max(0, Math.round(p.x) - r), y0 = Math.max(0, Math.round(p.y) - r), d = c.getContext('2d').getImageData(x0, y0, Math.min(2 * r + 1, c.width - x0), Math.min(2 * r + 1, c.height - y0)).data, px = []; for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]); px.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); const mid = px.slice(Math.floor(px.length * 0.3), Math.ceil(px.length * 0.85)); all.push([0, 1, 2].map((k) => mid.reduce((s, q) => s + q[k], 0) / mid.length)); }
  if (!all.length) return null; const n = all.length >> 1; return [0, 1, 2].map((k) => { const v = all.map((q) => q[k]).sort((a, b) => a - b); return all.length % 2 ? v[n] : (v[n - 1] + v[n]) / 2; });
}
const far = (a, b) => Math.hypot((a[0] - b[0]) * 0.9, (a[1] - b[1]) * 1.2, (a[2] - b[2]) * 0.7);

/** What Claude has said, together with the real colors of the picture, as a recipe for the game. */
export function recipeFrom(a, pictures, name = '') {
  const C = a.colors || {}, snow = sample(pictures, C.white?.points, 6), clear = { faint: 0.35, clear: 0.68, strong: 1 }, much = { little: 0.24, half: 0.5, mostly: 0.76 };
  // White fur tells what the light in the picture does to every color
  const gain = snow && snow[0] + snow[1] + snow[2] > 330 ? snow.map((v, i) => Math.min(1.5, Math.max(0.8, WHITE[i] / Math.max(v, 1)))) : null;
  const color = (c, r, trust) => { const said = rgb(c?.hex, null); let seen = sample(pictures, c?.points, r); if (!seen) return said; if (gain) seen = seen.map((v, i) => v * gain[i]); if (!said) return seen; /* the two should nearly agree; the further apart they are, the less a stray point may count */ const t = trust * Math.max(0.15, 1 - Math.max(0, far(said, seen) - 25) / 70); return said.map((v, i) => v + (seen[i] - v) * t); };
  const w = a.white || {}, out = { name, pattern: a.pattern, contrast: clear[a.contrast], share: much[a.second_color_share], coat: color(C.coat, 7, 0.65), dark: color(C.dark, 4, 0.6), light: color(C.light, 5, 0.6), patch: color(C.patch, 6, 0.65), white: color(C.white, 6, 0.3), face: w.face, body: w.body, chest: w.chest, front: w.front_legs, hind: w.hind_legs, tip: w.tail_tip, left: a.patches?.left, right: a.patches?.right, marks: a.marks, eyes: [color(a.eyes?.left, 2, 0.4), color(a.eyes?.right, 2, 0.4)], nose: color(a.nose, 2, 0.4), ears: a.ears, /* the two eyes only differ if they really do, not because one lay in the shade */ fur: a.fur, build: a.build, head: a.head, seed: 1 + Math.floor(Math.random() * 999) };
  { const [l, r] = out.eyes; if (l && r && far(l, r) < 45) out.eyes = [0, 1].map(() => l.map((v, i) => (v + r[i]) / 2)); }
  for (const k of ['coat', 'dark', 'light', 'patch', 'white', 'nose']) if (out[k]) out[k] = hex(out[k]); out.eyes = out.eyes.map((e) => e && hex(e)); const R = tidy(out);
  /* a cat that is white all over is drawn as a white coat, so that nothing of another color shows through */ if (R.pattern === 'solid' && R.body === 'all' && R.face === 'most') Object.assign(R, { coat: R.white, front: 'whole', hind: 'whole', chest: true, tip: true }); return R;
}
