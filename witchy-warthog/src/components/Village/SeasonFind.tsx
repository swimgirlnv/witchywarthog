import React, { useState } from 'react';
import { Painted, type Box } from '../ui/painted';
import { SEASON, type Season } from './season';
import { glitter } from './sparks';

// Built of snow by art/snow_warthog.py.
const snowArt = import.meta.glob('../../assets/walkers/snow-warthog-*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

interface Find {
  secretId: string;
  // The drawing in art/painted. Its parts are named 0 to 3, and each one goes on top of the ones before.
  drawing?: { name: string; box: Box };
  label: string;
  colors: string[];
}

const FINDS: Partial<Record<Season, Find>> = {
  winter: { secretId: 'secret-snow', label: 'Play with the snow', colors: ['#ffffff', '#cfe6ff', '#9fd0ff'] },
  spring: { secretId: 'secret-blossom', drawing: { name: 'blossom', box: [-6, -8, 112, 112] }, label: 'Tend the little tree', colors: ['#ff9fcb', '#ffe1ee', '#b6f08a'] },
  autumn: { secretId: 'secret-pumpkin', drawing: { name: 'pumpkin', box: [-6, -2, 112, 104] }, label: 'Carve the pumpkin', colors: ['#ffb347', '#ff7a2c', '#ffe08a'] },
};

const LAST_STEP = 3;

// Something small beside the path that changes with every touch. Summer has none.
const SeasonFind: React.FC<{ onFinish: (secretId: string) => void }> = ({ onFinish }) => {
  const [step, setStep] = useState(0);
  const find = FINDS[SEASON];
  if (!find) return null;

  const touch = (event: React.MouseEvent<HTMLButtonElement>) => {
    glitter(event.currentTarget.getBoundingClientRect(), find.colors);
    if (step === LAST_STEP) return;
    setStep(step + 1);
    if (step + 1 === LAST_STEP) onFinish(find.secretId);
  };

  return (
    <button type="button" className={`season-find ${SEASON === 'autumn' && step === LAST_STEP ? 'lit' : ''}`} onClick={touch} aria-label={find.label}>
      {find.drawing ? (
        <svg viewBox={find.drawing.box.join(' ')}>
          {Array.from({ length: step + 1 }, (_, part) => <Painted key={part} name={`${find.drawing!.name}-${part}`} box={find.drawing!.box} />)}
        </svg>
      ) : <img key={step} src={snowArt[`../../assets/walkers/snow-warthog-${step}.webp`]} alt="" />}
    </button>
  );
};

export default SeasonFind;
