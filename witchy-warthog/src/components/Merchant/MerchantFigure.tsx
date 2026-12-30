import React, { useEffect, useRef } from 'react';
import merchantArt from '../../assets/walkers/merchant.webp';
import waresArt from '../../assets/walkers/wares.webp';
import './Merchant.css';

const LEAVE_MS = 1600;

interface MerchantFigureProps {
  // The merchant's work here is done, and they fade into the evening.
  isDone: boolean;
  onVisit: () => void;
  onGone: () => void;
}

// Behind the table in the village picture, with their wares on top of it.
const MerchantFigure: React.FC<MerchantFigureProps> = ({ isDone, onVisit, onGone }) => {
  const handleGone = useRef(onGone);
  handleGone.current = onGone;
  useEffect(() => {
    if (!isDone) return undefined;
    const timer = setTimeout(() => handleGone.current(), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [isDone]);
  return (
    <button type="button" className={`merchant-stall ${isDone ? 'leaving' : ''}`} onClick={onVisit} disabled={isDone} aria-label="Visit the traveling merchant">
      <span className="merchant-behind"><img src={merchantArt} alt="" /></span>
      <img className="merchant-wares" src={waresArt} alt="" />
    </button>
  );
};

export default MerchantFigure;
