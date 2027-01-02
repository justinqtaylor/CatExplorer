# Level 4: The Christmas Market

**Status: built.** The portal of Salt Cay leads here. To open it directly while testing, double-click `Play Level 4 (testing).bat`. The packed market in front of the tower is finished, with seven stalls where the cat has something to do. South of it, up to the fronts of the houses, lies the open part of the square: two games, a merry-go-round that has stopped for the night, and three rows of closed huts to walk around and climb.

A night in December in Sibiu, in Transylvania, Romania. It has snowed, the lanes between the huts have been trodden to brown slush, and the wet stones show every lamp a second time. The market stands on Piața Mare, the Great Square: wooden huts side by side, smoke from a chestnut pan, people with red mugs in their hands. Above the roofs stands the Council Tower, and the attic windows look down like half-closed eyes.

The other levels are big and open. This one is **full in the middle and quiet around it**. Between the open stalls every lane bends, and behind each bend the next lit counter is already in sight. Whoever has had enough of that turns around at the entrance: there the lanes are wide, nobody sells anything, and she can run.

## The twist: small favors

The mountain made the cat go indoors, and the sea gave and took. Here **the market is held together by favors, and she carries them.** A cat goes everywhere and sees everything, the people cannot leave their stalls. So something small goes from hand to hand in her mouth, and each thing leads to the next person.

| | From | To | What it is good for |
|---|---|---|---|
| 1 | A hot chestnut out of Nea Costel's pan | Toma, the potter | His hands are cold from the clay |
| 2 | A clay bell from Toma | Nea Costel | Nobody hears him when a batch is done |
| 3 | A roll of red string from beside the fire | Smaranda, gingerbread | She ties her parcels with it, and hers is nearly used up |
| 4 | A gingerbread heart | Baba Reghina, wool | She has been knitting since noon and has not eaten |
| 5 | A mitten she has knitted | Bade Ion, cheese | He has lost his in the snow. The two of them have not spoken for eleven years, because of a ram (see "The eleven years" in LEVELS.md). The next time the cat sits with her, they have |
| 6 | A tuft of raw wool | Matei, wooden toys | A coat for a wooden sheep |
| 7 | A new handle for a fine brush | Ilinca, glass balls | Hers broke this morning |
| 8 | The last painted ball | The tree in front of the tower | It stays dark until the last ball hangs. Then its lamps go on |

- **Nothing is explained in advance.** The people say what is missing. A marker shows the way only while she is carrying something.
- **What has been given stays.** From then on the bell really rings when a batch is done, the wooden sheep wears its coat, Ion wears the mitten, the plate with her paw prints stands on the shelf, the tree is lit. All of it is remembered from one visit to the next, and "Give everything back" in the pause menu clears it.
- **Nobody has to.** Everything is open from the beginning. The goal is 140 of 313 points, and every stall can be played without the others.

## The map

One meter in the game is one meter on the square. The outlines of the houses follow OpenStreetMap, the heights and fronts follow photographs. North is up. Numbers are the stalls with something to do.

```
 x (meters)     46        51        56        61        66        71
 z = -52                                               [ arch, COUNCIL TOWER ]
 z = -46        low house with arcades        * tree
 z = -42            honey (57)                 table     wine (70)
 z = -39       (7) toys (52)         tea (61)      (8) glass balls (67)
 z = -35     spoons (50)                              (6) cheese, the dog (66)
 z = -32               baskets (55)  (2) potter (58)     jam table, Kevin (66)
 z = -29    (5) wool (49)    (1) chestnuts (56)      candles (64)
 z = -24        grill (51)                         hats (61)
 z = -21                                     (4) gingerbread (59)
 z = -17            cozonac (53)              wine (60)
 z = -14        wreaths (51)      START (57)       rugs (62)
 z =  -9              chocolate (53)   dried fruit (60)
 z =  -8                                                merry-go-round (71)
 z =  -2   closed huts, first row (45, 50, 54)
 z =   1                                  tin cans (63)   Ana (68)
 z =   5   closed huts, second row (42, 47, 52)                 Mihai (75)
 z =  11      closed huts, third row (51, 56)          the slide (66 to 78)
 z =  14 to 22                 house fronts, with a gate (67)
```

Seven more closed huts stand behind the open ones, three in the east (72) and four in the west (43).

