import React, { useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import ErrorModal from '../ErrorModal/ErrorModal';
import Dialog from '../ui/Dialog';
import { icon } from '../ui/art';
import GameCard from '../ui/GameCard';
import { ConfirmButton } from './controls';

// The last step of a familiar's New Research power. The player has to keep a spell to go on.
const ResearchChoice: React.FC<{ onDone: (message: string) => void; onLook: (cardId: string) => void }> = ({ onDone, onLook }) => {
  const { gameState, takeTurn } = useGameState();
  const [spellId, setSpellId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const spell = gameState.spellsOnOffer.find(card => card.id === spellId);

  const keep = async () => {
    const result = await takeTurn(gameState.players[gameState.currentPlayerIndex].id, 'keepResearchedSpell', { spellId });
    if (result.ok) onDone(result.message);
    else setError(result.message);
  };

  return (
    <Dialog
      title="New research"
      icon={icon('research')}
      tone="library"
      hint={`${gameState.pendingResearch?.familiarName} found new spells. Keep one for free.`}
      footer={<ConfirmButton disabled={!spell} onClick={keep}>{spell ? `Keep ${spell.name}` : 'Choose a spell to keep'}</ConfirmButton>}
    >
      <div className="ww-offer">
        {/* The spell is free, so the card shows what it takes to cast it. */}
        {gameState.spellsOnOffer.map(card => (
          <GameCard key={card.id} kind="spell" card={card} size="large" owned selected={card.id === spellId} onClick={() => { setSpellId(card.id); onLook(card.id); }} />
        ))}
      </div>
      {error && <ErrorModal message={error} onClose={() => setError(null)} />}
    </Dialog>
  );
};

export default ResearchChoice;
