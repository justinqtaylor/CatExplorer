// The Help page of the menu. Justin wrote it, and it stays in these words.
const TEXT = [
  'It is meant to be a low-stress, no-combat experience where discovery, completionism, and strange things are rewarded. I\u2019m hoping you\u2019ll learn a bit of true information about some of the real places in this game, but don\u2019t take anything in here as fact.',
  'New content is unlocked depending on things you have equipped, items you\u2019ve collected, things you\u2019ve already encountered, and even which cat you\u2019re currently playing as. I want this to be a seemingly endless journey of discovery that\u2019s also just fun to walk around aimlessly in.',
  'The game gets stranger, more detailed, more complex, and admittedly buggier as you progress. New levels will continue to be developed.',
];
export const help = { id: 'help', name: 'Help', html: () => `<h3>Thank you for enjoying this game!</h3>${TEXT.map((t) => `<p>${t}</p>`).join('')}<p>Thanks for playing!<br>- Justin</p>` };
