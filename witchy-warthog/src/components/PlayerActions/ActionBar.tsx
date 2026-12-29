import React from 'react';
import Tooltip from '../ui/Tooltip';
import { ACTIONS, ActionType } from './actions';

interface ActionBarProps {
  onChoose: (action: ActionType) => void;
  // Set for a player who has cast Divination.
  onEnterDungeon?: () => void;
}

const ActionBar: React.FC<ActionBarProps> = ({ onChoose, onEnterDungeon }) => (
  <div className={`ww-actions ${onEnterDungeon ? 'seven' : ''}`} role="group" aria-label="Choose one action">
    {ACTIONS.map(({ type, icon, label, cost, help }) => (
      <Tooltip
        key={type}
        content={<div className="ww-details"><strong className="ww-details-name">{label}</strong><p>{help}</p></div>}
      >
        <button type="button" className="ww-action" onClick={() => onChoose(type)}>
          <span className="ww-action-icon" aria-hidden="true">{icon}</span>
          <strong>{label}</strong>
          <span className="ww-action-cost">{cost}</span>
        </button>
      </Tooltip>
    ))}
    {onEnterDungeon && (
      <Tooltip
        content={<div className="ww-details"><strong className="ww-details-name">Delve</strong><p>Enter the dungeon without a familiar, thanks to Divination.</p></div>}
      >
        <button type="button" className="ww-action" onClick={onEnterDungeon}>
          <span className="ww-action-icon" aria-hidden="true">🗝️</span>
          <strong>Delve</strong>
          <span className="ww-action-cost">Free</span>
        </button>
      </Tooltip>
    )}
  </div>
);

export default ActionBar;
