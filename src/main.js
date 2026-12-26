import { Game } from './core/game.js';
import { dedicate } from './core/dedication.js';
import { LEVELS } from './levels/index.js';

const screen = document.getElementById('screen');
try {
  // A phone or tablet cannot play, so do not load a whole level there: show the dedication and say where to go
  const touch = matchMedia('(pointer: coarse)').matches; if (touch) await new Promise((ok, no) => { LEVELS[0].dedication().then((d) => dedicate(screen, d, ok, true), no); });
  const game = new Game(document.getElementById('view'));
  if (import.meta.env.DEV) window.game = game;
  await game.load(game.first()); if (touch) game.dedication = null;
  game.title(); game.start(); window.ready = true;
} catch (e) {
  console.error(e);
  if (/WebGL/i.test(e.message) || !window.again()) {
    screen.className = 'dim';
    screen.innerHTML = '<div class="card"><h2>The cat refused to get up</h2><p>The game could not start. It needs a browser with WebGL 2 and hardware acceleration turned on.</p><p><code></code></p></div>';
    screen.querySelector('code').textContent = e.message;
  }
}
