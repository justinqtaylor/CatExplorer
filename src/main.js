import { Game } from './core/game.js';
import { LEVELS, DRAFTS } from './levels/index.js';

const screen = document.getElementById('screen');
try {
  const game = new Game(document.getElementById('view'));
  if (import.meta.env.DEV) window.game = game;
  const draft = DRAFTS[new URLSearchParams(location.search).get('level')];
  await game.load(draft ? draft.number - 1 : 0, draft || LEVELS[0]);
  game.title(); game.start(); window.ready = true;
} catch (e) {
  console.error(e); screen.className = 'dim';
  screen.innerHTML = '<div class="card"><h2>The cat refused to get up</h2><p>The game could not start. It needs a browser with WebGL 2 and hardware acceleration turned on.</p><p><code></code></p></div>'; screen.querySelector('code').textContent = e.message;
}
