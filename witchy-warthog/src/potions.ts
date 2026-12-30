import { REAGENTS, type Reagent } from './cardLists/reagents';

// Silly potions, brewed on the join page. They only change how things look, and never help in a game.
export interface Potion {
  // Also names its bottle in art/painted/potion.svg, and must be allowed in isValidProfile in firestore.rules.
  id: string;
  name: string;
  recipe: [Reagent, Reagent, Reagent];
  // What it does, shown once it has been brewed.
  effect: string;
  // A clue to the recipe, shown until then.
  riddle: string;
}

export const POTIONS: Potion[] = [
  { id: 'frog', name: 'Ribbit Tonic', recipe: ['toadstool', 'toadstool', 'eyeOfNewt'], effect: 'Your cursor is a frog. It seems happy about it.', riddle: 'Two seats for a toad, and a newt to keep an eye on him.' },
  { id: 'bubbles', name: 'Bathwater Fizz', recipe: ['foxglove', 'foxglove', 'sulphur'], effect: 'Everything you touch comes out squeaky clean.', riddle: 'A pair of gloves in the wash, and a pinch of whatever makes it bubble.' },
  { id: 'paws', name: 'Nine Lives Nectar', recipe: ['eyeOfNewt', 'eyeOfNewt', 'horn'], effect: 'You leave paw prints wherever you go.', riddle: 'Two eyes that shine in the dark, and something sharp to scratch with.' },
  { id: 'ghost', name: 'Essence of Boo', recipe: ['nightshade', 'nightshade', 'mandrake'], effect: 'A small ghost thinks you are its mother.', riddle: 'Two shades of night and one good scream.' },
  { id: 'butterflies', name: 'Flutterby Cordial', recipe: ['foxglove', 'foxglove', 'foxglove'], effect: 'You smell delicious, according to butterflies.', riddle: 'Flowers, more flowers, and flowers for dessert.' },
  { id: 'rainbow', name: 'Unicorn Dribble', recipe: ['horn', 'foxglove', 'toadstool'], effect: 'You are leaking rainbow. Do not see a healer.', riddle: 'One point, one petal, one spotted cap. Queen Glitterhoof drinks nothing else.' },
  { id: 'hiccup', name: 'Dragon Hiccups', recipe: ['sulphur', 'sulphur', 'sulphur'], effect: 'Hic! Mind the curtains.', riddle: 'Yellow, smelly, and far too much of it.' },
  { id: 'coins', name: "Fool's Fortune", recipe: ['sulphur', 'sulphur', 'horn'], effect: 'Riches spill from your fingers. No shop will take them.', riddle: 'A horn of plenty, and two lumps that only look like gold.' },
  { id: 'bigwig', name: 'Bighead Bitters', recipe: ['mandrake', 'mandrake', 'toadstool'], effect: 'Every wizard has become terribly important.', riddle: 'Two roots with faces, under one enormous hat.' },
  { id: 'topsy', name: 'Topsy Turvy Tea', recipe: ['mandrake', 'eyeOfNewt', 'nightshade'], effect: 'Every wizard is standing on their head.', riddle: 'Pull a root up by its feet, then look down at the night sky.' },
  { id: 'jelly', name: 'Wobble Water', recipe: ['mandrake', 'eyeOfNewt', 'toadstool'], effect: 'All the buttons have turned to jelly.', riddle: 'A wriggling root, a squishy eye and a wobbly cap.' },
  { id: 'vintage', name: 'Dusty Vintage', recipe: ['horn', 'horn', 'nightshade'], effect: 'The world looks a hundred years older.', riddle: 'Two old horns, left in the dark for a century.' },
];

export const INGREDIENTS_NEEDED = 3;
export const POTION_LASTS_MS = 24 * 60 * 60 * 1000;

// The last potion a player drank, or an empty id once they took the antidote. It is on their profile, so that others see it too.
export interface Drink {
  id: string;
  at: number;
}

export const wearsOffAt = ({ at }: Drink) => at + POTION_LASTS_MS;

// The potion that is still working. A time in the far future can only be a mistake.
export const workingPotion = (drink: Drink | null | undefined, now = Date.now()) =>
  (drink && drink.at <= now + POTION_LASTS_MS && wearsOffAt(drink) > now ? potionOf(drink.id) : undefined);

export const potionOf = (id: string | undefined) => POTIONS.find(potion => potion.id === id);

const sorted = (reagents: Reagent[]) => [...reagents].sort((a, b) => REAGENTS.indexOf(a) - REAGENTS.indexOf(b)).join();

// The order they go in doesn't matter.
export const brew = (reagents: Reagent[]) => POTIONS.find(potion => sorted(potion.recipe) === sorted(reagents));

const shared = (recipe: Reagent[], reagents: Reagent[]) =>
  REAGENTS.reduce((sum, reagent) => sum + Math.min(recipe.filter(entry => entry === reagent).length, reagents.filter(entry => entry === reagent).length), 0);

const ALMOST = [
  'Ooh. Two of those belong together.',
  'It nearly became something. One of those spoiled it.',
  'So close. The spoon is still tingling.',
];
const SLUDGE = [
  'It smells of wet goat.',
  'You have made soup. Bad soup.',
  'The cauldron burps and says nothing more.',
  'It blinked at you. Pour it out.',
  'Even the cat has left.',
  'Gray. Lumpy. Slightly rude.',
];

// What the cauldron has to say about a brew that isn't a potion. It knows when two of the three were right for one that is still to be found.
export const mutter = (reagents: Reagent[], found: string[], random = Math.random) => {
  const isClose = POTIONS.some(({ id, recipe }) => !found.includes(id) && shared(recipe, reagents) === INGREDIENTS_NEEDED - 1);
  const lines = isClose ? ALMOST : SLUDGE;
  return lines[Math.floor(random() * lines.length)];
};

export const timeLeft = (ms: number) => {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left`;
  const hours = Math.round(minutes / 60);
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} left`;
};
