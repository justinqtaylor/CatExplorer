// What there is to do in a level. Two things are in it: the quests, which somebody has asked her for or which she has come across, and everything else that can be played with (`level.activities`).
// They are all on one page (Q, or the pause menu), what is still to do and what is completed. She can follow one of them: then its place is marked on the ground, and on the maps if there are any.
//
// A toy that has a quest hands it in when it is made:
//   level.log.add({
//     id, title,                      a short name that is not used yet, and what it is called in the list
//     from,                           who has asked, or where it began
//     about,                          one or two sentences: what it is about
//     begun: () => true,              it is not in the list before that
//     done: () => false,
//     next: () => 'text',             what to do now, in one short sentence. It changes as the quest goes on
//     count: () => [3, 8],            how far she has got, if there is something to count
//     marks: () => [{ x, z, y, r, label }],   where to look, the most useful one first. r: she has to search in a circle this wide, in meters; without r the mark is the exact place. y: only if it is not on the ground
//     act: 'groceries',               the activity that is the same thing. It is not listed twice then
//     watch: true,                    the log sees by itself when it begins and ends, and nothing has to be called
//     quiet: true,                    she does not follow it before she says so
//     main: true,                     the thread of the whole level: whoever comes in and follows nothing follows this, and so does whoever has just finished something else. In the list it stands above the others, under "The story"
//     first: true,                    it only shows her where to begin: whatever she comes across herself is followed instead
//     buddy: true,                    at the end of it somebody goes along with her: it glows in the list
//     list: () => [{ text, done }],   several things that belong to it, each with a check mark once she has it
//     offer: () => true,              somebody has asked for it, but she has not taken it on yet. Then it is in the list as well, with a button that calls  take()
//   });
// and calls  level.log.began(id)  when it begins,  level.log.moved(id)  when there is something new about it, and  level.log.ended(id)  when it is done.
import * as THREE from 'three';

export class QuestLog {
  constructor(level) { this.level = level; this.game = level.game; this.list = []; this.mark = { pos: new THREE.Vector3(), label: '', quest: null }; }
  add(q) { this.list.push(q); return q; }
  get(id) { return this.list.find((q) => q.id === id) || this.goals.find((q) => q.id === id); }
  open(q) { return !!q && !!q.begun() && !q.done(); }
  /** Under way, the newest first, and the finished ones. */
  get active() { const at = (q) => this.game.settings.quests?.indexOf(q.id) ?? -1; return this.list.filter((q) => this.open(q)).sort((a, b) => at(b) - at(a)); }
  /** What she has been asked for and can still take on */
  get offered() { return this.list.filter((q) => q.offer?.()); }
  get finished() { return this.list.filter((q) => q.done()); }
  marks(q) { return q.marks?.() || []; }
  /** Is this activity part of a quest that is still going on? Then it is not completed yet, even if there are no more points in it. */
  part(a) { return this.list.some((q) => q.act === a.id && this.open(q)); }
  /** Has she got something to do already? Then nobody tells her to look for something new. */
  busy(a) { if (this.level.aim?.quest) return true; const f = this.followed; return (!!f && f.play !== a) || this.active.some((q) => !q.first); }

