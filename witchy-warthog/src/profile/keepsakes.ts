import { CHAPTERS, LAST_CHAPTER } from '../campaign';
import type { Curio } from '../merchant';
import type { PlayerStats } from './stats';

// Curiosities that are won in games. They stand beside the merchant's gifts and are worked out from the player's stats.

export interface Keepsake extends Curio {
  isWon: (stats: PlayerStats) => boolean;
}

// Each chapter of the story before the last one brings back a star of the hat.
export const STARS = CHAPTERS.filter(chapter => chapter !== LAST_CHAPTER).map(({ id }) => id);
export const starsOf = ({ campaign = {} }: PlayerStats) => STARS.map(id => id in campaign);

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
];

export const wonKeepsakes = (stats: PlayerStats) => KEEPSAKES.filter(({ isWon }) => isWon(stats));
