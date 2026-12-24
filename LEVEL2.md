# Level 2: The Mountain Hut (plan)

**Status: playable draft, start to finish.** Players can't reach it. Open it with `Play Level 2 (testing).bat`. The website build leaves it out.

While testing, press **N** to skip to the next kind of weather, so you don't have to wait for a storm. The first storm comes about 2½ minutes in.

A cat steps out of a portal onto a snowy mountain in the Swiss Alps. There is one light on the mountainside: a hut, and a man who came up here so that nobody would bother him.

This is the "Alpine Meadow" idea from [LEVELS.md](LEVELS.md), with somebody at home in the shelter.

## The twist: weather

Level 1 has no pressure. Here the mountain sets the rhythm: **play outside while it is clear, get inside when it is not.**

| Phase | About | What the player notices |
|---|---|---|
| Clear | 2½ min | Blue sky, sparkling snow, long views. Go and play |
| Warning | 20 s | Light goes flat, wind rises, choughs fly down the valley, the man rings a bell at his door |
| Storm | 50 s | Whiteout. The hut window glows. The cat gets cold |
| Clearing | 15 s | Sun breaks through onto fresh, untouched snow |

- **Warmth** only appears on screen while the cat is getting cold. The stove, the man's lap and sheltering under a spruce bring it back.
- **There is no losing.** If the cat gets too cold, the man comes out with a lantern and carries it in. It wakes up by the stove, wrapped in his scarf. The scarf stays on for the rest of the level.
- Every storm resets the snow: tracks fill in and the icicles grow back.

## The man

**Urs**, early fifties. Big, bearded, kind, out of practice at talking. The name means "bear".

He speaks English with bits of Swiss German, and the odd word of French, Italian or Romansh. The rule: **a player who knows only English must understand every line.** The Swiss word is obvious from context or he says it again in English, and the speech box shows what it means in small print. All his lines are in `src/levels/alps/lines.js`.

He warms up in steps, and each step is a small scene:

1. **Startled.** He is carving wood by the stove. A cat? At two thousand metres?
2. **Curious.** Keeps his distance, talks to it as if it were a hiker who took a wrong turn.
3. **Milk.** Puts down a saucer and pretends he was going to do that anyway.
4. **Lap.** The cat sits on his knees. He stops carving.
5. **Yours now.** The thing he has been carving all along turns out to be a small wooden cat. *(Not built yet. A line for it: "It was always going to be a cat. I only did not know which one.")*

## The place

- **The hut:** dark logs, snow on the roof, red shutters with a light behind them, smoke from the chimney. One room: tiled stove with a warm bench, table, bunk, cowbells on a beam, a cuckoo clock. A cat can get from the bench to the stove to the roof beams.
- **Around it:** a woodpile, boulders, a frozen lake, spruces and stone pines, a sea of cloud in the valley, and the big peak behind everything.
- **The way out:** a ring of ice on the ridge above the hut.
- **The music:** its own soundtrack of original tunes in an alpine style, with a distant alphorn, zither and hammered dulcimer. It thins out in a storm and comes back with the sun.

## Things to play with

| Where | Toy | In the draft |
|---|---|---|
| Hut | Lap by the stove, once he trusts you | Yes |
| Hut | The saucer of milk | Yes |
| Hut | Bells on a beam, each with its own note | Yes |
| Hut | The door, which starts shut | Yes |
| Hut | Cuckoo clock: catch the bird when it comes out | Later |
| Hut | A wheel of cheese that rolls | Later |
| Hut | Urs's beard, and his socks on the drying line | Later |
| Outside | Icicles along the eaves | Yes |
| Outside | Diving into deep powder | Yes |
| Outside | A snowball that grows as it rolls | Yes |
| Outside | Sliding on the frozen lake | Yes |
| Outside | Making tracks in untouched snow | Yes |
| Outside | Rubbing against a loaded spruce until the snow comes down | Yes |
| Outside | Marmots that pop up and whistle | Later |
| Outside | The sledge, all the way down | Later |
| Secret | Something in the ice cave behind the frozen waterfall | Later |

## Still to decide

- Is the man called Urs?
- Should the wooden cat be the level's keepsake, as the gold collar is in Level 1?
- Does anything live up here besides marmots? A St Bernard, an ibex, a goat?
- One storm in a visit, or a repeating cycle? The draft repeats.
- Is 50 seconds the right length for a storm?

## To check before players get it

- **His Swiss words.** They were looked up, not checked by a speaker. A Swiss German speaker should read `lines.js` once. Least certain: *Glöggli*, *Lueg* and *Piano, piano* (general Italian rather than Swiss).
- **The sound.** The music, wind and bells were measured, but nobody has listened to them yet.
- **Slower computers.** It has only run on one fast PC.

## Making it Level 2 for real

In `src/levels/index.js`, move `alps` from `DRAFTS` to the end of `LEVELS` and take it out of `UPCOMING`. The farm's portal then leads here, and the next website build includes it.
