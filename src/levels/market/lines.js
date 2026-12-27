import { TOWN } from './place.js';

// What the people of the market say. A line is text, or [text, { foreign word: meaning }]. Whatever they tell about the town and its crafts is true; where it comes from is in LEVEL4.md.
//  unknown   what they are called until they have said their name; `says` is the word that gives it away
//  whom      the same in the middle of a sentence; `come` and `sit` are what the prompt says before and after they have met
export const FOLK = {
  costel: { name: 'Nea Costel', unknown: 'The man by the fire', says: 'Nea Costel', voice: 96, glad: 0.55,
    call: ['Bună seara, pisicuță! Come over here, it is warm by the fire.', { 'Bună seara': 'good evening', pisicuță: 'little cat' }],
    first: [['Sit, sit. Everybody here calls me Nea Costel.', { Nea: 'what you call an older man you know well' }], ['I have roasted castane on this square since the first Christmas market. They crack in the heat, and some jump right out of the pan.', { castane: 'chestnuts' }], 'If one lands near you, push it through the snow until it has cooled down. Then you can carry it.'],
    again: ['I have told you all I know about this square. But the fire is still here, and so am I.', 'Stay as long as you like. You are not in the way.'],
    toToma: 'Has it cooled down? Then take it over to Toma, the potter. He has had his hands in wet clay all evening.',
    bell: [['Listen to that! A clopoțel from Toma. You can hear it right across the square.', { clopoțel: 'a small bell' }], 'I will hang it here, and ring it when a batch is done.', ['One more thing. There is a roll of șnur roșu next to the fire. Smaranda ties her gingerbread parcels with it, and hers is nearly used up. Will you take it to her?', { 'șnur roșu': 'red string' }]] },
  toma: { name: 'Toma', unknown: 'The potter', says: 'I am Toma', voice: 122, glad: 0.32,
    call: ['Salut, pisi. Have you ever seen a pot being made?', { Salut: 'hello', pisi: 'kitty' }],
    first: ['I am Toma. I come from Horezu, on the other side of the mountains.', 'In our families the men shape the clay on the wheel, and the women paint it. With the tip of a hollow horn, and with a thin wire for the fine lines.', ['When you see a rooster on a plate, it is probably one of ours. Cocoșul, that is our sign.', { Cocoșul: 'the rooster' }]],
    how: ['Look, this one is flat and still soft. Put your paw on it while it turns. Six prints, all the way round, and it goes on the shelf.'],
    clay: ['There is still a wet plate here for you.'], back: ['Your plate is drying on the shelf behind me. Shall we make another?', 'There you are. I have a new one for you.'],
    warm: ['A warm chestnut? For me?', ['Mâinile mele! I could hardly feel them any more. Mulțumesc.', { 'Mâinile mele': 'my hands', 'Mulțumesc': 'thank you' }], 'Do you know the old man at the fire? Nobody hears him when a batch is done. Take him this little bell. It is only clay, so carry it gently.'],
    more: ['Another one! You look after me well.', 'Still warm. Just what I needed.'], over: ['That one is on top of the other. Wait, I will smooth it out.', 'Too close together. No harm done, it is only clay.'],
    bravo: ['Six of them, and not one out of place. This goes on the shelf.', 'Nobody else on this square has a plate like that.', 'You have a steady paw. My first plates were worse.'] },
  ilinca: { name: 'Ilinca', unknown: 'The woman with the glass balls', says: 'I am Ilinca', voice: 208, glad: 0.5,
    call: ['Bună! You can come up here if you like. But gently, it is all glass.', { Bună: 'hello' }],
    first: [['I am Ilinca. These are globuri, for the tree.', { globuri: 'glass balls' }], 'They are blown by mouth, one after the other, in a village just outside town. All I do is paint them.'],
    how: ['The eight on the long threads all ring differently. I sing, and you play it after me.'], back: ['Good that you are here. My hands are busy, but I can sing.', 'Listen, I have another one for you.'],
    once: [['Încă o dată. Listen.', { 'Încă o dată': 'once more' }], 'Nearly. I will sing it again.'], bravo: [['Bravo! Just like that.', {}], ['Foarte bine! You have a good ear.', { 'Foarte bine': 'very good' }], 'My grandmother used to sing that one while she cooked.'],
    brush: ['My brush! The finest one I have, and the handle broke this morning. Now I can finish the last ball.', 'You see the dark tree in front of the tower? It belongs to all of us in this corner. We only switch on the lamps when the last ball hangs, and this is the last one.', 'Will you carry it over? By the string, and gently.'],
    lit: ['There! Now it can be Christmas. Crăciun fericit!', { 'Crăciun fericit': 'merry Christmas' }] },
  smaranda: { name: 'Smaranda', unknown: 'The woman with the gingerbread', whom: 'the gingerbread woman', says: 'I am Smaranda', voice: 190, glad: 0.5, come: 'Hop up to the parcels', sit: 'Help Smaranda with the parcels',
    call: ['Poftim, come up here. Can you smell it? Honey and cinnamon.', { Poftim: 'please, go ahead' }],
    first: [['I am Smaranda. All of this is turtă dulce, with honey from the hills.', { 'turtă dulce': 'gingerbread, "sweet flatbread"' }], 'The hearts are from the fairs. You give one to somebody you are fond of, and some even have a little mirror in the middle, so that they can see who is meant.'],
    how: ['I tie these on my own, and the string always slips. Put your paw where it crosses, and keep it there while I make the bow.', ['When I say gata, take it away. Then I pull.', { gata: 'done' }]],
    back: ['There you are. I have more parcels than hands.', 'Good, a paw. Shall we go on?'], now: [['Gata!', { Gata: 'done' }]], late: ['Oh, too soon. It has sprung open. Once more.', 'A little longer next time. Until I say so.'], stuck: ['Wait, now you are part of the parcel. I will loosen it.', 'Paw away before I pull. There, it is out.'],
    bravo: ['Look at that. A bow like in a shop window.', 'We are quick, the two of us.', 'That is how it should look. Thank you.'], thanks: 'String for all the parcels', next: 'The heart lies beside you on the counter. Click to help with the parcels',
    gift: ['Red string! I was down to my last meter.', 'Now something for you to carry. Baba Reghina has been sitting out there with her knitting since noon, and I do not think she has eaten.', 'Bring her this heart. Take it by the ribbon.'] },
  reghina: { name: 'Baba Reghina', unknown: 'The old woman with the knitting', whom: 'the old woman', says: 'Baba Reghina', voice: 172, glad: 0.45, come: 'Sit with the old woman', sit: 'Sit with Baba Reghina',
    call: ['Pis, pis. Come, sit here where I can see you.', { 'Pis, pis': 'what you call to a cat' }],
    first: [['They call me Baba Reghina, all of them, young and old.', { Baba: 'what you call a very old woman' }], ['The wool is from our own sheep. I spun it myself, on a furcă, in the evenings. We used to do that together, ten women in one room, and we sang. That was a șezătoare.', { furcă: 'a distaff, the staff that holds the wool', șezătoare: 'an evening of work and songs' }]],
    how: ['One of my balls of yarn has rolled away. My knees will not go after it. But look, the thread is still here, and it knows the way.'],
    gone: ['There goes the next one. It jumped off my lap, you saw it.', 'Another one has run away. Always the round ones.'], back: ['They are all in the basket. You can sit, if you like.', 'Two right, two left. This will be a sock.'],
    bravo: ['There it is, and hardly wet.', 'You have found it! Sit down and warm yourself.', 'That was the last one. Now I can finish.'], thanks: 'Something sweet for Baba Reghina', next: 'The mitten lies at the end of her counter',
    gift: ['For me? With icing!', 'My mother brought me one of these from every fair. I kept them until they were as hard as a roof tile.', 'Now listen. Bade Ion, with the cheese, has lost a mitten in the snow, and I have knitted him a new one. It lies on the counter. Will you take it over?'] },
  ion: { name: 'Bade Ion', unknown: 'The man with the cheese', whom: 'the cheese man', says: 'Ion is my name', voice: 88, glad: 0.35, come: 'Listen to the man with the cheese', sit: 'Listen to Bade Ion',
    call: ['Șșș. Softly, little one. The dog is asleep.', { Șșș: 'hush' }],
    first: [['Ion is my name. Bade Ion, if you want to be polite. I come from Mărginimea Sibiului, up there where the sheep are.', { Bade: 'what you call a man older than you', 'Mărginimea Sibiului': 'the villages at the foot of the mountains near Sibiu' }], ['This is telemea, it lies in brine. And that one, in the bark, is brânză de burduf. The fir bark makes it taste of the forest.', { telemea: 'white cheese, a little like feta', 'brânză de burduf': 'strong kneaded sheep cheese' }]],
    how: ['The dog is Ursu. Eleven years with the flock, and no wolf ever got past him. Now he sleeps.', 'There is a rind behind him that he has forgotten. You may have it, if you can get it without waking him. While he snores he hears nothing. When he goes quiet, he listens.'],
    back: ['He is asleep. Go on, but softly.', 'Up there the snow lies as high as the fence now. It is good to be down here.'], hush: ['Șșș. It is only a cat, Ursu. Come out from there and wait until he snores again.', 'He heard you. Do not worry, he does not bite. Let him go back to sleep.'],
    bravo: ['I would not have believed it. And he is still snoring.', 'Softer than snow. You would make a good wolf.', 'Leave him a little of it, will you?'], thanks: 'A mitten for Bade Ion', next: 'The tuft of wool lies on his counter',
    gift: ['My mitten? No, a new one! It fits. She did not even measure my hand.', 'I promised something to Matei, the young man with the wooden toys. A little raw wool, just as it comes off the sheep.', 'It lies here at the edge. Take it to him, and mind the dog.'] },
  matei: { name: 'Matei', unknown: 'The young man with the wooden toys', whom: 'the toymaker', says: 'I am Matei', voice: 128, glad: 0.45, come: 'Hop up to the round board', sit: 'Hop up to Matei\'s board',
    call: ['Hei! Do you want to see something spin?', { Hei: 'hey' }],
    first: ['I am Matei. My grandfather carved, and I used to sit under his bench among the shavings.', ['Animals I make from linden, because it is soft. But a titirez has to be hard and heavy. That is beech.', { titirez: 'a spinning top' }]],
    how: ['Watch, I will set it going. It wanders, and at the rim it falls. Tap it back from the side, left or right. That keeps it turning.'],
    back: ['There you are. Shall I set it going again?', 'The board is free. Ready?'], rim: ['Over the rim. Wait, I will do it again.', 'That was close. Once more.'], slow: ['It was tired. A tap now and then keeps it awake.', 'It ran out. Once more.'], again: ['Here it comes.', 'Watch out, now.', 'And again.'],
    bravo: ['I have never seen it run that long!', 'You have better paws than I have hands.', 'My grandfather should have seen that.'], thanks: 'A coat for a wooden sheep', next: 'The brush lies on the counter. Click to try the top',
    gift: ['Wool! Real wool, and it still smells of sheep. Look, now it has a coat.', 'I have something that has to go to Ilinca, who paints the glass balls. The handle of her finest brush broke, and I have turned a new one.', 'It is here on the counter. Carry it across, the way you carry a feather.'] }
};

