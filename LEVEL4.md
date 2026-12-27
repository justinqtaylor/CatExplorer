# Level 4: The Christmas Market

**Status: built.** The portal of Salt Cay leads here. To open it directly while testing, double-click `Play Level 4 (testing).bat`. One small, packed market is finished, with seven stalls where the cat has something to do. The rest of the square is background.

A night in December in Sibiu, in Transylvania, Romania. It has snowed, the lanes between the huts have been trodden to brown slush, and the wet stones show every lamp a second time. The market stands on Piața Mare, the Great Square: wooden huts side by side, smoke from a chestnut pan, people with red mugs in their hands. Above the roofs stands the Council Tower, and the attic windows look down like half-closed eyes.

The other levels are big and open. This one is **small and full**. She never sees an empty plain: every lane bends, and behind each bend the next lit counter is already in sight.

## The twist: small favors

The mountain made the cat go indoors, and the sea gave and took. Here **the market is held together by favors, and she carries them.** A cat goes everywhere and sees everything, the people cannot leave their stalls. So something small goes from hand to hand in her mouth, and each thing leads to the next person.

| | From | To | What it is good for |
|---|---|---|---|
| 1 | A hot chestnut out of Nea Costel's pan | Toma, the potter | His hands are cold from the clay |
| 2 | A clay bell from Toma | Nea Costel | Nobody hears him when a batch is done |
| 3 | A roll of red string from beside the fire | Smaranda, gingerbread | She ties her parcels with it, and hers is nearly used up |
| 4 | A gingerbread heart | Baba Reghina, wool | She has been knitting since noon and has not eaten |
| 5 | A mitten she has knitted | Bade Ion, cheese | He has lost his in the snow |
| 6 | A tuft of raw wool | Matei, wooden toys | A coat for a wooden sheep |
| 7 | A new handle for a fine brush | Ilinca, glass balls | Hers broke this morning |
| 8 | The last painted ball | The tree in front of the tower | It stays dark until the last ball hangs. Then its lamps go on |

