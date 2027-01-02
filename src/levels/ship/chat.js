import * as THREE from 'three';
import { Toy } from '../toy.js';
import { Telling } from './talk.js';

// Everybody on board can be talked to, and nobody starts by themselves: they look at her, and what they have to say they say when she comes up to them and clicks (crew.js, `lines`). Only what the story needs is said without being asked.
// The words stay until they are clicked away. Whoever has something of their own to do with her (a lap, a quest, a chair) has a target of their own, which goes first.

const NEAR = 1.75, FAR = 2.7, at = new THREE.Vector3();

export class Chat extends Toy {
  constructor(level) { super(level, 'chat'); this.tell = new Telling(level); this.rest = 0; this.exit = 'Leave'; }
  /** Whoever stands or sits nearest, can see her and has nothing else to do */
  #who(p) {
    const C = this.level.crew; let best = null, bd = NEAR; for (const s of C.list) { if (s.away || s.afar || (s.naps && this.level.why.has) /* see why.js */ || s.talks || s.word > 0 || !s.f.group.visible || s.near >= 99) continue; const low = Math.abs(p.pos.y - s.floor) < 1.7, d = Math.hypot(p.pos.x - s.f.pos.x, p.pos.z - s.f.pos.z); if (low && d < bd && C.says(s)) { bd = d; best = s; } }
    return best;
  }
  target(p) {
    const L = this.level, C = L.crew, free = !p.host || p.host === L.drift.paddler; if (this.tell.on) return free ? { pos: p.pos, label: null, range: 9, weight: -9, act: () => this.tell.click() } : null;
    if (!free || this.rest > 0 || L.farewell?.on || L.farewell?.tale || L.table?.busy || L.parting || L.dinner.has || L.lint?.has || L.case.some((q) => q?.on) || this.game.hud.open) return null; const s = this.#who(p); if (!s) return null;
    const name = s.name; return { pos: at.set(s.f.pos.x, p.pos.y + 0.3, s.f.pos.z).clone(), label: `Talk to ${name.replace(/^The /, 'the ')}`, range: NEAR + 0.3, weight: 0.7, act: () => this.begin(s, p) };
  }
  begin(s, p) {
    const C = this.level.crew; for (const k of this.level.toys) if (k.invite?.(s, p)) return; const list = C.lines(s); if (!list) return; this.soul = this.first = s; s.chats = true; s.gaze = 4; s.turns = 4; C.next = null; this.game.audio.chirp?.(); let i = 0;
    this.tell.begin(list.map((k) => k[1]), { who: () => this.soul.name, face: () => C.faces[this.soul.who], heard: () => { const q = list[i++][0], o = this.soul; if (q !== o) { o.word = 0; this.soul = q; } q.met = true; q.said ||= 1; this.game.note('cr_' + q.who); this.tell.on.voice = q.P.voice; }, end: () => this.#over(), left: () => this.#over() });
  }
  #over() { const s = this.first, p = this.cat; for (const k of [s, this.soul]) if (k) { k.word = 0; k.gaze = Math.max(k.gaze, 1.5); } s.chats = false; s.turns = Math.min(s.turns || 0, 1.2); this.first = this.soul = null; this.rest = 0.5; p.gaze = null; this.level.crew.quiet = Math.max(this.level.crew.quiet, 2); }
  update(dt) {
    this.rest -= dt; const T = this.tell, p = this.cat, s = this.first; if (!T.on) return; if (s.away || (p.host && p.host !== this.level.drift.paddler) || Math.hypot(p.pos.x - s.f.pos.x, p.pos.z - s.f.pos.z) > FAR || Math.abs(p.pos.y - s.floor) > 2.6 || this.level.parting) return T.stop();
    T.update(dt); if (!T.on) return; for (const k of [s, this.soul]) k.gaze = Math.max(k.gaze, 1); s.turns = Math.max(s.turns || 0, 1.5); this.soul.word = T.word; if (!p.host) (p.gaze ||= new THREE.Vector3()).copy(this.soul.eyes).setY(this.soul.eyes.y - 0.1);
  }
}