| | Measure |
|---|---|
| The square | about 142 × 93 m, as in reality |
| The market | about 25 × 42 m, in front of the Council Tower |
| The open part | about 40 × 25 m, south of it, and a way of 2 m around the back of the market on both sides |
| Huts | 21 open ones (7 with something to do, 14 more with goods and a seller), the one with the tin cans, and 15 closed ones to walk around and climb |
| The two lanes | 38 m and 29 m long. Both leave the entrance, one goes straight to the tower, the other round the back of a block of huts, and they meet again under the tree |
| Between two counters | 2.6 to 3.6 m |
| A hut | 2.6 to 3.2 m wide, 2.0 to 2.3 m deep, ridge at 3.2 m, counter at 0.96 m |
| The tower | 13th century, square, with a dark cap. The arch under it is 3 m wide, and it is the portal |

In the gaps stand crates, sacks, firewood, folded tables, a hand truck, a ladder, bins, barrels, fir trees for sale, cardboard boxes, cables under mats and heaps of shoveled snow. `tools/market/plan.py` holds every place.

## The seven stalls

No action comes twice, neither from this level nor from the other three.

| | Who | What the cat does there |
|---|---|---|
| 1 · *Castane coapte*, chestnuts | **Nea Costel**, 67, broad, slow, gray mustache, sheepskin vest. *Nea* is what you call an older man you know well | **Hot chestnuts**: every few seconds one jumps out of the pan, too hot to hold. She bats it through the snow, it leaves a melted trail, and when it has stopped steaming she can pick it up. **A place by the fire**: once a visit he tells one short, true thing about the square. Five of them |
| 2 · *Olărie*, pottery | **Toma**, 41, from Horezu, quiet, watches his hands more than his visitors | A flat wet plate turns in front of her. A click puts a paw on it. Six prints, none on top of another, and the plate goes on the shelf as she made it |
| 3 · *Globuri de sticlă*, glass balls | **Ilinca**, 32, red jacket, paints and hums | Eight balls on long threads ring differently. Ilinca sings a few notes, the cat walks along the counter and taps them in the same order |
| 4 · *Turtă dulce*, gingerbread | **Smaranda**, 45, always in a hurry | Tying parcels. She holds the string down with her paw while Smaranda makes the bow, and lets go when Smaranda says *gata*. Too soon and it springs open, too late and the paw is part of the parcel |
| 5 · *Lână*, wool | **Baba Reghina**, 74, sits outside on a stool and knits | A ball of yarn has run away. The thread lies through the lanes, round crates and barrels, and leads to it. She follows it and rolls the ball home |
| 6 · *Brânză de oaie*, sheep's cheese | **Bade Ion**, 57, shepherd from the Mărginimea, says five words an hour, and **Ursu**, his big old dog, asleep in the straw | A rind of cheese lies behind the dog. She creeps along him, but only while he snores. When he goes quiet he is listening |
| 7 · *Jucării din lemn*, wooden toys | **Matei**, 24, carves better than he sells | A top spins on a round board and wanders. Light taps from the left or right keep it turning and away from the rim. 12, then 18, then 25 seconds |

Nobody has a name in the game until they have said it themselves.

**Between the stalls** are 43 visitors in Photo and High, 33 in Medium and 16 in Low, and a seller at each of the other huts. Some stand at the barrels with a mug, some look at the goods, a father has his son on his shoulders, a mother holds her daughter by the hand, the others stroll along the lanes, stop at a counter and go on. They step round the cat or wait for her. Twelve bodies with their own coats, hats, scarves, hoods and boots, and every coat has its own color, so that nobody stands next to a double.

**The thread.** Whoever has the old spellbook from the rooms under the honey and has rolled all three balls back into the basket can show the book to Baba Reghina. She knows how the clasp opens and which page can still be read: *Firul*, the thread. A paw on the page, a small light goes once round the cat, and she has a spell for every level: on T a ball of glowing yarn rolls ahead of her to the nearest thing in the list that she has not played with yet, and its thread shows the way. T again winds it up. She may say *Not now* and come back whenever she likes (`lesson.js`, `src/entities/thread.js`). The thread knows secrets as well. When one of them is close by, or when nothing in the list is new any more, the yarn is silver instead of gold, it stops a few steps short, and nobody says what it is. The next time it is something from the list again. If the thing is on another floor, the ball takes the stairs, and it goes through a door that a level hands it as `flap`. If there is no way at all, it says so. What it knows in each level is in that level's `hidden.js`. The ring on Salt Cay, diving, the caverns, and everything that only happens when a friend is along must never be in there.