- **Nothing is explained in advance.** The people say what is missing. A marker shows the way only while she is carrying something.
- **What has been given stays.** From then on the bell really rings when a batch is done, the wooden sheep wears its coat, Ion wears the mitten, the plate with her paw prints stands on the shelf, the tree is lit. All of it is remembered from one visit to the next, and "Give everything back" in the pause menu clears it.
- **Nobody has to.** Everything is open from the beginning. The goal is 100 of 218 points, and every stall can be played without the others.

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
```

| | Measure |
|---|---|
| The square | about 142 × 93 m, as in reality |
| The market | about 25 × 42 m, in front of the Council Tower |
| Huts | 21 open ones (7 with something to do, 14 more with goods and a seller), 15 closed ones on the rest of the square |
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

**The other cat** sleeps on a lambskin beside Baba Reghina, as she does in every level, and there is room for two (10 points).

## Stats and the die

Level 4 is the first one with stats, after the old rule books. She arrives as a **level 4 cat explorer** with **4 points** to assign. At 50 and at 100 points of fulfillment she reaches level 5 and 6 and gets one more point each time.

| | What it means for a cat | Where it counts here |
|---|---|---|
| **Strength** | Pushing, pulling and holding on | The sled, the clay |
| **Dexterity** | Paws, balance and not being heard | The counter with the mugs, the top on the rim. Cali brings 2 |
| **Constitution** | Cold, noise and staying awake | The heat at the fire |
| **Intelligence** | Working out how a thing is done | The box |
| **Wisdom** | Noticing, and knowing when to wait | The dog, the roofs. Tabby brings 2 |
| **Charisma** | Getting people to do what she wants | The grill |

- **The page** comes up on the first arrival and is a page of its own in the menu after that. Everything starts at 10. A point raises an ability by 2, and no ability takes more than three. The points belong to the player and stay when she changes cats. They can be taken back and assigned again at any time.
- **The check**: a twenty-sided die plus the bonus (what the ability has above 10) against a number, mostly 12. Below it: it did not work. From there on: it worked. 5 or more above it, or a 20: it could not have gone better. A 1 never works, and something small goes wrong. Without a point it works 9 times in 20, with three points 15 times in 20.
- **Failing shuts nothing off.** She can try again at once, and every time it did not work the number drops by 2.
- The prompt names the ability and the bonus before she clicks. The roll takes about a second and a half, a click makes it shorter.

| | Ability | It did not work | It worked | It could not have gone better |
|---|---|---|---|---|
| **Look hungry** at the grill (51, -24) | Charisma 12 | He waves her off with the tongs. On a 1 she gets the smoke in her face | A piece that has split | A whole *mic* on a plate |
| **Walk along the counter** with the hot wine (60, -17) | Dexterity 12 | Her tail sweeps a mug into the snow. He puts a new one there | One mug rocks. She may stay in the warm corner beside the kettle | He notices her only when she lies there, and strokes her |
| **Push the sled** that has frozen to the stones (57, -19) | Strength 12 | Her paws slip. On a 1 she lies flat | It slides two and a half meters | She rides on it all the way to Nea Costel, who has been waiting for the chestnuts. It stays there |
| **Sit right in the heat** at the fire (56, -27) | Constitution 12 | Back into the snow. On a 1 a chestnut bursts in the pan | A peeled chestnut | The best one, from the very bottom |
| **Open the carved box** on Matei's counter (52, -39) | Intelligence 12 | The lid rattles. On a 1 the whole box turns | First the end, then the lid: a wooden mouse | There is a drawer in the bottom that even Matei did not know about, and a cat in it. She stands beside the box from then on |
| **Knead the clay** at Toma's feet (58, -32) | Strength 12 | It springs back. On a 1 bits of it fly | It gets soft. Later a small cup stands there | He makes a bird to whistle on out of it, plays it, and keeps it on the board |
| **Watch the dog** (66, -35) | Wisdom 12 | Not even Bade Ion can tell | A ring shows how long he will snore, or listen, until she has the rind | He is dreaming, his feet run, and for 26 seconds nothing wakes him |
| **Look up at the roofs** (57, -35) | Wisdom 13 | Snow. On a 1 it falls on her head | A light goes past behind one of the windows | Both windows blink, slowly, and she blinks back. Nea Costel has something to say about it |
| **The top on the rim** (part of the game with the top, once a round, after 5 seconds) | Dexterity 12 | It falls, as it always did | It comes back from the rim | It comes back and spins faster |

Each of the first eight gives 2 points for "worked" and 4 for "could not have gone better", once. Together they count for 28 at most ("Put to the test"). What could be done before the stats can still be done without them, and gives what it always gave.

Two achievements belong to it: *A natural twenty*, and *It did blink* for the windows in the roof.

The code: `src/core/stats.js` (points, check, page), `src/core/die.js` (the die), `src/levels/market/tries.js` and `tries2.js` (the eight places). A level says `this.stats = true` to have all of this, and `game.stats.check({ ability, need, what }, (r) => ...)` lets the die decide something anywhere.

## Kevin

A town that is getting ready for Christmas lets off rockets, and there is a dog who cannot bear it. He has crept under a trestle table with jam, beside the candle hut, and shakes. **He is a real dog**, made after photographs: a small, shaggy, white and golden mix with dark tips on his ears, a black nose, a collar and three tags. He is a little bigger than the cat, and once he has got over his fright he hardly ever stands still.

Getting him out takes patience, not skill (15 points):

1. **Creep closer** (4 points). She creeps under the table, but only while it is quiet. When a rocket whistles she has to lie still until it has banged. If she moves, he shrinks back and she loses a little ground.
2. **Stay with him** (4 points). She lies down beside him. Every time it bangs she can press close, and he shakes a little less.
3. **Lead him out** (7 points). When he is calm, and best when no rocket is due, she walks ahead and he comes after her. If the moment was a bad one, one more rocket sends him back under the table, and he tries again by himself.

How nose to nose goes, and whether the moment is right, is decided by the die (Charisma 12, then Wisdom 11, or 15 if a rocket is in the air). A bad result makes it take longer, it never shuts him out.

She can stop at any time. That she has been nose to nose with him (`kev_near`) and that he is calm (`kev_calm`) stays, also when the page is loaded again. While he is still under the table there is a rocket now and then, more often when she is near. Afterward there is one every few minutes.

**As a buddy** he goes wherever she goes, in every level. When she stands still he runs circles around her, bows, wants to play, sniffs, digs, rolls on his back, chases birds without ever getting one, and runs ahead to see what is there. He never pushes her: if she walks at him, he steps aside. When she sits in a lap or rides something he waits beside it, and beside water he waits on dry ground. Loud noises (rockets, the noon gun and the plane on Salt Cay) send him to her side, and he presses against her until it is over. Press M and he answers. When he stays at home, he lies beside the jam table.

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
| Huts, goods, houses, ground | 5.7 MB | 4.9 MB |
| Scanned surfaces, shoe prints | 4.8 MB | 1.9 MB |
| Light | 1.2 MB | 0.6 MB |
| People | 5.6 MB | 4.5 MB |
| **Together** | **17.3 MB** | **11.9 MB** |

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

- **The number of huts.** In reality about 120, here 36, and only the 21 in front of the tower are open.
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
9. The die decides only what is extra. Nothing that a story or a favor needs depends on it.
10. The sled stands in the lane on purpose: it is the first thing she meets, and with it the first roll. The visitors walk around it, wherever it is.
11. Kevin's back is as high as hers, his head is above hers. That is what "a little bigger" looks like, coat and all.
12. Nobody loses Kevin. A bad moment costs time, never the dog.
13. The rockets go up behind the roofs. Nothing burns at the market, and nobody there is startled but him.
14. Two buddies, not three. More than that and she walks in a crowd.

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
