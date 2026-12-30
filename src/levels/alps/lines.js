// Rule: a player who knows only English understands every line on first reading. One or two foreign words
// at most, and the meaning is in the line. Swiss German is a common Zürich form, spelled the same way each
// time; Romansh is Rumantsch Grischun. Every group is told from its first line to its last, and the game
// remembers how far it has got, from one visit to the next and from one day to the next.
// He is a man of few words: two lines are better than three.

const MEANS = {
  Allegra: 'hello (Romansh)', Büsi: 'kitty, cat (Swiss German)', Chrüsimüsi: 'a big mess (Swiss German)', Chum: 'come (Swiss German)', 'En Guete': 'enjoy your meal (Swiss German)',
  'Es bitzeli': 'a little bit (Swiss German)', Füchsli: 'little fox (Swiss German)', Drächli: 'little dragon (Swiss German)', Exgüsi: 'sorry, excuse me (Swiss German)', Glöggli: 'little bell (Swiss German)', Gmüetlich: 'cosy (Swiss German)', Grüezi: 'hello, good day (Swiss German)',
  Hopp: 'quick, off you go (Swiss German)', Lueg: 'look (Swiss German)', Mungg: 'marmot (Swiss German)', Strahl: 'a rock crystal (Swiss German)', Nidel: 'cream (Swiss German)', 'Piano, piano': 'slowly, gently (Swiss Italian)', Trychel: 'a big cowbell of hammered metal (Swiss German)',
  'Uf Widerluege': 'goodbye, until we see each other again (Swiss German)', 'bun di': 'good morning (Romansh)', giat: 'cat (Romansh)', gäll: 'right? (Swiss German)', Gäll: 'right? (Swiss German)', 'Ça joue': 'all is well (Swiss French)',
};
/** One line, and the words in it that need explaining. */
const L = (t, ...words) => ({ t, gloss: Object.fromEntries(words.map((w) => [w, MEANS[w]])) });

/** Each line in these groups is said once and never again. When they run out he just looks up. The other groups begin again when every line has been heard. */
export const ONCE = new Set(['startled', 'curious', 'milk', 'offer', 'ask', 'bench', 'back', 'worried', 'next', 'posted', 'sockAgain', 'broke', 'cheese', 'sprung', 'beard']);

