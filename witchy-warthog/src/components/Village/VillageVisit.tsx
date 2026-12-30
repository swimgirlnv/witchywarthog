import React, { useState } from 'react';
import { useMerchantDay } from '../Merchant/Merchant';
import { VILLAGES } from '../Backdrop/Backdrop';
import Dialog from '../ui/Dialog';
import { SEASON } from './season';
import VillageSquare from './VillageSquare';

// The cat, the crystal ball and whoever else is in the village square, in a window.
const VillageVisit: React.FC<{ uid: string; isStill: boolean }> = ({ uid, isStill }) => {
  const [isOpen, setIsOpen] = useState(false);
  const isMerchantHere = useMerchantDay();
  return (
    <>
      <button type="button" className="village-visit" aria-haspopup="dialog" onClick={() => setIsOpen(true)}>
        <strong>Village square</strong>
        {isMerchantHere && <span>The merchant is here</span>}
      </button>
      {isOpen && (
        <Dialog title="Village square" size="medium" behind="village" onClose={() => setIsOpen(false)}>
          <div className="hall square-view" style={{ backgroundImage: `url(${VILLAGES[SEASON]})` }}><VillageSquare uid={uid} isStill={isStill} /></div>
        </Dialog>
      )}
    </>
  );
};

export default VillageVisit;
