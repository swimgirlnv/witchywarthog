import React, { useState } from 'react';
import { AVATARS, howToUnlock, isUnlocked } from '../../profile/rewards';
import type { PlayerStats } from '../../profile/stats';
import Icon from '../ui/Icon';
import Avatar from './Avatar';

interface Props {
  selectedId: string;
  stats: PlayerStats;
  onSelect: (id: string) => void;
}

// Locked avatars can be pressed too. That only says how to earn them, which a phone has no other way to show.
const AvatarPicker: React.FC<Props> = ({ selectedId, stats, onSelect }) => {
  const [pressedId, setPressedId] = useState(selectedId);
  const pressed = AVATARS.find(avatar => avatar.id === pressedId) ?? AVATARS[0];

  return (
    <fieldset>
      <legend>Avatar</legend>
      <div className="avatar-options">
        {AVATARS.map(avatar => {
          const { id, name, unlockedBy } = avatar;
          const isAvailable = isUnlocked(avatar, stats);
          const label = isAvailable ? name : `${name}, locked. ${howToUnlock(unlockedBy!)}`;
          return (
            <button
              key={id}
              type="button"
              className={`avatar-option ${id === selectedId ? 'selected' : ''} ${isAvailable ? '' : 'locked'}`}
              aria-label={label}
              aria-pressed={id === selectedId}
              aria-disabled={!isAvailable}
              title={label}
              onClick={() => {
                setPressedId(id);
                if (isAvailable) onSelect(id);
              }}
            >
              <Avatar id={id} />
              {!isAvailable && <Icon name="lock" />}
            </button>
          );
        })}
      </div>
      <p className="avatar-about" role="status">
        <strong>{pressed.name}</strong>{!isUnlocked(pressed, stats) && <> <Icon name="lock" /> {howToUnlock(pressed.unlockedBy!)}</>}
      </p>
    </fieldset>
  );
};

export default AvatarPicker;
