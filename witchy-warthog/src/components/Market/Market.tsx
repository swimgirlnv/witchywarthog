import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import GameCard, { AnyCard } from '../ui/GameCard';
import Tooltip from '../ui/Tooltip';
import type { ActionType } from '../PlayerActions/actions';

interface MarketProps {
  canAct: boolean;
  onPick: (action: ActionType, cardId: string) => void;
}

const LOW_DECK = 3;

const Market: React.FC<MarketProps> = ({ canAct, onPick }) => {
  const { gameState: state } = useGameState();
  const stations: { title: string; action: ActionType; deck: number; items: AnyCard[] }[] = [
    { title: 'Towers', action: 'createTower', deck: state.towerDeck.length, items: state.towersOnOffer.map(card => ({ kind: 'tower', card })) },
    { title: 'Wizards', action: 'recruitWizard', deck: state.wizardDeck.length, items: state.wizardsOnOffer.map(card => ({ kind: 'wizard', card })) },
    { title: 'Familiars', action: 'summonFamiliar', deck: state.familiarDeck.length, items: state.familiarsOnOffer.map(card => ({ kind: 'familiar', card })) },
    { title: 'Spells', action: 'researchSpell', deck: state.spellDeck.length, items: state.spellsOnOffer.map(card => ({ kind: 'spell', card })) },
  ];

  return (
    <div className="ww-market">
      {stations.map(({ title, action, deck, items }) => (
        <section key={title} className="ww-panel ww-station" style={{ '--cards': Math.max(1, items.length) } as React.CSSProperties} aria-label={`${title} on offer`}>
          <h2>
            {title}
            <Tooltip
              content={(
                <div className="ww-details">
                  <strong className="ww-details-name">{deck} left in the deck</strong>
                  <p>When a deck runs out and its face-up cards are taken too, everyone finishes the round and the game ends.</p>
                </div>
              )}
            >
              <span className={`ww-deck-count ${deck <= LOW_DECK ? 'low' : ''}`} tabIndex={0}>{deck} in deck</span>
            </Tooltip>
          </h2>
          <div className="ww-station-cards">
            {items.map(item => (
              <GameCard
                key={item.card.id}
                {...item}
                onClick={canAct ? () => onPick(action, item.card.id) : undefined}
              />
            ))}
            {items.length === 0 && <p className="ww-empty">All taken</p>}
          </div>
        </section>
      ))}
    </div>
  );
};

export default Market;
