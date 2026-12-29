import React from 'react';
import type { Player, ResourceOptions, Spell } from '../../contexts/GameStateContext';
import { variableCost } from '../../cardLists/spells';
import { canCastSpell } from '../../rules';
import { REAGENT_INFO, addReagents, missingReagents } from '../ui/gameInfo';

// What a player still needs to cast a spell, or an empty string when they can cast it.
export const missingToCast = (player: Player, spell: Spell) => {
  if (canCastSpell(player, spell)) return '';
  const anyNumberOf = variableCost(spell);
  return anyNumberOf ? `1 ${REAGENT_INFO[anyNumberOf].label}` : missingReagents({ ...player.resources }, spell.cost);
};

// The player's uncast spells, judged by the reagents they will hold after gathering.
export const castOutlook = (player: Player, gathered: ResourceOptions) => {
  const after = { ...player, resources: { ...player.resources, ...addReagents({ ...player.resources }, { ...gathered }) } };
  const spells = player.spells.filter(spell => !spell.isCast).map(spell => ({ spell, missing: missingToCast(after, spell) }));
  const nothingToCast = spells.length > 0 && spells.every(({ missing }) => missing);
  return {
    spells,
    // Goes with the result of the action, because the game skips the casting step when no spell can be paid for.
    note: nothingToCast ? ' You don\'t have the reagents for any of your uncast spells yet.' : '',
  };
};

const CastPreview: React.FC<{ player: Player; gathered: ResourceOptions; many?: boolean }> = ({ player, gathered, many = false }) => {
  const { spells } = castOutlook(player, gathered);
  return (
    <div className="ww-cast-preview">
      <h4>{many ? 'Then cast as many spells as you can pay for' : 'Then cast one spell, if you like'}</h4>
      {spells.length === 0 ? <p>You have no uncast spells. Research one first.</p> : (
        <ul>
          {spells.map(({ spell, missing }) => (
            <li key={spell.id} className={missing ? 'short' : 'ready'}>
              <strong>{spell.name}</strong>: {missing ? `still needs ${missing}` : 'you can cast it'}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default CastPreview;
