// What the penguins say. Rule: a player who knows only English understands every line on first reading, although
// there is much more French here than there is Swiss German in the hut. The meaning is in the line or in `gloss`.

const MEANS = {
  'À la queue leu leu': 'in single file (a children\u2019s expression)', 'À pied': 'on foot', Allez: 'go on, come on', 'Après vous': 'after you', Approche: 'come closer', Attention: 'watch out', balcon: 'balcony', 'Bien sûr': 'of course', Bienvenue: 'welcome', 'Bon voyage': 'have a good trip', 'Bonne question': 'good question', Bravo: 'well done',
  'Bon retour': 'welcome back', 'C\u2019est toi': 'it is you', 'comme toujours': 'as always', 'C\u2019est parfait': 'it is perfect', 'C\u2019est tout': 'that is all', 'C\u2019est un chat': 'it is a cat', 'Chut': 'shh', 'Doucement': 'gently', 'en règle': 'in order, all correct', 'Encore une fois': 'once more', Enchantée: 'pleased to meet you', Excusez: 'excuse me', 'Félicitations': 'congratulations', Formidable: 'wonderful', fraîches: 'fresh', gratuit: 'free of charge',
  'je vous en prie': 'please, be my guest', 'la Terre Adélie': 'Adélie Land, the French part of Antarctica', 'Le tampon': 'the rubber stamp', 'les Alpes': 'the Alps', 'Les enfants': 'children', 'les petits': 'the little ones', magnifique: 'magnificent', manchot: 'penguin', manchots: 'penguins', 'manchot d\u2019honneur': 'honorary penguin',
  'mes amis': 'my friends', 'mon amie': 'my friend', naturellement: 'naturally', 'Non merci': 'no thank you', 'Oh là là': 'oh dear, oh my', 'On ne pose pas de questions': 'one does not ask questions', 'petit chat': 'little cat', pingouin: 'razorbill, a northern sea bird (not a penguin!)', poussin: 'chick', 'Qui va là': 'who goes there', 'Quelle catastrophe': 'what a disaster', Regarde: 'look',
  's\u2019il te plaît': 'please (to a friend)', 's\u2019il vous plaît': 'please', 'sur le ventre': 'on your belly', 'très joli': 'very pretty', 'Un instant': 'one moment', 'un orage': 'a storm', 'un portail': 'a portal', 'une petite épreuve': 'a little test', 'Un voisin discret': 'a discreet neighbour', Voilà: 'there you are', 'et voilà': 'and there you are', Youpi: 'yippee', grüezi: 'hello (Swiss German)',
};
/** One line: who says it, the words, and which of them need explaining. */
const L = (who, t, ...words) => ({ who, t, gloss: Object.fromEntries(words.map((w) => { if (!MEANS[w]) throw new Error('No meaning for ' + w); return [w, MEANS[w]]; })) });

/** Said in order, each once. */
export const STORY = {
  // Somebody has come in. Nobody ever comes in
  halt: [
    L('gaston', 'Halte! Qui va là? Who goes there?', 'Qui va là'),
    L('gaston', 'Oh là là. C\u2019est un chat. It is a cat.', 'Oh là là', 'C\u2019est un chat'),
    L('gaston', 'Everybody stay calm, mes amis. It has whiskers, but it seems polite.', 'mes amis'),
    L('gaston', 'Approche, petit chat! Come down, come closer. We do not bite. We have no teeth.', 'Approche', 'petit chat'),
  ],
  // How they came to be here
  tale: [
    L('gaston', 'Bienvenue! Welcome. I am Gaston, le président of this colony.', 'Bienvenue'),
    L('gaston', 'You wonder what manchots, penguins, are doing in Switzerland. Bonne question.', 'manchots', 'Bonne question'),
    L('gaston', 'We come from la Terre Adélie, in Antarctica. The French part, naturellement.', 'la Terre Adélie', 'naturellement'),
    L('gaston', 'One morning we walk to the sea. À la queue leu leu, one behind the other, as always.', 'À la queue leu leu'),
    L('gaston', 'And there, in the snow, un portail! A portal! Round, and blue, and très joli.', 'un portail', 'très joli'),
    L('gaston', 'We did not mean to go in. But Jean-Luc was in front, and Jean-Luc did not look.'),
    L('jeanluc', 'Excusez-moi. I was thinking about lunch.', 'Excusez'),
    L('gaston', 'One step, et voilà: les Alpes. And behind him all of us, one after the other. Pop, pop, pop.', 'et voilà', 'les Alpes'),
    L('gaston', 'We turned round, and pouf! The portal was shut. Quelle catastrophe!', 'Quelle catastrophe'),
    L('gaston', 'So we dug a cave. It is cold, it is dark, and the cheese is magnifique. We stayed.', 'magnifique'),
    L('gaston', 'You are the first to find our door. From anywhere else, it is only a heap of snow.'),
  ],
  // It has been here before, and has the card to prove it
  back: [
    L('gaston', 'Halte! Qui va là? Show me your card… Ah! C\u2019est toi! It is you, our honorary penguin!', 'Qui va là', 'C\u2019est toi'),
    L('odile', 'Member number one. Everything is in order. Bon retour!', 'Bon retour'),
    L('gaston', 'We have kept a sardine for you. The slide is open, comme toujours.', 'comme toujours'),
  ],
  // What it takes to be allowed to stay
  test: [
    L('gaston', 'But the rules are the rules. Only a manchot may know this place. So we must make you one.', 'manchot'),
    L('gaston', 'There is une petite épreuve, a little test. Go up to the balcon, there, by the way in.', 'une petite épreuve', 'balcon'),
    L('gaston', 'And then you slide down the ice sur le ventre. On your belly! Allez, hop!', 'sur le ventre', 'Allez'),
  ],
  done: [L('gaston', 'And the test, you have done it already! Before I could explain it!')],
  // The card
  honour: [
    L('gaston', 'Formidable! What style! And with so little belly!', 'Formidable'),
    L('gaston', 'Odile! Le tampon, s\u2019il te plaît! The stamp, please!', 'Le tampon', 's\u2019il te plaît'),
    L('odile', 'Un instant. Name: cat. Species: it is complicated. Signature: one paw. Voilà!', 'Un instant', 'Voilà'),
    L('gaston', 'By the power of this sash, I name you manchot d\u2019honneur. An honorary penguin!', 'manchot d\u2019honneur'),
  ],
  after: [
    L('gaston', 'Félicitations, mon amie! Our door is always open to you. You know where it is. Nobody else does.', 'Félicitations', 'mon amie'),
    L('marcel', 'And for members, one sardine is gratuit. Free! It is waiting in front of my shop.', 'gratuit'),
  ],
};

