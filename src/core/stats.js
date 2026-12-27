import { CATS } from './chooser.js';
import { Die } from './die.js';

// What she is good at, after the old rule books: six abilities, a few points to share out between them, and a twenty-sided die for everything that could go either way.
//
// A level that wants all of this says `this.stats = true`. Then the page with the abilities comes up when she first arrives, and she rises a level at 50 and at 100 points of fulfillment there.
// To let the die decide something, in any level:
//   game.stats.check({ ability: 'cha', need: 12, what: 'Look hungry at the grill' }, (r) => { ... })
//   r = { die, bonus, total, need, tier }, tier 0: it did not work, 1: it worked, 2: it worked very well, which is 5 or more above what was needed, or a 20. A 1 never works.
//   The answer comes about a second and a half later. She stays where she is until then, and a click makes it quicker.
//   game.stats.label('Look hungry', 'cha') is the text for the prompt: Look hungry (Charisma +2)
// Failing must never shut anything off: it costs a moment, or something else happens, and she can try again.
// The points are kept with the other counts in game.said, so "Give everything back" takes them as well.

export const ABILITIES = {
  str: { name: 'Strength', about: 'Pushing, pulling and holding on' },
  dex: { name: 'Dexterity', about: 'Paws, balance and not being heard' },
  con: { name: 'Constitution', about: 'Cold, noise and staying awake' },
  int: { name: 'Intelligence', about: 'Working out how a thing is done' },
  wis: { name: 'Wisdom', about: 'Noticing, and knowing when to wait' },
  cha: { name: 'Charisma', about: 'Getting people to do what she wants' },
};
/** What each cat brings with her: two more on this one */
const GIFT = { cali: 'dex', tabby: 'wis' };
const KEYS = Object.keys(ABILITIES), FIRST = 4, RISE = [50, 100], MOST = 3, STEP = 2;
const PAW = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="5" cy="11.2" rx="2.2" ry="3" transform="rotate(-24 5 11.2)"/><ellipse cx="9.4" cy="6.4" rx="2.3" ry="3.3" transform="rotate(-7 9.4 6.4)"/><ellipse cx="14.6" cy="6.4" rx="2.3" ry="3.3" transform="rotate(7 14.6 6.4)"/><ellipse cx="19" cy="11.2" rx="2.2" ry="3" transform="rotate(24 19 11.2)"/><path d="M12 11.4c3 0 5.900 3.500 5.900 6.200 0 2-1.500 2.900-3 2.900-1.200 0-1.900-.6-2.900-.6s-1.700.6-2.900.6c-1.500 0-3-.9-3-2.900 0-2.700 2.900-6.200 5.900-6.200z"/></svg>';
const WORDS = ['It did not work', 'It worked', 'It could not have gone better'], screen = document.getElementById('screen');
const plus = (n) => (n < 0 ? '\u2212' + -n : '+' + n), points = (n) => `${n} point${n === 1 ? '' : 's'}`;

export class Stats {
  constructor(game) { this.game = game; this.list = []; this.now = null; this.quiet = 0; this.told = false; if (import.meta.env.DEV) this.force = 0; }
  /** Does this level use them? */
  get on() { return !!this.game.level?.stats; }
  spent(k) { return Math.min(MOST, this.game.said.count('x_' + k)); }
  get level() { return FIRST + Math.min(RISE.length, this.game.said.count('x_up')); }
  get left() { return Math.max(0, this.level - KEYS.reduce((n, k) => n + this.spent(k), 0)); }
  score(k, who = this.game.who) { return 10 + STEP * (this.spent(k) + (GIFT[who] === k ? 1 : 0)); }
  bonus(k, who) { return this.score(k, who) - 10; }
  /** One point more on an ability, or one less. True if that was possible */
  give(k, n) { const now = this.spent(k); if (n > 0 ? !this.left || now >= MOST : !now) return false; this.game.said.set('x_' + k, now + n); return true; }
  forget() { for (const k of [...KEYS, 'up', 'seen']) this.game.said.set('x_' + k, 0); }
  label(text, k) { return `${text} (${ABILITIES[k].name} ${plus(this.bonus(k))})`; }

