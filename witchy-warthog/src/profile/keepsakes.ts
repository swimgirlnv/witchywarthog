import { CHAPTERS, LAST_CHAPTER } from '../campaign';
import type { Curio } from '../merchant';
import { COMPANIONS, type CompanionId } from './familiars';
import { growthOf, MAX_LEVEL } from './growth';
import type { PlayerStats } from './stats';

// Curiosities that are won in games. They stand beside the merchant's gifts and are worked out from the player's stats.

export interface Keepsake extends Curio {
  isWon: (stats: PlayerStats) => boolean;
}

// Each chapter of the story before the last one brings back a star of the hat.
export const STARS = CHAPTERS.filter(chapter => chapter !== LAST_CHAPTER).map(({ id }) => id);
export const starsOf = ({ campaign = {} }: PlayerStats) => STARS.map(id => id in campaign);

// What the golden statue of each legendary familiar says.
const STATUE_SAYINGS: Record<CompanionId, string[]> = {
  cat: ['It has already pushed two trophies off the shelf.', 'Solid gold. Still sheds.', 'It was facing the other way yesterday.'],
  fox: ['It winked. You saw it. Nobody will believe you.', 'It buried the receipt.', 'Very heavy for something so sly.'],
  owl: ['Who?', 'It only blinks when you leave.', 'It is judging your bedtime.'],
  serpent: ['Sssolid gold.', 'It has been hugging the plinth since Tuesday.', 'Please do not tap the snoot.'],
  deer: ['Frozen mid-leap. The deer says it was on purpose.', 'The antlers hold three hats.', 'It smells of moonlight and polish.'],
  wolf: ['It hums on full moons.', 'Good statue. Good, good statue.', 'It chewed the plaque.'],
  phoenix: ['It melted once. It got better.', 'Warm to the touch.', 'This is its fourth statue. Do not ask.'],
  raven: ['Nevermore than one coin at a time.', 'It asked for a shinier shelf.', 'The skull insists on being called Gerald.'],
};

export const KEEPSAKES: Keepsake[] = [
  {
    id: 'crown', name: 'The Queen’s Second-Best Crown', description: 'Queen Glitterhoof dropped it on her way out. She says it was old.',
    sayings: ['Bow. Lower. Good.', 'It smells faintly of sugar cubes.', 'We are not amused. We are a hat.', 'It would like to be polished by someone taller.'],
    isWon: stats => Object.keys(stats.queens ?? {}).length > 0 || LAST_CHAPTER.id in (stats.campaign ?? {}),
  },
  {
    id: 'stars', name: 'Hat Full of Stars', description: 'The stars you brought back for the warthog.',
    sayings: ['Twinkle.', 'One of them still smells of compost.', 'They whisper about page 394.', 'One star hums the bat’s birthday song.'],
    isWon: stats => starsOf(stats).includes(true),
  },
  ...COMPANIONS.map(({ id, name }) => ({
    id: `statue-${id}`, name: `Golden ${name}`, description: `You raised your ${name} until it was Legendary.`,
    sayings: STATUE_SAYINGS[id],
    isWon: (stats: PlayerStats) => growthOf(stats, id).level >= MAX_LEVEL,
  })),
];

export const wonKeepsakes = (stats: PlayerStats) => KEEPSAKES.filter(({ isWon }) => isWon(stats));
