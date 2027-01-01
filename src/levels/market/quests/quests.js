// The quests of the market. Somebody asks her, and she takes it on or does not. Not now shuts nothing off: they ask again when she comes back, and all of it hangs on the notice board as well (board.js).
// Whoever just begins with something has taken it on. What is under way, what comes next and where to go is in the log of the level (core/log.js), and there is no second list anywhere.
//
//   id          the name it is kept under: q_<id> is noted when she takes it on. Never change one
//   who         who asks. title, about: what the board and the list say. ask: the question, and what they say to `yes` and to `no`
//   on()        it has begun, also without a word. done(), next(), count(), marks() as in the log
//   act         the thing to play with that is the same
import { FETCH } from './words.js';

export class Quests {
  constructor(level) { this.level = level; this.game = level.game; this.list = []; this.heard = new Set(); for (const q of atTheStalls(level)) this.add(q); }
  get(id) { return this.list.find((q) => q.id === id); }
  taken(id) { return this.game.noted('q_' + id); }
  add(q) {
    const G = this.game, L = this.level, act = q.act && L.activities.find((a) => a.id === q.act), done = q.done || (() => act.got >= act.cap), begun = () => this.taken(q.id) || !!q.on?.() || (!!act && act.got > 0) || done();
    this.list.push(q); L.log.add({ id: q.id, act: q.act, title: q.title, from: q.who, about: q.about, watch: true, begun, done, next: q.next, count: q.count, marks: q.marks || (() => L.log.marks(L.log.goals.find((g) => g.act === q.act))), get first() { return !!q.first && !G.noted('q_' + q.id); }, offer: () => !begun() && (this.heard.has(q.id) || G.noted('board')), take: () => this.take(q.id) }); q.begun = begun; q.over = done; return q;
  }
  /** Can it still be taken on? */
  free(id) { const q = this.get(id); return !!q && !q.begun(); }
  /** What she has said yes to is what she wants to do next, so she follows it */
  take(id) { if (this.free(id)) { this.game.note('q_' + id); this.game.audio.trill(); this.level.log.follow(id); } }
  /** The question, for somebody who is talking to her (see Stall.begin). Nothing if she has taken it on already */
  ask(id) {
    if (!this.free(id)) return null; const q = this.get(id); this.heard.add(id);
    return { ask: q.ask, answers: [{ label: 'Take it on', then: () => { this.take(id); return q.yes; } }, { label: 'Not now', then: () => q.no }] };
  }
}

