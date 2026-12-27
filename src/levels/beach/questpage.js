// The list of quests, a page of the menu (Q). What is in it comes from log.js.

const safe = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export class QuestPage {
  constructor(level) { this.id = 'quests'; this.name = 'Quests'; this.code = 'KeyQ'; this.level = level; this.log = level.log; }
  get count() { return this.log.active.length; }
  html() {
    const { active, finished } = this.log, row = (q) => `<li><button data-quest="${q.id}"><b>${safe(q.title)}</b><small>${safe(q.from)}</small></button></li>`; if (!active.length && !finished.length) return '<h3>Nothing to do yet</h3><p>When somebody on the island asks you for something, or you come across something that needs looking after, it is written down here.</p>';
    return `<div class="list">${active.length ? `<h3>To do</h3><ul>${active.map(row).join('')}</ul>` : ''}${finished.length ? `<h3>Done</h3><ul class="past">${finished.map(row).join('')}</ul>` : ''}</div><article aria-live="polite"></article>`;
  }
  /** `about`: { quest } opens that one. */
  wire(el, menu, about) { this.el = el; this.menu = menu; for (const b of el.querySelectorAll('[data-quest]')) b.onclick = () => this.open(this.log.get(b.dataset.quest)); const q = about?.quest || this.log.followed || this.log.active[0] || this.log.finished[0]; if (q) this.open(q); }
  open(q) {
    const el = this.el, L = this.log, done = q.done(), mine = L.followed === q, n = q.count?.(), at = !done && L.marks(q).length > 0; this.now = q; for (const b of el.querySelectorAll('[data-quest]')) { const k = b.dataset.quest; b.setAttribute('aria-current', k === q.id); b.classList.toggle('mine', k === L.followed?.id); }
    el.querySelector('article').innerHTML = `<h2>${safe(q.title)}</h2><p class="small">${safe(q.from)}</p><p>${safe(q.about)}</p>${done ? '<p class="next"><b>Done</b></p>' : `<p class="next"><b>What to do</b>${safe(q.next())}</p>`}${n ? `<div class="bar"><i style="width:${(n[0] / n[1]) * 100}%"></i></div><p class="small">${n[0]} of ${n[1]}</p>` : ''}${done ? '' : `<button data-follow class="${mine ? 'quiet' : ''}">${mine ? 'Stop following it' : 'Follow it'}</button>${at ? '<button data-map class="quiet">Show on the map</button>' : ''}<p class="small">${mine ? 'It is marked on the ground and on both maps.' : 'Then it is marked on the ground and on both maps.'}</p>`}`;
    const f = el.querySelector('[data-follow]'), m = el.querySelector('[data-map]'); if (f) f.onclick = () => { L.follow(mine ? null : q.id); this.open(q); el.querySelector('[data-follow]').focus(); }; if (m) m.onclick = () => this.menu.show('map', { quest: q });
  }
}
