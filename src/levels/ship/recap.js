import * as THREE from 'three';
import { PageScene } from './page.js';
import { wait } from './scene.js';

// Whoever got up too early, or comes back after a few days, can always ask the girl with the notebook: she says what the two of them know so far, and what comes next (inquiry.js, when.js, how.js, why.js).
// She does so at every step at which she is not waiting for the cat with something of her own.

const V = THREE.Vector3;

const SAY = {
  first: 'Take that where it belongs first, and then we can go on.',
  case: {
    2: () => ['I\u2019m writing down what really happened to Tern 1.', 'Start with Dario, because he got her ready. He\u2019s in the cargo hold, in front of the empty airlock.'],
    out: () => ['Dario\u2019s got a screw left over, and he thinks it was his fault.', 'But there\u2019s a screw missing from that fan. Can you bat it over there? It\u2019s on the floor next to him, in the cargo hold.'],
    3: () => ['The screw was from the fan, so it wasn\u2019t Dario\u2019s fault.', 'He said there\u2019s something red in the air vent, next to the empty airlock. Can you catch it?'],
    4: () => ['You\u2019ve found a ribbon!', 'Show it to Dario, because he knows what belongs to the shuttles. He\u2019s in the cargo hold, in front of the empty airlock.'],
    5: () => ['That ribbon was tied to the safety pin from Tern 1, and somebody took that pin.', 'Show it to Noor, because she keeps the list of pins. She\u2019s at the rack with the bags, in the cargo hold.'],
    7: () => ['Somebody took the safety pin out of Tern 1, and that\u2019s why she exploded.', 'I\u2019m still thinking about where to start. I\u2019ll call you.'],
  },
  when: {
    2: () => ['Somebody took the pin after Dario went up for the soup, and before Tern 1 left.', 'Will you lie down under the long table and listen? It\u2019s the one next to the round window.'],
    4: () => ['The log leaves out the early pause, and it says that Matti never called, but he did.', 'Tomek knows who asked for that pause. Will you call him? The telephone\u2019s on the pink wall, next to the dishwashing list. When he answers, just meow.'],
    6: () => ['The captain or the man on watch asked for that pause. But the pin was all the way down in the cargo hold.', 'Will you see if that\u2019s possible? Press the intercom on the bridge, next to the open hatch. Then fly down, touch the hatch of the empty airlock, and fly back up.'],
    7: () => ['One pause is long enough to fly down to the cargo hold and back, because you did it.', 'The survey drone measures everything in the shaft. Can you look at its paper strip? It\u2019s on the gallery, in front of the commons.'],
    9: () => ['Somebody on the bridge took the pin during the early pause.', 'I\u2019m still thinking about where it could be now. I\u2019ll call you.'],
  },
  how: {
    2: () => 'The pin\u2019s still missing, and I think it\u2019s on the bridge. Nobody ever looks on top of the tall rack with the instruments.',
    3: () => 'You\u2019ve found the pin! Show it to Dario first. He\u2019s at the workbench in the cargo hold.',
    4: () => 'You\u2019ve got the pin. Let me see it.',
    5: () => 'The pin was on the bridge, on top of the rack.',
  },
  why: {
    1: () => 'I don\u2019t know why anybody would take it. But Ruth\u2019s all by herself with her letter, on the sofa next to the round window. Will you sit with her?',
    3: () => 'Somebody on board wrote Ruth\u2019s letter. Will you lie down on the keyboard on the bridge, under the big window? It remembers the last thing somebody typed.',
    7: () => 'And I know why somebody took it. They didn\u2019t want Matti to see that the satellite dish is broken.',
  },
  all: ['We know when the pin was taken, where it was, and why.', 'I\u2019m reading it all through once more, and then I\u2019m giving it to the captain.'],
};

export class Recap extends PageScene {
  constructor(level) { super(level, 'recap'); this.told = ''; }
  /** Where the two of them have got to */
  get step() { const L = this.level; return [L.inquiry.n, L.inquiry.out ? 1 : 0, L.when.n, L.how.n, L.why.n].join('.'); }
  /** Is there something in her mouth that has to go somewhere else first? */
  get full() { const L = this.level; return !!(L.dinner.has || L.lint?.has); }
  get lines() {
    const L = this.level, I = L.inquiry, n = I.n, w = L.when.n, h = L.how.n, y = L.why.n, l = this.full ? [SAY.first] : []; if (n < 7) return [...l, ...((n === 2 && I.out ? SAY.case.out : SAY.case[n])?.() || [])];
    if (!w) return [...l, ...SAY.case[7]()]; if (w < 9) return [...l, ...(SAY.when[w]?.() || [])]; if (!h) return [...l, ...SAY.when[9]()]; if (h > 4 && y > 6) return [...l, ...SAY.all];
    return [...l, SAY.how[h]?.(), SAY.why[y]?.()].filter(Boolean);
  }
  target(p) {
    const L = this.level, D = L.drift, J = this.crew.juno, n = L.inquiry.n; if (n < 2 || L.table.n || p.host || this.rest > 0 || D.floating || D.phase !== 'way' || L.farewell?.on || L.farewell?.tale || L.inquiry.free_ || L.home?.up) return null;
    const d = Math.hypot(J.f.pos.x - p.pos.x, J.f.pos.z - p.pos.z); if (d > 2.9 || Math.abs(p.pos.y - J.floor) > 0.6) return null; if (this.told === this.step && !L.case.some((q) => q?.has) && !this.full) return null;
    if ([L.inquiry, L.when, L.how, L.why].some((q) => q.wants && q.target(p)) || !this.lines.length) return null; // she has something of her own to ask
    return { pos: J.f.pos.clone().setY(J.floor + 0.4), label: 'Ask Juno what\u2019s next', range: 3.1, weight: -2.4, act: () => this.with(p, this.#tells(p)) };
  }
  *#tells(p) { const s = this.crew.juno; yield* this.walk(p); yield wait(0.3); const l = this.lines; if (l.length) yield this.say(l); this.told = this.step; this.idle = true; this.look(this.both(s)); yield wait(0.2); }
  left() { this.crew.juno.puts = 'knees'; }
  /** Once she has walked away, she can ask again */
  update(dt) { super.update(dt); if (!this.told || this.on) return; const q = this.cat.pos, J = this.crew.juno; if (Math.abs(q.y - J.floor) > 2 || Math.hypot(q.x - J.f.pos.x, q.z - J.f.pos.z) > 5) this.told = ''; }
}
