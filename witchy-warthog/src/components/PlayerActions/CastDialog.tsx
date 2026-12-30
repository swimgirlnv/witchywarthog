import React, { useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { canCastTogether, reagentsAfterCasting } from '../../rules';
import type { PromptView } from '../../spellEffects';
import { icon } from '../ui/art';
import Dialog from '../ui/Dialog';
import GameCard from '../ui/GameCard';
import Reagents from '../ui/Reagents';
import { reagentTotal } from '../ui/gameInfo';
import { missingToCast } from './CastPreview';
import { ConfirmButton } from './controls';

type Answer = { choiceId: string } | { spellIds: string[] };

// Picks any number of spells that the player can pay for together. They take effect in the order they were picked.
const CastDialog: React.FC<{ view: PromptView; busy: boolean; onAnswer: (answer: Answer) => void }> = ({ view, busy, onAnswer }) => {
  const { gameState } = useGameState();
  const player = gameState.players[gameState.currentPlayerIndex];
  const [spellIds, setSpellIds] = useState<string[]>([]);
  const offered = view.choices.flatMap(({ card }) => (card?.kind === 'spell' ? [card.card] : []));
  const picked = spellIds.flatMap(id => offered.filter(spell => spell.id === id));
  const left = reagentsAfterCasting(player, picked);

  const toggle = (id: string) => setSpellIds(ids => (ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id]));
  const canPickAll = offered.length > 1 && picked.length < offered.length && canCastTogether(player, offered);

  return (
    <Dialog
      title="Cast spells"
      icon={icon('research')}
      hint={view.hint}
      tone="library"
      footer={(
        <>
          <button type="button" data-guide="choice-skip" className="ww-secondary" disabled={busy} onClick={() => onAnswer({ choiceId: 'skip' })}>Don't cast</button>
          {canPickAll && (
            <button type="button" className="ww-secondary" disabled={busy} onClick={() => setSpellIds(offered.map(({ id }) => id))}>Pick all</button>
          )}
          <ConfirmButton disabled={busy || picked.length === 0} onClick={() => onAnswer({ spellIds })}>
            {picked.length === 0 ? 'Pick your spells' : picked.length === 1 ? `Cast ${picked[0].name}` : `Cast ${picked.length} spells`}
          </ConfirmButton>
        </>
      )}
    >
      <div className="ww-offer" role="group" aria-label="Your spells">
        {offered.map(spell => {
          const isPicked = spellIds.includes(spell.id);
          const warning = view.choices.find(({ id }) => id === spell.id)?.warning;
          const isOpen = isPicked || canCastTogether(player, [...picked, spell]);
          return (
            <div key={spell.id} className={`ww-prompt-card ww-tick-card ${isPicked ? 'picked' : ''} ${isOpen ? '' : 'short'}`}>
              <GameCard kind="spell" card={spell} size="large" owned selected={isPicked} disabled={!isOpen} onClick={() => toggle(spell.id)} />
              {!isOpen && <span>Needs {missingToCast({ ...player, resources: { ...player.resources, ...left } }, spell) || 'more reagents'}</span>}
              {isOpen && warning && <span className="ww-target-warning">{warning}</span>}
            </div>
          );
        })}
      </div>
      <p className="ww-cast-left" aria-live="polite">Reagents left: {reagentTotal(left) > 0 ? <Reagents bundle={{ ...left }} named /> : 'none'}</p>
    </Dialog>
  );
};

export default CastDialog;
