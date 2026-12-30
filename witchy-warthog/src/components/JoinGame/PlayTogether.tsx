import React, { useState } from 'react';
import circleArt from '../../assets/art/m6m7li4.webp';
import type { RoomVisibility } from '../../services/gameRooms';
import PublicGames from './PublicGames';
import VisibilityPicker from './VisibilityPicker';

interface PlayTogetherProps {
  uid: string | null;
  busy: boolean;
  onCreate: (visibility: RoomVisibility) => void;
  onJoin: (code: string) => void;
}

// The large card, for games with other people.
const PlayTogether: React.FC<PlayTogetherProps> = ({ uid, busy, onCreate, onJoin }) => {
  const [visibility, setVisibility] = useState<RoomVisibility>('private');
  const [codeInput, setCodeInput] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onJoin(codeInput.trim());
  };

  return (
    <section className="play-together" aria-labelledby="play-together-heading">
      <img className="play-together-picture" src={circleArt} alt="" />
      <h2 id="play-together-heading">Play together</h2>
      <div className="play-together-ways">
        <div>
          <VisibilityPicker value={visibility} onChange={setVisibility} disabled={busy} />
          <button type="button" className="hall-btn hall-btn-wide" onClick={() => onCreate(visibility)} disabled={busy || !uid}>Create a game</button>
          <form className="hall-code" onSubmit={handleSubmit}>
            <label htmlFor="game-code">Have a code from a friend?</label>
            <div className="hall-code-row">
              <input
                id="game-code"
                type="text"
                placeholder="ABC123"
                value={codeInput}
                onChange={event => setCodeInput(event.target.value.toUpperCase())}
                maxLength={6}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                required
              />
              <button type="submit" className="hall-btn quiet" disabled={busy || !uid || codeInput.trim().length < 4}>Join</button>
            </div>
          </form>
        </div>
        {uid && <PublicGames uid={uid} busy={busy} onJoin={onJoin} />}
      </div>
    </section>
  );
};

export default PlayTogether;
