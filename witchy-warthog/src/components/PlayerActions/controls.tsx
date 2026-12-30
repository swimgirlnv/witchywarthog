import React, { useContext } from 'react';
import type { ResourceOptions } from '../../contexts/GameStateContext';
import { ActionWindow } from './ActionWindow';
import { REAGENT_INFO, reagentEntries, reagentTotal } from '../ui/gameInfo';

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
      <button type="button" data-guide="more" data-count={value} onClick={() => set(value + 1)} disabled={value >= max} aria-label="One more">+</button>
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
        data-guide={`pay-${option.id}`}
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

export const ConfirmButton: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ disabled, children, ...props }) => {
  const { isPlan, isSettling } = useContext(ActionWindow);
  return (
    <button type="button" data-guide="confirm" className="ww-confirm" disabled={disabled || isSettling} {...props}>
      {isPlan && !disabled && 'Plan: '}{children}
    </button>
  );
};

// Lets the player pick some of a set of reagents, up to a limit.
export const ReagentPicker: React.FC<{
  from: ResourceOptions;
  value: ResourceOptions;
  limit: number;
  onChange: (value: ResourceOptions) => void;
}> = ({ from, value, limit, onChange }) => (
  <div className="ww-picker" role="group" aria-label="Pick reagents">
    {reagentEntries({ ...from }).map(([reagent, available]) => {
      const { label, icon } = REAGENT_INFO[reagent];
      const picked = value[reagent];
      const set = (amount: number) => onChange({ ...value, [reagent]: amount });
      return (
        <div key={reagent} className={`ww-picker-row ${picked > 0 ? 'picked' : ''}`}>
          <img src={icon} alt="" />
          <span>{label}</span>
          <button type="button" onClick={() => set(picked - 1)} disabled={picked === 0} aria-label={`One less ${label}`}>−</button>
          <strong aria-live="polite">{picked} of {available}</strong>
          <button
            type="button"
            data-guide={`more-${reagent}`}
            data-count={picked}
            onClick={() => set(picked + 1)}
            disabled={picked === available || reagentTotal(value) >= limit}
            aria-label={`One more ${label}`}
          >
            +
          </button>
        </div>
      );
    })}
  </div>
);
