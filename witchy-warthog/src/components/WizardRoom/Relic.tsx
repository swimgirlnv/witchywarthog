import React from 'react';
import { Painted, painted, type Box } from '../ui/painted';
import './WizardRoom.css';

// A potion or relic for each badge, collection and hidden trophy, by its id, and the color it glows in. Each is painted from art/painted/relic-<id>.svg.
export const RELIC_GLOWS: Record<string, string> = {
  'first-game': '#3fe0dc', // A round flask with a paw print.
  'games-10': '#ffb84a', // A candle that has burned for a while.
  'games-50': '#5fe07c', // An old tree under a glass bell.
  'online-win': '#ffd34d', // A cup with tusks for handles.
  'online-wins-10': '#8fc4ff', // A sword in its stone.
  'streak-3': '#ff7a45', // Fire kept in a tall flask.
  'full-table': '#8bf05a', // A cauldron filled to the brim.
  'solo-win': '#c79bff', // A crystal ball.
  'solo-expert': '#ff9ad5', // A brain in a jar.
  'score-100': '#ffe45e', // A small potion of sparks.
  'score-200': '#fff08a', // A star that shines on its own.
  'spells-25': '#ffe0a0', // A scroll and a quill.
  'towers-50': '#b9a7ff', // A model of a tower.
  'wizards-50': '#a98bff', // A headmaster's hat.
  'familiars-50': '#6fdcff', // An owl carved from stone.
  'treasures-25': '#59e0ff', // A jewel on its cushion.
  'tiles-20': '#ffb35e', // A medal on its stand.
  'all-kingdoms': '#ffd34d', // One jewel for each kingdom.
  campaign: '#ffcf6a', // The warthog's own hat.
  queen: '#ff8ad0', // The Queen's golden horseshoe.
  'daily-win': '#ffc05a', // A page of the calendar with a star on it.
  'all-potions': '#ffd0f0', // Every potion in one bottle.
  'all-curios': '#ffd34d', // The merchant's snail, in gold.
  'all-cards': '#ffe890', // An open book that shines.
  'all-quests': '#b98cff', // A mask that isn't telling.
  'familiar-legend': '#6fdcff', // A golden paw on a shield.
  'secret-cat': '#ffb0d8', // A bell from the cat's collar.
  'secret-firefly': '#d8ff5a', // Fireflies in a jar.
  'secret-snow': '#a9dcff', // Winter under glass.
  'secret-pumpkin': '#ff9a3c', // A pumpkin with a candle in it.
  'secret-blossom': '#ff9fcb', // The first branch of spring.
  'holiday-new-year': '#ffd34d', // Mr. Grimm's watch, just before midnight.
  'holiday-valentine': '#ff7ab0', // Love, bottled.
  'holiday-midsummer': '#ffd84a', // A sunflower that smiles.
  'holiday-halloween': '#8cff6c', // A candle on a skull.
  'holiday-yule': '#ff8a7a', // A present.
};

// How the part that moves does so, for the relics that have one.
const MOTIONS: Record<string, string> = {
  'games-10': 'flame',
  'streak-3': 'flame',
  'full-table': 'bubble',
  'score-100': 'twinkle',
  'wizards-50': 'twinkle',
  'secret-firefly': 'twinkle',
  campaign: 'twinkle',
  queen: 'twinkle',
  'daily-win': 'twinkle',
  'all-potions': 'twinkle',
  'all-cards': 'twinkle',
  'all-quests': 'twinkle',
  'familiar-legend': 'twinkle',
  'holiday-new-year': 'twinkle',
  'holiday-valentine': 'bubble',
  'holiday-halloween': 'flame',
};

const BOX: Box = [-6, -4, 84, 78];

// One that is still to be earned stands in the shadows.
const Relic: React.FC<{ badgeId: string; isEarned: boolean }> = ({ badgeId, isEarned }) => (
  <svg
    className={`relic ${isEarned ? 'earned' : 'dusty'}`}
    viewBox="-4 -2 80 74"
    style={{ '--glow': RELIC_GLOWS[badgeId] } as React.CSSProperties}
    aria-hidden="true"
  >
    <Painted name={`relic-${badgeId}-still`} box={BOX} />
    {painted(`relic-${badgeId}-moving`) && <Painted className={MOTIONS[badgeId]} name={`relic-${badgeId}-moving`} box={BOX} />}
  </svg>
);

// A hidden trophy that nobody has found yet, under its cloth.
export const CoveredRelic: React.FC = () => (
  <svg className="relic covered" viewBox="-4 -2 80 74" aria-hidden="true"><Painted name="relic-secret-hidden-still" box={BOX} /></svg>
);

export default Relic;
