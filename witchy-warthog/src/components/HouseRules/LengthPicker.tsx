import React from 'react';
import { isQuick, withLength, type HouseRuleId } from '../../houseRules';
import { TEAM_ROUNDS } from '../../team';
import Icon, { type IconName } from '../ui/Icon';

const OPTIONS: { quick: boolean; icon: IconName; label: string; hint: string }[] = [
  { quick: false, icon: 'moon', label: 'Full game', hint: 'Until a deck runs out' },
  { quick: true, icon: 'bolt', label: 'Quick game', hint: 'About 10 minutes, with a head start for everyone' },
];

interface LengthPickerProps {
  // The length is saved with the house rules.
  rules: HouseRuleId[];
  onChange: (rules: HouseRuleId[]) => void;
  // Only the host of an online game chooses. The others see what it is.
  disabled?: boolean;
  // Games against Queen Glitterhoof always have a last round.
  isTeam?: boolean;
}

const LengthPicker: React.FC<LengthPickerProps> = ({ rules, onChange, disabled, isTeam }) => (
  <fieldset className="visibility-picker" disabled={disabled}>
    <legend className="join-code-label">Length of the game</legend>
    {OPTIONS.map(({ quick, icon, label, hint }) => (
      <label key={label} className={`visibility-option ${isQuick(rules) === quick ? 'selected' : ''}`}>
        <input type="radio" name="length" checked={isQuick(rules) === quick} onChange={() => onChange(withLength(rules, quick))} />
        <span className="visibility-label"><Icon name={icon} /> {label}</span>
        <span className="visibility-hint">{isTeam && !quick ? `${TEAM_ROUNDS} rounds, or until a deck runs out` : hint}</span>
      </label>
    ))}
  </fieldset>
);

export default LengthPicker;
