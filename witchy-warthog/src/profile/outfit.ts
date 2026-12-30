import { isUnlocked, type Unlockable } from './rewards';
import type { PlayerStats } from './stats';

// Tiny clothes for familiars, only for show. One outfit goes along to whichever familiar is picked.

export const SLOTS = [
  { id: 'hat', name: 'Hats' },
  { id: 'specs', name: 'Spectacles' },
  { id: 'neck', name: 'Scarves' },
] as const;
export type Slot = (typeof SLOTS)[number]['id'];

// The id of a piece for each place, as saved on the profile. Empty or missing for none.
export type Outfit = Partial<Record<Slot, string>>;

// What the traveling merchant gave a player. The keys are the ids of the gifts.
export type Curios = Record<string, unknown>;

export interface Wearable extends Unlockable {
  slot: Slot;
  name: string;
  // The gift of the merchant that it comes with. It stays out of the wardrobe until then.
  curio?: string;
}

// Each needs a picture in art/painted/wear.svg, or a lens in art/painted/wear-lens.svg.
export const WEARABLES: Wearable[] = [
  { slot: 'hat', id: 'pointy', name: 'Pointy Hat' },
  { slot: 'hat', id: 'party', name: 'Party Hat', unlockedBy: 'First Tracks' },
  { slot: 'hat', id: 'flowers', name: 'Flower Crown', unlockedBy: 'Coven Regular' },
  { slot: 'hat', id: 'top', name: 'Dapper Topper', unlockedBy: 'Lone Wizard' },
  { slot: 'hat', id: 'nightcap', name: 'Nightcap', unlockedBy: 'Ink-Stained' },
  { slot: 'hat', id: 'captain', name: 'Captain’s Hat', unlockedBy: 'Truffle Hunter' },
  { slot: 'hat', id: 'cauldron', name: 'Borrowed Cauldron', unlockedBy: 'Full Cauldron' },
  { slot: 'hat', id: 'toadstool', name: 'Toadstool Cap', unlockedBy: 'Creature Comforts' },
  { slot: 'hat', id: 'acorn', name: 'Acorn Cap', unlockedBy: 'Skyline' },
  { slot: 'hat', id: 'crown', name: 'Tiny Crown', unlockedBy: 'Six Crowns' },
  { slot: 'hat', id: 'fez', name: 'Moth-Eaten Fez', curio: 'fez' },
  { slot: 'specs', id: 'round', name: 'Round Spectacles' },
  { slot: 'specs', id: 'hearts', name: 'Heart Glasses', unlockedBy: 'Hedge Witch' },
  { slot: 'specs', id: 'monocle', name: 'Monocle', unlockedBy: 'Headmaster' },
  { slot: 'specs', id: 'goggles', name: 'Potion Goggles', unlockedBy: 'Overachiever' },
  { slot: 'specs', id: 'stars', name: 'Star Glasses', unlockedBy: 'Arcane Glory' },
  { slot: 'specs', id: 'shades', name: 'Midnight Shades', unlockedBy: 'Outfoxed the Expert' },
  { slot: 'neck', id: 'scarf', name: 'Wool Scarf' },
  { slot: 'neck', id: 'starry', name: 'Starry Scarf', unlockedBy: 'Bright Spark' },
  { slot: 'neck', id: 'bow', name: 'Bow Tie', unlockedBy: 'Top Hog' },
  { slot: 'neck', id: 'bell', name: 'Golden Bell', unlockedBy: 'Bristleback Mage' },
  { slot: 'neck', id: 'boa', name: 'Feather Boa', unlockedBy: 'Hog Wild' },
  { slot: 'neck', id: 'mossy', name: 'Mossy Scarf', unlockedBy: 'Forest Elder' },
];

export const isOwned = (piece: Wearable, stats: PlayerStats, curios: Curios = {}) =>
  (piece.curio ? piece.curio in curios : isUnlocked(piece, stats));

// Checked when shown, so a familiar can't wear what its player hasn't earned.
export const wornOutfit = ({ outfit = {}, curios }: { outfit?: Outfit; curios?: Curios }, stats: PlayerStats): Outfit =>
  Object.fromEntries(WEARABLES
    .filter(piece => outfit[piece.slot] === piece.id && isOwned(piece, stats, curios))
    .map(({ slot, id }) => [slot, id]));
