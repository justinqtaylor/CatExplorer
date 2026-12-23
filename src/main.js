import { Game } from './core/game.js';

const screen = document.getElementById('screen');
try {
  const game = new Game(document.getElementById('view'));
  if (import.meta.env.DEV) window.game = game;
  await game.load(0);
  game.title(); game.start(); window.ready = true;
} catch (e) {
  console.error(e); screen.className = 'dim';
  screen.innerHTML = '<div class="card"><h2>The cat refused to get up</h2><p>The game could not start. It needs a browser with WebGL 2 and hardware acceleration turned on.</p><p><code></code></p></div>'; screen.querySelector('code').textContent = e.message;
}
