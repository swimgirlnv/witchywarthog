import React from 'react';
import Icon, { type IconName } from '../ui/Icon';

const OPTIONS: { value: boolean; icon: IconName; label: string; hint: string }[] = [
  { value: false, icon: 'swords', label: 'On your own', hint: 'Every move is up to you' },
  { value: true, icon: 'research', label: 'Learning mode', hint: 'See the best next step, and why' },
];

const LearningPicker: React.FC<{ value: boolean; onChange: (learning: boolean) => void }> = ({ value, onChange }) => (
  <fieldset className="visibility-picker">
    <legend className="join-code-label">Help</legend>
    {OPTIONS.map(option => (
      <label key={option.label} className={`visibility-option ${value === option.value ? 'selected' : ''}`}>
        <input type="radio" name="learning" checked={value === option.value} onChange={() => onChange(option.value)} />
        <span className="visibility-label"><Icon name={option.icon} /> {option.label}</span>
        <span className="visibility-hint">{option.hint}</span>
      </label>
    ))}
  </fieldset>
);

export default LearningPicker;
