import React, { useEffect, useRef, useState } from 'react';
import { Painted, type Box } from '../ui/painted';
import './Merchant.css';

const BOX: Box = [0, 0, 330, 210];
const ROLL_MS = 9000;
const LEAVE_MS = 7000;

// Rolls in once, and then stays parked while the player goes from page to page.
let hasArrived = false;

interface CartProps {
  hasGift: boolean;
  // The merchant's work here is done, and the cart rolls out of the village.
  isDone: boolean;
  onVisit: () => void;
  onGone: () => void;
}

const Cart: React.FC<CartProps> = ({ hasGift, isDone, onVisit, onGone }) => {
  const [isRolling, setIsRolling] = useState(!hasArrived);
  useEffect(() => {
    const timer = setTimeout(() => { hasArrived = true; setIsRolling(false); }, ROLL_MS);
    return () => clearTimeout(timer);
  }, []);
  // A cart that is still on its way in stops first.
  const isLeaving = isDone && !isRolling;
  const handleGone = useRef(onGone);
  handleGone.current = onGone;
  useEffect(() => {
    if (!isLeaving) return undefined;
    const timer = setTimeout(() => handleGone.current(), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [isLeaving]);
  return (
    <button type="button" className={`cart ${isRolling ? 'rolling' : ''} ${isLeaving ? 'leaving' : ''}`} onClick={onVisit} disabled={isDone} aria-label="Visit the traveling merchant">
      <svg viewBox={BOX.join(' ')} aria-hidden="true">
        <g className="cart-wagon">
          <Painted name="cart-back" box={BOX} />
          <g className="cart-hood">
            <Painted name="cart-hood" box={BOX} />
            <Painted className="cart-eyes" name="cart-eyes" box={BOX} />
          </g>
          <Painted className="cart-charm" name="cart-charm" box={BOX} />
          <Painted name="cart-front" box={BOX} />
          <Painted name="cart-hands" box={BOX} />
          {hasGift && (
            <svg className="cart-gift" x="98" y="98" width="30" height="28" viewBox="-6 -4 84 78"><Painted name="parcel-box" box={[-6, -4, 84, 78]} /></svg>
          )}
          <Painted className="cart-lantern" name="cart-lantern" box={BOX} />
        </g>
        {[0, 88].map(x => <g key={x} transform={`translate(${x} 0)`}><Painted className="cart-wheel" name="cart-wheel" box={BOX} /></g>)}
        <g className="cart-snail">
          <Painted className="cart-stalks" name="cart-stalks" box={BOX} />
          <Painted name="cart-snail" box={BOX} />
        </g>
      </svg>
    </button>
  );
};

export default Cart;
