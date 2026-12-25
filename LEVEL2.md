# Level 2: The Mountain Hut

**Status: built.** Players get here through the portal on the farm. After that they can pick it from the list of levels, on the title screen or in the pause menu.

`Play Level 2 (testing).bat` opens it directly on your own computer, reached or not. While testing, press **N** to skip to the next kind of weather, so you don't have to wait for a storm. The first storm comes a little over 3 minutes in. Press **P** to jump to the one spot from which the secret cave can be seen. Press **U** to make the man ready for his next chapter. None of these keys exist outside testing.

A cat steps out of a portal onto a snowy mountain in the Swiss Alps. There is one light on the mountainside: a hut, and a man who came up here so that nobody would bother him.

This is the "Alpine Meadow" idea from [LEVELS.md](LEVELS.md), with somebody at home in the shelter.

## The twist: weather

Level 1 has no pressure. Here the mountain sets the rhythm: **play outside while it is clear, get inside when it is not.**

| Phase | About | What the player notices |
|---|---|---|
| Clear | 3 min | Blue sky, sparkling snow, long views. Go and play |
| Warning | 20 s | Light goes flat, wind rises, choughs fly down the valley, the man rings a bell at his door |
| Storm | 38 s | Whiteout. The hut window glows. The cat gets cold |
| Clearing | 15 s | Sun breaks through onto fresh, untouched snow |

- **A cat out in the storm loses fulfillment**, a little at a time, until it finds shelter. The points go back to things that can be done again, so the level can always be finished.
- **Warmth** only appears on screen while the cat is getting cold. The stove, the man's lap and any shelter bring it back.
- **There is shelter all over the mountain.** From most places the nearest is about six metres away, and it is marked as soon as the cat is out in a storm.
  - *Fully sheltered:* the hut, the cave, the hollow tree, the small shelter on the Tooth, and nine rock formations with a roof (a slab on two stones, a leaning slab, a boulder jammed between two others). It does not snow in there, and the cat warms up quickly.
  - *Out of the wind:* close beside any larger rock, or under a spruce. Nothing more is lost there, and the cat warms up slowly.
- **There is no losing.** If the cat gets too cold, the man comes out with a lantern and carries it in. It wakes up by the stove, wrapped in his scarf. The scarf stays on for the rest of the level.
- Every storm resets the snow: tracks fill in and the icicles grow back.

## The man

**Urs**, early fifties. Big, bearded, kind, out of practice at talking. The name means "bear".

He speaks English with bits of Swiss German, and the odd word of French, Italian or Romansh. The rule: **a player who knows only English must understand every line.** The Swiss word is obvious from context or he says it again in English, and the speech box shows what it means in small print. All his lines are in `src/levels/alps/lines.js`.

**One chapter a visit.** He has his moment with the cat, goes back to his carving, and takes the next step only when the cat has been out and has come back: at least 25 seconds outside, and more than 11 metres from the door. Being carried in from a storm counts as a visit. If the cat stays in, he mutters about this and that, but the story does not move.

1. **Stranger.** He is carving by the stove. A cat? At two thousand metres? He talks to it as if it were a hiker who took a wrong turn, and puts down milk he was going to put down anyway. No lap. "Now I must carve. Go and look at the mountain. The door knows you now."
2. **The knees.** "You came back. People say they will, and then it is eleven years." The cat may sit on his knees. Then he asks for something: "If you find something out there, show me. Things remind me of things."
3. **Why he is here.** Twenty years of train timetables, a train to the last stop, one summer that became eleven years, and a sister who still puts a plate on the table for him at Christmas.
4. **The ears.** He cannot finish the carving, because he had no cat to look at. The cat sits still in front of him for nine seconds, while he looks up, cuts, and looks up again. "It is a surprise, and you have a very honest face."
5. **Yours now.** He holds out a small wooden cat with the player's own markings. "It was always going to be a cat. I only did not know which one." It goes into the cat's pocket. And he has written to his sister: this Christmas, somebody will sit at the plate.

