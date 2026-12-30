import React, { useEffect, useState } from 'react';
import { Painted, type Box } from '../ui/painted';
import './Merchant.css';

const BOX: Box = [0, 0, 330, 210];
const ROLL_MS = 9000;

// Rolls in once, and then stays parked while the player goes from page to page.
let hasArrived = false;

const Cart: React.FC<{ hasGift: boolean; onVisit: () => void }> = ({ hasGift, onVisit }) => {
  const [isRolling, setIsRolling] = useState(!hasArrived);
  useEffect(() => {
    const timer = setTimeout(() => { hasArrived = true; setIsRolling(false); }, ROLL_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <button type="button" className={`cart ${isRolling ? 'rolling' : ''}`} onClick={onVisit} aria-label="Visit the traveling merchant">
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
