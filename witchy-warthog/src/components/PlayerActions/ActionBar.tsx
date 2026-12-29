import React from 'react';
import Tooltip from '../ui/Tooltip';
import { icon } from '../ui/art';
import { ACTIONS, ActionType } from './actions';

const DELVE_ICON = icon('delve');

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
          <img className="ww-action-icon" src={icon} alt="" />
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
          <img className="ww-action-icon" src={DELVE_ICON} alt="" />
          <strong>Delve</strong>
          <span className="ww-action-cost">Free</span>
        </button>
      </Tooltip>
    )}
  </div>
);

export default ActionBar;
