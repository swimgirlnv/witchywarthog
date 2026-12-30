import React from 'react';
import { isQuick, rulesOnOffer, withLength, type HouseRuleId } from '../../houseRules';
import RuleText from './RuleText';
import './HouseRules.css';

interface HouseRulePickerProps {
  value: HouseRuleId[];
  // Left out for guests in a lobby, who only see what the host chose.
  onChange?: (rules: HouseRuleId[]) => void;
}

// Folded away at first, because a normal game follows the rulebook.
const HouseRulePicker: React.FC<HouseRulePickerProps> = ({ value, onChange }) => {
  const offered = rulesOnOffer(value);
  const chosen = offered.filter(({ id }) => value.includes(id));
  if (!onChange) {
    return chosen.length > 0 && (
      <section className="hall-panel house-rules" aria-labelledby="house-rules-heading">
        <h2 id="house-rules-heading">House rules</h2>
        <ul className="house-rules-list">
          {chosen.map(rule => <li key={rule.id} className="house-rule"><RuleText rule={rule} /></li>)}
        </ul>
      </section>
    );
  }

  // Kept in the order of the list, so that the same choice is always saved the same way.
  const toggle = (id: HouseRuleId) => onChange(withLength(
    offered.map(rule => rule.id).filter(other => (other === id ? !value.includes(id) : value.includes(other))),
    isQuick(value),
  ));
  return (
    <details className="hall-panel house-rules">
      <summary>
        <h2>House rules</h2>
        <span className="house-rules-chosen">{chosen.map(({ name }) => name).join(', ') || 'None'}</span>
      </summary>
      <ul className="house-rules-list">
        {offered.map(rule => (
          <li key={rule.id}>
            <button type="button" className="house-rule" aria-pressed={value.includes(rule.id)} onClick={() => toggle(rule.id)}>
              <RuleText rule={rule} />
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
};

export default HouseRulePicker;
