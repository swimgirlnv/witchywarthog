import React from 'react';
import Icon, { type IconName } from '../ui/Icon';

const OPTIONS: { value: boolean; icon: IconName; label: string; hint: string }[] = [
  { value: false, icon: 'swords', label: 'All spells', hint: 'Some steal from rivals or destroy their cards' },
  { value: true, icon: 'heart', label: 'Friendly', hint: 'No spells that harm rivals' },
];

interface FriendlyPickerProps {
  value: boolean;
  onChange: (friendly: boolean) => void;
  // Only the host of an online game chooses. The others see what it is.
  disabled?: boolean;
}

const FriendlyPicker: React.FC<FriendlyPickerProps> = ({ value, onChange, disabled }) => (
  <fieldset className="visibility-picker" disabled={disabled}>
    <legend className="join-code-label">Spells in the game</legend>
    {OPTIONS.map(option => (
      <label key={option.label} className={`visibility-option ${value === option.value ? 'selected' : ''}`}>
        <input type="radio" name="friendly" checked={value === option.value} onChange={() => onChange(option.value)} />
        <span className="visibility-label"><Icon name={option.icon} /> {option.label}</span>
        <span className="visibility-hint">{option.hint}</span>
      </label>
    ))}
  </fieldset>
);

export default FriendlyPicker;