/** What is said when the die has decided, see tries.js: it did not work, it worked, it worked very well */
export const TRIES = {
  grill: { name: 'The man at the grill', voice: 104, no: [['Nu, nu. These are hot, and every one of them is counted.', { 'Nu, nu': 'no, no' }], 'I know that look. I see it forty times a night.'], smoke: ['That is the fat. It does that when you lean in.'], yes: ['Here. This one has split, nobody will pay for it.'], great: [['Oh, those eyes. All right, a whole mic, just for you. Poftă bună!', { mic: 'a small grilled sausage without a skin', 'Poftă bună': 'enjoy your meal' }]] },
  wine: { name: 'The man with the hot wine', voice: 116, no: [['Hopa! It was empty, luckily. And they are hard to break.', { Hopa: 'oops' }]], yes: ['I heard that. But stay, if you like. It is warm next to the kettle.'], great: [['Măi, how did you get up here? I have not heard a thing.', { 'Măi': 'hey, you' }]] },
  fire: { no: ['Too hot for you? Some nights it is too hot for me.'], bang: ['That one I forgot to cut. They burst if you do not cut them.'], yes: ['You have held out. Here is a good one, and it is peeled already.'], great: [['This one has been lying at the very bottom all evening. I always keep it for myself. Poftim.', { Poftim: 'here you are' }]] },
  sled: { yes: ['There are my chestnuts! That sled has been frozen to the stones since noon.'], great: ['There are my chestnuts! And somebody is riding on them.'] },
  box: { no: ['Everybody pulls at the lid. My grandfather used to laugh at that.', 'It is not stuck. It only wants to be asked in the right place.'], yes: ['You have it! First the end, and then the lid. That took me a week.'], great: ['Wait. There is a drawer in it? I have had this box for twenty years.', 'That is his hand. There was always a cat under his bench.'] },
  clay: { no: ['It is cold tonight, and cold clay is stubborn.', 'It pushes back, I know. Try again when it has rested.'], yes: ['Good, now it is soft. That will be a cup.'], great: ['You knead better than I do. Wait, I will make something of it.', ['A fluieraș. Every potter where I come from makes them for the children.', { 'fluieraș': 'a little whistle' }]] },
  dog: { no: ['Do not ask me. After eleven years I still cannot tell.'], yes: ['Look at his ears. As long as they hang, he is far away.'], great: ['He is dreaming. When his paws run like that, the whole flock could walk past him.'] },
  eyes: { costel: ['So you have seen it too. Good. All these years I thought I was the only one.'] },
  top: { yes: ['You caught it, right on the rim!'], great: ['How did you do that? It is faster than before.'] }
};

