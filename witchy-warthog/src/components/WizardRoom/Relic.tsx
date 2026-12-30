import React from 'react';
import { Painted, painted, type Box } from '../ui/painted';
import './WizardRoom.css';

// A potion or relic for each badge, by badge id, and the color it glows in. Each is painted from art/painted/relic-<badge id>.svg.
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
};

// How the part that moves does so, for the relics that have one.
const MOTIONS: Record<string, string> = {
  'games-10': 'flame',
  'streak-3': 'flame',
  'full-table': 'bubble',
  'score-100': 'twinkle',
  'wizards-50': 'twinkle',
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

export default Relic;
