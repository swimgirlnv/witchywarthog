import { shuffleArray } from './cardLists/shuffle';
import { withSeed } from './random';

// The traveling merchant, whose cart rolls into the village on some days with a strange gift. The gifts are only for fun.

export interface Curio {
  // Also names its drawing, art/painted/curio-<id>.svg, and must be allowed in isValidProfile in firestore.rules.
  id: string;
  name: string;
  description: string;
  // What it says when it is touched, in turn.
  sayings: string[];
}

export const CURIOS: Curio[] = [
  { id: 'teapot', name: 'Argumentative Teapot', description: 'Pours beautifully. Disagrees with how you drink it.', sayings: ['That is not how you steep.', 'Milk first? In front of me?', 'The kettle started it.', 'I’m not steaming. You’re steaming.'] },
  { id: 'sock', name: 'The Other Sock', description: 'It was never lost. It was traveling.', sayings: ['I have seen the sea.', 'Every washtub is a door.', 'How is Left? Does Left ask about me?'] },
  { id: 'egg', name: 'Undecided Egg', description: 'Warm, and humming. Definitely not a chicken.', sayings: ['Five more minutes.', 'Is it still winter out there?', 'I can see you. I like your hat.', 'Not yet.'] },
  { id: 'moonlight', name: 'Tuesday’s Moonlight', description: 'Best before Wednesday.', sayings: ['A wolf howls, politely, from inside the jar.', 'It’s a little brighter than yesterday.', 'It hums something slow and silver.'] },
  { id: 'key', name: 'Key to Nowhere', description: 'It fits perfectly. That’s the problem.', sayings: ['It looks at your door. It looks away.', 'It blinks first. You win.', 'Somewhere, nothing unlocks.'] },
  { id: 'compass', name: 'Homesick Compass', description: 'Always points toward the nearest soup.', sayings: ['Leek and potato. Very close.', 'Turn around. Mushroom.', 'It spins sadly. No soup for miles.'] },
  { id: 'storm', name: 'Pocket Thunderstorm', description: 'Small, loud, and easily offended.', sayings: ['Rumble.', 'It rains, but only on its own feet.', 'You said “drizzle”. It heard you.'] },
  { id: 'mirror', name: 'Mirror of Kind Words', description: 'It has never told the truth, and it isn’t starting with you.', sayings: ['New robes? They’re stunning.', 'Fairest in the land. I checked.', 'That’s not mud. That’s a glow.', 'Your tusks look great today.'] },
  { id: 'hat', name: 'Invisible Hat', description: 'You look wonderful in it. Probably.', sayings: ['It’s still there.', 'Careful, you’re bending the brim.', 'Everybody is staring at it.'] },
  { id: 'mushrooms', name: 'Barbershop Mushrooms', description: 'Three-part harmony. They know one song.', sayings: ['Laaa.', 'Laaa, laaa.', 'Laaa, laaa, la-shroom.'] },
  { id: 'postcard', name: 'Postcard From Yourself', description: 'It’s dated next summer. The weather looks nice.', sayings: ['Do not buy the second goat.', 'You were right about the mushrooms.', 'Wish I was here. Oh wait.'] },
  { id: 'door', name: 'Very Small Door', description: 'Somebody on the other side is knocking.', sayings: ['Knock, knock.', 'Who is it? Oh. It’s you again.', 'We’re having dinner.', 'The door opens a crack, and closes.'] },
  // It also fits a familiar.
  { id: 'fez', name: 'Moth-Eaten Fez', description: 'About the size of a familiar’s head. The moth comes with it.', sayings: ['Flutter.', 'The moth has eaten another hole.', 'The moth would like a scarf next.'] },
];

// The day each one was given, such as 2026-12-30, by its id. Saved on the profile.
export type CurioShelf = Record<string, string>;

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_APART = 3;

// One day out of every three, so that the merchant is never expected and never away for more than four days.
// Everyone gets the same days, by their own clock.
export const isMerchantDay = (day: string): boolean => {
  const [year, month, date] = day.split('-').map(Number);
  const count = Math.round(Date.UTC(year, month - 1, date) / DAY_MS);
  const visit = Math.floor(count / DAYS_APART);
  return withSeed(`merchant ${visit}`, () => shuffleArray([0, 1, 2]))[0] === count % DAYS_APART;
};

export const giftOf = (day: string, shelf: CurioShelf): Curio | undefined => CURIOS.find(({ id }) => shelf[id] === day);

// What is in the three parcels. The same all day, so that coming back doesn't change them.
export const parcelsFor = (uid: string, day: string, shelf: CurioShelf): Curio[] =>
  withSeed(`parcels ${uid} ${day}`, () => shuffleArray(CURIOS)).filter(({ id }) => !(id in shelf)).slice(0, 3);

const GREETINGS = [
  'Ah. You’re early. Or I’m Thursday.',
  'No coins, please. They give the snail ideas.',
  'I’ve never been here before. How is your aunt?',
  'The road was long, so I folded it.',
  'One of these is yours. It always was.',
  'You look like somebody who owns too few odd things.',
  'Quickly, before it hatches. If it hatches.',
];
export const greetingOn = (day: string): string => withSeed(`greeting ${day}`, () => shuffleArray(GREETINGS))[0];