/** What Nea Costel tells by the fire, one a visit */
export const STORIES = [
  [[`Do you see the tower behind the stalls? Turnul Sfatului, ${TOWN.tower}. It has stood there since the 13th century.`, { 'Turnul Sfatului': TOWN.tower }], 'They have kept grain in it, and prisoners. And from the top somebody watched over the town.'],
  ['Now look up at the roofs. The long, narrow windows let air into the attics. But they look like eyelids, do they not?', 'People say the houses here have eyes. When I was a boy I was sure that one of them blinked.'],
  ['Six hundred years ago this square was the grain market. The farmers drove in with their carts, right where you are sitting.', [`${TOWN.square}, ${TOWN.inEnglish}. The name still fits.`, { [TOWN.square]: TOWN.inEnglish }]],
  [`There is an arch under the tower. Go through it, and you come to a smaller square, ${TOWN.small}.`, ['And there is an iron bridge, from 1859. Podul Minciunilor. They say it creaks when somebody on it tells a lie.', { 'Podul Minciunilor': 'the Bridge of Lies' }], 'I have crossed it all my life, and I always keep my mouth shut.'],
  [['On Christmas Eve the children go from house to house and sing colinde. You give them apples, nuts and colaci for it.', { colinde: 'carols', colaci: 'braided bread rings' }], 'I went too, when I was small. My voice is gone, but I still know all the words.']
];
