import React, { useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { ConfirmButton } from '../PlayerActions/controls';
import { art } from '../ui/art';
import Dialog from '../ui/Dialog';

const DungeonModal: React.FC<{ onDone: (message: string) => void }> = ({ onDone }) => {
  const { gameState, drawDungeonCard, endDungeonExpedition } = useGameState();
  const player = gameState.players[gameState.currentPlayerIndex];
  const [defeated, setDefeated] = useState(false);
  const [busy, setBusy] = useState(false);

  const cards = player.dungeonDrawnThisExpedition;
  const gold = cards.reduce((total, card) => total + (card.type === 'treasure' ? card.value ?? 0 : 0), 0);
  const isEmpty = gameState.dungeonDeck.length === 0;

  const draw = async () => {
    setBusy(true);
    const card = await drawDungeonCard(player.id);
    setBusy(false);
    if (!card) setDefeated(true);
  };

  const leave = async () => {
    setBusy(true);
    await endDungeonExpedition(player.id);
    onDone(gold > 0 ? `Your familiar left the dungeon with ${gold} gold.` : 'Your familiar left the dungeon with no gold.');
  };

  if (defeated) {
    const finish = () => onDone('A second monster defeated your familiar. It left the dungeon with nothing.');
    return (
      <Dialog title="Defeated!" size="small" tone="dungeon" onClose={finish} footer={<ConfirmButton onClick={finish}>Leave the dungeon</ConfirmButton>}>
        <div className="ww-notice">
          <img src={art('https://i.imgur.com/1sk4dDI.png')} alt="" />
          <p>A second monster hit your familiar, so it leaves with nothing. The cards go back into the dungeon.</p>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="🗝️ Into the dungeon"
      hint="Draw a card, then decide: go deeper, or leave with your treasure. A second hit means you leave with nothing."
      tone="dungeon"
      footer={(
        <>
          <button type="button" className="ww-secondary" onClick={leave} disabled={busy}>
            {gold > 0 ? `Leave with ${gold} gold` : 'Leave with nothing'}
          </button>
          <ConfirmButton onClick={draw} disabled={busy || isEmpty}>
            {isEmpty ? 'No cards left' : cards.length === 0 ? 'Draw a card' : 'Go deeper'}
          </ConfirmButton>
        </>
      )}
    >
      <div className="ww-dungeon-status" aria-live="polite">
        <span><strong>{gold}</strong> gold found</span>
        <span className={player.dungeonHits > 0 ? 'hit' : ''}><strong>{player.dungeonHits} of 2</strong> hits taken</span>
      </div>
      <div className="ww-dungeon-cards">
        {cards.map(card => (
          <div key={card.id} className={`ww-dungeon-card ${card.type}`}>
            <img src={art(card.image)} alt="" />
            <strong>{card.type === 'treasure' ? `+${card.value ?? 0} gold` : '1 hit'}</strong>
            <span>{card.description}</span>
          </div>
        ))}
        {cards.length === 0 && <p className="ww-empty">No cards drawn yet.</p>}
      </div>
    </Dialog>
  );
};

export default DungeonModal;
