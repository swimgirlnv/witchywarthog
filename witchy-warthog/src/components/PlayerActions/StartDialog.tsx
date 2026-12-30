import React, { useState } from 'react';
import { noReagents } from '../../cardLists/reagents';
import { useGameState } from '../../contexts/GameStateContext';
import { START_REAGENTS } from '../../spellEffects';
import { icon } from '../ui/art';
import Dialog from '../ui/Dialog';
import GameCard, { ShortCastCost } from '../ui/GameCard';
import Reagents from '../ui/Reagents';
import { REAGENTS, REAGENT_INFO, type Reagent } from '../ui/gameInfo';
import SecretQuestCard from '../SecretQuest/SecretQuestCard';
import { ConfirmButton } from './controls';

// The last step of the setup: 2 different reagents of your choice, with what you can plan around next to them.
const StartDialog: React.FC<{ onAnswered: (message: string) => void }> = ({ onAnswered }) => {
  const { gameState, takeTurn, viewerPlayerId } = useGameState();
  const [picked, setPicked] = useState<Reagent[]>([]);
  const [busy, setBusy] = useState(false);
  const player = gameState.players[gameState.currentPlayerIndex];
  const left = START_REAGENTS - picked.length;

  // A third pick takes the place of the oldest.
  const toggle = (reagent: Reagent) => setPicked(picked.includes(reagent)
    ? picked.filter(other => other !== reagent) : [...picked, reagent].slice(-START_REAGENTS));

  const confirm = async () => {
    setBusy(true);
    const reagents = noReagents();
    picked.forEach(reagent => { reagents[reagent] = 1; });
    const result = await takeTurn(player.id, 'choose', { reagents });
    setBusy(false);
    if (result.ok) onAnswered(result.message);
  };

  return (
    <Dialog
      title={`Pick ${START_REAGENTS} starting reagents`}
      icon={icon('gather')}
      tone="garden"
      footer={(
        <ConfirmButton disabled={busy || left > 0} onClick={confirm}>
          {left > 0 ? `Pick ${left} more` : `Start with ${picked.map(reagent => REAGENT_INFO[reagent].label).join(' and ')}`}
        </ConfirmButton>
      )}
    >
      {player.id === viewerPlayerId && <SecretQuestCard player={player} />}
      <div className="ww-start-reagents" role="group" aria-label="Reagents">
        {REAGENTS.map(reagent => (
          <button
            key={reagent}
            type="button"
            data-guide={`reagent-${reagent}`}
            className={`ww-choice ${picked.includes(reagent) ? 'selected' : ''}`}
            aria-pressed={picked.includes(reagent)}
            onClick={() => toggle(reagent)}
          >
            <img src={REAGENT_INFO[reagent].icon} alt="" />
            <strong>{REAGENT_INFO[reagent].label}</strong>
          </button>
        ))}
      </div>
      <div className="ww-start-plans">
        <section>
          <h3>Spells on offer</h3>
          <div className="ww-start-spells">
            {gameState.spellsOnOffer.map(card => (
              <div key={card.id}>
                <GameCard kind="spell" card={card} size="large" />
                <ShortCastCost spell={card} />
              </div>
            ))}
          </div>
        </section>
        <section>
          <h3>Your gather cards</h3>
          <div className="ww-start-hand">
            {player.resourceCards.map(card => (
              <div key={card.id} className="ww-gather-card">
                <span className="ww-gather-label">You gather</span>
                <Reagents bundle={card.gather} />
                <span className="ww-gather-label up">Value goes up</span>
                <Reagents bundle={card.increase} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </Dialog>
  );
};

export default StartDialog;
