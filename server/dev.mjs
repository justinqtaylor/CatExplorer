// The cat reader on this computer: a small addition to the test server (vite.config.js), which answers POST /api/cat. The website build does not contain it.
// CAT_EXAMPLE=C:/path/answer.json gives back a stored answer instead of asking Claude, which costs nothing.
import { readFile } from 'node:fs/promises';
import { CatError, LIMITS, checked, readCat } from './readCat.mjs';

const most = LIMITS.pictures * LIMITS.bytes * 1.4;
const read = (req) => new Promise((ok, no) => { let n = 0; const parts = []; req.on('data', (d) => { n += d.length; if (n > most) { no(new CatError('bad-picture', 413)); req.destroy(); } else parts.push(d); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch { no(new CatError('bad-picture', 400)); } }); req.on('error', no); });

export const catReader = () => ({
  name: 'cat-reader', apply: 'serve',
  configureServer(server) {
    let busy = false;
    server.middlewares.use('/api/cat', async (req, res) => {
      const send = (status, body) => { if (res.headersSent || res.destroyed) return; res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); }, home = req.headers.origin && new URL(req.headers.origin).host === req.headers.host;
      // Only this page may ask, one picture at a time: every question costs money
      if (req.method !== 'POST' || !home || !/^application\/json/.test(req.headers['content-type'] || '')) return send(405, { why: 'failed' }); if (busy) return send(429, { why: 'busy' }); busy = true; const stop = new AbortController(); res.on('close', () => stop.abort());
      try { const pictures = checked(await read(req)), example = process.env.CAT_EXAMPLE, out = example ? { answer: JSON.parse(await readFile(example, 'utf8')) } : await readCat(pictures, { signal: stop.signal }); if (out.usage) console.log('[cat]', JSON.stringify(out.usage)); send(200, { answer: out.answer }); }
      catch (e) { if (!stop.signal.aborted) console.warn('[cat]', e.why || '', String(e.cause?.message || e.message).slice(0, 300)); send(e.status || 500, { why: e.why || 'failed' }); } finally { busy = false; }
    });
  },
});
