import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { researchCost } from '../../rules';
import Tooltip from '../ui/Tooltip';
import { icon } from '../ui/art';
import { ACTIONS, ActionType } from './actions';

const DELVE_ICON = icon('delve');

interface ActionBarProps {
  onChoose: (action: ActionType) => void;
  // Set for a player who may enter the dungeon without a familiar.
  onEnterDungeon?: () => void;
  // The player is waiting, so the actions only line up a move.
  isPlan?: boolean;
}

const ActionBar: React.FC<ActionBarProps> = ({ onChoose, onEnterDungeon, isPlan = false }) => {
  const { gameState } = useGameState();
  const isResearchFree = researchCost(gameState) === 0;
  const { obscured } = gameState.players[gameState.currentPlayerIndex];
  return (
    <div className={`ww-actions ${onEnterDungeon ? 'seven' : ''} ${isPlan ? 'planning' : ''}`} role="group" aria-label={isPlan ? 'Plan your next move' : 'Choose one action'}>
      {isPlan && <p className="ww-actions-title">Plan your next move</p>}
      {ACTIONS.map(({ type, icon, label, cost, help }) => (
        <Tooltip
          key={type}
          content={<div className="ww-details"><strong className="ww-details-name">{label}</strong><p>{help}</p></div>}
        >
          <button type="button" className="ww-action" data-guide={`action-${type}`} onClick={() => onChoose(type)}>
            <img className="ww-action-icon" src={icon} alt="" />
            <strong>{label}</strong>
            <span className="ww-action-cost">{type === 'researchSpell' && isResearchFree ? 'Free' : cost}</span>
          </button>
        </Tooltip>
      ))}
      {onEnterDungeon && (
        <Tooltip
          content={<div className="ww-details"><strong className="ww-details-name">Delve</strong><p>{obscured ? 'A rival cast Obscure on you, so this trip will fail. The one after it will work again.' : 'Enter the dungeon without a familiar.'}</p></div>}
        >
          <button type="button" className="ww-action" data-guide="action-enterDungeon" onClick={onEnterDungeon}>
            <img className="ww-action-icon" src={DELVE_ICON} alt="" />
            <strong>Delve</strong>
            <span className="ww-action-cost">{obscured ? 'Will fail' : 'Free'}</span>
          </button>
        </Tooltip>
      )}
    </div>
  );
};

export default ActionBar;
