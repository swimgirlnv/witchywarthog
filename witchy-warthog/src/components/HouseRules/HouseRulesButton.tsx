import React, { useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { hatRule, houseRule, type HouseRuleId } from '../../houseRules';
import Dialog from '../ui/Dialog';
import Icon from '../ui/Icon';
import RuleText from './RuleText';
import './HouseRules.css';

// The rules of a game that has begun, with the one that the Wild Hat has picked this round.
export const HouseRuleList: React.FC<{ rules: HouseRuleId[]; round: number }> = ({ rules, round }) => (
  <ul className="house-rules-list on-board">
    {(rules.includes('wildHat') ? [...rules, hatRule(round)] : rules).map(id => (
      <li key={id} className="house-rule"><RuleText rule={houseRule(id)} /></li>
    ))}
  </ul>
);

// On the board, for games that don't follow the rulebook to the letter.
const HouseRulesButton: React.FC = () => {
  const { gameState: { houseRules, turnNumber } } = useGameState();
  const [isOpen, setIsOpen] = useState(false);
  if (!houseRules?.length) return null;
  return (
    <div className="ww-sound">
      <button type="button" onClick={() => setIsOpen(true)} aria-label="House rules" title="House rules"><Icon name="moon" /></button>
      {isOpen && (
        <Dialog title="House rules" size="medium" tone="study" onClose={() => setIsOpen(false)}>
          <HouseRuleList rules={houseRules} round={turnNumber} />
        </Dialog>
      )}
    </div>
  );
};

export default HouseRulesButton;
