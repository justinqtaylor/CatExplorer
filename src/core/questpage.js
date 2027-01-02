// Everything there is to do in a level, a page of the menu (Q): what is still to do, and what is completed. What is in it comes from log.js.

const safe = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const bar = ([n, m]) => `<div class="bar"><i style="width:${Math.min(1, n / m) * 100}%"></i></div>`;

export class QuestPage {
  constructor(level) { this.id = 'quests'; this.name = 'Quests'; this.code = 'KeyQ'; this.level = level; this.log = level.log; }
  get count() { return this.log.active.length; }
  /** The reason for all of it: the meter, and then the portal. */
  get #aim() {
    const G = this.level.game, L = this.level, open = L.portal?.isOpen; return { id: 'aim', title: open ? 'Step through the portal' : 'Fill the meter', from: `Level ${G.levelNumber}, ${L.name}`, about: open ? 'You are completely fulfilled, and a portal has opened. It stays open, so there is no hurry.' : 'Everything you play with makes you a little happier. When the meter at the bottom of the screen is full, a portal opens to the next level' + (L.text.where ?? (L.portal?.elsewhere ? ', somewhere farther out' : '')) + '.',
      done: () => false, next: () => (open ? L.text.portal : 'Play with whatever you like, you do not need all of it'), count: () => [Math.floor(G.fulfillment), G.goal] };
  }
  get #todo() { return [this.#aim, ...this.log.active, ...this.log.offered, ...this.log.todo]; }
  get #over() { return [...this.log.finished, ...this.log.over]; }
  /** The two lists have the same form: { heading, rows }. */
  #lists(past) { const L = this.log, all = this.level.activities; return past ? [['The story so far', L.finished.filter((q) => q.main)], ['Quests', L.finished.filter((q) => !q.main)], ['Things to play with', L.over]] : [['The story', L.active.filter((q) => q.main)], ['This level', [this.#aim]], ['Quests', L.active.filter((q) => !q.main)], ['She could take on', L.offered], [`Things to play with, ${all.filter((a) => a.got >= a.cap).length} of ${all.length} completed`, L.todo]]; }

  html() { return `<div class="list"><div class="two"><button data-past="">To do<small>${this.#todo.length}</small></button><button data-past="1">Completed<small>${this.#over.length}</small></button></div><div class="rows"></div></div><article aria-live="polite"></article>`; }
  /** `about`: { quest } opens that one. */
  wire(el, menu, about) {
    this.el = el; this.menu = menu; for (const b of el.querySelectorAll('[data-past]')) b.onclick = () => this.turn(!!b.dataset.past); const q = about?.quest && this.log.get(about.quest.id); this.turn(!!q?.done(), q || this.log.followed || this.log.active.find((k) => !k.first) || this.log.active.find((k) => k.main));
  }
  /** To the other list. `q` is what is open in it. */
  turn(past, q) {
    const el = this.el, rows = el.querySelector('.rows'), row = (k) => { const free = k.offer?.(), n = !free && k.count?.(), done = k.done(); return `<li class="${k.hidden ? 'hid' : !done && k.buddy ? 'buddy' : ''}"><button data-quest="${k.id}"><b>${safe(k.title)}</b><small>${done ? (k.play ? 'Completed' : safe(k.from)) : k.play || !n ? safe(k.play ? k.about : k.from) : `${n[0]} of ${n[1]}`}</small>${n && !done && n[0] ? bar(n) : ''}</button></li>`; }, l = this.#lists(past).filter((k) => k[1].length); this.past = past;
    for (const b of el.querySelectorAll('[data-past]')) b.setAttribute('aria-pressed', !!b.dataset.past === past); rows.innerHTML = l.map(([h, k]) => `<h3>${h}</h3><ul class="${past ? 'past' : ''}">${k.map(row).join('')}</ul>`).join('') || '<h3>Nothing yet</h3><p>Whatever you have played with to the end is written down here, and every quest that is finished.</p>'; rows.scrollTop = 0; this.all = l.flatMap((k) => k[1]);
    for (const b of rows.querySelectorAll('[data-quest]')) b.onclick = () => this.open(this.all.find((k) => k.id === b.dataset.quest)); const first = this.all.find((k) => k.id === q?.id) || this.all[0]; if (first) { this.open(first); rows.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' }); } else el.querySelector('article').innerHTML = '';
  }
  open(q) {
    const el = this.el, L = this.log, done = q.done(), mine = L.followed?.id === q.id, free = q.offer?.(), n = !free && q.count?.(), aim = q.id === 'aim', at = !done && L.marks(q).length > 0, chart = this.level.chart, can = !aim && !done && !free && !q.hidden && (at || !q.play); for (const b of el.querySelectorAll('[data-quest]')) { const k = b.dataset.quest; b.setAttribute('aria-current', k === q.id); b.classList.toggle('mine', k === L.followed?.id); }
    const where = `marked on the ground${chart ? (chart.ball ? ' and on the map' : ' and on both maps') : ', with the way to it'}`;
    el.querySelector('article').innerHTML = `<h2>${safe(q.title)}</h2><p class="small">${safe(q.from)}</p>${q.play && !done ? '' : `<p>${safe(q.about)}</p>`}${done ? '<p class="next done"><b>Completed</b></p>' : free ? `<p class="next"><b>What to do</b>${safe(q.next())}</p><button data-take>Take it on</button>` : `<p class="next"><b>${q.play ? 'A hint' : 'What to do'}</b>${safe(q.next())}</p>`}${q.list ? `<ul class="places">${q.list().map((k) => `<li class="${k.done ? 'got' : ''}">${safe(k.text)}</li>`).join('')}</ul>` : ''}${n ? `${bar(n)}<p class="small">${n[0]} of ${n[1]}${q.play ? ' points' : ''}${q.play && !done && q.play.again ? '. You can do it more than once' : ''}</p>` : ''}${can ? `<button data-follow class="${mine ? 'quiet' : ''}">${mine ? 'Stop following it' : 'Follow it'}</button>${at && chart ? '<button data-map class="quiet">Show on the map</button>' : ''}<p class="small">${!mine ? `Then it is ${where}.` : this.level.aim?.quest ? 'The place you have chosen on the map is marked first.' : `It is ${where}.`}</p>` : ''}`;
    const f = el.querySelector('[data-follow]'), m = el.querySelector('[data-map]'), t = el.querySelector('[data-take]'); if (t) t.onclick = () => { q.take(); this.turn(false, q); el.querySelector('[data-follow]')?.focus(); }; if (f) f.onclick = () => { if (!mine) this.level.aim?.clear(); L.follow(mine ? null : q.id); this.open(q); el.querySelector('[data-follow]').focus(); }; if (m) m.onclick = () => { L.shown = q; this.menu.show('map', { quest: q }); };
  }
}
