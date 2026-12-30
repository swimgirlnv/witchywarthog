import React, { useState } from 'react';
import { dayOf } from '../../daily';
import { CURIOS, giftOf, greetingOn, isMerchantDay, parcelsFor, type Curio } from '../../merchant';
import { useMyProfile, useRequest } from '../../profile/hooks';
import { saveCurio, type Profile } from '../../services/profiles';
import { playSound } from '../../sound/sound';
import Dialog from '../ui/Dialog';
import { Painted } from '../ui/painted';
import { glitter } from '../Village/sparks';
import TrophyWon from '../WizardRoom/TrophyWon';
import Cart from './Cart';
import CurioDrawing, { BOX } from './CurioDrawing';

const WRAPPINGS = [{ id: 'sack', label: 'The lumpy sack' }, { id: 'box', label: 'The neat box' }, { id: 'orb', label: 'The round one' }];
const GIFT_COLORS = ['#ffe890', '#ff9ad0', '#a0fff0', '#c79bff'];
// How long a parcel shakes before it opens.
const OPENING_MS = 1100;

interface StallProps {
  uid: string;
  day: string;
  profile: Profile;
  onClose: () => void;
}

const Stall: React.FC<StallProps> = ({ uid, day, profile, onClose }) => {
  const { busy, error, run } = useRequest();
  const [opening, setOpening] = useState<Curio | null>(null);
  const shelf = profile.curios ?? {};
  const gift = giftOf(day, shelf);
  const parcels = parcelsFor(uid, day, opening ? Object.fromEntries(Object.entries(shelf).filter(([id]) => id !== opening.id)) : shelf);

  const open = async (curio: Curio, from: DOMRect) => {
    setOpening(curio);
    playSound('letter');
    const [isSaved] = await Promise.all([
      run(() => saveCurio(uid, curio.id, day), 'The knot won’t come undone. Please try again.'),
      new Promise(resolve => { setTimeout(resolve, OPENING_MS); }),
    ]);
    setOpening(null);
    if (!isSaved) return;
    playSound('treasure');
    glitter(from, GIFT_COLORS);
  };

  if (gift && !opening) {
    return (
      <Dialog title="The Traveling Merchant" size="small" tone="forest" onClose={onClose} footer={<button type="button" className="ww-confirm" onClick={onClose}>Thank you?</button>}>
        <div className="merchant-gift" role="status">
          <CurioDrawing id={gift.id} />
          <div>
            <h3>{gift.name}</h3>
            <p>{gift.description}</p>
          </div>
          {CURIOS.every(({ id }) => id in shelf) && <TrophyWon id="all-curios" />}
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title="The Traveling Merchant" size="small" tone="forest" onClose={opening ? undefined : onClose}>
      <blockquote className="merchant-line">{parcels.length > 0 ? greetingOn(day) : 'You own one of everything I have. Keep an eye on the egg.'}</blockquote>
      <div className="merchant-parcels">
        {parcels.map((curio, index) => (
          <button
            key={curio.id}
            type="button"
            className={`merchant-parcel ${opening ? (opening === curio ? 'opening' : 'left') : ''}`}
            onClick={event => open(curio, event.currentTarget.getBoundingClientRect())}
            disabled={busy || opening !== null}
            aria-label={WRAPPINGS[index].label}
          >
            <svg viewBox={BOX.join(' ')} aria-hidden="true"><Painted name={`parcel-${WRAPPINGS[index].id}`} box={BOX} /></svg>
          </button>
        ))}
      </div>
      {error && <p className="merchant-error" role="alert">{error}</p>}
    </Dialog>
  );
};

const Visit: React.FC<{ uid: string; day: string; profile: Profile }> = ({ uid, day, profile }) => {
  const shelf = profile.curios ?? {};
  const isGiven = giftOf(day, shelf) !== undefined;
  // Whoever already has today's gift doesn't see the merchant again until the next visit.
  const [isGone, setIsGone] = useState(isGiven);
  const [isOpen, setIsOpen] = useState(false);
  if (isGone) return null;
  return (
    <>
      <Cart
        hasGift={!isGiven && parcelsFor(uid, day, shelf).length > 0}
        isDone={isGiven && !isOpen}
        onVisit={() => setIsOpen(true)}
        onGone={() => setIsGone(true)}
      />
      {isOpen && <Stall uid={uid} day={day} profile={profile} onClose={() => setIsOpen(false)} />}
    </>
  );
};

// The merchant's cart, on the days that it is in the village.
const Merchant: React.FC<{ uid: string }> = ({ uid }) => {
  const [day] = useState(() => dayOf(new Date()));
  const { profile } = useMyProfile(uid);
  return profile && <Visit uid={uid} day={day} profile={profile} />;
};

export const useMerchantDay = () => useState(() => isMerchantDay(dayOf(new Date())))[0];

export default Merchant;