  /* The die */
  /** Something that could go either way. More than one at a time wait their turn */
  check(what, then) { this.list.push({ need: 12, ...what, then }); }
  /** Is she waiting for the die to come to rest? */
  get rolling() { return !!this.now && !this.now.told; }
  update(dt) {
    const G = this.game; if (G.state !== 'play') { if (G.state === 'sheet' && G.input.pressed.has('pause')) this.done?.(); return false; } let N = this.now;
    if (!N && this.list.length) N = this.#throw(this.list.shift()); else if (N) {
      N.t += dt; const skip = !N.told && N.t > 0.1 && (G.input.hit('act') || G.input.hit('jump')); if (skip) { this.die.skip(); N.t = Math.max(N.t, N.rest); N.quick = true; } const k = this.die.update(dt); if (k && !N.quick) G.audio.die(k); if (!N.out && N.t >= N.rest) this.#show(N);
      if (!N.told && N.t >= N.rest + (N.quick ? 0.05 : 0.5)) { N.told = true; N.end = N.t + (N.r.die === 20 ? 2.2 : 1.5); N.then?.(N.r); } if (N.told && (N.t > N.end || this.list.length)) { this.box.classList.remove('on'); G.hud.root.classList.remove('rolls'); this.now = null; }
    } if (this.on) this.#rise(dt); return this.rolling;
  }
  #throw(N) {
    const G = this.game, die = (import.meta.env.DEV && this.force) || 1 + Math.floor(Math.random() * 20), bonus = this.bonus(N.ability), total = die + bonus, A = ABILITIES[N.ability], calm = G.hud.calm; N.r = { die, bonus, total, need: N.need, ability: N.ability, tier: die === 1 ? 0 : die === 20 || total >= N.need + 5 ? 2 : total >= N.need ? 1 : 0 }; N.t = 0; N.rest = calm ? 0.35 : 1.05;
    if (!this.box) { const b = (this.box = document.createElement('div')); b.id = 'roll'; b.className = 'frame'; b.innerHTML = '<canvas aria-hidden="true"></canvas><div class="words" role="status"><h3></h3><p></p><div class="sum"></div><strong></strong></div>'; document.getElementById('found').before(b); this.die = new Die(b.querySelector('canvas')); }
    const b = this.box, $ = (q) => b.querySelector(q); b.classList.toggle('cut', document.getElementById('say').classList.contains('cut')); b.className = b.className.replace(/ ?(t\d|out)/g, ''); $('h3').textContent = A.name; $('p').textContent = N.what; $('.sum').innerHTML = `<span>Bonus ${plus(bonus)}, ${N.need} needed</span>`; $('strong').textContent = ''; G.hud.prompt(null); G.hud.root.classList.add('rolls'); b.classList.add('on'); this.die.roll(die, calm); return (this.now = N);
  }
  /** It lies still: the sum, and what it means */
  #show(N) { const r = N.r, b = this.box, $ = (q) => b.querySelector(q); N.out = true; $('.sum').innerHTML = `<b>${r.die}</b><i>${plus(r.bonus)}</i><i>=</i><b class="all">${r.total}</b><span>${r.need} needed</span>`; $('strong').textContent = r.die === 20 || r.die === 1 ? `A natural ${r.die}` : WORDS[r.tier]; b.classList.add('out', 't' + r.tier); this.game.audio.verdict(r.tier); if (r.die === 20) { this.game.award('twenty'); this.game.player.happy = 3; } }

  /** Half way and at the end of what this level has to give she rises a level. It is said when nothing else is going on, and only once */
  #rise(dt) {
    const G = this.game, S = G.said; if (this.level - FIRST < RISE.length && G.fulfillment >= Math.min(RISE[this.level - FIRST], G.goal)) { S.set('x_up', S.count('x_up') + 1); this.up = true; } if (this.told && !this.up) return;
    const busy = this.now || G.player.host || G.pending > 0 || G.hud.hintT > 0 || G.hud.root.matches('.talk') || document.getElementById('banner').classList.contains('on'); this.quiet = busy ? 0 : this.quiet + dt; if (this.quiet < 1.2) return; const n = this.left, up = this.up; this.up = false; this.told = true;
    if (up) { G.audio.gain(8); G.particles.sparkle(G.player.pos.clone().setY(G.player.pos.y + 0.35), 14); } const now = `You are a level ${this.level} cat explorer now`, how = `${points(n)} to assign: press X`; if (up && G.hud.notice) G.hud.notice({ icon: 'medal', small: now, big: how }); else if (n) G.hud.hint(up ? `${now}. You have ${how}` : `You have ${how}`, up ? 8 : 6);
  }

  /* The page with her abilities */
  /** For the menu, see `pages` of a level: a page of its own, on X, with the points that are still to be assigned beside its name */
  tab() { const S = this; let W = null; return { id: 'stats', name: 'Explorer', code: 'KeyX', get count() { return S.left; }, html: () => S.page(), wire: (el) => { W = S.wire(el); }, key: (e) => W?.key(e), closed: () => { W = null; S.told = true; } }; }
  /** As HTML, for a menu. After it has been put into the page, wire() makes it work. `end`: with the button that closes it */
  page(end = false) {
    const say = document.getElementById('say'), cut = say.classList.contains('cut'), trim = [...say.querySelectorAll('.edge, .corner')].map((e) => e.outerHTML).join('');
    return `<div class="sheet"><div class="frame${cut ? ' cut' : ''}">${trim}<div class="who"><div class="medal"></div><h2></h2><p class="rank"></p><div class="hand"><div class="paws"></div><p></p></div><p class="rule">When a thing could go either way, a twenty-sided die decides. The bonus is added to it.</p>${end ? '<button class="end"></button>' : ''}</div><div class="six">${KEYS.map((k) => `<div class="able" data-able="${k}" role="slider" tabindex="0" aria-label="${ABILITIES[k].name}. ${ABILITIES[k].about}" aria-valuemin="10"><span class="shield" aria-hidden="true"><b></b><i></i></span><span class="name"><b>${ABILITIES[k].name}</b><em></em><small>${ABILITIES[k].about}</small></span><button data-n="-1" tabindex="-1" aria-hidden="true">\u2212</button><span class="paws" aria-hidden="true">${PAW.repeat(MOST)}</span><button data-n="1" tabindex="-1" aria-hidden="true">+</button></div>`).join('')}</div></div></div>`;
  }
  /** Mouse and keyboard for the page. Up and down (or W and S) choose an ability, left and right (or A and D) take a point away and give one. Returns what a key does */
  wire(root, done) {
    const s = root.querySelector('.sheet'); if (!s) return null; const $ = (q) => s.querySelector(q), rows = [...s.querySelectorAll('.able')], G = this.game, end = $('.end'); let at = 0;
    const mark = () => {
      if (!s.isConnected) return; const who = G.who, n = this.left; if (s.who !== who) { s.who = who; $('.medal').innerHTML = G.hud.portrait(who, 2); $('h2').textContent = CATS[who].name; } $('.rank').textContent = `Level ${this.level} cat explorer`; $('.hand .paws').innerHTML = PAW.repeat(n); $('.hand').classList.toggle('none', !n); $('.hand p').textContent = n ? `${points(n)} to assign` : 'All points assigned';
      for (const r of rows) { const k = r.dataset.able, v = this.score(k), b = plus(this.bonus(k)), p = this.spent(k); r.querySelector('.shield b').textContent = v; r.querySelector('.shield i').textContent = b; r.querySelector('em').textContent = GIFT[who] === k ? `${CATS[who].name} brings 2` : ''; [...r.querySelectorAll('.paws svg')].forEach((e, i) => e.classList.toggle('on', i < p)); const [less, more] = r.querySelectorAll('button'); less.disabled = !p; more.disabled = !n || p >= MOST; r.setAttribute('aria-valuemax', v + 2 * Math.min(n, MOST - p)); r.setAttribute('aria-valuenow', v); r.setAttribute('aria-valuetext', `${v}, bonus ${b}. ${points(n)} left`); }
      const tab = document.querySelector('[data-tab=stats]'); if (tab) tab.innerHTML = 'Explorer' + (n ? `<small>${n}</small>` : '');
      if (end) end.textContent = !n ? 'Into the market' : n === this.level ? 'Decide later' : 'Assign the rest later'; };
    const point = (i, focus) => { at = (i + rows.length) % rows.length; rows.forEach((r, k) => r.classList.toggle('at', k === at)); if (focus) rows[at].focus({ preventScroll: true }); }, turn = (r, n) => { const k = r.dataset.able; if (!this.give(k, n)) return; const e = r.querySelector('.shield'); e.classList.remove('new'); void e.offsetWidth; e.classList.add('new'); G.audio.ctx && (G.audio.ctx.state === 'running') && G.audio.die(0.35); mark(); };
    rows.forEach((r, i) => { r.onpointerenter = () => point(i); r.onfocus = () => point(i); r.querySelectorAll('button').forEach((b) => { b.onclick = () => { point(i, true); turn(r, +b.dataset.n); }; }); }); if (end) end.onclick = done; root.addEventListener('click', mark); mark();
    const key = (e) => { const d = { ArrowUp: [-1, 0], KeyW: [-1, 0], ArrowDown: [1, 0], KeyS: [1, 0], ArrowLeft: [0, -1], KeyA: [0, -1], Minus: [0, -1], NumpadSubtract: [0, -1], ArrowRight: [0, 1], KeyD: [0, 1], Equal: [0, 1], NumpadAdd: [0, 1] }[e.code]; if (!d || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); if (d[0]) point(at + d[0], true); else turn(rows[at], d[1]); }; s.addEventListener('keydown', key); return { key, point };
  }
  /** She has just arrived in a level with stats for the first time */
  get due() { return this.on && !this.game.said.count('x_seen'); }
  /** The page by itself, over the game. The points count from the first click on, so it can be closed at any time */
  open(then) {
    const G = this.game; G.state = 'sheet'; G.input.enabled = false; G.input.unlock(); G.hud.prompt(null); G.hud.journal(false); G.said.set('x_seen', 1); screen.className = 'dim book'; screen.innerHTML = this.page(true);
    const keys = (e) => { if (e.code === 'Escape' || (e.code === 'Enter' && !e.repeat)) { e.preventDefault(); this.done(); } else if (!e.target.closest?.('.sheet')) W.key(e); }; this.done = () => { this.done = null; removeEventListener('keydown', keys); this.told = false; this.quiet = 0; then ? then() : G.resume(); }; const W = this.wire(screen, () => this.done?.()); addEventListener('keydown', keys); W.point(0, true);
  }
}
