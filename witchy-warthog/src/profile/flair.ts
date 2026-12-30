import type { CurioShelf } from '../merchant';
import type { Drink } from '../potions';
import { companionOf, type Companion } from './familiars';
import { growthOf } from './growth';
import { WEARABLES, wornOutfit, type Outfit } from './outfit';
import type { PlayerStats } from './stats';
import { AVATARS, shownTitle, isUnlocked, type Unlockable } from './rewards';

// Flair is what a player earns to show off in games: a card back, a magic circle color and a title.
// Like avatars, each one is unlocked by the rank or badge in unlockedBy, and is checked again when shown.

export interface CardBack extends Unlockable {
  name: string;
  // Recolors the painted back of each deck, so decks can still be told apart and new art works right away.
  filter?: string;
}

const INK = 'grayscale(1) sepia(1)';

export const CARD_BACK_STYLES: CardBack[] = [
  { id: 'painted', name: 'Painted' },
  { id: 'moss', name: 'Mossy', filter: `${INK} saturate(1.8) hue-rotate(65deg) contrast(1.1)`, unlockedBy: 'First Tracks' },
  { id: 'moonlit', name: 'Moonlit', filter: 'grayscale(1) contrast(1.15) brightness(1.15)', unlockedBy: 'Hedge Witch' },
  { id: 'frost', name: 'Frostbitten', filter: `${INK} saturate(2.2) hue-rotate(155deg) contrast(1.1) brightness(1.15)`, unlockedBy: 'Bright Spark' },
  { id: 'rose', name: 'Rosy Hex', filter: `${INK} saturate(2.4) hue-rotate(-80deg) contrast(1.1)`, unlockedBy: 'Creature Comforts' },
  { id: 'ember', name: 'Ember', filter: `${INK} saturate(3.4) hue-rotate(-35deg) contrast(1.15) brightness(0.9)`, unlockedBy: 'Hog Wild' },
  { id: 'amethyst', name: 'Amethyst', filter: `${INK} saturate(2.8) hue-rotate(215deg) contrast(1.15)`, unlockedBy: 'Bristleback Mage' },
  { id: 'gilded', name: 'Gilded', filter: `${INK} saturate(2.6) hue-rotate(-4deg) contrast(1.15) brightness(1.1)`, unlockedBy: 'Truffle Hunter' },
  { id: 'ghost', name: 'Ghostly', filter: 'invert(1) hue-rotate(180deg)', unlockedBy: 'Tusked Sorcerer' },
  { id: 'wild', name: 'Wild Magic', filter: 'saturate(2.4) contrast(1.1)', unlockedBy: 'Archwarthog' },
  { id: 'midnight', name: 'Midnight', filter: `${INK} saturate(4) hue-rotate(195deg) contrast(1.7) brightness(0.8)`, unlockedBy: 'Midnight Hog' },
];

export interface CircleStyle extends Unlockable {
  name: string;
  // Colors of the star's seven lines, repeated as needed. The rings keep the color of the kingdom or school.
  colors: string[];
}

export const CIRCLE_STYLES: CircleStyle[] = [
  { id: 'kingdom', name: 'Kingdom', colors: [] },
  { id: 'silver', name: 'Starlight', colors: ['#eef4ff'], unlockedBy: 'First Tracks' },
  { id: 'jade', name: 'Jade', colors: ['#5ff0a0'], unlockedBy: 'Lone Wizard' },
  { id: 'sky', name: 'Will-o’-wisp', colors: ['#6fdcff'], unlockedBy: 'Ink-Stained' },
  { id: 'rose', name: 'Rose Quartz', colors: ['#ff9ad5'], unlockedBy: 'Coven Regular' },
  { id: 'flame', name: 'Hellfire', colors: ['#ff7a45', '#ffc04a'], unlockedBy: 'Tusk and Triumph' },
  { id: 'gold', name: 'Sunstone', colors: ['#ffd34d'], unlockedBy: 'Top Hog' },
  { id: 'violet', name: 'Twilight', colors: ['#c79bff', '#7fb2ff'], unlockedBy: 'Arcane Glory' },
  { id: 'royal', name: 'Royal Glitter', colors: ['#ff8ae2', '#ffd34d'], unlockedBy: 'Hat Trick' },
  // One line for each school of magic.
  { id: 'prism', name: 'Seven Schools', colors: ['#5aa9ff', '#ff6a5e', '#ffc83d', '#ff72c6', '#5fe07c', '#3fe0dc', '#a98bff'], unlockedBy: 'Outfoxed the Expert' },
  // From the holidays.
  { id: 'fireworks', name: 'Fireworks', colors: ['#ffd34d', '#ff6ec7', '#5fd8ff'], unlockedBy: 'Midnight Hog' },
  { id: 'sweetheart', name: 'Sweetheart', colors: ['#ff4f7b', '#ffc2d9'], unlockedBy: 'Hopeless Hogmantic' },
  { id: 'meadow', name: 'Summer Meadow', colors: ['#8fe05a', '#ffe14d'], unlockedBy: 'Sun-Kissed Snout' },
  { id: 'haunted', name: 'Haunted', colors: ['#ff8c2e', '#a35cff'], unlockedBy: 'Things That Go Oink' },
  { id: 'candy-cane', name: 'Candy Cane', colors: ['#ff4a4a', '#ffffff'], unlockedBy: 'Jingle Hog' },
];

const shown = <T extends Unlockable>(styles: T[], id: string | undefined, stats: PlayerStats): T =>
  styles.find(style => style.id === id && isUnlocked(style, stats)) ?? styles[0];

export interface Flair {
  cardBack: CardBack;
  circle: CircleStyle;
  // Empty for players without a profile, such as AI players.
  title: string;
  // The one they picked on their profile, if any.
  familiar?: Companion;
  familiarLevel: number;
  // What it wears.
  outfit: Outfit;
  // The last potion they drank, which may have worn off.
  hex?: Drink;
}

export const PLAIN_FLAIR: Flair = { cardBack: CARD_BACK_STYLES[0], circle: CIRCLE_STYLES[0], title: '', familiarLevel: 1, outfit: {} };

export const flairOf = (profile: { title: string; cardBack?: string; circle?: string; familiar?: string; outfit?: Outfit; curios?: CurioShelf; hex?: Drink }, stats: PlayerStats): Flair => {
  const familiar = companionOf(profile.familiar);
  return {
    cardBack: shown(CARD_BACK_STYLES, profile.cardBack, stats),
    circle: shown(CIRCLE_STYLES, profile.circle, stats),
    title: shownTitle(profile.title, stats),
    familiar,
    familiarLevel: familiar ? growthOf(stats, familiar.id, familiar.id).level : 1,
    outfit: wornOutfit(profile, stats),
    hex: profile.hex,
  };
};

// What a new badge or rank gives, in words.
export const flairUnlockedBy = (name: string): string[] => [
  ...AVATARS.filter(avatar => avatar.unlockedBy === name).map(avatar => `${avatar.name} avatar`),
  ...CARD_BACK_STYLES.filter(style => style.unlockedBy === name).map(style => `${style.name} card back`),
  ...CIRCLE_STYLES.filter(style => style.unlockedBy === name).map(style => `${style.name} magic circle`),
  ...WEARABLES.filter(piece => piece.unlockedBy === name).map(piece => `${piece.name} for your familiar`),
];
