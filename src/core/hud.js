import * as THREE from 'three';
import { KEEPSAKES, aboutIt } from './pockets.js';
import { AWARDS, AWARD_COUNT } from './awards.js';
import { Todo } from './todo.js';
import { clamp, damp } from './util.js';
import { FACES } from '../entities/cats.js';
const $ = (id) => document.getElementById(id), v = new THREE.Vector3(), RISE = 64; // how far a reward rises, as in style.css
/** The middle of a reward and half its size, where it is just now. */
const place = (o) => ({ x: o.offsetLeft, y: o.offsetTop, w: o.offsetWidth / 2, h: o.offsetHeight / 2 });

/** The key of a page that a level adds to the menu, see menu.js. */
const pages = (level) => (level.pages || []).filter((p) => p.code).map((p) => [p.code.replace('Key', ''), p.name]);
const spell = (level, P = level.game?.pockets) => [...(P?.has('thread') ? [['T', 'Cast the thread']] : []), ...(P?.has('orb') ? [['G', 'Light the orb']] : [])];
/** Some keys do something else in some places: `level.does`, as { sprint: 'Faster' } and so on */
export const controls = (level, d = level.does || {}) => [['W A S D', d.move || 'Move'], ['Mouse', d.mouse || 'Look around (scroll to zoom)'], ['P', 'Take a picture'], ['Shift', d.sprint || 'Sprint'], ['Space', d.jump || 'Jump'], ['Click or E', d.act || 'Paw, pounce, play'], ['C or right click', d.stalk || 'Stalk quietly'], ['F', 'Sense nearby fun'], ['M', 'Meow'], ...spell(level), ...pages(level), ['Tab', 'List of things to play with'], ['Esc', 'Pause, or change cats']];