/** Said when the cat comes up to one of them. The rest go round and round. */
export const CHAT = {
  gaston: [
    L('gaston', 'We know the man in the hut. Un voisin discret, a discreet neighbour. We like that.', 'Un voisin discret'),
    L('gaston', 'At night he puts out cheese for the fox. Chut! Shh! There is no fox.', 'Chut'),
    L('gaston', 'Do I miss home? Bien sûr, of course. But at home there is no fondue.', 'Bien sûr'),
    L('gaston', 'Manchot, s\u2019il te plaît. A pingouin is another bird, and it can fly. We do not talk about it.', 's\u2019il te plaît', 'pingouin'),
  ],
  odile: [
    L('odile', 'Your file is en règle. All in order. I have stamped it four times, for the pleasure.', 'en règle'),
    L('odile', 'You are honorary penguin number one. There is no number two. C\u2019est parfait.', 'C\u2019est parfait'),
    L('odile', 'Please do not sit on the papers. You are thinking about it. I can see it.'),
  ],
  marcel: [
    L('marcel', 'Sardines fraîches! Fresh sardines! They are fresh, or they are frozen. Up here it is the same.', 'fraîches'),
    L('marcel', 'Where does one find sardines on a mountain? On ne pose pas de questions. Do not ask.', 'On ne pose pas de questions'),
    L('marcel', 'For you, a good price. For Jean-Luc, double.'),
  ],
  bernadette: [
    L('bernadette', 'Doucement, please, gently. I have only just got them all to sleep.', 'Doucement'),
    L('bernadette', 'They think you are a very strange poussin, a chick with a long tail. Do not correct them.', 'poussin'),
    L('bernadette', 'Les petits were born here. This morning one of them said \u201cgrüezi\u201d to me. To its own mother!', 'les petits', 'grüezi'),
    L('bernadette', 'Les enfants! Children! That is not your mother. It has ears!', 'Les enfants'),
  ],
  jeanluc: [
    L('jeanluc', 'Every evening I look at the ring, and nothing happens. C\u2019est tout. That is all.', 'C\u2019est tout'),
    L('jeanluc', 'I went first. The first man on the moon got a parade. I got the washing up.'),
    L('jeanluc', 'Sixteen thousand kilometres. À pied, on foot, with these legs. I have done the sum twice.', 'À pied'),
    L('jeanluc', 'There is another ring, up on the ridge. Non merci. Now I look first.', 'Non merci'),
  ],
  thierry: [
    L('thierry', 'The tower? I made it. One thousand icicles, and three that I dropped.'),
    L('thierry', 'Regarde, look, from here it leans a little. In Pisa they would charge for that.', 'Regarde'),
  ],
  colette: [
    L('colette', 'Enchantée! You are very warm. Do you know that you are very warm?', 'Enchantée'),
    L('colette', 'It snows inside when the chicks run about. We say it is the weather.'),
  ],
  hugo: [L('hugo', 'Youpi! That was my four hundredth. Encore une fois! Once more!', 'Youpi', 'Encore une fois'), L('hugo', 'The secret is the chin. Up! Always the chin up.')],
  fleur: [L('fleur', 'Après vous! After you! No, really, je vous en prie.', 'Après vous', 'je vous en prie'), L('fleur', 'Do not steer. Nobody knows how to steer. That is what makes it good.')],
  lucette: [L('lucette', 'Attention! Watch out! I have no brakes, and I do not want any.', 'Attention'), L('lucette', 'Bravo! For somebody with elbows, you slide very well.', 'Bravo')],
  // The chicks have come down the ice behind the cat, all on one thread, see row.js
  row: [L('bernadette', 'À la queue leu leu! One behind the other, all five. For me they never do that.', 'À la queue leu leu')],
  // It is snowing hard outside
  storm: [L('gaston', 'There is un orage up there, a storm. Down here the weather is always the same. Blue.', 'un orage')],
  // The ring on the ridge has opened, and the cat has come to say so
  goodbye: [L('gaston', 'You leave by the other ring? Bon voyage, mon amie! And, s\u2019il te plaît, look first.', 'Bon voyage', 'mon amie', 's\u2019il te plaît')],
};
