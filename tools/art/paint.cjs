// Runs hideaway.js in a page and saves what it paints: node tools/art/paint.cjs <folder> [mural batik patch]   (needs puppeteer-core and a Chrome, see tools/light/browser.cjs)
const fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
(async () => {
  const [out, ...names] = process.argv.slice(2), b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--mute-audio'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('FAULT', e.message)); await p.setContent('<body></body>');
  await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'hideaway.js'), 'utf8').replace(/^export /gm, '') });
  for (const n of names.length ? names : ['mural', 'batik', 'patch']) { const t = Date.now(), u = await p.evaluate(`${n}().toDataURL('image/webp', ${n === 'mural' ? 0.86 : 0.88})`); const f = path.join(out, `hide_${n}.webp`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(n, Math.round(fs.statSync(f).size / 1024), 'KB', Date.now() - t, 'ms'); }
  await b.close();
})().catch((e) => { console.log(e.stack); process.exit(1); });