**The other cat** sleeps on a lambskin beside Baba Reghina, as she does in every level, and there is room for two (10 points).

## The open part

### Two games

| | Who | What the cat does there |
|---|---|---|
| **The tin cans** (15 points) | **Doru**, in the stall with the striped cloth. *Doboară conservele* means: knock down the cans | She sits on the counter, a rag ball swings from left to right in front of her, and a click pushes it off. Three balls, and all the cans have to be off their feet. Three rounds: a small tower, a large one, three groups beside each other. If some are left he stacks them again, and after a miss the ball swings a little slower |
| **Out of the air** (15 points) | **Ana** and her brother **Mihai**, behind two walls of snow | They throw ten snowballs, high, in turns. A shadow on the ground shows where each one comes down. Five caught is a good round, and three good rounds are enough for the whole evening. She is free all the while: whoever runs away has stopped playing |

After the last round there is a thank-you, and later only the question whether she would like to play once more, without points.

The two children have also polished **a slide of ice** into the snow (66 to 78). She has next to no hold on it, and when she goes a good part of it in one go, they call over to her. There is nothing to win there.

### Behind the closed huts

Fifteen huts have their shutters down, with a lock, snow on the counter and here and there a note. In front of one of them, the last one in the first row (54, 2), a woman sells smoked meat from a table, see *The scale*. All of them can be walked around. Most have a crate, a counter or a stack of firewood beside them to climb up by, and the others can be reached with a jump from the roof next door. Nine small things are hidden there and on the open square (3 points each, 27 in all). Each is found by going there. Nobody asks for them, except for one: the red ball that Mihai has kicked onto a roof. She pushes it down, and then the children have it back.

<details><summary>Where the nine are</summary>

| | Where |
|---|---|
| A light in a closed window | Second row, the back of the hut on the right (51, 7) |
| A bowl of milk and a crate with a blanket | Between the third row and the house (51, 12) |
| Five sleeping sparrows | Under the lamp behind a hut in the west (41, -23) |
| A saddle | On the merry-go-round |
| Icicles that ring | Under the counter of the last hut (56, 10) |
| A warm grating | At the foot of the house in the south (72, 19) |
| The best view | On the roof of the first hut (45, -2) |
| A wooden sheep | In the big heap of snow (77, 6) |
| The red ball | On the roof of the middle hut in the first row (50, -1) |

</details>

The code: `src/levels/market/wide/`.

### The scale

Added on 2027-01-02. `src/levels/market/scale.js` (table, scale, goods, what one can do), `src/levels/hock.js` (the ham hock, also used on board), `TRIES.smoke` in `lines.js`, the sign of the hut in `wide/words.js`.

The cat sits down on one pan of an old scale, and the woman puts smoked meat on the other until the beam is level. A and D choose between an iron weight (1), a ring of sausage (2), bacon (3) and a ham hock (4); a click puts it on or takes it off again. Cali weighs 7 and Tabby 8, so the ham hock is always part of it. Then the woman gives her the ham hock (*ciolan afumat*), and it stays in her pockets. If she hops off while it is being handed over, she has it all the same. After that, every time it is level she gets a small piece to eat.

