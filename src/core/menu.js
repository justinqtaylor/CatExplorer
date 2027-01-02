import { ALL, LEVELS } from '../levels/index.js';
import { AWARD_COUNT } from './awards.js';
import { CATS } from './chooser.js';
import { credits } from './credits.js';
import { help } from './help.js';
import { controls } from './hud.js';
import { Progress } from './progress.js';

// The pause screen: one card with a row of tabs, so that no page of it gets long. Esc opens it at the first one. A level can have pages of its own, each with a key that opens it
// and closes it again. On Salt Cay Q is for the quests and B is for the map.
//
//   level.pages = [{ id, name, code, count, html(), wire(el, menu), key(e), closed() }]
//
// `id`: also the action in input.js that opens it. `code`: the key. `count`: a small number beside the name, if there is one. `html` and `wire`: what is on it, and what makes that work.
// `key`: gets the keys that the menu has no use for. `closed`: called when another page is opened, or the game goes on.

/** Typed under the list of levels, this opens all of them. */
const CODE = 'CAP';
/** Fills in the list of levels. The ones that have not been reached yet keep their names to themselves. */
export function levelList(G, root, pick) {
  root.querySelector('.levels').innerHTML = LEVELS.map((l, i) => { const here = l.id === G.level.id, open = here || G.reached.has(l.id), n = Math.floor(here ? G.fulfillment : new Progress(l.id).points), ahead = !open && i > 0 && new Progress(LEVELS[i - 1].id).notes.has('portal'); /* she has been there before this level existed, and the way is open */ return `<button data-level="${l.id}" class="${here ? 'on' : ''}" ${open ? '' : 'disabled'} ${here ? 'aria-current="true"' : ''}><img src="${l.picture}" alt="">${open ? '' : '<svg aria-hidden="true"><use href="#i-lock"/></svg>'}<span><small>Level ${i + 1}${open && n ? `, ${n} points` : ''}</small><b>${open ? l.name : ahead ? `Through the portal in Level ${i}` : 'Not reached yet'}</b></span></button>`; }).join('');
  for (const b of root.querySelectorAll('[data-level]')) b.onclick = () => pick(b.dataset.level, b); codeField(G, root, pick);
}
/** Under the list, as long as anything in it is locked: a link that turns into a field for the code. */
function codeField(G, root, pick) {
  root.querySelector('.code')?.remove(); if (LEVELS.every((l) => l.id === G.level.id || G.reached.has(l.id))) return;
  const f = document.createElement('form'); f.className = 'code'; f.innerHTML = '<button type="button" class="link">Unlock all levels with a code</button>'; root.querySelector('.levels').after(f);
  f.firstChild.onclick = () => {
    f.innerHTML = '<label for="code">Code</label><input id="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false"><button>Unlock</button><span role="status"></span>'; const i = f.querySelector('input'); i.focus({ preventScroll: true }); i.oninput = () => { f.lastChild.textContent = ''; };
    f.onsubmit = (e) => { e.preventDefault(); if (i.value.trim().toUpperCase() !== CODE) { f.lastChild.textContent = 'That is not the code'; i.select(); return; } for (const l of LEVELS) G.reached.add(l.id); G.audio.ctx && G.audio.gain(5); levelList(G, root, pick); };
  };
}

/** How fast the view turns with the mouse. It is on the first page and among the settings, and counts at once. */
const often = (v) => (+v).toFixed(2) + '×', speed = (s) => `<label for="sen">Mouse sensitivity <output for="sen">${often(s.sens)}</output></label><input id="sen" type="range" min=".1" max="3" step=".05" value="${s.sens}">`;
function speeds(el, G) { const i = el.querySelector('#sen'), o = el.querySelector('output'), put = (v) => { G.settings.sens = +v; o.textContent = often(v); G.save(); }; i.oninput = () => put(i.value); i.ondblclick = () => { i.value = 1; put(1); }; }