  /** The things to play with, in the same form as the quests. */
  get goals() {
    return (this.all ||= this.level.activities.map((a) => {
      const L = this.level, G = this.game, hint = () => (G.hides(a) ? a.secret || 'Behind a closed door' : G.buddies.hint(a.id) || a.hint || '');
      return { id: `${L.id}:${a.id}`, act: a.id, play: a, get title() { return G.hides(a) ? 'Not found yet' : a.name; }, get hidden() { return G.hides(a); }, from: 'Something to play with', get about() { return hint(); }, begun: () => true, done: () => a.got >= a.cap, count: () => [a.got, a.cap], next: hint,
        marks: () => { if (G.hides(a)) return []; const at = G.player.pos; let best = null, bd = 1e9; for (const t of L.toys) if (t.id === a.id) for (const m of t.markers()) { const d = m.pos.distanceToSquared(at); if (d < bd) { bd = d; best = m; } } return best ? [{ x: best.pos.x, y: best.pos.y, z: best.pos.z, near: 3, label: best.label }] : []; } };
    }));
  }
  /** Is there a quest that is the same as this activity, and has begun? */
  #same(g) { return this.list.some((q) => q.act === g.act && (q.offer?.() || (q.begun() && !(q.done() && !g.done())))); }
  /** To do: what has been begun first, then the rest, and at the end what has not been found. */
  get todo() { const w = (g) => (g.hidden ? 0 : g.play.got > 0 ? 2 : 1); return this.goals.filter((g) => !this.game.early(g.play) && !g.done() && !this.#same(g)).sort((a, b) => w(b) - w(a)); }
  get over() { return this.goals.filter((g) => g.done() && !this.#same(g)); }

  /** The one she follows. It is kept with the settings, because it is a choice and not something that has happened. */
  get followed() { const q = this.game.settings.quest && this.get(this.game.settings.quest); return this.open(q) ? q : null; }
  follow(id) { const G = this.game; if (id !== this.back?.q) this.back = null; if (id) G.settings.quest = id; else delete G.settings.quest; G.save(); }

  began(id) { const G = this.game, q = this.get(id); if (!q) return; G.settings.quests = [...(G.settings.quests || []).filter((k) => k !== id), id]; G.save(); if ((!this.followed || this.followed.play || this.followed.first) && !q.quiet) this.follow(id); else if (!q.quiet && this.#off(this.followed) > 400 && this.#off(q) < Math.min(400, this.#off(this.followed) / 2)) { this.back = { id: this.followed.id, q: id, far: this.#off(q) + 250 }; this.follow(id); } G.hud.quest('New quest', q.title); }
  /** How far away the place of a quest is. Something that has begun right here goes before something far away: that one comes back when this is done, or when she has left it behind */
  #off(q) { const p = this.game.player.pos, m = this.marks(q)[0]; return m ? Math.hypot(m.x - p.x, m.z - p.z) : 1e9; }
  /** Of the one she follows, the line under the small map changes by itself, see update(). */
  moved(id) { const q = this.get(id); if (this.open(q) && q !== this.followed) this.game.hud.quest('One step further', q.title); }
  ended(id) { const G = this.game, q = this.get(id); if (!q) return; if (G.settings.quest === id) { const was = this.back && this.get(this.back.id), next = this.open(was) ? was : this.active.find((k) => k.id !== id && !k.quiet && k.main) || this.active.find((k) => k.id !== id && !k.quiet); this.follow(next?.id); } G.hud.quest('Quest completed', q.title); }
  /** Something to play with has given everything it has. Called by the game, once. */
  full(a) { const g = this.goals.find((k) => k.play === a), G = this.game; if (!g || a.closed) return; a.closed = true; if (G.settings.quest === g.id && !this.list.some((q) => q.id === g.id)) this.follow(null); /* a quest of the same name hands the marker on by itself, see ended() */ if (this.#same(g)) return; const l = this.level.activities; G.hud.notice({ icon: 'done', small: `Completed, ${l.filter((k) => k.got >= k.cap).length} of ${l.length}`, big: a.name, gain: 5 }); }

  /** Marks the place of the quest she follows, unless something more important is marked. A place she has chosen on the map herself (`level.aim`, see beach/aim.js) goes before the quest. The mark goes away where the thing itself can be seen, and inside a circle that has to be searched. */
  update(dt) {
    if (this.game.state === 'play' && (this.t = (this.t || 0) - dt) < 0) { this.t = 0.7; const first = !this.was; this.was ||= new Map(); if (first && !this.followed) { const m = this.list.find((q) => q.main && this.open(q)); if (m) this.follow(m.id); } for (const q of this.list) if (q.watch) { const now = q.done() ? 2 : q.begun() ? 1 : 0, was = this.was.get(q.id) ?? now; this.was.set(q.id, now); if (first || now === was) continue; if (was === 0) this.began(q.id); if (now === 2) this.ended(q.id); } }
    const B = this.back, off = B && this.followed?.id === B.q ? this.#off(this.followed) : 0; if (off > B?.far && off < 1e9) { /* 1e9: it has no place just now, in the middle of a scene for example, and that is not far away */ const was = this.get(B.id); this.back = null; if (this.open(was)) this.follow(was.id); }
    const L = this.level, aim = L.aim?.quest, q = aim || this.followed; this.game.hud.task(q && { title: q.title, next: q.next(), count: q.count?.() }); const mine = !!L.beacon?.quest, p = this.game.player.pos, m = q && this.marks(q)[0]; if (!m) { if (mine) L.beacon = null; return; }
    const d = Math.hypot(p.x - m.x, p.z - m.z), near = m.r || m.near || 6; if (d <= near * (mine ? 1 : 1.25)) { if (mine) L.beacon = null; return; } if (L.beacon && !mine && !(aim && L.beacon.low)) return;
    const b = this.mark; if (b.quest !== q.id || b.x !== m.x || b.z !== m.z || b.y !== m.y) { b.quest = q.id; b.x = m.x; b.y = m.y; b.z = m.z; b.pos.set(m.x, m.y ?? L.heightAt(m.x, m.z) + 1.4, m.z); b.r = m.r; } b.label = m.label || q.title; L.beacon = b;
  }
}
