import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import type { DuelResult } from '../../duel';
import { ConfirmButton } from '../PlayerActions/controls';
import Dialog from '../ui/Dialog';
import { iconPicture } from '../ui/Icon';
import GameCard from '../ui/GameCard';
import DuelPlayers from './DuelPlayers';

const whatNow = ({ starterId, winnerId, duel }: DuelResult, viewerId: string | null) => {
  if (viewerId === winnerId) return 'The wizard is yours.';
  if (viewerId === starterId) return 'You pay nothing, and it is still your turn.';
  if (viewerId && duel.shortOfManaIds.includes(viewerId)) return 'You didn\'t have enough mana to bid higher. You pay nothing.';
  return 'You pay nothing.';
};

// The end of a duel for everyone in an online game. When nobody could answer the opening bid, this is all they see of it.
const DuelResultDialog: React.FC<{ result: DuelResult; onClose: () => void }> = ({ result, onClose }) => {
  const { gameState: { players }, viewerPlayerId, watcherUid } = useGameState();
  return (
    <Dialog
      title="Wizard's Duel"
      icon={iconPicture('swords')}
      hint={result.message}
      size="medium"
      tone="forest"
      kingdom={players.find(({ id }) => id === result.starterId)?.name}
      onClose={onClose}
      footer={<ConfirmButton onClick={onClose}>Continue</ConfirmButton>}
    >
      <div className="ww-duel">
        <div className="ww-prize"><GameCard kind="wizard" card={result.wizard} size="large" owned /></div>
        <div className="ww-duel-outcome">
          <DuelPlayers duel={result.duel} isOver />
          {!watcherUid && <p>{whatNow(result, viewerPlayerId)}</p>}
        </div>
      </div>
    </Dialog>
  );
};

export default DuelResultDialog;
