import { Game } from './core/game.js';
import { dedicate } from './core/dedication.js';
import { LEVELS } from './levels/index.js';

const screen = document.getElementById('screen'); let game;
// When a new version goes online while somebody plays, a part that is only loaded now does not fit the page any more. Then save and open the same level again, at most once a minute.
// Not when only the connection is gone, because then nothing at all would open.
addEventListener('vite:preloadError', async () => {
  if (!window.ready || game.leaving) return;
  try { if (Date.now() - (sessionStorage.getItem('catexplorer_renew') || 0) < 60000 || !(await fetch(location.href, { cache: 'no-store' })).ok || game.leaving) return; sessionStorage.setItem('catexplorer_renew', Date.now()); sessionStorage.setItem('catexplorer.through', '1'); sessionStorage.setItem('catexplorer.new', '1'); } catch { return; }
  game.go(game.level.id);
});
try {
  // A phone or tablet cannot play, so do not load a whole level there: show the dedication and say where to go
  const touch = matchMedia('(pointer: coarse)').matches; if (touch) await new Promise((ok, no) => { LEVELS[0].dedication().then((d) => dedicate(screen, d, ok, true), no); });
  game = new Game(document.getElementById('view'));
  // A cat of one's own is not ready for everybody yet, so the website build leaves it out
  if (import.meta.env.DEV) { window.game = game; const { Studio } = await import('./studio/index.js'); game.studio = new Studio(game); }
  await game.load(game.first()); if (touch) game.dedication = null;
  game.title(); game.start(); window.ready = true;
  // She did not ask for the page to open again, so say why it did
  let renewed; try { renewed = sessionStorage.getItem('catexplorer.new'); sessionStorage.removeItem('catexplorer.new'); } catch { /* then nothing is said */ }
  if (renewed) { const wait = setInterval(() => { if (game.state !== 'play') return; clearInterval(wait); game.hud.hint('The game has just been updated. Everything is kept.', 6); }, 2000); }
} catch (e) {
  console.error(e);
  if (/WebGL/i.test(e.message) || !window.again()) {
    screen.className = 'dim';
    // If it is only this level that does not start, there has to be a way to another one, or the page would open the same one again and again
    const card = /WebGL/i.test(e.message), stuck = !card && game?.levelIndex > 0;
    screen.innerHTML = stuck ? '<div class="card"><h2>This place could not be opened</h2><p>Everything your cat has done there is kept.</p><button id="retry">Try again</button> <button class="quiet" id="home">Go to the Irish Farm</button><p><code></code></p></div>' : '<div class="card"><h2>The cat refused to get up</h2><p>' + (card ? 'The game could not start. It needs a browser with WebGL 2 and hardware acceleration turned on.' : 'Something went wrong while the game was starting. Your finds and points are kept.</p><button id="retry">Try again</button><p>') + '</p><p><code></code></p></div>';
    screen.querySelector('code').textContent = e.message; if (!card) screen.querySelector('#retry').onclick = () => location.reload(); if (stuck) screen.querySelector('#home').onclick = () => game.go(LEVELS[0].id);
  }
}
