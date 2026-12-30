import React, { useState } from 'react';
import { rulesOnOffer, withRuleToggled, type HouseRuleId } from '../../houseRules';
import Dialog from '../ui/Dialog';
import RuleText from './RuleText';
import './HouseRules.css';

interface HouseRulesSettingProps {
  value: HouseRuleId[];
  // Left out for guests in a lobby, who only see what the host chose.
  onChange?: (rules: HouseRuleId[]) => void;
}

// One line among the settings of the lobby. The list opens in a window, so that it takes no room in the page.
const HouseRulesSetting: React.FC<HouseRulesSettingProps> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const offered = rulesOnOffer(value);
  const chosen = offered.filter(({ id }) => value.includes(id));
  if (!onChange && chosen.length === 0) return null;

  return (
    <>
      <button type="button" className="house-rules-open" aria-haspopup="dialog" onClick={() => setIsOpen(true)}>
        <span>House rules</span>
        <strong>{chosen.map(({ name }) => name).join(', ') || 'None'}</strong>
      </button>
      {isOpen && (
        <Dialog title="House rules" tone="library" behind="village" onClose={() => setIsOpen(false)}>
          <ul className="house-rules-list on-board">
            {(onChange ? offered : chosen).map(rule => (
              <li key={rule.id}>
                {onChange ? (
                  <button type="button" className="house-rule" aria-pressed={value.includes(rule.id)} onClick={() => onChange(withRuleToggled(value, rule.id))}>
                    <RuleText rule={rule} />
                  </button>
                ) : <div className="house-rule"><RuleText rule={rule} /></div>}
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  );
};

export default HouseRulesSetting;
