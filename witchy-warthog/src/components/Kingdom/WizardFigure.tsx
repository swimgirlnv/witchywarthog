import React from 'react';
import wizardArt from '../../assets/art/warthog-wizard.webp';
import { painted } from '../ui/painted';
import './WizardFigure.css';

// A player as a small wizard, in the color of the kingdom around it. A potion can turn them into a frog or swell their head.
const WizardFigure: React.FC<{ hexId?: string }> = ({ hexId }) => {
  if (hexId === 'frog') {
    return (
      <span className="wizard-figure wizard-frog">
        <img src={painted('hexed-frog')} alt="" />
        <span className="wizard-frog-hat"><img src={painted('hexed-hat')} alt="" /></span>
      </span>
    );
  }
  const wizard = <img src={wizardArt} width="612" height="760" alt="" />;
  return (
    <span className="wizard-figure">
      <span className="wizard-body">{wizard}</span>
      {hexId === 'bigwig' && <span className="wizard-body wizard-head">{wizard}</span>}
    </span>
  );
};

export default WizardFigure;
