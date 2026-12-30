import React from 'react';
import type { PlanCheck } from '../../plan';
import './Follow.css';

interface PlanBarProps {
  check: PlanCheck;
  // Set once it is the player's turn.
  onPlay?: () => void;
  onChange: () => void;
  onDrop: () => void;
}

// The move a player lined up. The buttons keep their places when the turn comes, so that nobody plays it by accident.
const PlanBar: React.FC<PlanBarProps> = ({ check: { text, problem, change }, onPlay, onChange, onDrop }) => (
  <div className={`ww-plan ${problem ? 'broken' : ''}`}>
    <p role="status">
      <strong>{problem ? 'Your plan won\'t work anymore' : 'Your plan'}:</strong> {text}.
      {problem && <span> {problem}</span>}
      {!problem && change && <span> {change}</span>}
      {!problem && !onPlay && <span> You can play it with one press when your turn comes.</span>}
    </p>
    {onPlay && !problem && <button type="button" className="ww-confirm" onClick={onPlay}>Do it</button>}
    <button type="button" className="ww-secondary" onClick={onChange}>{problem ? 'Plan again' : 'Change'}</button>
    <button type="button" className="ww-secondary" onClick={onDrop}>Drop it</button>
  </div>
);

export default PlanBar;
