import React from 'react';

export const Stepper: React.FC<{
  label: string;
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
}> = ({ label, value, min = 1, max, onChange }) => {
  const set = (next: number) => onChange(Math.max(min, Math.min(max, next || min)));
  return (
    <div className="ww-stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label="One less">−</button>
      <input type="number" min={min} max={max} value={value} aria-label={label} onChange={event => set(Number(event.target.value))} />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label="One more">+</button>
      <button type="button" className="ww-stepper-max" onClick={() => set(max)} disabled={value >= max}>Max {max}</button>
    </div>
  );
};

export interface PaymentOption<T extends string> {
  id: T;
  label: React.ReactNode;
  // What the player still lacks, or an empty string when they can pay.
  missing: string;
}

export const PaymentChoice = <T extends string>({ options, value, onChange }: {
  options: PaymentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) => (
  <div className="ww-choices" role="group" aria-label="Payment">
    {options.map(option => (
      <button
        key={option.id}
        type="button"
        className={`ww-choice ${value === option.id ? 'selected' : ''}`}
        aria-pressed={value === option.id}
        disabled={Boolean(option.missing)}
        onClick={() => onChange(option.id)}
      >
        <strong>Pay {option.label}</strong>
        {option.missing && <span>You need {option.missing} more</span>}
      </button>
    ))}
  </div>
);

export const ConfirmButton: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode }> = props => (
  <button type="button" className="ww-confirm" {...props} />
);
