import * as THREE from 'three';
const $ = (id) => document.getElementById(id), v = new THREE.Vector3();

export const CONTROLS = [['W A S D', 'Move'], ['Mouse', 'Look around (scroll to zoom)'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['Click or E', 'Paw, pounce, play'], ['C or right click', 'Stalk quietly'], ['Q', 'Sense nearby fun'], ['M', 'Meow'], ['Tab', 'List of things to play with'], ['Esc', 'Pause']];

export class Hud {
  constructor(game) { this.game = game; this.root = $('hud'); this.hintT = 0; this.senseT = 0; this.pool = []; this.mood = -1; this.set(0); $('keys').innerHTML = [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['Click', 'Pounce and play'], ['C', 'Stalk'], ['Q', 'Sense nearby fun'], ['Tab', 'What is there to do?']].map(([k, t]) => `<div><kbd>${k}</kbd>${t}</div>`).join(''); }
  show(on) { this.root.classList.toggle('hidden', !on); if (!on) $('journal').classList.add('hidden'); }
  hideKeys() { $('keys').classList.add('off'); }
  set(n) {
    $('fill').style.width = n + '%'; $('pct').textContent = Math.floor(n) + '%'; document.querySelector('#meter .bar').setAttribute('aria-valuenow', Math.floor(n));
    const m = n >= 100 ? 3 : n >= 60 ? 2 : n >= 25 ? 1 : 0; if (m === this.mood) return; this.mood = m;
    $('mouth').setAttribute('d', ['M27 47q5-3 10 0', 'M26 45q3 2 6-1q3 3 6 1', 'M25 44q3.5 4 7 0q3.5 4 7 0', 'M24 43q4 6 8 1q4 5 8-1'][m]);
    $('eyes').innerHTML = m < 2 ? [21, 43].map((x) => `<ellipse cx="${x}" cy="31" rx="4.6" ry="${m ? 5.4 : 3.4}" fill="#cfe36a"/><ellipse cx="${x}" cy="31" rx="1.7" ry="${m ? 4.6 : 3}" fill="#1c1c12"/>`).join('') : [21, 43].map((x) => `<path d="M${x - 5} 32q5-${m === 3 ? 7 : 5} 10 0" fill="none" stroke="#3a2010" stroke-width="2.4" stroke-linecap="round"/>`).join('');
  }
  pulse() { const m = $('meter'); m.classList.remove('pulse'); void m.offsetWidth; m.classList.add('pulse'); }
  pop(points, label, pos) {
    v.copy(pos); v.y += 0.75; v.project(this.game.camera); const s = document.createElement('span'); if (points > 0) { const e = document.createElement('em'); e.textContent = '+' + Math.round(points); s.append(e); } s.append(label);
    const n = $('pops').childElementCount; s.style.left = Math.min(80, Math.max(20, (v.x * 0.5 + 0.5) * 100)) + '%'; s.style.top = Math.min(74, Math.max(16, (-v.y * 0.5 + 0.5) * 100 - n * 4)) + '%'; $('pops').append(s); setTimeout(() => s.remove(), 1900);
  }
  prompt(text) { const p = $('prompt'); if (text) { if (this.pt !== text) { p.innerHTML = '<kbd>Click</kbd>'; p.append(text); } p.classList.add('on'); } else p.classList.remove('on'); this.pt = text || this.pt; }
  hint(text, secs = 4) { const h = $('hint'); h.textContent = text; h.classList.add('on'); this.hintT = secs; }
  banner(top, big, sub, secs = 4) { const b = $('banner'); b.innerHTML = '<p></p><h2></h2><p></p>'; b.children[0].textContent = top; b.children[1].textContent = big; b.children[2].textContent = sub; b.classList.add('on'); clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.remove('on'), secs * 1000); }
  fade(on, color = '#fff') { const f = $('fade'); f.style.background = color; f.style.opacity = on ? 1 : 0; }
  journal(on) {
    const j = $('journal'); j.classList.toggle('hidden', !on); if (!on) return;
    j.innerHTML = '<h2>Things to play with</h2><ul>' + this.game.level.activities.map((a) => `<li class="${a.got >= a.cap ? 'full' : ''}"><b>${a.name}</b><div class="bar"><i style="width:${(a.got / a.cap) * 100}%"></i></div><small>${a.got >= a.cap ? 'Thoroughly enjoyed' : a.hint}</small></li>`).join('') + '</ul>';
  }
  sense() { this.senseT = 6; }
  /** Floating labels over toys while sensing, and always over an open portal. */
  update(dt) {
    if (this.hintT > 0 && (this.hintT -= dt) <= 0) $('hint').classList.remove('on'); this.senseT -= dt;
    const { level, camera, player } = this.game, list = [];
    if (this.senseT > 0) for (const t of level.toys) { const a = level.activities.find((k) => k.id === t.id), m = t.markers().map((k) => ({ ...k, d: k.pos.distanceTo(player.pos) })).sort((x, y) => x.d - y.d)[0]; if (m) list.push({ ...m, cls: a.got >= a.cap ? 'done' : '' }); }
    if (level.portal.isOpen) list.push({ pos: level.portal.center, label: 'Portal', d: level.portal.center.distanceTo(player.pos), cls: 'portal' });
    let i = 0; for (const m of list) { v.copy(m.pos); v.y += 0.5; v.project(camera); if (v.z > 1) continue; const e = (this.pool[i] ||= $('markers').appendChild(document.createElement('div'))); i++; const text = `${m.label}, ${Math.round(m.d)} m`; if (e.textContent !== text) e.textContent = text; e.className = m.cls || ''; e.style.display = ''; e.style.left = (v.x * 0.5 + 0.5) * 100 + '%'; e.style.top = (-v.y * 0.5 + 0.5) * 100 + '%'; }
    for (; i < this.pool.length; i++) this.pool[i].style.display = 'none';
  }
}
