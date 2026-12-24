# Level 2: The Mountain Hut

**Status: built.** Players get here through the portal on the farm. After that they can pick it from the list of levels, on the title screen or in the pause menu.

`Play Level 2 (testing).bat` opens it directly on your own computer, reached or not. While testing, press **N** to skip to the next kind of weather, so you don't have to wait for a storm. The first storm comes about 2½ minutes in. Press **P** to jump to the one spot from which the secret cave can be seen. Neither key exists outside testing.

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

- **A cat out in the storm loses fulfillment**, a little at a time, until it finds shelter. The points go back to things that can be done again, so the level can always be finished.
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

## The secret: a colony of penguins

*Spoilers.* West of the hut, up the slope, are five snowdrifts that look alike. One of them has a way in, and it only shows from a narrow angle: due west of it, give or take 10 to 15 degrees. From everywhere else it is a mound of snow.

**What gives it away:** muffled trumpeting when the cat is near, a belly-slide track with small footprints, the remains of a fish, and two things Urs lets slip ("I put out cheese for the fox. He is a strange fox. Very flat feet."). The list of things to do only says "Not found yet. Some things only show from one side".

**Inside:** a winding tunnel, then a hall of blue ice with a frozen pool, a shaft of daylight, lanterns, an Eiffel Tower made of icicles, a fish shop, a card office, a nursery, and the broken half of an ice ring.

**The colony:** ten adults and five chicks, from Terre Adélie, the French part of Antarctica. They walked one behind the other, Jean-Luc was in front, Jean-Luc did not look, and they all went through a portal. It closed behind them.

1. **Caught.** Everybody stops and stares. "Halte! Qui va là? Who goes there?"
2. **The story.** Gaston, the president, tells it for as long as the cat stays near.
3. **The test.** Up to the balcony, then down the ice run on your belly.
4. **The card.** The colony gathers, Odile stamps, and the cat becomes honorary penguin number one. The card stays beside the meter.
5. **One of them.** A free sardine, a chat with everybody, chicks that follow the cat about, and as many slides as you like. Urs has something to say about the card, too.
6. **The slide.** With the card in its pocket, the cat can slide down any snowy slope on its belly: sprint, then press C.

The player sets the pace: a line stays up until it is clicked away, and a click while the words are still appearing shows the rest of them.

They speak English with a lot of French in it, under the same rule as Urs: **a player who knows only English must understand every line.** Everything they say is in `src/levels/alps/french.js`. The cave's shape is in `cavern.js`, its look in `cave.js`, what is in it in `grotto.js`, the penguins' behaviour in `colony.js`, the card in `card.js`.

It is worth up to 26 points of the 150 that open the portal, and the level can be finished without it.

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
| Wood | The fox, her den and her pup | Yes |
| Rocks | The Tooth: up the ledges to the summit book, and an ibex | Yes |
| Secret | The penguins under the snow: the slide, the card, the sardine, a hello to each of them | Yes |

## The old wood and the fox

*Spoilers.* The wood is south-west of the hut.

- **The clearing:** a tree with candles, a parcel with a Santa hat that fits a cat, an owl that likes a staring match, and "J + C" carved in a pine.
- **The hollow tree:** a squirrel has furnished it with one of Urs's socks. He would like it back.
- **The fox:** she sits beyond the clearing and calls. She leads the cat to her den under an old pine. Her pup is too scared to come out, and she does not fit through the hole.
- **The pup:** once fetched, it follows the cat everywhere from then on, in every level and on every visit. Press M and it answers. The code is in `src/entities/pup.js`.

## The seven secrets

*Spoilers.* The Santa hat, the grey sock, the carving, the rubber duck in the lake, the bench with the view, a sheep that is a long way from Ireland, and an echo with something extra (meow from high up, in clear weather). They are listed in `secrets.js`.

## Still to decide

- Is the man called Urs?
- Should the wooden cat be a keepsake too?
- One storm in a visit, or a repeating cycle? The draft repeats.
- Is 50 seconds the right length for a storm?

## Not checked yet

- **His Swiss words.** They were looked up, not checked by a speaker. A Swiss German speaker should read `lines.js` once. Least certain: *Glöggli*, *Lueg* and *Piano, piano* (general Italian rather than Swiss).
- **Their French.** Written with care, not checked by a speaker. A French speaker should read `french.js` once.
- **The sound.** The music, wind, bells and penguins were made by calculation. Nobody has listened to them yet.
- **Slower computers.** It has only run on one fast PC.
