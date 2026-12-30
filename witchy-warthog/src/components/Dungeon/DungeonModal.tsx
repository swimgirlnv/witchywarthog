import React, { useState } from 'react';
import { DungeonCard, useGameState } from '../../contexts/GameStateContext';
import { hitsToDefeat } from '../../rules';
import { playSound, useOpeningSound } from '../../sound/sound';
import { ConfirmButton } from '../PlayerActions/controls';
import '../Progress/Magic.css';
import { art } from '../ui/art';
import Dialog from '../ui/Dialog';

const outcome = ({ type, value, hits = 0, monsterKind }: DungeonCard, keepsUndead: boolean) => {
  if (type === 'treasure') return `+${value ?? 0} gold`;
  if (type === 'item') return 'Item';
  if (hits > 0) return `${hits} hit${hits === 1 ? '' : 's'}`;
  return monsterKind === 'Undead' && keepsUndead ? 'Yours: 3 VP' : 'Blocked: +1 gold';
};

const DungeonModal: React.FC<{ onDone: (message: string) => void }> = ({ onDone }) => {
  const { gameState, drawDungeonCard, endDungeonExpedition } = useGameState();
  const player = gameState.players[gameState.currentPlayerIndex];
  const [defeated, setDefeated] = useState(false);
  const [busy, setBusy] = useState(false);

  useOpeningSound('dungeon');

  const cards = player.dungeonDrawnThisExpedition;
  const gold = cards.reduce((total, card) => total + (card.type === 'treasure' ? card.value ?? 0 : 0), 0);
  const items = cards.filter(card => card.type === 'item').map(card => card.description);
  const loot = [...(gold > 0 || items.length === 0 ? [`${gold} gold`] : []), ...items].join(', ');
  const hasLoot = gold > 0 || items.length > 0;
  const isEmpty = gameState.dungeonDeck.length === 0;
  const maxHits = hitsToDefeat(player);
  const keepsUndead = player.spells.some(spell => spell.isCast && spell.effect === 'controlUndead');

  const draw = async () => {
    setBusy(true);
    const card = await drawDungeonCard(player.id);
    setBusy(false);
    playSound(!card ? 'defeat' : (card.hits ?? 0) > 0 ? 'hit' : 'treasure');
    if (!card) setDefeated(true);
  };

  const leave = async () => {
    setBusy(true);
    await endDungeonExpedition(player.id);
    onDone(hasLoot ? `Left the dungeon with ${loot}.` : 'Left the dungeon with nothing.');
  };

  if (defeated) {
    const finish = () => onDone('Defeated in the dungeon. Your expedition left with nothing.');
    return (
      <Dialog title="Defeated!" size="small" tone="dungeon" onClose={finish} footer={<ConfirmButton onClick={finish}>Leave the dungeon</ConfirmButton>}>
        <div className="ww-notice ww-defeat">
          <img src={art('https://i.imgur.com/1sk4dDI.png')} alt="" />
          <p>That was one hit too many, so you leave with nothing. The cards go back into the dungeon.</p>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="🗝️ Into the dungeon"
      hint={`Draw a card, then decide: go deeper, or leave with your treasure. At ${maxHits} hits you leave with nothing.`}
      tone="dungeon"
      footer={(
        <>
          <button type="button" className="ww-secondary" onClick={leave} disabled={busy}>
            {hasLoot ? `Leave with ${loot}` : 'Leave with nothing'}
          </button>
          <ConfirmButton onClick={draw} disabled={busy || isEmpty}>
            {isEmpty ? 'No cards left' : cards.length === 0 ? 'Draw a card' : 'Go deeper'}
          </ConfirmButton>
        </>
      )}
    >
      <div className="ww-dungeon-status" aria-live="polite">
        <span><strong>{gold}</strong> gold found</span>
        {items.length > 0 && <span><strong>{items.length}</strong> item{items.length === 1 ? '' : 's'}</span>}
        <span key={player.dungeonHits} className={player.dungeonHits > 0 ? 'hit' : ''}><strong>{player.dungeonHits} of {maxHits}</strong> hits taken</span>
      </div>
      <div className="ww-dungeon-cards">
        {cards.map(card => (
          <div key={card.id} className={`ww-dungeon-card ${(card.hits ?? 0) > 0 ? 'monster' : ''}`}>
            <img src={art(card.image)} alt="" />
            <strong>{outcome(card, keepsUndead)}</strong>
            <span>{card.description}</span>
            {card.monsterKind && <span>{card.monsterKind}</span>}
          </div>
        ))}
        {cards.length === 0 && <p className="ww-empty">No cards drawn yet.</p>}
      </div>
    </Dialog>
  );
};

export default DungeonModal;
