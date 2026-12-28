import { read } from './read.js';

self.onmessage = async ({ data: { id, url, how } }) => { try { const o = await read(url, how); self.postMessage({ id, ...o }, [o.d.buffer]); } catch (e) { self.postMessage({ id, fail: String(e) }); } };
