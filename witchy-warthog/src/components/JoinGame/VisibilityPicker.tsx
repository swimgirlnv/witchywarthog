import React from 'react';
import Icon, { type IconName } from '../ui/Icon';
import type { RoomVisibility } from '../../services/gameRooms';

const OPTIONS: { value: RoomVisibility; icon: IconName; label: string; hint: string }[] = [
  { value: 'private', icon: 'lock', label: 'Private', hint: 'Only people with the code can join' },
  { value: 'public', icon: 'globe', label: 'Public', hint: 'Listed for anyone to join' },
];

interface VisibilityPickerProps {
  value: RoomVisibility;
  onChange: (visibility: RoomVisibility) => void;
  disabled?: boolean;
}

const VisibilityPicker: React.FC<VisibilityPickerProps> = ({ value, onChange, disabled }) => (
  <fieldset className="visibility-picker" disabled={disabled}>
    <legend className="join-code-label">Who can join</legend>
    {OPTIONS.map(option => (
      <label key={option.value} className={`visibility-option ${value === option.value ? 'selected' : ''}`}>
        <input
          type="radio"
          name="visibility"
          value={option.value}
          checked={value === option.value}
          onChange={() => onChange(option.value)}
        />
        <span className="visibility-label"><Icon name={option.icon} /> {option.label}</span>
        <span className="visibility-hint">{option.hint}</span>
      </label>
    ))}
  </fieldset>
);

export default VisibilityPicker;