/** The face on the meter gets happier in four steps. */
const MOUTH = ['M27 47q5-3 10 0', 'M26 45q3 2 6-1q3 3 6 1', 'M25 44q3.5 4 7 0q3.5 4 7 0', 'M24 43q4 6 8 1q4 5 8-1'];
const eyes = (m, [right, left, line] = ['#cfe36a', '#cfe36a', '#3a2010']) => (m < 2 ? [21, 43].map((x) => `<ellipse cx="${x}" cy="31" rx="4.6" ry="${m ? 5.4 : 3.4}" fill="${x < 32 ? right : left}"/><ellipse cx="${x}" cy="31" rx="1.7" ry="${m ? 4.6 : 3}" fill="#1c1c12"/>`).join('') : [21, 43].map((x) => `<path d="M${x - 5} 32q5-${m === 3 ? 7 : 5} 10 0" fill="none" stroke="${line}" stroke-width="2.4" stroke-linecap="round"/>`).join(''));
/** A row of cows going up to the high pasture between firs and hearts, as if snipped out of red paper. */
function papercut() {
  const fir = (x, k = 1) => `<path transform="translate(${x} 19) scale(${k})" d="M-1 0v-3h-6l4-4.4h-2.4l3.6-4h-2L0-18l3.8 6.6h-2l3.6 4H3L7-3H1v3z"/>`, heart = (x, y = 11, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 6C-9-1-6-6.5-2.8-6.5-1.2-6.5 0-5 0-3.8 0-5 1.2-6.5 2.8-6.5 6-6.5 9-1 0 6z"/>`,
    cow = (x, f) => `<g transform="translate(${x} 19) scale(${f} 1)"><path d="M-10-12.2C-6-13 3-13 6-12.4L8.4-15.6 7.4-18.4 9.6-16.4 12-16.6 13.6-18.6 13-15.8 15.4-12.6 14.2-11 11-11.4 9.4-8.6 8-6.6V0H6V-5.4H5V0H3.4V-5.6L-4.4-6V0H-6.2V-5.6L-7.4-4.4V0H-9.2V-6.4L-10.4-10.4C-12-9-11.6-6-12.4-3.4L-13.2-3.6C-12.6-7-13-10.6-10-12.2Z"/><circle cx="9.4" cy="-8" r="1.7" fill="#e2b04a"/></g>`;
  let s = heart(300, 11.5, 1.15); for (const f of [-1, 1]) { const at = (d) => 300 + f * d; s += fir(at(22), 0.8) + fir(at(33)) + cow(at(62), -f) + fir(at(88), 0.7) + cow(at(116), -f) + fir(at(142)) + fir(at(153), 0.75) + heart(at(172), 12.5, 0.85) + fir(at(191), 0.75) + fir(at(202)) + cow(at(231), -f) + heart(at(255), 12.5, 0.8); }
  return `<svg viewBox="0 0 600 20" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="#a3222a">${s}<path d="M0 19h600v1H0z"/></g></svg>`;
}
const edelweiss = () => '<svg viewBox="-34 -34 68 68" aria-hidden="true"><g fill="#fffdf4" stroke="#a3222a" stroke-width="2" stroke-linejoin="round">' + [[0, 28, 9], [22.5, 21, 9]].map(([o, l, n]) => Array.from({ length: n }, (_, i) => `<path transform="rotate(${o + (i * 360) / n})" d="M0-5C7-10 5-${l - 6} 0-${l}C-5-${l - 6}-7-10 0-5Z"/>`).join('')).join('') + '</g><g fill="#e2b04a" stroke="#8a5a14" stroke-width="1">' + Array.from({ length: 6 }, (_, i) => `<circle cx="${(Math.cos((i * Math.PI) / 3) * 5).toFixed(1)}" cy="${(Math.sin((i * Math.PI) / 3) * 5).toFixed(1)}" r="2.8"/>`).join('') + '<circle r="2.9"/></g></svg>';

export class Hud {
  constructor(game) { this.game = game; this.root = $('hud'); this.hintT = 0; this.hintAge = 0; this.hints = []; this.senseT = 0; this.pool = []; this.medal = { list: [], t: 0 }; this.faces = {}; this.shown = 0; this.redrawT = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.set(0); this.frame('knot'); }
  /** The keys, for the first few seconds. */
  keys(level, d = level.does || {}) { $('keys').innerHTML = [['W A S D', d.move || 'Move'], ['Shift', d.sprint || 'Sprint'], ['Space', d.jump || 'Jump'], ['Click', d.act || 'Pounce and play'], ['C', d.stalk || 'Stalk'], ['F', 'Sense nearby fun'], ...spell(level), ...pages(level), ['Tab', 'What is there to do?']].map(([k, t]) => `<div><kbd>${k}</kbd>${t}</div>`).join(''); this.task(null); }
  show(on) { this.root.classList.toggle('hidden', !on); if (!on) $('journal').classList.add('hidden'); }
  /** Dresses the speech box to suit the level: Celtic knotwork, or a Swiss papercut. */
  frame(style) {
    if (style === this.dressed) return; this.dressed = style; const cut = style === 'papercut', put = (q, svg) => document.querySelectorAll('.frame ' + q).forEach((e) => { e.innerHTML = svg; }); document.querySelectorAll('.frame').forEach((e) => e.classList.toggle('cut', cut)); if (cut) { put('.edge', papercut()); put('.corner', edelweiss()); return; }
    const braid = (w, h, n) => { const a = (h / 2) * 0.62, step = w / (n * 24), wave = (o, x) => h / 2 + Math.sin((x / w) * n * Math.PI + o) * a, line = (o, x0, x1) => { let d = ''; for (let x = x0; x <= x1 + 0.01; x += step) d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + wave(o, x).toFixed(2); return d; }; let s = ''; const pair = (d) => `<path d="${d}" stroke="#4a2c12" stroke-width="5.4"/><path d="${d}" stroke="#e2b45a" stroke-width="3"/><path d="${d}" stroke="#fff0c0" stroke-width=".8"/>`; s += pair(line(0, 0, w)) + pair(line(Math.PI, 0, w));
      // Redraw one strand at every second crossing so the braid goes over and under
      for (let i = 0; i <= n; i += 2) { const c = (i * w) / n, r = w / n / 2.6; s += pair(line(0, Math.max(0, c - r), Math.min(w, c + r))); } return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke-linejoin="round">${s}</g></svg>`; };
    const knot = '<svg class="knot" viewBox="-34 -34 68 68" aria-hidden="true"><g fill="none" stroke-linejoin="round">' + [['#4a2c12', 7.5], ['#e2b45a', 4.6], ['#fff0c0', 1.1]].map(([c, w]) => `<g stroke="${c}" stroke-width="${w}">${[0, 120, 240].map((r) => `<path transform="rotate(${r})" d="M0-26C15-13 17 1 0 11C-17 1-15-13 0-26Z"/>`).join('')}<circle r="14"/></g>`).join('') + '</g></svg>';
    put('.edge', braid(600, 14, 40)); put('.corner', knot);
  }
  hideKeys() { $('keys').classList.add('off'); }
  /** `points` so far, out of the `goal` that opens the portal. */
  set(points, goal = 100) {
    const n = points / goal, m = $('meter'); this.full = n; this.tally = `${Math.floor(points)} / ${goal}`; this.mood = n >= 1 ? 3 : n >= 0.6 ? 2 : n >= 0.25 ? 1 : 0; m.setAttribute('aria-valuenow', Math.floor(points)); m.setAttribute('aria-valuemax', goal); m.setAttribute('aria-valuetext', this.tally); this.draw();
  }
  /** Draws the meter. It has a canvas of its own because a browser that is short of graphics memory leaves ordinary bits of the page out without a word, and the meter was the first to go. */
  draw() {
    const c = $('bar'), x = (this.cx ||= c.getContext('2d')), d = (devicePixelRatio || 1) * (c.currentCSSZoom || 1), W = Math.round(Math.min(440, innerWidth * 0.82)), H = 69, L = this.lose; this.tall = innerHeight / (c.currentCSSZoom || 1); if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); c.style.width = W + 'px'; c.style.height = H + 'px'; }
    const pill = (a, b, w, h, r, fill) => { x.fillStyle = fill; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); }, text = (t, a, align, fill) => { x.fillStyle = fill; x.textAlign = align; x.fillText(t, a, 32); }; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); pill(0, 0, W, H, H / 2, L ? 'rgba(28, 66, 110, .85)' : 'rgba(22, 32, 20, .62)');
    this.mug = this.#picture(this.cat, this.mood) || this.mug; if (this.mug) x.drawImage(this.mug, 12, 9, 54, 50.6); x.font = '600 18px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif'; x.shadowColor = 'rgba(0, 0, 0, .55)'; x.shadowOffsetY = d; x.shadowBlur = 3 * d;
    text(L ? 'The storm is taking it!' : 'Fulfillment', 78, 'left', '#fff6e3'); x.globalAlpha = L && !this.calm ? 0.75 + 0.25 * Math.cos(performance.now() / 127) : 1; text(this.tally, W - 20, 'right', L ? '#bfe4ff' : '#fff6e3'); x.globalAlpha = 1; x.shadowColor = 'transparent';
    const w = W - 98, k = Math.min(1, this.shown) * w; pill(78, 42, w, 11, 5.5, 'rgba(0, 0, 0, .42)'); if (k < 0.5) return; const g = x.createLinearGradient(78, 0, 78 + k, 0); g.addColorStop(0, L ? '#5fa8e0' : '#f2b54a'); g.addColorStop(1, L ? '#d8efff' : '#7bc86a'); x.save(); x.beginPath(); x.roundRect(78, 42, w, 11, 5.5); x.clip(); pill(78, 42, k, 11, 5.5, g); x.restore();
  }
  /** One of a cat's four faces, ready to draw, or nothing while it is still being made. */
  #picture(k, m) { if (!FACES[k]) return null; let i = this.faces[k + m]; if (!i) { i = this.faces[k + m] = new Image(); i.onload = () => this.draw(); i.src = 'data:image/svg+xml,' + encodeURIComponent(this.portrait(k, m).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="60"')); } return i.complete && i.naturalWidth ? i : null; }
  /** The portrait beside the meter is whoever is playing. */
  face(k) { this.cat = k; for (let m = 0; m < 4; m++) this.#picture(k, m); this.set(this.game.fulfillment, this.game.goal || 100); }
  /** A cat's face as a picture of its own, for a menu: wide awake and content, unless told otherwise. */
  portrait(k, m = 1) { return FACES[k] ? `<svg viewBox="0 0 64 60" aria-hidden="true">${FACES[k].replace(/id="eyes"([^>]*)>/, (_, a) => `${a}>${eyes(m, a.match(/data-look="([^"]+)"/)?.[1].split(','))}`).replace('id="mouth"', `d="${MOUTH[m]}"`)}</svg>` : ''; }
  /** The meter while points are being lost: cold, and it says why. */
  losing(on) { if (on === this.lose) return; this.lose = on; $('meter').classList.toggle('losing', !!on); this.draw(); }
  pulse() { const m = $('meter'); m.classList.remove('pulse'); void m.offsetWidth; m.classList.add('pulse'); }
  /** What she is playing with just now, and how much of it there still is, in one line over the meter. */
  goal(a) {
    const e = $('goal'), full = a.got >= a.cap && !this.game.level.log.part(a); if (!e.firstChild) e.innerHTML = '<b></b><span></span><div class="bar"><i></i></div>'; e.children[0].textContent = a.name; e.children[1].textContent = full ? 'Completed' : `${Math.floor(a.got)} of ${a.cap}`; e.querySelector('i').style.width = (a.got / a.cap) * 100 + '%'; e.classList.toggle('full', full); e.classList.add('on'); clearTimeout(this.gt); this.gt = setTimeout(() => e.classList.remove('on'), full ? 5000 : 3200);
  }
  pop(points, label, pos) {
    v.copy(pos); v.y += 0.75; v.project(this.game.camera); const s = document.createElement('span'); if (points > 0) { const e = document.createElement('em'); e.textContent = '+' + Math.round(points); s.append(e); } s.append(label);
    /* The whole display is made larger or smaller to suit the window: everything here is measured in its own units, never in those of the window */ const box = $('pops'), H = this.tall || innerHeight, W = (innerWidth * H) / innerHeight, all = [...box.children]; let x = Math.min(0.8, Math.max(0.2, v.x * 0.5 + 0.5)) * W, y = Math.min(0.74, Math.max(0.16, -v.y * 0.5 + 0.5)) * H; box.append(s); setTimeout(() => s.remove(), 1900); const w = s.offsetWidth / 2, h = s.offsetHeight / 2;
    /* Beside the round map and the quest under it, never behind them; below the message at the top, and below what has just risen from the same place */ const m = $('minimap'); y = Math.max(y, this.#under()); const q = $('task'), on = q?.classList.contains('on'), edge = m?.offsetWidth ? m.offsetWidth + (on ? 74 : 34) : on ? q.offsetWidth + 34 : 0; /* where there is no map, the quest stands there by itself */ if (edge && y < H * 0.52) x = Math.max(x, Math.min(W * 0.62, edge + w));
    for (const r of all.map(place).sort((p, q) => p.y - q.y)) if (Math.abs(r.x - x) < r.w + w && y - h < r.y + r.h + 6 && y + h > r.y - r.h - 6) y = r.y + r.h + 6 + h; s.style.left = x + 'px'; s.style.top = Math.min(y, H * 0.8) + 'px';
  }
  /** As high as a reward may start, so that it does not rise into the message at the top. */
  #under() { const h = $('hint'); return this.hintT > 0 ? h.offsetTop + h.offsetHeight + RISE + 18 : 0; }
  /** How to get out of whatever she is in: a talk, a seat, a ride. It is always in the same corner. Without a text it goes */
  way(text, key = 'Space') { const e = $('way'); if (text && this.wt !== text + key) { this.wt = text + key; e.innerHTML = `<kbd>${key}</kbd>`; e.append(text); } if (!!text !== this.wOn) { this.wOn = !!text; e.classList.toggle('on', !!text); } }
  prompt(text) { const p = $('prompt'); if (text) { if (this.pt !== text) { p.innerHTML = '<kbd>Click</kbd>'; p.append(text); } p.classList.add('on'); } else p.classList.remove('on'); this.pt = text || this.pt; }
  /** One line at the top. A new one waits until the one before could be read; at most two are waiting, and not for long. */
  hint(text, secs = 4) {
    const h = $('hint'), up = this.hintT > 0, same = h.textContent === text; if (up && !same && this.hintAge < 2.8) { if (!this.hints.some((k) => k.text === text)) { this.hints.push({ text, secs, t: 7 }); if (this.hints.length > 2) this.hints.shift(); } return; }
    if (!up || !same) this.hintAge = 0; h.textContent = text; h.classList.add('on'); this.hintT = secs; const y = this.#under(), low = h.offsetTop + h.offsetHeight + 8, w = h.offsetWidth / 2; for (const o of $('pops').children) { const r = place(o); if (r.y - r.h < low && Math.abs(r.x - h.offsetLeft) < r.w + w) o.style.top = y + 'px'; }
  }
  banner(top, big, sub, secs = 4) { const b = $('banner'); b.innerHTML = '<p></p><h2></h2><p></p>'; b.children[0].textContent = top; b.children[1].textContent = big; b.children[2].textContent = sub; b.classList.add('on'); clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.remove('on'), secs * 1000); }
  /** What the cat has with it, as a row of pictures beside the meter. `fresh` has just been found: it says what it is for a while. */
  pockets(list, fresh) {
    const e = $('item'); list = list.filter((k) => !this.game.buddies.home(k) && (!KEEPSAKES[k].plain || k === fresh)); e.classList.toggle('on', list.length > 0); e.innerHTML = list.map((k) => `<span class="${k === fresh ? 'fresh' : ''}" data-k="${k}"><svg aria-hidden="true"><use href="#i-${k}"/></svg><b>${KEEPSAKES[k].name}</b></span>`).join(''); clearTimeout(this.kt); if (fresh) this.kt = setTimeout(() => (KEEPSAKES[fresh]?.plain ? this.pockets(this.game.pockets.list) : e.querySelector('.fresh')?.classList.remove('fresh')), 7000);
  }
  /** The same things with their names, for the list and the pause screen. */
  kept(list) { return list.map((k) => `<li><svg aria-hidden="true"><use href="#i-${k}"/></svg><span><b>${KEEPSAKES[k].name}</b><small>${this.game.buddies.home(k) ? 'Stays home for now' : aboutIt(k)}</small></span></li>`).join(''); }
  /** All achievements for the pause screen, the ones still to come in grey. */
  medals(have) { return Object.entries(AWARDS).map(([k, a]) => { const got = have.has(k), veil = !got && a.secret; return `<li class="${got ? '' : 'not'}"><svg aria-hidden="true"><use href="#i-medal"/></svg><span><b>${!veil ? a.name : veil === '???' ? veil : 'Not found yet'}</b><small>${veil === '???' ? '' : veil || a.about}</small></span></li>`; }).join(''); }
  /** An achievement has been earned. */
  award(id) { this.medal.list.push({ icon: 'medal', small: `Achievement, ${this.game.awards.list.length} of ${AWARD_COUNT}`, big: AWARDS[id].name, gain: 8 }); }
  /** Something about a quest: `kind` is 'New quest' or 'Quest completed'. */
  quest(kind, title) { this.notice({ icon: kind === 'Quest completed' ? 'done' : 'quest', small: kind, big: title, gain: 5 }); }
  /** A notice in the corner: { icon, small, big }. It waits until nothing else is going on. */
  notice(o) { this.medal.list.push(o); }
  /** The quest she follows, in a few words under the small map: { title, next, count }, or nothing. */
  task(q) {
    const e = $('task'), key = q ? [q.title, q.next, ...(q.count || [])].join('|') : ''; if (key === this.tq) return; const more = this.tq && q; this.tq = key; e.classList.toggle('on', !!q); if (!q) return;
    e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = q.title + (q.count ? `, ${q.count[0]} of ${q.count[1]}` : ''); e.lastChild.textContent = q.next; e.classList.remove('fresh'); if (more) { void e.offsetWidth; e.classList.add('fresh'); }
  }
  #medal(dt) {
    const M = this.medal, e = $('award'); if (M.t > 0) { if ((M.t -= dt) < 0.6) e.classList.remove('on'); return; } if (!M.list.length || this.game.state !== 'play' || !$('journal').classList.contains('hidden')) return;
    const a = M.list.shift(); e.querySelector('use').setAttribute('href', '#i-' + a.icon); e.querySelector('b').textContent = a.big; e.querySelector('small').textContent = a.small; e.classList.add('on'); M.t = M.list.length ? 4.2 : 6.2; if (a.gain) this.game.audio.gain(a.gain);
  }
  /** Big announcement card. `art` is a picture to show in place of the icon, and `read` is what screen readers say if the words are in the picture. Pass null to close it. */
  found(card) { const e = $('found'); e.classList.toggle('on', !!card); this.root.classList.toggle('showing', !!card); if (!card) return; $('hint').classList.remove('on'); $('banner').classList.remove('on'); this.hush(); e.querySelector('use').setAttribute('href', '#i-' + card.icon); e.querySelector('.pass')?.remove(); e.classList.toggle('wide', !!card.art); if (card.art) e.querySelector('.prize').insertAdjacentHTML('beforeend', card.art); e.querySelector('h2').textContent = card.title; e.querySelector('p').textContent = card.text; $('sayLive').textContent = `${card.title} ${card.read || card.text}`; }
  /** Countdown ring. left runs from 1 to 0; null hides it. */
  timer(left, secs, text) {
    const e = $('timer'), on = left !== null; if (on !== this.tOn) { this.tOn = on; e.classList.toggle('on', on); this.root.classList.toggle('timed', on); } if (!on) return; e.classList.toggle('done', left <= 0); e.querySelector('.ring').style.strokeDashoffset = left > 0 ? 100 * (1 - left) : 0; const n = left > 0 ? String(secs) : '\u2713'; if (this.tn !== n) e.querySelector('b').textContent = this.tn = n; if (this.tt !== text) e.querySelector('span').textContent = this.tt = text;
  }
  /** Speech, in an illuminated frame. The words appear at speaking pace; screen readers get the whole line at once. `portrait` is an SVG, `gloss` explains foreign words. With `next`, the line stays until somebody calls hush() or says something else, and `next` is what a click will do. `leave` is what the space bar does then, for talks in which she is not held: every talk can be left. Returns how long the words take to appear. */
  say(who, text, secs = 4, { portrait, gloss = {}, next, leave } = {}) {
    this.leave = leave; this.open = !!next;     const b = $('say'), p = b.querySelector('p'), pic = b.querySelector('.cameo'); this.own ||= pic.outerHTML; if (this.pic !== portrait) { this.pic = portrait; pic.outerHTML = portrait || this.own; } b.querySelector('small').textContent = Object.entries(gloss).map(([w, m]) => `${w}: ${m}`).join('  \u00b7  '); b.querySelector('h3').textContent = who; $('sayLive').textContent = `${who}: ${text}`; b.classList.remove('all'); b.querySelector('.next')?.remove(); b.querySelector('.answers')?.remove(); if (next) { const e = document.createElement('span'); e.className = 'next'; e.innerHTML = '<kbd>Click</kbd>'; e.append(next); b.append(e); } p.innerHTML = ''; const words = text.split(' '), pace = Math.min(0.28, (secs - 2.2) / words.length); words.forEach((w, i) => { const s = document.createElement('span'); s.textContent = w + ' '; s.style.animationDelay = 0.25 + i * pace + 's'; p.append(s); });
    b.classList.add('on'); this.root.classList.add('talk'); this.root.style.setProperty('--say', b.offsetHeight + 'px'); // a prompt goes above it, however long the line
    clearTimeout(this.st); this.due = 0; if (!next) this.#shut(secs * 1000); return 0.6 + pace * (words.length - 1);
  }
  /** A question in the same box, with answers to choose from. It stays until hush(). point() marks one of them. */
  ask(who, text, answers, o = {}) {
    this.say(who, text, 4, { ...o, next: 'Choose' }); const b = $('say'), u = document.createElement('ul'); u.className = 'answers'; for (const a of answers) u.appendChild(document.createElement('li')).textContent = a; b.querySelector('.words').append(u); b.querySelector('.next').insertAdjacentHTML('afterbegin', '<kbd>W</kbd><kbd>S</kbd>'); this.root.style.setProperty('--say', b.offsetHeight + 'px'); this.point(0);
  }
  point(i) { const l = $('say').querySelectorAll('.answers li'); l.forEach((e, k) => e.classList.toggle('on', k === i)); if (l[i]) $('sayLive').textContent = l[i].textContent; }
  /** Shows the rest of the words at once. */
  sayAll() { $('say').classList.add('all'); }
  /** The next line is about to follow in the same box. Should it not come after all, because the cat has walked off, the box closes by itself. */
  linger() { this.#shut(500); }
  #shut(ms) { clearTimeout(this.st); this.due = performance.now() + ms; this.st = setTimeout(() => this.hush(), ms); }
  /** The menu is open: a line that is being said waits, its words too, and goes on where it was. */
  wait(on) { this.root.classList.toggle('waiting', on); if (!this.due) return; if (on) { clearTimeout(this.st); this.left = Math.max(400, this.due - performance.now()); } else if (this.left) { this.#shut(this.left); this.left = 0; } }
  hush() { this.leave = null; this.open = false; clearTimeout(this.st); this.due = this.left = 0; $('say').classList.remove('on'); this.root.classList.remove('talk'); }
  /** How warm the cat is, from 1 down to 0. null hides the gauge. The edges of the view freeze over as it falls. */
  warmth(v) {
    const e = $('warmth'); e.classList.toggle('on', v !== null); $('frost').style.opacity = v === null ? 0 : Math.max(0, 0.75 - v) * 1.33; if (v === null) return; e.classList.toggle('low', v < 0.35); e.querySelector('i').style.width = v * 100 + '%'; e.querySelector('b').textContent = v > 0.66 ? 'Chilly' : v > 0.35 ? 'Cold' : 'Freezing!';
  }
  fade(on, color = '#fff') { this.dark = !!on; const f = $('fade'); f.style.background = color; f.style.opacity = on ? 1 : 0; }
  get listed() { return !$('journal').classList.contains('hidden'); }
  /** The list of what there is to do, see todo.js. */
  journal(on) {
    const j = $('journal'), opens = on && !this.listed; this.game.input.paging = on; j.classList.toggle('hidden', !on); if (!on) return; const T = (this.todo ||= new Todo(this.game)); if (opens) T.open(); this.#list(j, opens);
  }
  /** The next page of the list, or the one before. */
  leaf(n) { if (this.listed && this.todo.turn(n)) this.#list($('journal'), true); }
  #list(j, fresh) {
    const T = this.todo, s = T.html((l) => this.kept(l)); if (s === j.last && !fresh) return; j.last = s; j.innerHTML = s; j.classList.toggle('split', T.split); if (!fresh) return;
    const m = j.querySelector('main'), c = m.querySelector('.cards'), l = c && [...c.children]; j.style.removeProperty('--ui'); m.scrollTop = 0;
    // No column stays empty: two short places can share one
    if (l?.length > 1) for (let n = l.length; n > 1 && c.getBoundingClientRect().right - Math.max(...l.map((e) => e.getBoundingClientRect().right)) > l[0].offsetWidth * 0.5;) c.style.setProperty('--n', --n);
    // A long list on a small screen: a little smaller, until all of it can be seen
    for (let u = parseFloat(getComputedStyle(j).getPropertyValue('--ui')) || 1; u > 0.74 && m.scrollHeight > m.clientHeight + 1;) j.style.setProperty('--ui', (u -= 0.03).toFixed(2));
  }
  sense() { this.senseT = 6; }
  /** Floating labels over toys while sensing, and always over an open portal. */
  update(dt) {
    // The meter is always there while playing. It is drawn afresh every second even if nothing has changed, so it cannot stay away
    if (this.game.state !== 'complete') this.root.classList.remove('hidden'); const was = this.shown; this.shown = Math.abs(this.full - was) < 1e-3 ? this.full : damp(was, this.full, 7, dt); if (this.shown !== was || this.lose || (this.redrawT -= dt) <= 0) { this.redrawT = 1; this.draw(); }
    this.hintAge += dt; this.fading = Math.max(0, (this.fading || 0) - dt); if (this.hintT > 0 && (this.hintT -= dt) <= 0) { $('hint').classList.remove('on'); this.fading = 0.7; } if (this.hints.length) { this.hints = this.hints.filter((k) => (k.t -= dt) > 0); if (this.hints.length && (this.hintT <= 0 || this.hintAge >= 2.8)) { const k = this.hints.shift(); this.hint(k.text, k.secs); } } this.senseT -= dt; this.#medal(dt);
    const { level, camera, player } = this.game, list = [], pals = [];
    if (this.senseT > 0) for (const t of level.toys) { const a = level.activities.find((k) => k.id === t.id); if (!a || this.game.hides(a)) continue; const l = t.markers().map((k) => ({ ...k, d: k.pos.distanceTo(player.pos) })), m = t.buddy ? l[0] : l.sort((x, y) => x.d - y.d)[0]; if (m) (t.buddy ? pals : list).push({ ...m, cls: t.buddy ? 'buddy' : a.got >= a.cap ? 'done' : '' }); }
    // On a big island only what is near, or else the nearest few, and what is completed goes first. Whoever could still come along with her glows, however far away
    list.sort((a, b) => (a.cls === 'done') - (b.cls === 'done') || a.d - b.d); while (list.length > 8 || (list.length > 4 && list.at(-1).d > 260)) list.pop(); list.push(...pals);
    if (level.beacon && !this.open /* nothing in front of somebody who is talking to her */) list.push({ ...level.beacon, d: level.beacon.pos.distanceTo(player.pos), cls: 'beacon' });
    if (level.portal.isOpen) list.push({ pos: level.portal.center, label: 'Portal', d: level.portal.center.distanceTo(player.pos), cls: 'portal' });
    // What is outside the picture, or behind her, is at the edge on that side, with an arrow: the further round, the lower down
    let i = 0; const H = this.tall || innerHeight, W = (innerWidth * H) / innerHeight, taken = [], put = (m, cls, x, y, turn, up = 0) => { const e = (this.pool[i] ||= $('markers').appendChild(document.createElement('div'))); i++; const text = `${m.label}, ${Math.round(m.d)} m`; if (e.textContent !== text) e.textContent = text; e.className = `${m.cls || ''} ${cls}`; e.style.display = ''; e.style.left = x; e.style.top = y; e.style.setProperty('--up', up + 'px'); if (turn !== undefined) e.style.setProperty('--turn', turn.toFixed(2) + 'rad'); }, sides = [[], []];
    // Labels do not lie on top of each other: one that would goes up, on a longer stalk
    const lift = (m, x, y) => { const w = `${m.label}, ${Math.round(m.d)} m`.length * (m.cls === 'beacon' ? 5.8 : 4.2) + 14, h = m.cls === 'beacon' ? 40 : 32; let up = 0; for (let n = 0; n < 9; n++) { const o = taken.find((k) => Math.abs(k.x - x) < k.w + w && y - up - h < k.y && y - up > k.y - k.h); if (!o) break; up = y - (o.y - o.h) + 1; } if (up && y - up < h + 20) return -1; /* no room left up there */ taken.push({ x, y: y - up, w, h }); return Math.round(up); };
    list.sort((a, b) => (a.cls && a.cls !== 'done' ? 0 : 1) - (b.cls && b.cls !== 'done' ? 0 : 1) || a.d - b.d); /* the important ones choose their place first */ const T = $('task'), hint = (this.hintT > 0 || this.fading > 0) /* it is still there while it fades */ && $('hint'), tr = list.length && this.tq ? { r: T.offsetLeft + T.offsetWidth, b: T.offsetTop + T.offsetHeight } : null, hr = list.length && hint ? { t: hint.offsetTop, b: hint.offsetTop + hint.offsetHeight, w: hint.offsetWidth } : null; /* measured once, before anything is put down */ for (const m of list) { v.copy(m.pos); v.y += 0.5; v.applyMatrix4(camera.matrixWorldInverse); const a = Math.atan2(v.x, -v.z), ahead = v.z < 0; v.applyMatrix4(camera.projectionMatrix); if (ahead && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 1) { const w = `${m.label}, ${Math.round(m.d)} m`.length * (m.cls === 'beacon' ? 5.8 : 4.2) + 20; let x = clamp(v.x * 0.5 + 0.5, w / W, 1 - w / W) /* all of it inside the picture */, y = -v.y * 0.5 + 0.5; if (tr) { if (x * W - w < tr.r && y * H < tr.b + 34) x = (tr.r + w) / W; /* beside the quest and the map, not behind them */ } if (hr) { const low = (hr.b + (m.cls === 'beacon' ? 58 : 48)) / H; /* the label stands above its point, with 13 between */ if (y < low && y * H > hr.t && Math.abs(x - 0.5) * W < hr.w / 2 + 80) y = low; /* under the line at the top, not behind it */ } const up = lift(m, x * W, y * H); if (up >= 0) put(m, '', x * 100 + '%', y * 100 + '%', undefined, up); } else if (m.cls !== 'done') sides[a > 0 ? 1 : 0].push({ m, a }); }
    sides.forEach((l, s) => { const last = (k) => (k.m.cls ? 0 : 1e6) + k.m.d; l.sort((p, q) => last(p) - last(q)); l.length = Math.min(l.length, l.some((k) => k.m.cls) ? 5 : 4); l.sort((p, q) => Math.abs(p.a) - Math.abs(q.a)); if (!l.length) return; let y = !s && tr ? tr.b - 14 : 0; /* on the left they begin under the quest */ const K = $('keys'), low = s || K.classList.contains('off') || !K.offsetHeight ? 1e9 : K.offsetTop - 24; for (const { m, a } of l) { y = Math.max(y + 40, Math.min(low, H * (0.4 + 0.32 * clamp((Math.abs(a) - 0.6) / 2.5)))); put(m, s ? 'edge right' : 'edge', s ? 'auto' : '20px', y + 'px', a); } });
    for (; i < this.pool.length; i++) this.pool[i].style.display = 'none';
  }
}
