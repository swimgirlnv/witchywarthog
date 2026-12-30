import React, { useState } from 'react';
import { useRequest } from '../../profile/hooks';
import { isOwned, SLOTS, WEARABLES, type Slot } from '../../profile/outfit';
import { howToUnlock } from '../../profile/rewards';
import type { PlayerStats } from '../../profile/stats';
import { saveOutfit, type Profile } from '../../services/profiles';
import Icon from '../ui/Icon';
import { WearablePicture } from './Clothes';
import '../Flair/Flair.css';

// Clothes for the familiar. It puts them on right away, and pressing one again takes it off.
const Wardrobe: React.FC<{ uid: string; profile: Profile; stats: PlayerStats }> = ({ uid, profile, stats }) => {
  const [open, setOpen] = useState<Slot>('hat');
  const { error, run } = useRequest();
  const worn = profile.outfit?.[open];
  const handlePick = (id: string) => run(() => saveOutfit(uid, open, id === worn ? '' : id), 'Could not save the outfit. Please try again.');
  return (
    <div className="wardrobe">
      <div className="wardrobe-slots" role="group" aria-label="Kind of clothes">
        {SLOTS.map(({ id, name }) => <button key={id} type="button" className="familiar-trick" aria-pressed={id === open} onClick={() => setOpen(id)}>{name}</button>)}
      </div>
      <div className="flair-options">
        {WEARABLES.filter(({ slot }) => slot === open).map(piece => {
          const owned = isOwned(piece, stats, profile.curios);
          if (piece.curio && !owned) return null;
          const isWorn = owned && piece.id === worn;
          return (
            <button key={piece.id} type="button" className={`flair-option ${isWorn ? 'selected' : ''}`} aria-pressed={isWorn} disabled={!owned} onClick={() => handlePick(piece.id)}>
              <WearablePicture piece={piece} />
              <strong>{piece.name}</strong>
              {!owned && <span><Icon name="lock" /> {howToUnlock(piece.unlockedBy!)}</span>}
            </button>
          );
        })}
      </div>
      {error && <p className="join-error" role="alert">{error}</p>}
    </div>
  );
};

export default Wardrobe;
