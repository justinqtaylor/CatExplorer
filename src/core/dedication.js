const COLOURS = ['#ff5a4a', '#ffc65c', '#59d67a', '#ffe9b8', '#6db4ff'], NS = 'xmlns="http://www.w3.org/2000/svg" aria-hidden="true"';

/** A string of coloured lights hung across the top of the window. */
function lights(w) {
  const n = Math.max(2, Math.round(w / 290)), sw = w / n, sag = Math.min(40, sw * 0.17), m = Math.max(4, Math.round(sw / 46)); let wire = 'M0 10', bulbs = '', k = 0;
  for (let i = 0; i < n; i++) {
    wire += `Q${(i + 0.5) * sw} ${10 + sag * 2} ${(i + 1) * sw} 10`;
    for (let j = 0; j < m; j++, k++) { const t = (j + 0.5) / m, x = (i + t) * sw, y = 10 + 4 * sag * t * (1 - t), c = k % COLOURS.length; bulbs += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((t - 0.5) * 34).toFixed(1)})"><rect x="-2.6" y="-1" width="5.2" height="6" rx="1.4" fill="#16301f"/><path d="M0 19C-5 15-5.4 9-3 5H3C5.4 9 5 15 0 19Z" fill="${COLOURS[c]}" fill-opacity=".3"/><g class="lit" style="--on:${k * 45}ms;--tw:${(2.6 + ((k * 7) % 5) * 0.55).toFixed(2)}s"><circle cy="12" r="30" fill="url(#lamp${c})"/><path d="M0 19C-5 15-5.4 9-3 5H3C5.4 9 5 15 0 19Z" fill="${COLOURS[c]}"/><path d="M0 16C-2.4 13-2.4 10-1.4 7H1.4C2.4 10 2.4 13 0 16Z" fill="#fffbe8"/></g></g>`; }
  }
  return `<svg ${NS} class="lights" width="${w}" height="120"><defs>${COLOURS.map((c, i) => `<radialGradient id="lamp${i}"><stop stop-color="${c}" stop-opacity=".62"/><stop offset=".45" stop-color="${c}" stop-opacity=".16"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs><path d="${wire}" fill="none" stroke="#16301f" stroke-width="2.4"/>${bulbs}</svg>`;
}

const PAD = 70; // room around the letters for their glow
let at = 0.5; const WRITE = [1.7, 2.3, 1.7, 1.3], START = WRITE.map((t) => { const s = at; at += t + 0.45; return s; }), END = at;
const line = ({ size, box: [l, t, r, b], d }, i) => { const w = r - l + PAD * 2, h = b - t + PAD * 2; return `<svg ${NS} class="line" viewBox="${l - PAD} ${t - PAD} ${w} ${h}" style="font-size:${size}em;width:${w / 1000}em;height:${h / 1000}em;--at:${START[i]}s;--for:${WRITE[i]}s"><path d="${d}" fill="url(#gilt)"/></svg>`; };

/**
 * Shows a dedication over the whole window, one handwritten line at a time, then calls `next`.
 * The first click (or Enter or Space) finishes the writing, the second one moves on.
 * `touch`: this is a phone or a tablet. The game needs a keyboard, so say where to open it instead.
 */
export function dedicate(screen, gift, next, touch = false) {
  const born = performance.now(), still = matchMedia('(prefers-reduced-motion: reduce)').matches, timers = []; let all = false;
  const home = (location.host + location.pathname).replace(/^www\./, '').replace(/\/(index\.html)?$/, '');
  screen.className = touch ? 'gift night' : 'gift';
  screen.innerHTML = `<div class="string"></div><svg ${NS} width="0" height="0" style="position:absolute"><linearGradient id="gilt" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff3cf"/><stop offset=".55" stop-color="#ffdf9a"/><stop offset="1" stop-color="#eeb65a"/></linearGradient></svg><div class="page"><div class="words" role="img">${gift.lines.map(line).join('')}</div><div class="after">${touch ? '<p>Your present is a game, and it needs a computer with a keyboard and a mouse. Open this address there, with the sound on:</p><b></b><div><button id="send">Send me the link</button><button id="here" class="quiet">Play here with a keyboard</button></div>' : '<button id="open">Open your present</button>'}</div></div>`;
  const $ = (q) => screen.querySelector(q); $('.words').setAttribute('aria-label', gift.say); if (touch) $('.after b').textContent = home;
  const hang = () => { $('.string').innerHTML = lights(innerWidth); }; hang(); addEventListener('resize', hang);
  const finish = () => { all = true; timers.forEach(clearTimeout); screen.classList.add('bright', 'all'); if (!touch) $('#open').focus({ preventScroll: true }); };
  const leave = () => { removeEventListener('resize', hang); removeEventListener('keydown', key); screen.removeEventListener('click', click); next(); };
  const click = (e) => { if (e.target.id === 'send' || performance.now() - born < 400) return; if (!all) finish(); else if (!touch || e.target.id === 'here') leave(); };
  const key = (e) => { if (touch || e.repeat || (e.code !== 'Enter' && e.code !== 'Space')) return; e.preventDefault(); click(e); };
  screen.addEventListener('click', click); addEventListener('keydown', key);
  if (touch) { const s = $('#send'), link = { title: 'CatExplorer', url: location.href }; if (navigator.share) s.onclick = () => navigator.share(link).catch(() => {}); else s.remove(); }
  // The lights come on as "may your Christmas be bright" is written
  if (still) finish(); else timers.push(setTimeout(() => screen.classList.add('bright'), (START[1] + 0.5) * 1000), setTimeout(finish, END * 1000));
}
