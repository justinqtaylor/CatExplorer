// The quests of the island. A quest is something that somebody has asked her for, or something she has come across that wants finishing. They are all in one list (Q, or the pause menu),
// where each says what to do next, and she can follow one of them: then its place is marked, on the ground and on both maps.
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
//     marks: () => [{ x, z, r, label }],   where to look, the most useful one first. r: she has to search in a circle this wide, in meters; without r the mark is the exact place
//     watch: true,                    the log sees by itself when it begins and ends, and nothing has to be called
//     quiet: true,                    she does not follow it before she says so
//   });
// and calls  level.log.began(id)  when it begins,  level.log.moved(id)  when there is something new about it, and  level.log.ended(id)  when it is done.
import * as THREE from 'three';

export class QuestLog {
  constructor(level) { this.level = level; this.game = level.game; this.list = []; this.mark = { pos: new THREE.Vector3(), label: '', quest: null }; }
  add(q) { this.list.push(q); return q; }
  get(id) { return this.list.find((q) => q.id === id); }
  open(q) { return !!q && !!q.begun() && !q.done(); }
  /** Under way, the newest first, and the finished ones. */
  get active() { const at = (q) => this.game.settings.quests?.indexOf(q.id) ?? -1; return this.list.filter((q) => this.open(q)).sort((a, b) => at(b) - at(a)); }
  get finished() { return this.list.filter((q) => q.done()); }
  marks(q) { return q.marks?.() || []; }

  /** The one she follows. It is kept with the settings, because it is a choice and not something that has happened. */
  get followed() { const q = this.get(this.game.settings.quest); return this.open(q) ? q : null; }
  follow(id) { const G = this.game; if (id) G.settings.quest = id; else delete G.settings.quest; G.save(); }

  began(id) { const G = this.game, q = this.get(id); if (!q) return; G.settings.quests = [...(G.settings.quests || []).filter((k) => k !== id), id]; G.save(); if (!this.followed && !q.quiet) this.follow(id); G.hud.quest('New quest', q.title); }
  /** Of the one she follows, the line under the small map changes by itself, see update(). */
  moved(id) { const q = this.get(id); if (this.open(q) && q !== this.followed) this.game.hud.quest('One step further', q.title); }
  ended(id) { const G = this.game, q = this.get(id); if (!q) return; if (G.settings.quest === id) { const next = this.active.find((k) => k.id !== id); this.follow(next?.id); } G.hud.quest('Quest finished', q.title); }

  /** Marks the place of the quest she follows, unless something more important is marked. The mark goes away where the thing itself can be seen, and inside a circle that has to be searched. */
  update(dt) {
    if (this.game.state === 'play' && (this.t = (this.t || 0) - dt) < 0) { this.t = 0.7; const first = !this.was; this.was ||= new Map(); for (const q of this.list) if (q.watch) { const now = q.done() ? 2 : q.begun() ? 1 : 0, was = this.was.get(q.id) ?? now; this.was.set(q.id, now); if (first || now === was) continue; if (was === 0) this.began(q.id); if (now === 2) this.ended(q.id); } }
    const L = this.level, q = this.followed; this.game.hud.task(q && { title: q.title, next: q.next(), count: q.count?.() }); const mine = !!L.beacon?.quest, p = this.game.player.pos, m = q && this.marks(q)[0]; if (!m) { if (mine) L.beacon = null; return; }
    const d = Math.hypot(p.x - m.x, p.z - m.z), near = m.r || m.near || 6; if (d <= near * (mine ? 1 : 1.25)) { if (mine) L.beacon = null; return; } if (L.beacon && !mine) return;
    const b = this.mark; if (b.quest !== q.id || b.x !== m.x || b.z !== m.z) { b.quest = q.id; b.x = m.x; b.z = m.z; b.pos.set(m.x, L.heightAt(m.x, m.z) + 1.4, m.z); b.r = m.r; } b.label = m.label || q.title; L.beacon = b;
  }
}