/** The pages that every level has. */
const start = {
  id: 'game', name: 'Game',
  html: (G) => '<h3>Levels</h3><div class="levels"></div><h3>This level</h3><button id="shot" class="quiet">Take a picture</button> <button id="again" class="quiet">Start it again</button>' + `<h3>Mouse</h3><div class="set mouse">${speed(G.settings)}</div>`,
  wire(el, M) { const G = M.game; speeds(el, G); levelList(G, el, (id) => (id === G.level.id ? G.resume() : G.go(id))); el.querySelector('#shot').onclick = () => { G.resume(); G.snap.open(); }; el.querySelector('#again').onclick = (e) => { const b = e.target; if (!b.sure && G.fulfillment) { b.sure = true; b.textContent = 'Start again at 0 points?'; return; } G.go(G.level.id, true); }; },
};
const cat = {
  id: 'cat', name: 'Your cat',
  html: (G) => `<div class="cols"><section><h3>Your cat</h3><div class="cats">${Object.entries(CATS).map(([k, c]) => `<button data-cat="${k}">${G.hud.portrait(k)}<span><b>${c.name}</b><small>${c.gift}</small></span></button>`).join('')}</div>${G.studio ? `<button id="own" class="quiet">${G.studio.has ? 'Change your own cat' : 'Add your own cat'}</button>` : ''}${G.outfit.rows()}</section><section>${G.buddies.rows()}</section></div>`,
  wire(el, M) { const G = M.game, all = [...el.querySelectorAll('[data-cat]')], mark = () => all.forEach((b) => { const me = b.dataset.cat === G.who; b.classList.toggle('on', me); b.setAttribute('aria-pressed', me); }); mark(); for (const b of all) b.onclick = () => { if (G.swap(b.dataset.cat)) { mark(); G.swapped = true; } }; G.outfit.wire(el); G.buddies.wire(el); const own = el.querySelector('#own'); if (own) own.onclick = () => { M.page = null; G.studio.open((made) => { if (made && G.swap('own')) G.swapped = true; M.open('cat'); }); }; },
};
const finds = {
  id: 'finds', name: 'Finds',
  html: (G) => `${G.pockets.list.length ? `<h3>What you have found</h3><ul class="kept">${G.hud.kept(G.pockets.list)}</ul>` : ''}<h3>Achievements, ${G.awards.list.length} of ${AWARD_COUNT}</h3><ul class="kept">${G.hud.medals(G.awards)}</ul><p class="small">Finds, achievements and points are kept for next time. <button id="empty" class="link">Give everything back</button></p>`,
  wire(el, { game: G }) { el.querySelector('#empty').onclick = (e) => { const b = e.target; if (!b.sure) { b.sure = true; b.textContent = 'Really? Every find, achievement and point in every level goes. Click again to do it'; return; } G.forget(); }; },
};
const settings = {
  id: 'settings', name: 'Settings',
  html(G) {
    const s = G.settings, photo = ALL[G.levelIndex].photo, now = G.photo ? 'photo' : s.quality;
    return `<div class="cols"><section><h3>Settings</h3><div class="set"><label for="q">Graphics</label><select id="q">${[...(photo ? ['photo'] : []), 'high', 'medium', 'low'].map((k) => `<option value="${k}" ${k === now ? 'selected' : ''}>${k === 'photo' ? 'Photo, for fast computers' : k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select><p id="qload" class="small" hidden>The level loads again for this. Your points are kept. <button class="link">Load it now</button></p><label for="vol">Volume</label><input id="vol" type="range" min="0" max="1" step=".05" value="${s.volume}"><label for="mus">Music</label><input id="mus" type="checkbox" ${s.music ? 'checked' : ''}><label for="son">Music volume</label><input id="son" type="range" min="0" max="1" step=".05" value="${s.songs}" ${s.music ? '' : 'disabled'}>${speed(s)}<label for="inv">Invert vertical look</label><input id="inv" type="checkbox" ${s.invert ? 'checked' : ''}>${G.level.chart ? `<label for="map">Map in the corner</label><input id="map" type="checkbox" ${s.map !== false ? 'checked' : ''}>` : ''}</div></section><section><h3>Controls</h3><dl class="controls">${controls(G.level).map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl></section></div>`;
  },
  wire(el, { game: G }) {
    const s = G.settings, $ = (i) => el.querySelector('#' + i), on = (i, e, f) => $(i)?.addEventListener(e, (q) => { f(q.target); G.save(); });
    on('q', 'change', ({ value: k }) => { const photo = k === 'photo', load = photo !== !!G.photo; s.auto = false; s.photo = photo; s.quality = photo ? 'high' : k; $('qload').hidden = !load; if (!load) { G.photoRatio = 0; G.applyQuality(); } }); $('qload').querySelector('button').onclick = () => G.go(G.level.id);
    on('vol', 'input', (e) => { s.volume = +e.value; G.audio.setVolume(s.volume); }); speeds(el, G); on('mus', 'change', (e) => { s.music = e.checked; G.audio.setMusic(s.music); $('son').disabled = !s.music; }); on('son', 'input', (e) => { s.songs = +e.value; G.audio.setSongs(s.songs); }); on('inv', 'change', (e) => { s.invert = e.checked; }); on('map', 'change', (e) => { s.map = e.checked; });
  },
};

export class Menu {
  constructor(game, screen) { this.game = game; this.screen = screen; this.page = null; }
  get pages() { return [start, ...(this.game.level.pages || []), cat, finds, settings, help, credits]; }
  /** Opens it at one of its pages. `keyed`: with the key of that page and not with Esc, so that Esc can close it again: only then does the browser give the mouse back without a click. */
  open(id = 'game', keyed = false) {
    const s = this.screen; this.keyed = keyed; s.className = 'dim';
    s.innerHTML = `<div class="card menu"><header><h2>Paused</h2><div class="tabs" role="tablist">${this.pages.map((p) => `<button role="tab" data-tab="${p.id}">${p.name}${p.count ? `<small>${p.count}</small>` : ''}</button>`).join('')}</div><button id="res">Keep playing</button></header><div class="page" role="tabpanel"></div></div>`;
    s.querySelector('#res').onclick = () => this.game.resume(); for (const b of s.querySelectorAll('[data-tab]')) b.onclick = () => this.show(b.dataset.tab); this.show(id); s.querySelector('#res').focus({ preventScroll: true });
  }
  /** Turns to another page. `about` is handed on to it. */
  show(id, about) {
    const p = this.pages.find((k) => k.id === id) || start, el = this.screen.querySelector('.page'); this.page?.closed?.(); this.page = p; for (const b of this.screen.querySelectorAll('[data-tab]')) { const me = b.dataset.tab === p.id; b.setAttribute('aria-selected', me); b.tabIndex = me ? 0 : -1; }
    el.className = 'page ' + p.id; el.innerHTML = p.html(this.game, about); el.scrollTop = 0; p.wire?.(el, this, about);
  }
  /** One page to the right, or to the left. */
  turn(n) { const l = this.pages, i = l.findIndex((p) => p.id === this.page.id); this.show(l[(i + n + l.length) % l.length].id); }
  close() { this.page?.closed?.(); this.page = null; this.screen.innerHTML = ''; this.screen.className = ''; }
  key(e) {
    if (!this.page || e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input[maxlength]')) return; const p = this.pages.find((k) => k.code === e.code), tab = e.target.closest?.('[role=tab]'), side = { ArrowRight: 1, ArrowLeft: -1 }[e.code];
    if (p) { e.preventDefault(); if (e.repeat) return; if (p.id === this.page.id) this.game.resume(); else this.show(p.id); }
    else if (e.code === 'Escape') { if (this.keyed && !e.repeat) this.game.resume(); }
    else if (tab && side) { e.preventDefault(); this.turn(side); this.screen.querySelector('[aria-selected=true]').focus(); }
    else if (!e.target.matches?.('input, select')) this.page.key?.(e);
  }
  /** The same with a gamepad: `a` is what the button does in the game. */
  pad(a) { const p = this.pages.find((k) => k.id === a); if (a === 'pause' || p?.id === this.page?.id) this.game.resume(); else if (p) this.show(p.id); else if (a === 'sprint') this.turn(1); else if (a === 'sense') this.turn(-1); }
}
