import React, { useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { HOUSE_RULES, hasRule } from '../../houseRules';
import Dialog from '../ui/Dialog';
import Icon from '../ui/Icon';
import RuleText from './RuleText';
import './HouseRules.css';

// On the board, for games that don't follow the rulebook to the letter.
const HouseRulesButton: React.FC = () => {
  const { gameState } = useGameState();
  const [isOpen, setIsOpen] = useState(false);
  const rules = HOUSE_RULES.filter(({ id }) => hasRule(gameState, id));
  if (rules.length === 0) return null;
  return (
    <div className="ww-sound">
      <button type="button" onClick={() => setIsOpen(true)} aria-label="House rules" title="House rules"><Icon name="moon" /></button>
      {isOpen && (
        <Dialog title="House rules" size="medium" tone="study" onClose={() => setIsOpen(false)}>
          <ul className="house-rules-list on-board">
            {rules.map(rule => <li key={rule.id} className="house-rule"><RuleText rule={rule} /></li>)}
          </ul>
        </Dialog>
      )}
    </div>
  );
};

export default HouseRulesButton;