**The second carving.** Nothing tells the player to go on visiting him, except the line "He is carving again" in the list. If the cat does, the next piece of wood gets a little further each time: a block, a fox on four legs, a fox with a tail. On the fourth visit it is finished, and he gives it away: "The cat has taken me eleven years. The fox was quicker. I had somebody to show it to." It is a find of its own (`fox`) and an achievement. How far he has got is remembered between sessions.

**What the cat brings with it.** Each find reminds him of something from his life, the newest one first, one or two a visit:

| Find | What it makes him think of |
|---|---|
| Gold collar | The gold watch from the railway, which he sold to buy the stove |
| Gold key | His flat in Zürich, with a view of a wall |
| Red scarf | His sister, who believes he is three metres tall, and her letters: come down |
| Penguin card | His own card with a stamp. In the photo he does not smile |
| Grey sock | A pair every Christmas. This one is from the year his sister was angry |
| Santa hat | The tree they had as children, and him next to it with a bucket |
| Fox pup | The station fox, who took the last train every night without a ticket |
| Summit pin | The day he came down from the Tooth and saw an empty hut with one chair |

**He hears what the cat has been up to.** On a visit that brings nothing new in his story, he has something to say about the alphorn, the washing or the sledge if the cat has been at it. Each of them once, and it is kept only as long as the visit to the level lasts.

**The rest of the time:** he notices if the cat sat out a storm somewhere else ("I rang the bell, and then I counted the minutes"). When the portal opens, the wait between visits is 8 seconds, and he says a proper goodbye once his story is told. It is worth 18 points in all, and the level can be finished without it.

**He remembers.** How far the story has got, and which finds he has talked about, is kept like the cat's own finds, so it goes on where it was on another day. "Give everything back" in the pause menu also makes him forget, and the story starts again.

The longer talks wait for a click, like the penguins do. If the cat walks out in the middle, he goes on from there when it comes back. To try the story quickly while testing, press **U** and walk in: his next chapter begins without the wait.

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
- **Around it:** a woodpile, an alphorn on its stand, a washing line, a sledge at the top of the slope, boulders, a frozen lake, spruces and stone pines, a sea of cloud in the valley, and the big peak behind everything.
- **The way out:** a ring of ice on the ridge above the hut.
- **The music:** its own soundtrack of original tunes in an alpine style, with a distant alphorn, zither and hammered dulcimer. It thins out in a storm and comes back with the sun.

## Things to play with

| Where | Toy | In the draft |
|---|---|---|
| Hut | Lap by the stove, from the second visit on | Yes |
| Hut | The saucer of milk | Yes |
| Hut | Bells on a beam, each with its own note | Yes |
| Hut | The door, which starts shut | Yes |
| Hut | Cuckoo clock: catch the bird when it comes out | Later |
| Hut | A wheel of cheese that rolls | Later |
| Hut | Urs's beard | Later |
| Outside | Icicles along the eaves | Yes |
| Outside | Diving into deep powder | Yes |
| Outside | A snowball that grows as it rolls | Yes |
| Outside | Sliding on the frozen lake | Yes |
| Outside | Making tracks in untouched snow | Yes |
| Outside | Rubbing against a loaded spruce until the snow comes down | Yes |
| Outside | The alphorn: blow the snow out, then play. The birds come down for it | Yes |
| Outside | The sledge: down the slope and across the lake. A and D steer, Space jumps off, and rocks do not move | Yes |
| Outside | Frozen washing: five stiff pieces to knock soft again. The next storm freezes them | Yes |
| Outside | An ermine in a white coat: it looks out of eight holes and is always a little faster, and then it dances | Yes |
| Outside | Marmots that pop up and whistle | Later |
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
- One storm in a visit, or a repeating cycle? The draft repeats.
- Is 38 seconds the right length for a storm, and 3 minutes the right time between them? Both are in the first lines of `weather.js`.

## Not checked yet

- **His Swiss words.** They were looked up, not checked by a speaker. A Swiss German speaker should read `lines.js` once. Least certain: *Glöggli*, *Lueg* and *Piano, piano* (general Italian rather than Swiss).
- **Their French.** Written with care, not checked by a speaker. A French speaker should read `french.js` once.
- **The sound.** The music, wind, bells and penguins were made by calculation. Nobody has listened to them yet.
- **Slower computers.** It has only run on one fast PC.
