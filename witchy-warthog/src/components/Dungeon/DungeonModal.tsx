import React, { useState } from 'react';
import { DungeonCard, useGameState } from '../../contexts/GameStateContext';
import { bountyOf, dungeonGold, hitsToDefeat } from '../../rules';
import { useOpeningSound } from '../../sound/sound';
import { ConfirmButton } from '../PlayerActions/controls';
import '../Progress/Magic.css';
import { art } from '../ui/art';
import Dialog from '../ui/Dialog';
import { iconPicture } from '../ui/Icon';
import DungeonStage, { Eyes, Hearts } from './DungeonStage';
import { useRun } from './useRun';

const outcome = ({ type, value, hits = 0, monsterKind }: DungeonCard, keepsUndead: boolean) => {
  if (type === 'treasure') return `+${value ?? 0} gold`;
  if (type === 'item') return 'Item';
  if (hits > 0) return `${hits} hit${hits === 1 ? '' : 's'}`;
  return monsterKind === 'Undead' && keepsUndead ? 'Yours: 3 VP' : 'Blocked: +1 gold';
};

const DungeonModal: React.FC<{ onDone: (message: string) => void }> = ({ onDone }) => {
  const { gameState, drawDungeonCard, endDungeonExpedition } = useGameState();
  const player = gameState.players[gameState.currentPlayerIndex];
  // Without a card to show for it, such as in a game that was saved before those were kept.
  const [isLost, setIsLost] = useState(false);
  const [busy, setBusy] = useState(false);

  useOpeningSound('dungeon');

  const run = useRun(player);
  const { cards, seen, hits, isShown, end } = run;
  const gold = dungeonGold(seen);
  const items = seen.filter(card => card.type === 'item').map(card => card.description);
  const loot = [...(gold > 0 || items.length === 0 ? [`${gold} gold`] : []), ...items].join(', ');
  const hasLoot = gold > 0 || items.length > 0;
  const isEmpty = gameState.dungeonDeck.length === 0;
  const maxHits = hitsToDefeat(player);
  const keepsUndead = player.spells.some(spell => spell.isCast && spell.effect === 'controlUndead');

  // No going on until the card has been turned over.
  const isWaiting = busy || !isShown || Boolean(player.beatenBy);

  const draw = async () => {
    setBusy(true);
    const card = await drawDungeonCard(player.id);
    setBusy(false);
    if (!card) setIsLost(true);
  };

  const leave = async () => {
    setBusy(true);
    await endDungeonExpedition(player.id);
    onDone(hasLoot ? `Left the dungeon with ${loot}.` : 'Left the dungeon with nothing.');
  };

  if (end === 'over' || (isLost && !player.beatenBy)) {
    const bounty = bountyOf(cards);
    const left = bounty > 0 ? `only the ${bounty} gold from blocked monsters` : 'nothing';
    const finish = () => onDone(`Defeated in the dungeon. Your expedition left with ${left}.`);
    return (
      <Dialog title="Defeated!" size="small" tone="dungeon" onClose={finish} footer={<ConfirmButton onClick={finish}>Leave the dungeon</ConfirmButton>}>
        <Eyes awake={4} />
        <div className="ww-notice ww-defeat">
          <img src={art('https://i.imgur.com/1sk4dDI.png')} alt="" />
          <p>That was one hit too many, so you leave with {left}.</p>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="Into the dungeon"
      isHushed={isWaiting}
      icon={iconPicture('key')}
      hint={`At ${maxHits} hit${maxHits === 1 ? '' : 's'} you leave with nothing.`}
      tone="dungeon"
      footer={(
        <>
          <button type="button" data-guide="dungeon-leave" className="ww-secondary" onClick={leave} disabled={isWaiting}>
            {hasLoot ? `Leave with ${loot}` : 'Leave with nothing'}
          </button>
          <ConfirmButton onClick={draw} disabled={isWaiting || isEmpty}>
            {isEmpty ? 'No cards left' : cards.length === 0 ? 'Draw a card' : 'Go deeper'}
          </ConfirmButton>
        </>
      )}
    >
      <DungeonStage run={run} outcome={card => outcome(card, keepsUndead)}>
        <div className="ww-dungeon-status" aria-live="polite">
          <span><strong>{gold}</strong> gold found</span>
          {items.length > 0 && <span><strong>{items.length}</strong> item{items.length === 1 ? '' : 's'}</span>}
          <span key={hits} className={hits > 0 ? 'hit' : ''}><Hearts hits={hits} maxHits={maxHits} /></span>
        </div>
      </DungeonStage>
    </Dialog>
  );
};

export default DungeonModal;
