import { W, heights, survey } from './ball.js';
import { cover, survey2 } from './cover.js';

// Works out the heights and what grows where beside the page, see survey.js. Each worker does some of the six sides. What grows where also depends on the hills of the other sides, so they pass their heights on to each other.

const L = W * W, mine = []; let missing = 6;
const got = (s, h) => { heights.set(h, s * L); if (--missing) return; for (const k of mine) { survey2(k); const c = cover.slice(k * L * 4, (k + 1) * L * 4); self.postMessage({ s: k, c }, [c.buffer]); } self.close(); };
self.onmessage = ({ data: { sides, ports } }) => { mine.push(...sides); for (const p of ports) p.onmessage = (e) => got(e.data.s, e.data.h); for (const s of sides) { const h = survey(s).slice(); for (const p of ports) p.postMessage({ s, h }); self.postMessage({ s, h }); got(s, h); } };
self.postMessage('up');
