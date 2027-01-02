// What is said and written in the wide part of the market. A line is text, or [text, { foreign word: meaning }]. The keys are the same as in lines.js.

/** What stands over the closed huts, in the order of mark.shops (in front of the tenth there is a table with smoked meat, see scale.js): honest trades that one finds at a Christmas market in Transylvania */
export const SHUT = ['PIELĂRIE', 'COVRIGI', 'ICOANE PE STICLĂ', 'DULCEAȚĂ', 'SĂPUN DE CASĂ', 'NUCI ȘI ALUNE', 'BRODERIE', 'PÂINE CU CARTOFI', 'OPINCI', 'AFUMĂTURI', 'BRAZI DE CRĂCIUN', 'ZACUSCĂ', 'CEASURI VECHI', 'FELINARE', 'PLĂCINTE'];
/** Notes on the shutters: which hut, and what it says. They mean: closed, open again tomorrow at ten, closed for today, back soon */
export const NOTES = [[1, 'Închis'], [2, 'Revin mâine\nla ora 10'], [4, 'Închis\npentru azi'], [7, 'Mâine\nde la 10'], [11, 'Revin mâine'], [12, 'Mă întorc\nimediat'], [14, 'Închis\npentru azi']];
export const STAND = 'DOBOARĂ CONSERVELE';

/** The man with the tin cans */
export const DORU = {
  name: 'Doru', unknown: 'The man with the tin cans', whom: 'the man with the tin cans', says: 'I am Doru', voice: 112, glad: 0.5, come: 'Hop up to the tin cans', sit: 'Play at the tin cans', visit: 'Visit Doru', treat: ['heart', 0.12, 0.968, 1.24, 1],
  call: ['Pofti\u021bi, pofti\u021bi! Three balls, and down they come.', { 'Poftiți': 'step right up, please' }],
  first: ['I am Doru. The cans are empty and the balls are old socks, so nobody gets hurt here.'],
  how: ['It is simple, because I stack them and you push a ball. You have three balls, and all the cans have to be off their feet.'],
  back: ['There you are, the cans are standing again.', 'Back for more? I have only just stacked them.'],
  won: [['All of them, bravo! Now I will stack them another way.', { Bravo: 'well done' }], ['Down they come. One more, and it is not a tower this time.']],
  lost: ['Some are still standing. I will put them up again, that costs nothing.', 'Nearly. Look at the ones at the bottom: they carry all the others.', 'So close! Once more?'],
  done: ['Three times, and not one can left standing! My boys need the whole evening for that.', 'Thank you. People stopped to watch, and that is what a stall like this lives on. Here, a gingerbread heart from Smaranda.'],
  again_: ['Another round, just for fun?', 'Stack them up', 'Not now'], bravo: ['Still the best paw on the square.'], after: ['Good to see you. Sit down, the cans will not run away.', 'People keep asking me about the cat who throws.'],
};

/** The two children on the snow. Ana does the talking */
export const ANA = {
  name: 'Ana', unknown: 'The girl on the snow', whom: 'the girl on the snow', says: 'I am Ana', voice: 262, glad: 0.7, come: 'Sit with the children', sit: 'Sit with Ana', visit: 'Sit with Ana',
  call: ['Look, Mihai, a cat! Does she want to play?'],
  first: ['I am Ana, and that is my brother Mihai. We are allowed to stay until the cans are packed up.'],
  how: [],
  back: ['You came back, and my mittens are wet already!', 'Mihai says cats do not like snow, but I told him to wait and see.'],
  play: 'Shall we throw some for you? We throw them high, and you catch them in the air.', yes: 'Throw!', no: 'Not now',
  go: ['Ready? Run!'], slide: ['Mihai, look, she went the whole way!', 'That is our slide. We made it with our shoes, it took all afternoon.', 'Again, do it again!'], well: ['You got {n} of them! Did you see that, Mihai?', '{N}! She jumps higher than you do, Mihai.'], poor: ['Not so many yet: {n}. We will throw them higher, then you have more time.', '{N}. Do not look at us, look where the shadow is!'],
  done: ['You catch better than my whole class. Mihai will not believe it even though he was there.', 'Thank you for playing with us. Nobody else here has time, they all have to sell something.'],
  after: ['Do you want to go on? We never want to stop.'], again_: ['Do you want to go on? We never want to stop.', 'Throw!', 'Not now'], bravo: ['One day I want to jump like that.'],
  ball: { ask: 'Mihai has kicked our ball up onto the roof of one of the closed huts, and we are not allowed to climb. Can you get it down?', yes: ['It is red. It must be somewhere on the dark huts, on the side where the crates are.'], no: ['Then it has to wait until tomorrow.'], thanks: ['You did it! We heard it come down, and Mihai ran so fast that he fell into the snow.', 'Thank you! He has promised never to kick it again, but he promises that every time.'] },
};

/** What there is to find where nobody sells tonight: ask, the prompt; sign, what Sense says, never what it is; tell, once she is there; gain, over the points */
export const CORNERS = {
  window: { ask: 'Look in at the window', sign: 'A light in a closed hut', tell: 'A lamp, a cup, and half a slice of cake. Somebody must be coming back soon.', gain: 'Somebody forgot the lamp' },
  bowl: { ask: 'See what is in the bowl', sign: 'Something has been put down behind the last hut', tell: 'Warm milk and an old blanket. Somebody does this every night for the cats of the square.', gain: 'A place for strays' },
  birds: { ask: 'Look up, very quietly', sign: 'Something is asleep up there', tell: 'Five sparrows, all fluffed up against the cold. They have not noticed you.', gain: 'Five sleeping sparrows' },
  horse: { ask: 'Climb into the saddle', sign: 'It has stopped turning for tonight', tell: 'It does not turn at night. From up here you can see why children ask for one more round.', gain: 'In the saddle' },
  ice: { ask: 'Tap an icicle', sign: 'It drips, and it glitters', tell: 'Each of them has a note of its own. The longest one is the deepest.', gain: 'A row of icicles' },
  vent: { ask: 'Lie down where it is warm', sign: 'There is no snow on the stones here', tell: 'Warm air comes up from the cellar of the old house. It smells of bread.', gain: 'The baker is up already' },
  view: { ask: 'Sit up here for a while', sign: 'High up, and nobody ever comes here', tell: 'From up here you can see the whole market at once.', gain: 'The best seat on the square' },
  heap: { ask: 'Dig', sign: 'Something sticks out of the snow', tell: 'A wooden sheep. A child must have lost it, so you put it where it can be seen.', gain: 'Found in the snow' },
};
export const BALL = { title: 'A ball on the roof', who: 'Ana and Mihai, on the snow', about: 'Mihai has kicked their ball up onto one of the closed huts, and the two are not allowed to climb.', look: 'Look for the red ball on the roofs of the closed huts, where the crates are', near: 'The red ball lies on the roof of the middle hut. The barrel beside it is a good step up', back: 'Tell Ana and Mihai that their ball is down' };
