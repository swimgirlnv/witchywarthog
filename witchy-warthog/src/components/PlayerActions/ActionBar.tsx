import React from 'react';
import Tooltip from '../ui/Tooltip';
import { ACTIONS, ActionType } from './actions';

const ActionBar: React.FC<{ onChoose: (action: ActionType) => void }> = ({ onChoose }) => (
  <div className="ww-actions" role="group" aria-label="Choose one action">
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
  </div>
);

export default ActionBar;
