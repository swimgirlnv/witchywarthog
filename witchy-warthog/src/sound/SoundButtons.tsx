import React from 'react';
import { changeSound, useSoundSettings } from './sound';
import './SoundButtons.css';

const SoundButtons: React.FC = () => {
  const { muted, music } = useSoundSettings();
  const hasMusic = music && !muted;
  const musicLabel = hasMusic ? 'Turn the music off' : 'Turn the music on';
  const muteLabel = muted ? 'Turn the sound on' : 'Mute everything';

  return (
    <div className="ww-sound">
      <button type="button" className={hasMusic ? '' : 'off'} onClick={() => changeSound({ music: !hasMusic, muted: false })} aria-label={musicLabel} title={musicLabel}>
        <span aria-hidden="true">♫</span>
      </button>
      <button type="button" className={muted ? 'off' : ''} onClick={() => changeSound({ muted: !muted })} aria-label={muteLabel} title={muteLabel}>
        <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
      </button>
    </div>
  );
};

export default SoundButtons;