/** What there has always been to do at the stalls, and the dog under the table */
function atTheStalls(L) {
  const G = L.game, got = (id) => L.activities.find((a) => a.id === id).got, E = () => L.errand, at = (pos, label, r) => [{ x: pos.x, z: pos.z, label, r }], N = (k) => G.noted(k), third = (id, n) => () => [Math.min(n, Math.ceil(got(id) / (15 / n))), n];
  return [
    { id: 'chestnuts', act: 'chestnuts', who: 'Nea Costel, at the fire', title: 'Hot chestnuts', about: 'Some chestnuts jump right out of the pan, and they are too hot to pick up. In the snow they cool down.',
      ask: 'The ones that jump out are too hot to pick up. Will you roll a few of them through the snow for me?', yes: ['Good, four will do.'], no: ['No hurry, they will go on jumping all night.'], next: () => (L.nuts.find() ? 'Push the hot chestnut through the snow until it stops steaming' : 'Go to the fire. The next hot chestnut will soon jump out of the pan'), count: () => [Math.ceil(got('chestnuts') / 4), 4] },
    { id: 'favors', act: 'favors', who: 'Nea Costel, at the fire', title: 'From stall to stall', about: 'Everybody in this corner is short of something, and nobody can leave the stall, but a cat can.', on: () => N('warm'), done: () => N('lit'),
      ask: 'Everybody in this corner is short of something tonight, and nobody can leave the stall, but you can. Will you go round for us?', yes: ['Begin with Toma, the potter. He has had his hands in wet clay all evening. Take him a chestnut, one that has cooled down.'], no: ['Think about it, because we are here until late.'],
      next: () => { const e = E(), k = e.has, t = k && e.things[k]; if (e.hangs && !N('lit')) return 'Hang the last ball on the dark tree'; if (!N('warm')) return k === 'nut' ? 'Bring the chestnut to Toma, the potter' : L.nuts.find(true) ? 'Pick up the chestnut that has cooled down, and take it to Toma, the potter' : 'Cool a chestnut down in the snow and take it to Toma, the potter'; if (t) return k === 'ball' ? 'Hang the last ball on the dark tree' : `Bring ${t.what} to ${t.name}`; for (const n in e.things) if (e.things[n].ready()) return e.things[n].moved ? `Fetch ${e.things[n].what} from where you have put it down` : FETCH[n]; return ''; },
      count: () => [['warm', 'rung', 'tied', 'fed', 'gloved', 'woolly', 'strung', 'lit'].filter(N).length, 8], marks: () => { const e = E(), m = e.markers()[0]; if (m || N('warm')) return m ? at(m.pos, m.label) : []; const cold = L.nuts.find(true), hot = L.nuts.find(); return cold ? [{ x: cold.pos.x, z: cold.pos.z, near: 1.5, label: 'A chestnut to carry' }] : at((hot || { pos: L.nuts.front }).pos, 'Chestnuts', 3); } },
    { id: 'plate', act: 'plate', who: 'Toma, the potter', title: 'Prints in the clay', about: 'A plate turns on his wheel, flat and still soft. Six prints all the way round, and it goes on the shelf.',
      ask: 'Shall we do two of them? If one goes wrong, I smooth it out again.', yes: ['Good. There is no hurry, it comes round again.'], no: ['Then just watch, because that is how I learned it, too.'], next: () => 'Sit at the wheel and put six prints on a plate, side by side', count: () => [Math.floor(got('plate') / 7), 2] },
    { id: 'glass', act: 'glass', who: 'Ilinca, who paints the glass balls', title: 'The glass balls', about: 'Eight glass balls hang on long threads, and each of them rings differently. She sings, and somebody has to play it after her.',
      ask: 'I know three songs that fit. Will you play them with me?', yes: ['Good, but first you listen.'], no: ['Then stay and look at them for a while.'], next: () => 'Listen to Ilinca and tap the balls in the same order', count: () => [got('glass') >= 20 ? 3 : got('glass') >= 10 ? 2 : got('glass') >= 4 ? 1 : 0, 3] },
    { id: 'parcels', act: 'parcels', who: 'Smaranda, at the gingerbread', title: 'A paw on the string', about: 'She ties her parcels on her own, and the string always slips.',
      ask: 'There are five more to do. Will you lend me a paw?', yes: ['Wonderful, here comes the first one.'], no: ['Another time, then, they will not run away.'], next: () => 'Hold the string for Smaranda until she says gata', count: third('parcels', 5) },
    { id: 'wool', act: 'wool', who: 'Baba Reghina, who knits', title: 'Yarn on the run', about: 'Her yarn rolls away, one ball after the other, and her knees will not go after it.',
      ask: 'Will you bring it back to me? You only have to push it along the thread.', yes: ['Good, I will hold the other end.'], no: ['Then sit with me a little, it is not going anywhere.'], next: () => (L.wool.hot ? 'Follow the thread and push the ball back to the basket' : 'Baba Reghina knits on, and the next ball will not be long'), count: third('wool', 3), marks: () => { const y = L.wool.hot; return y ? at(y.pos, 'A ball of yarn') : at(L.wool.head, L.wool.name); } },
    { id: 'cheese', act: 'cheese', who: 'Bade Ion, with the cheese', title: 'The rind behind the dog', about: 'Ursu sleeps beside the cheese, and behind him lies a rind that he has forgotten.',
      ask: 'Do you want to try it? I will put a new one there each time, until I have none left.', yes: ['Good, but go softly, then.'], no: ['That is probably wise, because he is a big dog.'], next: () => (L.cheese.phase === 'awake' ? 'Ursu has woken up. Keep still or step back until he snores again' : L.errand.has === 'rind' ? 'Come away from the dog with it, and walk only while he snores' : !L.cheese.free ? 'Bade Ion puts down another rind. Wait a moment, a few steps away from the dog' : 'Take the rind from behind Ursu. Walk while he snores, stand still when he goes quiet'), count: third('cheese', 3) },
    { id: 'top', act: 'top', who: 'Matei, at the wooden toys', title: 'The spinning top', about: 'It is made of beech, hard and heavy. It wanders over the board, and at the rim it falls.',
      ask: 'I want to know how long it can run. Will you keep it going?', yes: ['Good, are the paws ready?'], no: ['Then come back later, because I am here all evening.'], next: () => 'Keep the top on Matei\u2019s board turning', count: third('top', 3) },
    { id: 'kevin', act: 'kevin', who: 'Viorica, at the candles', title: 'Under the table', first: true, about: 'Somebody is whimpering under the table next to the candles, and every rocket makes it worse.', on: () => N('kev_near') || N('kev_heard'), done: () => L.under.won,
      ask: 'Do you hear that? Somebody has been whimpering under the table next door since the first rocket, and I cannot leave the candles alone. Will you go and look?', yes: ['Slowly, though, because whoever it is has been frightened enough.'], no: ['I will keep listening, then.'],
      next: () => (!N('kev_near') ? 'Look under the small table between the candles and the sleeping dog' : L.under.lead ? 'Lead him out from under the table' : N('kev_calm') ? 'Sit with him, and lead him out when it is quiet' : 'Creep under the table and stay with him until he stops shaking'), marks: () => [{ x: L.under.mid.x, z: L.under.mid.z, label: 'Under the small table', near: 1.6 }] },
  ];
}
