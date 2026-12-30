import React from 'react';
import { useGameState, type Player } from '../../contexts/GameStateContext';
import { deckProgress, type DeckName } from '../../progress';
import GameCard, { AnyCard } from '../ui/GameCard';
import Tooltip from '../ui/Tooltip';
import { useMyFlair } from '../Flair/FlairContext';
import { CARD_BACKS } from '../ui/art';
import type { ActionType } from '../PlayerActions/actions';

interface MarketProps {
  // The card that the active player has picked, but not taken yet.
  watched?: { cardId: string; by: Player };
  // The card that an expert would go for.
  advisedId?: string;
  canAct: boolean;
  onPick: (action: ActionType, cardId: string) => void;
}

const Market: React.FC<MarketProps> = ({ canAct, onPick, watched, advisedId }) => {
  const { gameState: state } = useGameState();
  const { cardBack } = useMyFlair();
  const stations: { title: string; name: DeckName; back: string; action: ActionType; items: AnyCard[] }[] = [
    { title: 'Towers', name: 'towers', back: CARD_BACKS.tower, action: 'createTower', items: state.towersOnOffer.map(card => ({ kind: 'tower', card })) },
    { title: 'Wizards', name: 'wizards', back: CARD_BACKS.wizard, action: 'recruitWizard', items: state.wizardsOnOffer.map(card => ({ kind: 'wizard', card })) },
    { title: 'Familiars', name: 'familiars', back: CARD_BACKS.familiar, action: 'summonFamiliar', items: state.familiarsOnOffer.map(card => ({ kind: 'familiar', card })) },
    { title: 'Spells', name: 'spells', back: CARD_BACKS.spell, action: 'researchSpell', items: state.spellsOnOffer.map(card => ({ kind: 'spell', card })) },
  ];

  return (
    <div className="ww-market">
      {stations.map(({ title, name, back, action, items }) => {
        const { left, total, isLow } = deckProgress(state, name);
        return (
        <section key={title} className={`ww-panel ww-station ${isLow ? 'low' : ''}`} style={{ '--cards': Math.max(1, items.length) } as React.CSSProperties} aria-label={`${title} on offer`}>
          <h2 data-progress={`deck-${name}`}>
            {title}
            <Tooltip
              content={(
                <div className="ww-details">
                  <strong className="ww-details-name">{left} of {total} left to take</strong>
                  <p>That counts the {items.length} on the table and the {left - items.length} in the deck. When the last one is taken, everyone finishes the round and the game ends.</p>
                </div>
              )}
            >
              <span className={`ww-deck-count ${isLow ? 'low' : ''}`} tabIndex={0}>{left} left</span>
            </Tooltip>
          </h2>
          <div className={`ww-deck-bar ${isLow ? 'low' : ''}`} aria-hidden="true"><i style={{ transform: `scaleX(${left / Math.max(1, total)})` }} /></div>
          <div className="ww-station-cards">
            {left > items.length && <img className="ww-deck-pile" src={back} style={{ filter: cardBack.filter }} alt="" />}
            {items.map(item => (
              <GameCard
                key={item.card.id}
                {...item}
                watchedBy={watched?.cardId === item.card.id ? watched.by : undefined}
                advised={item.card.id === advisedId}
                onClick={canAct ? () => onPick(action, item.card.id) : undefined}
              />
            ))}
            {items.length === 0 && <p className="ww-empty">All taken</p>}
          </div>
        </section>
        );
      })}
    </div>
  );
};

export default Market;