- It is a find, not a quest: no points, no marker, nothing in the list, and nothing says what the ham hock is for. That is only to be seen on the ship, see LEVEL5.md, *The ham hock*.
- Notes: `scale` (has sat there once), `hock` (has been given one). She gets one whenever she has none in her pockets and the ship does not have one yet (`+ham_in` among the notes of Level 5, read with `recall`), so games that are past the market can come back for it.
- Nothing is claimed about the real market. Bean soup with smoked ham hock is a dish of Transylvania: [recipe](https://www.bzi.ro/ciorba-de-fasole-cu-ciolan-afumat-reteta-ardeleneasca-traditionala-5155621), [TasteAtlas](https://www.tasteatlas.com/ciorba-de-fasole-cu-afumatura).

### An old chest

Behind the closed hut on the western side that one comes to first (`wide/chest.js`), with a lantern in the snow beside it. It is black with soot, and one can just see that something is painted on it. With the sponge from Level 3 (`sponge` in her pockets) she wets it in the snow and wipes, with W, A, S and D, and the picture comes out just where she has wiped: tulips, birds, the year 1847, and in the middle a cat who looks like the one in the game. Once nine tenths can be seen the rest clears by itself (8 points, note `chest`). It can be left and gone on with. Without the sponge it only stands there.

The lantern uses the one lamp of the market that may stand anywhere (`uGlow`, otherwise the fire drum, or the lantern of the stable): `#fires` in `index.js` gives it to whichever of the two lanterns is nearer.

Painted chests with flowers, birds and a year were given to brides all over Central Europe in the 19th century. That the Saxons of Transylvania had them is from memory and has not been checked against a source, and the cat is invented.

## Things to have a go at

Eight small scenes at the stalls ("Worth a try", 28 points). The first time it works (2 points), the second time it could not go better (4 in all). Nothing is left to chance, and nothing can go wrong for good. There were stats, a die, experience and levels here for a while. They are gone since 27 December 2026, because they got in the way of playing.

| | The first time | The second time |
|---|---|---|
| **Look hungry** at the grill (51, -24) | A piece that has split | A whole *mic* on a plate |
| **Walk along the counter** with the hot wine (60, -17) | One mug rocks. She may stay in the warm corner beside the kettle | He notices her only when she lies there, and strokes her |
| **Push the sled** that has frozen to the stones (57, -19) | It slides two and a half meters | She rides on it all the way to Nea Costel, who has been waiting for the chestnuts. It stays there |
| **Sit right in the heat** at the fire (56, -27) | A peeled chestnut | The best one, from the very bottom |
| **Open the carved box** on Matei's counter (52, -39) | First the end, then the lid: a wooden mouse | There is a drawer in the bottom that even Matei did not know about, and a cat in it. She stands beside the box from then on |
| **Knead the clay** at Toma's feet (58, -32) | It gets soft. Later a small cup stands there | He makes a bird to whistle on out of it, plays it, and keeps it on the board |
| **Watch the dog** (66, -35) | A ring shows how long he will snore, or listen, until she has the rind | He is dreaming, his feet run, and for 26 seconds nothing wakes him |
| **Look up at the roofs** (57, -35) | A light goes past behind one of the windows | Both windows blink, slowly, and she blinks back. Nea Costel has something to say about it |

One achievement belongs to it: *It did blink*, for the windows in the roof. The code: `src/levels/market/tries.js` and `tries2.js`.

## Places to curl up

Fourteen places. Seven were there already: at the fire, beside the knitting, with the other cat, on the warm blanket, on the warm grate, and two down in the tomb, which the list does not give away before it is open. Seven are new: the pile of rugs, the lambskin on the bench in front of the tower, the green sleigh on the merry-go-round, the top bale behind the dog, the big basket, the crate of wood wool next to the glass balls, and an empty box beside a closed hut. Two points for each and four for the last one. The list on the quest page names the ones she knows and says roughly where the others are. The code is in `src/levels/naps.js` (the quest, how she lies down, and shapes such as a hollow or a blanket) and in `market/beds.js` (the places).

## Under the counters

She can jump over every counter. **Seven huts** have something on the side where nobody looks (18 points, `src/levels/market/under/finds.js`): a mouse asleep in a basket, last winter's ornaments, a warm brick under a blanket, somebody's supper, a tin with old coins (one of them, 50 old lei, rolls out and is hers to keep; she can leave it with Jake Wildwood in Level 6), a strip of rug for her claws, and the glass ball that Ilinca misses.

**Under the honey.** In the hut with the honey an old iron lever sticks out of the floor, half behind a crate. A paw on it opens a trapdoor, and it stays open. Eleven steps go down to a passage, a room with a brick vault and a stone coffin, and through a gap in the wall to a small last room. Nothing gives this away before she has found the lever.

| Down there (24 points) | |
|---|---|
| The loose stone in the passage | A bronze coin behind it |
| The end of the coffin | *D M*, two letters that can still be read |
| The niche | Just wide enough for a cat |
| The lamp on the floor | A blanket. Somebody looks after this place |
| The clay bird | It rattles |
| The crack between fallen stones | Something glints in there, and no paw gets in. With the lizard along, it slips in and comes out with **a silver ear clip**, about 1,800 years old, for her left ear |
| The book between the stones | Three pulls, and she has **an old spellbook** with a ball of yarn on the cover. The clasp is stuck. Baba Reghina knows it, see "The thread" |
| The mouse | It comes out when she keeps still, and shows the gap in the wall |
| **The brick in the last room** | A cat stepped on it while the clay was soft. She lays her paw in the print. Achievement: *Paw to paw* |

**Old paintings (surprise, no hint anywhere).** On four places of the walls some plaster has stayed. In the light of the orb from Level 5, close to it, one can see that there is something on it: a vine beside the gap, a partridge beside the clay bird, a peacock behind the lamp on the floor, and in the last room, low down, a cat. The orb stops there, she wipes the dust off with a paw, and from then on it can be seen a little without the orb, too. One point each. Nobody says anything about the cat. `under/painting.js`, drawn in `under/pigment.js`, laid on the stones by `painted` in `under/tomb.js`.

When she comes back up, the beekeeper tells her who fills the lamps. Buddies come along. The coffin is closed and stays closed.

**What is true:** Roman coins have been found in Sibiu, and Cedonia, a Roman place, is thought to have been close by, though nobody has proved where. The shape follows real tombs on the lower Danube: Silistra (3.3 by 2.6 m, stone walls, brick vault) and Mangalia (steps, a passage under slabs, a low door closed with one stone). *D M*, *dis manibus*, stands on thousands of Roman gravestones, and Roman bricks with the prints of cats and dogs are in many museums. **What is made up:** this tomb. None is known under the square. The rest of the inscription cannot be read, on purpose, so that nothing is passed off as a real one.

## How things end

- **Every quest and every stall has an end.** Whoever has asked her for something says thank you when it is done (`done` in `lines.js` and `words.js`, noted as `thx_...`), Smaranda and Bade Ion have something to eat for her as well, and then she hops down. On later visits there is only a word, or the question whether she would like one more round. Nobody goes on asking.
- **Every talk and every seat can be left at any time**, and how is shown to the left of the meter: Space. Walking off works too.
- **Kevin** decides nothing by chance. What counts is the moment: led out while a rocket is in the air, or just before one, he turns back once.

## Quests

People ask her for something, and she takes it on or says "Not now". Nothing is lost by that: they ask again when she comes back, and all quests hang on the **notice board** at the way in as well (left of the lane, *Anunțuri*). Whoever just begins with something has taken it on. Several can be open at once, she follows one of them, and all of it is on the page **Quests** (Q). Whoever comes in for the first time is shown the way to it.

W and S (or the wheel) go through the answers, a click takes one, and walking off to the side closes it.

| Quest | Who asks |
|---|---|
| Hot chestnuts | Nea Costel |
| From stall to stall (the eight favors) | Nea Costel |
| Prints in the clay | Toma |
| The glass balls | Ilinca |
| A paw on the string | Smaranda |
| Yarn on the run | Baba Reghina |
| The rind behind the dog | Bade Ion |
| The spinning top | Matei |
| Under the table | Viorica, at the candles |
| A ball on the roof | Ana and Mihai, on the snow |

The code: `quests/quests.js` (all of them, and what is asked), `quests/board.js`, `quests/giver.js` (somebody in one of the other huts who asks for something), `quests/words.js`. Between the lines of a conversation there can be a question with answers, see `Stall` in `stalls.js`. The notes of the level keep `q_...` (taken on) and `board` (she has read it).

## Kevin

A town that is getting ready for Christmas lets off rockets, and there is a dog who cannot bear it. He has crept under a trestle table with jam, beside the candle hut, and shakes. **He is a real dog**, made after photographs: a small, shaggy, white and golden mix with dark tips on his ears, a black nose, a collar and three tags. He is a little bigger than the cat, and once he has got over his fright he hardly ever stands still.

Getting him out takes patience, not skill (15 points):

1. **Creep closer** (4 points). She creeps under the table, but only while it is quiet. When a rocket whistles she has to lie still until it has banged. If she moves, he shrinks back and she loses a little ground.
2. **Stay with him** (4 points). She lies down beside him. Every time it bangs she can press close, and he shakes a little less.
3. **Lead him out** (7 points). When he is calm, and best when no rocket is due, she walks ahead and he comes after her. If the moment was a bad one, one more rocket sends him back under the table, and he tries again by himself.

Whether he comes along at once depends on the moment: led out while a rocket is in the air, or just before one, he turns back once and tries again. It never shuts him out.

She can stop at any time. That she has been nose to nose with him (`kev_near`) and that he is calm (`kev_calm`) stays, also when the page is loaded again. While he is still under the table there is a rocket now and then, more often when she is near. Afterward there is one every few minutes.

**As a buddy** he goes wherever she goes, in every level. When she stands still he runs circles around her, bows, wants to play, sniffs, digs, rolls on his back, chases birds without ever getting one, and runs ahead to see what is there. He never pushes her: if she walks at him, he steps aside. When she sits in a lap or rides something he waits beside it, and beside water he waits on dry ground. Loud noises (rockets, the noon gun and the plane on Salt Cay) send him to her side, and he presses against her until it is over. Press M and he answers. When he stays at home, he lies beside the jam table.

**Sheep** (`src/levels/farm/herd.js`, through `levels/visits.js`, note `v_herd`). When she comes near the flock on the farm with him, he runs out round it in a wide curve, lies down on the far side, and brings the sheep to her at a walk. If she walks on, he brings them along behind her, and after a few quiet seconds he is done and comes back. Nobody explains it, there is no goal, and the 5 points are paid once. After that he only does it when she meows near the flock, or again after a quarter of an hour. As soon as she rides a sheep, runs among them or leaves the field, he stops and they are hers again. If that happens before he is done he tries once more by himself after a minute and a half, and then waits until he is called. `Flock` in the same file is what the sheep do meanwhile, and `farm/toys.js` asks it for each of them (`level.flock.herd`): never faster than a brisk walk, and never out of their field.

**The unicorn hat** (`src/entities/kevinHorn.js`). Foam, a gold thread and a pink elastic band. When she comes out of the ring on Salt Cay with him, he jumps out a moment after her with it on his head (`#kevin` and `#leaps` in `beach/corn/index.js`). The first time he shakes, sits down and squints up at it. From then on he has it in every level: `kev_horn` in `game.said`, which is counted over all levels. Whether he wears it is `outfit.horn` in the settings, and the switch for it is on the pause screen below his harmonica. `gears` in `core/buddies.js` lists everything of that kind, and a new one only needs `name`, `from`, `on`, `yes`, `no`, `icon` and `flip()`. It is soft: it bobs when he runs and folds over when he rolls on his back.

### Two buddies at a time

Two can come along at once, chosen on the pause screen. Whoever is called third takes the place of the one who has been along the longest. Every two of them do things together that they do with nobody else, while the cat stands or sits around. A scene comes about once a minute at most, each one is seen before the first comes again, and as soon as she walks off it is over.

| | What they do |
|---|---|
| **The fox pup and Kevin** | They chase each other and change roles. The pup stalks his tail. They pull at two ends of a stick. The pup curls up against him to sleep |
| **The fox pup and the anole** | The pup stalks the lizard, who is not impressed. The lizard sits on the pup's head like a hat. One goes up and down on his arms, as lizards do to say hello, and the pup takes it for a dance. The pup rolls up, and the lizard lies down on the warm fur |
| **The anole and Kevin** | The lizard walks up his nose, he squints at him, and then he must not move, because somebody is sitting between his ears. The lizard goes to bed in his coat until only the head looks out. He is too loud, and the lizard turns dark and makes himself flat until he has understood |

## What could still come

These huts already stand there with their goods and a seller. What the cat could do at them:

| | What the cat does there |
|---|---|
| *Lumânări*, candles | A lantern on the ground throws her shadow on a white wall. The nearer she goes, the bigger it gets, until it is as tall as a house |
| *Căciuli*, fur hats | She curls up on the shelf between the hats. When a customer reaches out, she keeps her eyes shut and her tail in |
| *Cozonac secuiesc*, cake from the spit | The cakes stand upright to cool, like a small town of towers. She weaves through without tipping one |

And farther off, in the background today: the carol singers with the paper star, the goat dance, the ice rink, the carousel, painting behind glass, the stairs up into the Council Tower, and through the arch the Bridge of Lies.

## The Photo setting

The market is built for Photo first, and High, Medium and Low show the same place with less. All of its light comes from the market itself: lamps under the roofs, strings of small bulbs, floodlights at the foot of the houses, one pan of embers. That light was calculated beforehand in Blender and lies in pictures and in the corners of the things, so all four settings share it. Whatever moves (people, cat, dog, chestnuts) takes its light from a grid of points in the air. Photo adds a mirror for the wet stones, deeper cobbles, more snow in the air, real hair on the lambskin and pictures twice as sharp.

There are two sets of files: Photo loads the large one (`world.bin`, `s*`, `l_*`, `v_*`), High, Medium and Low the small one (`world_m.bin`, `m*`, `n_*`, `m_*`).

| | Photo | High, Medium, Low |
|---|---|---|
| Huts, goods, houses, ground | 7.9 MB | 6.9 MB |
| Scanned surfaces, shoe prints | 5.1 MB | 2.0 MB |
| Light | 1.7 MB | 0.8 MB |
| People | 5.6 MB | 4.5 MB |
| **Together** | **20.3 MB** | **14.2 MB** |
| of that the open part, which comes last (`world2*.bin`, `*near2`, `*ground2`, `*ground3`, `*tracks2`) | 2.4 MB | 1.8 MB |

On top of that come 1.6 MB that every level needs: the code and the cat.

The code is in `src/levels/market/`, the people in `src/entities/stallholder.js` and `src/entities/ursu.js`, the files in `public/photo/market/`, the tools in `tools/market/` and `tools/people/`. After moving a stall, a wall or a lamp, the light has to be calculated again, see [tools/market/README.md](tools/market/README.md).

## What is true to the place

- **The square**, its size, the white parish house, the low house with the arcades, the Council Tower with its clock, the arch, the yellow house, the pattern of light and dark stones, the lamps with four arms.
- **The market**: the wooden huts, the strings of lamps that hang from a mast like a tent, the big cone-shaped tree, the ice rink, the carousel. Chestnuts, pottery, painted glass, wool, fur hats, candles, carved wood, honey, cheese and gingerbread are really sold there.
- **The houses with eyes.** The long, low attic windows are what people in Sibiu show their visitors first.
- **Horezu**: who does what, the horn and the wire, the rooster, the colors. The craft is on UNESCO's list since 2012.
- **Baba Reghina's *șezătoare***: evenings of spinning and singing together, with the wool on a distaff.
- **Bade Ion's cheese**: *telemea* in brine, *brânză de burduf* in fir bark, from the Mărginimea Sibiului, the shepherds' villages at the foot of the mountains.
- **Ursu** is a Romanian Carpathian Shepherd, bred to guard flocks.
- **Hearts with a small mirror** are gifts from the fair. The museums that keep old ones are Hungarian. In Transylvania, where Romanians, Hungarians and Saxons bake side by side, Smaranda sells them too.
- **Everything Nea Costel tells.** Where the sources disagree he keeps it vague ("six hundred years ago": one source has 1411, another 1366).
- **The music** is new, in the colors of Romanian carols: cimbalom, pan flute, low strings, small bells.

## What was squeezed, changed or left out

- **The number of huts.** In reality about 120, here 37. The 21 in front of the tower and the one with the tin cans are open.
- **The lanes** are narrower than the real ones, and they bend. The real market stands in straight rows.
- **A potter's wheel at the market.** Horezu pottery is sold there. That somebody throws pots on the spot is made up.
- **The small tree** and the custom that its lamps go on last are made up.
- **No brands, no real people.** The signs only say what is sold.
- **The tower is lighter than in reality.** At night it is lit rather dimly.

## Decisions that were made along the way

1. One packed market in front of the Council Tower instead of four corners spread over the square.
2. Everything is open from the beginning. The great tree of the town is lit from the start, only the small one waits.
3. Wooden toys rather than candles as the seventh stall: the top is a game of skill, and there was none yet.
4. After a gift the game at that stall starts only with another click, so that nobody is pulled into it while still reading.
5. Beside the sleeping dog she goes low by herself. Nobody has to find a key for it.
6. Glass balls do not break here. The cat taps, she does not smash.
7. The lamps are warm but not yellow: the picture is balanced slightly cool, as a camera would do it.
8. The people call out to her once, and then not again for two and a half minutes.
9. Nothing is decided by chance, and there are no stats and no levels.
10. The sled stands in the lane on purpose: it is the first thing she meets. The visitors walk around it, wherever it is.
11. Nobody stands with stiff arms: elbows always stay a little bent, a wrist only bends as far as a real one, and everybody has something to do with their hands (chestnuts in a paper bag, a gingerbread heart and icing, a cheese and a cloth, a wooden sheep). The poses are in `HOW` in `src/entities/stallholder.js`; whoever makes a new one keeps the hands within about nine tenths of the arm's length, and looks at it from three sides.
11. Kevin's back is as high as hers, his head is above hers. That is what "a little bigger" looks like, coat and all.
12. Nobody loses Kevin. A bad moment costs time, never the dog.
13. The rockets go up behind the roofs. Nothing burns at the market, and nobody there is startled but him.
14. Two buddies, not three. More than that and she walks in a crowd.
15. The wide part is a file of its own and comes last. On a slow line the level starts without it, with the old edge of the square, and as soon as it has arrived the way is open.
16. The merry-go-round stands still. It is night, and a cat gets the saddle to herself.

## Still to decide

1. **Which of the other huts** should get something to do next, if any.
2. **Anything you know about the town that is wrong here.**

## Sources

Pictures and texts were used for looking and reading only. Nothing from them is in the game. What is in the game: textures and small props from [Poly Haven](https://polyhaven.com) (CC0), people and the way they move made from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) library (MIT), the outlines of the houses from [OpenStreetMap](https://www.openstreetmap.org/#map=18/45.7969/24.1519) (map data © OpenStreetMap contributors, ODbL). The list is in `public/photo/market/LICENSE.txt`.

- The market: [targuldecraciun.ro](https://targuldecraciun.ro/en/christmas-fair/), [Romania Insider](https://www.romania-insider.com/life/central-romania-sibiu-christmas-market-open-mid-november-new), [Zile și Nopți 2026](https://zilesinopti.ro/2026/11/28/motive-sa-vizitezi-targul-de-craciun/) and [2025](https://zilesinopti.ro/2025/11/27/targul-de-craciun-10-motive/), [G4Media](https://www.g4media.ro/ce-gasim-in-targul-de-craciun-de-la-sibiu-de-la-figurine-aduse-din-betleem-pana-la-ciocolata-dubai.html), [Adevărul](https://adevarul.ro/stiri-locale/sibiu/city-break-la-targul-de-craciun-de-la-sibiu-care-1670288.html), [Wikipedia](https://en.wikipedia.org/wiki/Sibiu_Christmas_Market)
- The square, the tower, the eyes: [Wikipedia](https://en.wikipedia.org/wiki/Pia%C8%9Ba_Mare), [In Your Pocket](https://www.inyourpocket.com/romania/sibiu/venues/piata-mare), [Atlas Obscura](https://assets.atlasobscura.com/places/sibius-houses-with-eyes), [Council Tower](https://en.wikipedia.org/wiki/Council_Tower_of_Sibiu), [Bridge of Lies](https://en.wikipedia.org/wiki/Bridge_of_Lies)
- Horezu: [UNESCO](https://ich.unesco.org/en/RL/craftsmanship-of-horezu-ceramics-00610?RL=00610), [Romanian Cultural Institute](https://www.icr.ro/pagini/the-ornamentation-of-horezu-ceramics)
- Glass balls from around Sibiu: [Digi24](https://www.digi24.ro/magazin/timp-liber/divertisment/globurile-produse-la-selimbar-au-impodobit-si-bradul-de-la-casa-alba-162320)
- Customs: Romania Insider on [the bear, the goat, the star](https://www.romania-insider.com/life/impressive-christmas-traditions-in-romania-the-bear-the-goat-the-star-and-drumming-bands) and [the food](https://www.romania-insider.com/christmas-romania-traditional-customs-festive-foods), [Jurnalul](https://jurnalul.ro/timp-liber/culinar/nuci-mere-si-cozonac-pentru-colindatori-562823.html)
- Wool, cheese, gingerbread, the dog: [șezătoare](https://3seaseurope.com/sezatoarea-romanian-social-gathering-event/), [distaffs](https://zilesinopti.ro/2026/09/22/conferintele-de-la-sosea-furci-de-tors/), [sheep's cheese in fir bark](https://en.wikipedia.org/wiki/Br%C3%A2nz%C4%83_de_burduf), [the cheese of the Mărginimea](https://adevarul.ro/stiri-locale/sibiu/secretele-branzei-de-sibiu-cum-se-pastreaza-1604981.html), [hearts with a mirror, a museum piece](https://bz.hu.museum-digital.org/pdf/object/367455.pdf?lang=en), [gingerbread in the Sibiu museum](https://www.puterea.ro/?p=26350), [the breed standard of the shepherd dog](https://www.fci.be/EN/nomenclature/ROMANIAN-CARPATHIAN-SHEPHERD-DOG-350.html)
- For what could still come: [glass icons in Sibiel](https://www.rri.ro/en/features-and-reports/rri-encyclopaedia/the-museum-of-icons-on-glass-in-sibiel-id170074.html), [the spit cake](https://en.wikipedia.org/wiki/K%C3%BCrt%C5%91skal%C3%A1cs)
- The photographs that every part was compared with are from [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pia%C8%9Ba_Mare,_Sibiu).
