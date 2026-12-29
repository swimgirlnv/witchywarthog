import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { RoomVisibility } from '../../services/gameRooms';
import ProfileChip from '../Profile/ProfileChip';
import GameInvites from './GameInvites';
import PublicGames from './PublicGames';
import VisibilityPicker from './VisibilityPicker';
import wizardArt from '../../assets/art/warthog-wizard.webp';
import './GameHall.css';

interface GameHallProps {
  uid: string | null;
  busy: boolean;
  canReturnToGame: boolean;
  error: string;
  newVisibility: RoomVisibility;
  onVisibilityChange: (visibility: RoomVisibility) => void;
  onCreate: () => void;
  onJoin: (code: string) => void;
}

// The join page before the player is in a game.
const GameHall: React.FC<GameHallProps> = ({
  uid, busy, canReturnToGame, error, newVisibility, onVisibilityChange, onCreate, onJoin,
}) => {
  const [codeInput, setCodeInput] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onJoin(codeInput.trim());
  };

  return (
    <main className="join-game hall">
      <div className="hall-content">
        <header className="hall-header">
          <div className="hall-brand">
            <img src={wizardArt} width="612" height="760" alt="" />
            <div>
              <h1>Witchy Warthog</h1>
              <p>Gather your allies and claim arcane glory</p>
            </div>
          </div>
          <div className="hall-profile">{uid && <ProfileChip uid={uid} />}</div>
        </header>

        {error && <p className="hall-error" role="alert">{error}</p>}
        {canReturnToGame && (
          <section className="hall-return" aria-label="Your game">
            <p>Your game is still going</p>
            <Link to="/game" className="hall-btn">Return to game</Link>
          </section>
        )}
        {uid && <GameInvites uid={uid} busy={busy} onJoin={onJoin} />}

        <div className="hall-columns">
          <section className="hall-panel hall-join" aria-labelledby="hall-join-heading">
            <h2 id="hall-join-heading">Join a game</h2>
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
                <button type="submit" className="hall-btn" disabled={busy || !uid || codeInput.trim().length < 4}>Join</button>
              </div>
            </form>
            {uid && <PublicGames uid={uid} busy={busy} onJoin={onJoin} />}
          </section>

          <div className="hall-start">
            <section className="hall-panel hall-parchment" aria-labelledby="hall-create-heading">
              <h2 id="hall-create-heading">Create a game</h2>
              <p>Host a table for up to 4 players.</p>
              <VisibilityPicker value={newVisibility} onChange={onVisibilityChange} disabled={busy} />
              <button type="button" className="hall-btn hall-btn-wide" onClick={onCreate} disabled={busy || !uid}>
                Create {newVisibility} game
              </button>
            </section>

            <section className="hall-panel hall-parchment" aria-labelledby="hall-solo-heading">
              <h2 id="hall-solo-heading">Play solo</h2>
              <p>Face 1 to 5 AI players, from beginner to expert.</p>
              <Link to="/solo" className="hall-btn hall-btn-wide">Set up a solo game</Link>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
};

export default GameHall;
