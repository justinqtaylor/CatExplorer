import './reverie.css';

// The words of a thought: no box and no name, only the words, one after another, right in the white. They come as if out of a mist and go back into it.

export class Thoughts {
  constructor(game) { this.game = game; this.box = document.createElement('div'); this.box.id = 'thought'; this.box.setAttribute('aria-hidden', 'true'); document.getElementById('hud').append(this.box); this.t = this.over = 0; }
  /** Seconds until all the words of this one are there */
  get coming() { return Math.max(0, this.over - this.t); }
  show(line) {
    this.clear(); const e = (this.now = document.createElement('p')); let at = 0.2; for (const w of line.text.split(' ')) { const s = document.createElement('span'); s.textContent = w + ' '; s.style.animationDelay = at.toFixed(2) + 's'; e.append(s); at += 0.21 + w.length * 0.018 + (line.rest?.[w] || 0); }
    this.box.append(e); this.t = 0; this.over = at + 0.5; document.getElementById('sayLive').textContent = line.text;
  }
  /** The rest of the words at once */
  all() { this.over = 0; this.now?.classList.add('all'); }
  /** What was there dissolves */
  clear() { const e = this.now; if (!e) return; this.now = null; e.classList.add('gone'); setTimeout(() => e.remove(), 1500); }
  update(dt) { this.t += dt; }
}
