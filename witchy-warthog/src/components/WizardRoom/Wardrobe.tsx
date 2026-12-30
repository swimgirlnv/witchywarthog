import React, { useState } from 'react';
import type { Companion as CompanionInfo } from '../../profile/familiars';
import { growthOf, LEGENDS, MAX_LEVEL } from '../../profile/growth';
import { useRequest } from '../../profile/hooks';
import { isOwned, PLAIN_COAT, SLOTS, WEARABLES, wornOutfit, type Slot } from '../../profile/outfit';
import { howToUnlock } from '../../profile/rewards';
import type { PlayerStats } from '../../profile/stats';
import { saveOutfit, type Profile } from '../../services/profiles';
import Dialog from '../ui/Dialog';
import Icon from '../ui/Icon';
import { WearablePicture } from './Clothes';
import Companion from './Companion';
import FamiliarDrawing from './FamiliarDrawing';
import '../Flair/Flair.css';

interface Props {
  uid: string;
  companion: CompanionInfo;
  profile: Profile;
  stats: PlayerStats;
  onClose: () => void;
}

// Clothes for the familiar, in a window. It puts them on right away, and pressing one again takes it off.
const Wardrobe: React.FC<Props> = ({ uid, companion, profile, stats, onClose }) => {
  const [open, setOpen] = useState<Slot | 'coat'>('hat');
  // Counts up, so that the familiar hops with every change.
  const [changes, setChanges] = useState(0);
  const { error, run } = useRequest();
  const worn = profile.outfit?.[open];
  const { level } = growthOf(stats, companion.id, companion.id);
  const isLegendary = level >= MAX_LEVEL;
  const tabs = [...SLOTS, ...(isLegendary ? [{ id: 'coat', name: 'Coats' } as const] : [])];
  const handlePick = async (id: string) => {
    if (await run(() => saveOutfit(uid, open, id === worn && open !== 'coat' ? '' : id), 'Could not save the outfit. Please try again.')) setChanges(count => count + 1);
  };
  return (
    <Dialog title={`${companion.name}’s wardrobe`} tone="garden" behind="room" onClose={onClose}>
      <div className="hall wardrobe">
        <Companion companion={companion} level={level} outfit={wornOutfit(profile, stats)} cheers={changes} />
        <div className="wardrobe-clothes">
          <div className="window-tabs" role="group" aria-label="Kind of clothes">
            {tabs.map(({ id, name }) => <button key={id} type="button" className="familiar-trick" aria-pressed={id === open} onClick={() => setOpen(id)}>{name}</button>)}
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
            {open === 'coat' && [['', LEGENDS[companion.id]], [PLAIN_COAT, companion.name]].map(([id, name]) => {
              const isWorn = (worn ?? '') === id;
              return (
                <button key={name} type="button" className={`flair-option ${isWorn ? 'selected' : ''}`} aria-pressed={isWorn} onClick={() => handlePick(id)}>
                  <FamiliarDrawing id={companion.id} level={level} outfit={{ coat: id }} />
                  <strong>{name}</strong>
                </button>
              );
            })}
          </div>
          {error && <p className="join-error" role="alert">{error}</p>}
        </div>
      </div>
    </Dialog>
  );
};

export default Wardrobe;
