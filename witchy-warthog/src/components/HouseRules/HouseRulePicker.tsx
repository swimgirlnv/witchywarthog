import React from 'react';
import { rulesOnOffer, withRuleToggled, type HouseRuleId } from '../../houseRules';
import RuleText from './RuleText';
import './HouseRules.css';

interface HouseRulePickerProps {
  value: HouseRuleId[];
  onChange: (rules: HouseRuleId[]) => void;
}

// Folded away at first, because a normal game follows the rulebook.
const HouseRulePicker: React.FC<HouseRulePickerProps> = ({ value, onChange }) => {
  const offered = rulesOnOffer(value);
  const chosen = offered.filter(({ id }) => value.includes(id));
  return (
    <details className="hall-panel house-rules">
      <summary>
        <h2>House rules</h2>
        <span className="house-rules-chosen">{chosen.map(({ name }) => name).join(', ') || 'None'}</span>
      </summary>
      <ul className="house-rules-list">
        {offered.map(rule => (
          <li key={rule.id}>
            <button type="button" className="house-rule" aria-pressed={value.includes(rule.id)} onClick={() => onChange(withRuleToggled(value, rule.id))}>
              <RuleText rule={rule} />
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
};

export default HouseRulePicker;