/** What Urs says. `gloss` explains the foreign words. */
export const LINES = {
  // ---- His story, one chapter a visit. See urs.js ----

  // The first thing he says in the second chapter and in the fourth. The others open with their own first line
  greet: {
    2: L('You came back. People say they will, and then they do not.'),
    4: L('Good that you are here. I need a cat for a moment. Do not ask what for.'),
  },
  // The last thing he says on a visit. Then he wants to be left alone for a while
  hook: {
    1: L('So. Now I must carve. Go and look at the mountain. The door is open for you now.'),
    2: L('Come back when you like. And if you find something out there, show me. Perhaps it reminds me of something.'),
    4: L('Now go out and play. It is a surprise, and you have a very honest face.'),
  },
  // The same, when there is a storm outside and nobody can go anywhere
  hookStorm: {
    1: L('So. Now I must carve. You stay by the stove until the wind has finished.'),
    4: L('It is a surprise. So when the wind has finished, you go out and play. Until then, do not look.'),
  },
  // Why he is here is only told to a cat that has sat on the bench with the view. He says so at the end of the second chapter, and reminds it once
  toBench: L('One more thing. I have a bench, on the way to the Tooth, the tall rock. Sit on it once. Then I tell you why I am here.'),
  bench: [L('You have not been on my bench yet. It is on the way to the Tooth. It does not bite.')],
  // Third chapter: why he is here
  story: [
    L('There you are. I was not waiting. And you have sat on my bench, gäll?', 'gäll'),
    L('I built it to look at the railway, far down. The trains are still on time without me. I have checked.'),
    L('For twenty years I made the timetables. Every train in Switzerland was on time because of me and a pencil.'),
    L('One evening I noticed that I knew where every train was going, but I did not know where I wanted to go.'),
    L('So I took a train to the last stop, and walked up until it was quiet. I wanted to stay for one summer. That was eleven summers ago.'),
    L('My sister Vreni still puts a plate on the table for me every Christmas, and I have never gone.'),
    L('Enough. I must carve. The ears are difficult. I said nothing. There are no ears.'),
  ],
  // Why he has never gone home. One step after each find that he has talked about, whichever find it was, so it always comes in this order.
  // The third and fourth need the story above. After the fourth he is ready for the last chapter
  steps: [
    [L('That reminds me of something. No. It does not. How is the snow outside?')],
    [L('At the railway I was never late. Not one minute, in twenty years. You should know this about me.')],
    [L('Every Christmas Vreni writes: come down. And I write: next year. It works every time.')],
    [
      L('Now I tell you something. I came up here for the quiet. But now I only stay because I am so late.'),
      L('Eleven years late. What does one say at the door? There is no timetable for this.'),
    ],
  ],
  // Fourth chapter: the cat sits still and he looks at its ears
  ask: [L('Here, in front of me, please. It takes one minute.'), L('The place in front of me is still free. One minute, no more.')],
  pose: {
    sit: L('Like that. Now be a statue. A warm one.'), half: L('So that is how an ear goes. Until now I have only guessed.'),
    moved: L('You moved. No matter. The wood has time. Sit again, please.'), done: L('There. Thank you. You can be a cat again.'),
  },
  // Last chapter. He holds out the carving at the third line, and gives it away after it
  gift: [
    L('Ah, it is you. This time I say it: I have waited for you.'),
    L('Eleven years I have carved this one piece of wood. If somebody asked, I wanted to say that it is nothing. But nobody asked.'),
    L('I knew that it would be a cat, but I did not know which one.'),
  ],
  // And what he has decided
  decided: [
    L('You never knock, and you are never on time. You just come in, and I am glad. Perhaps my sister will be glad, too.'),
    L('So this year I go down for Christmas, and I will sit at that plate.'),
    L('I will write to you how it was. The letter goes through the ring of ice on the ridge. Look on the ground, on the other side.'),
    L('Then I come back. Somebody must open the door for you.'),
  ],
  // What the cat brings with it, and what that makes him think of. Two lines at most, because one of the steps above follows. The names are the ones in pockets.js
  things: {
    collar: [
      L('Gold, round your neck. When I left the railway, they gave me a gold watch.'),
      L('I sold it, and bought this stove. Up here I need a stove more than a watch.'),
    ],
    key: [
      L('A gold key. I had one too, for a flat in Zürich, with a view of a wall.'),
      L('This door has no lock. You are the first who has noticed.'),
    ],
    scarf: [L('You still wear the scarf. My sister knitted it. She believes I am three metres tall.')],
    card: [
      L('What do you have there? “Honorary penguin.” Ah. I will sit down again.'),
      L('Penguins. In the snow. This explains the missing cheese.'),
    ],
    // He takes it back after the first line
    sock: [
      L('That is my sock. I have looked for it since October. Why is it full of nuts?'),
      L('My sister knitted it, in a year when she was angry with me. Look how tight.'),
    ],
    hat: [
      L('That hat suits you. So you found my tree in the wood. Tell nobody.'),
      L('I light it every evening. For the fox, I always say. Gäll, for the fox.', 'Gäll'),
    ],
    pup: [
      L('Who is this behind you? A Füchsli. A little fox. Good. The room was too big for two.', 'Füchsli'),
      L('There was a fox at my station, too. Every night he took the last train home, without a ticket. I never reported him.'),
    ],
    anole: [
      L('There is a dragon on your back. A small one. Grüezi, Drächli.', 'Grüezi', 'Drächli'),
      L('Look, it was almost black when it came in, and by the stove it turns light again. In April I am the same.'),
    ],
    quartz: [
      L('A Strahl, clear as water. My grandfather climbed for these every summer. In his whole life he found four.', 'Strahl'),
      L('It is still warm. And you smell of Mungg. But the Mungg sleeps until April. I must think about this.', 'Mungg'),
    ],
    pin: [
      L('You were on the Tooth? Without a rope? I signed that book once, too.'),
      L('I came down from there, and saw this hut. It was empty, with one chair in it. That is enough for me, I thought.'),
    ],
  },
  // The squirrel has done it again
  sockAgain: [L('Another one. I begin to think that the squirrel can knit.')],
  // What the cat has been up to outside. Each is a greeting for one visit that brings nothing else
  deeds: {
    horn: [
      L('That was you, on the alphorn? They have heard it down in the village, I think.'),
      L('I have practised for four years. When I begin, the goats leave. When you begin, the birds come.'),
    ],
    washing: [
      L('You have brought my long johns back to life. On Monday they could stand by themselves.'),
      L('I did not dare to bend them. You did not even ask.'),
    ],
    sledge: [
      L('Somebody has taken the sledge down to the lake. I see the tracks from the window.'),
      L('It has no brakes. On the railway, this would not have been allowed.'),
    ],
    cheese: [
      L('A cheese has gone past my window, down to the valley.'),
      L('Three hours I needed to carry it up. It needed one minute for the way back.'),
    ],
  },
  // The portal has opened, and his story is told
  goodbye: [
    L('That is your train, I think. Exactly on time, too.'),
    L('Uf Widerluege. It means, until we see each other again.', 'Uf Widerluege'),
    L('Come again, Büsi. You do not need to knock.', 'Büsi'),
  ],
  // The portal has opened, and his story is not told yet
  stay: L('There is a light on the ridge. Your train, I think. But it can wait. I still have something to tell you.'),

  // ---- Everyday talk ----

  // The cat comes in, and it is just a visit. Never on a visit with a chapter or a find in it
  back: [
    L('Back already? The whole mountain is there, and you choose my floor.'),
    L('Shoes off, please. Ah. Very good.'),
    L('Snow on the nose again. One day you must tell me everything.'),
    L('Come in, come in. You let the cold in, and you do not even say sorry.'),
    L('Ah. You again. You still do not knock. Good.'),
  ],
  // The cat has found his letter on Salt Cay
  posted: [L('So, the letter arrived. Vreni sends you a scarf next year. It will be three metres long.')],
  // The cat has sat out a storm somewhere else
  worried: [
    L('I rang the bell, and then I counted the minutes. An old habit.'),
    L('So, you found another roof. I am not jealous. I only ask.'),
    L('Next time you may be late. But then you tell me first, gäll?', 'gäll'),
  ],
  // The second carving, one line a visit: a block of wood, legs, a tail
  second: [
    L('I have started a new one. It will be a fox. The ears are also difficult.'),
    L('It has four legs now. With wood, this is not certain until the end.'),
    L('Today it got its tail. I had to make it shorter, twice. So it is a young fox.'),
  ],
  secondPup: L('Your Füchsli has looked at the wooden one for a long time. It has no complaints.', 'Füchsli'),
  // And the visit on which it is finished. He holds it out at the third line
  fox: [
    L('Good that you come. It is finished. I have been sitting next to it since this morning.'),
    L('The cat took me a long time. The fox was quicker, because I had somebody to show it to.'),
    L('There was a fox at my station. Every night the last train, and never a ticket.'),
  ],
  foxed: [
    L('Put him next to the cat, please. He should not stand on a shelf alone.'),
  ],
  // After he has decided to go, and before his letter has been read
  next: [
    L('I have packed one bag for my sister. Then I unpacked it. Then I packed it again.'),
    L('The train goes at seven minutes past nine. I know, because I wrote it down.'),
  ],
  // The cat walks in
  startled: [
    L('Nobody ever knocks up here. Then a cat comes. Who also does not knock.'),
    L('A Büsi. A cat, up here! I must sit down. I am already sitting.', 'Büsi'),
    L('Exgüsi, sorry, I have forgotten how one talks to a visitor.', 'Exgüsi'),
    L('Allegra! Grüezi! Hello! One of these must be correct for a cat.', 'Allegra', 'Grüezi'),
    L('This hut is at two thousand metres. Did nobody tell you?'),
  ],
  // He watches it, as if it were a lost hiker
  curious: [
    L('You have perhaps missed a sign. The village is that way. Down.'),
    // Always the second one of these, because from then on the speech box uses his name
    L('Up here nobody is formal. I am Urs. It means bear. Do not worry.'),
    L('No boots, no map, no rope. You are from Zürich, gäll?', 'gäll'),
    L('If you came for the Wi-Fi, I must disappoint you.'),
    L('I am not staring. I only look. Lueg, now I look away.', 'Lueg'),
    L('That is a good tail. I say this only as an observation.'),
    L('You may look around. It is one room. It goes quickly.'),
    L('For a hiker I would have soup and directions. What do cats want?'),
  ],
  // He puts down a saucer
  milk: [
    L('I was going to put this milk on the floor anyway. I often do.'),
    L('A little Nidel on the top, too. Cream. We tell nobody.', 'Nidel'),
    L('En Guete! Enjoy your meal. The kitchen closes when I say.', 'En Guete'),
    L('This milk is from Flurina. She is a cow, but very sensible.'),
    L('Es bitzeli milk. Just a little. More is also possible.', 'Es bitzeli'),
  ],
  // Coaxing it over to the stove and his knees. Never again once it has sat on them
  offer: [
    L('Chum, Büsi. Come here. It is warm by the stove.', 'Chum', 'Büsi'),
    L('These knees are free, if you want them.'),
    L('Piano, piano. Slowly. We have all winter.', 'Piano, piano'),
    L('I will sit very still. I have had years of practice.'),
    L('My trousers are thick. Bring the claws, if you must.'),
  ],
  // The cat is on his knees. The very first line answers the old lady's "Good kitty."
  lap: [
    L('Oh. Good Büsi.', 'Büsi'),
    L('I will not move now. I have nowhere to be until spring.'),
    L('Such a small animal, and such a big motor.'),
    L('You are heavier than you look. It is all right, stay.'),
    L('Gmüetlich, this. Cosy. I had forgotten the word in both languages.', 'Gmüetlich'),
    L('Now my leg is asleep too. We will not wake it.'),
    L('The Romansh word for cat is giat. You look more like a Büsi.', 'giat', 'Büsi'),
    L('I came here for silence. This is better.'),
    L('The carving can wait. It has been patient with me so far.'),
  ],
  // Time to get down
  lapEnd: [
    L('So. Now I need my legs back. Down you go.'),
    L('Hopp, down you go. We must both keep our reputations.', 'Hopp'),
    L('Enough. If you stay longer, I must charge you for the night.'),
    L('The stove wants wood, and you have stolen my knees.'),
  ],
  // A storm is coming. Called from the door
  storm: [
    L('Büsi! Come in! The weather is turning!', 'Büsi'),
    L('Hopp, hopp! Quick, inside! The mountain is in a bad mood.', 'Hopp'),
    L('The birds have gone down the valley. Now you come inside.'),
    L('Inside, please! I do not ring this bell for fun.'),
    L('I cannot see the peak any more. Come inside!'),
    L('Snow is coming, and you are very low to the ground!'),
    L('Lueg! Look at that sky! Come in to the stove!', 'Lueg'),
  ],
  // The storm is outside, the two of them are not
  stormInside: [
    L('So. The storm is outside, and we are not.'),
    L('The roof has heavy stones on it. It stays where it is.'),
    L('It sounds angry, but it is only the wind.'),
    L('In a storm I usually talk to the stove. You listen better.'),
    L('Ça joue. All is well. Door shut, fire fed, cat inside.', 'Ça joue'),
  ],
  // He has found the freezing cat in the snow
  rescued: [
    L('Easy. I have you. You are inside now.'),
    L('You again, in the snow. Come. I know the way.'),
  ],
  // And it wakes up by the stove
  woke: [
    L('Keep the scarf. It looks better on you.'),
    L('That was brave, and not very clever. Stay by the stove.'),
    L('I have carried bigger things through the snow, but I was never so careful.'),
  ],
  // The sun is back
  clear: [
    L('There is the sun again. Off you go, Büsi.', 'Büsi'),
    L('Lueg, look, fresh snow. Not one footprint. Somebody should fix that.', 'Lueg'),
    L('The mountain says sorry. It does this every time.'),
    L('Go and play. I must look busy in here.'),
  ],
  // The cat plays with his cowbells
  bells: [
    L('Real cows wore those. None of them had your rhythm.'),
    L('The big one, the Trychel, is for a cow. You would fall over.', 'Trychel'),
    L('My mother sang to me about a Glöggli. A little bell, like that.', 'Glöggli'),
    L('I know this tune. No, wait. I do not.'),
    L('The neighbours will complain. That was a joke. There are no neighbours.'),
  ],
  // Something has been knocked over (it can be anything, so he never names it)
  broke: [
    L('It was standing there for nine years. Perhaps that was enough.'),
    L('Chrüsimüsi! It means a big mess. It also sounds like one.', 'Chrüsimüsi'),
    L('I saw that. You looked at me first, and then you did it.'),
    L('Gravity works. Thank you for checking.'),
  ],
  // The top cheese has come down from the rack
  cheese: [
    L('That one was for the winter.'),
    L('Close the door, or it goes home without me.'),
    L('In this house, we eat it with bread. But yours is also a way.'),
  ],
  // The cuckoo has been caught three times, and now it hangs on its spring
  sprung: [
    L('Since my grandfather, nobody has ever caught that bird.'),
    L('I had just mended him. He was very nervous already.'),
    L('So. Now it is always lunchtime.'),
  ],
  // A cat on his knees has found his beard
  beard: [
    L('That is not a mouse. That is my face.'),
    L('Yes, it is attached. Thank you for checking.'),
    L('It took me years to grow this. Leave me the other half.'),
    L('There was some cheese in there. Now there is not.'),
  ],
  // Carving, and muttering to himself
  idle: [
    L('This is stone pine. It smells like the house of my grandfather.'),
    L('I put out cheese for the fox. He is a strange fox. Very flat feet.'),
    L('My sister writes that I should meet people. Does a cat count?'),
    L('Some nights I hear trumpets under the snow, over there. I have told nobody. Now I have told a cat.'),
    L('Every morning I tell the mountain, bun di. Good morning. No answer yet.', 'bun di'),
    L('The telephone rang once. Wrong number. We talked for an hour.'),
    L('The Mungg, the marmot, sleeps until April. I understand him.', 'Mungg'),
    L('I have read every book here twice. The cheese book, three times.'),
    L('Sometimes it is too quiet up here, even for me.'),
  ],
};
