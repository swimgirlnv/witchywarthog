import React, { useRef } from 'react';
import { playSound } from '../../sound/sound';
import CauldronDrawing from './CauldronDrawing';
import { erupt } from './sparks';

interface CauldronProps {
  label: string;
  disabled: boolean;
  isStill: boolean;
  onPress: () => void;
}

// A button that bubbles when it is pointed at and erupts when it is pressed.
const Cauldron: React.FC<CauldronProps> = ({ label, disabled, isStill, onPress }) => {
  const surface = useRef<SVGEllipseElement>(null);

  const handleClick = () => {
    if (surface.current && !isStill) erupt(surface.current.getBoundingClientRect());
    playSound('alchemy');
    onPress();
  };

  return (
    <button type="button" className={`cauldron ${isStill ? 'still' : ''}`} onClick={handleClick} disabled={disabled}>
      <CauldronDrawing surface={surface} />
      <span className="hall-btn hall-btn-wide cauldron-label">{label}</span>
    </button>
  );
};

export default Cauldron;
