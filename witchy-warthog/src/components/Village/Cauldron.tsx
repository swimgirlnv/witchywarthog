import React, { useRef } from 'react';
import { playSound } from '../../sound/sound';
import CauldronDrawing from './CauldronDrawing';
import { erupt } from './sparks';
import { Plank } from './Way';

interface CauldronProps {
  disabled: boolean;
  isStill: boolean;
  onPress: () => void;
}

// A button that bubbles when it is pointed at and erupts when it is pressed.
const Cauldron: React.FC<CauldronProps> = ({ disabled, isStill, onPress }) => {
  const surface = useRef<SVGEllipseElement>(null);

  const handleClick = () => {
    if (surface.current && !isStill) erupt(surface.current.getBoundingClientRect());
    playSound('alchemy');
    onPress();
  };

  return (
    <button type="button" className={`way cauldron ${isStill ? 'still' : ''}`} onClick={handleClick} disabled={disabled}>
      <span className="way-picture"><CauldronDrawing surface={surface} /></span>
      <Plank name="Create a game" />
    </button>
  );
};

export default Cauldron;
