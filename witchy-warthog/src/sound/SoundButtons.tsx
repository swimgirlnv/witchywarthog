import React from 'react';
import Icon from '../components/ui/Icon';
import { changeSound, useSoundSettings } from './sound';
import './SoundButtons.css';

// Turns all sound off and on.
export const MuteButton: React.FC = () => {
  const { muted } = useSoundSettings();
  const label = muted ? 'Turn the sound on' : 'Mute everything';
  return (
    <button type="button" className={`ww-mute ${muted ? 'off' : ''}`} onClick={() => changeSound({ muted: !muted })} aria-label={label} title={label}>
      <Icon name={muted ? 'muted' : 'sound'} />
    </button>
  );
};

const SoundButtons: React.FC = () => {
  const { muted, music } = useSoundSettings();
  const hasMusic = music && !muted;
  const musicLabel = hasMusic ? 'Turn the music off' : 'Turn the music on';

  return (
    <div className="ww-sound">
      <button type="button" className={hasMusic ? '' : 'off'} onClick={() => changeSound({ music: !hasMusic, muted: false })} aria-label={musicLabel} title={musicLabel}>
        <Icon name="music" />
      </button>
      <MuteButton />
    </div>
  );
};

export default SoundButtons;
