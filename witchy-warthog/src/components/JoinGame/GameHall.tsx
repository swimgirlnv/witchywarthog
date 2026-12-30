import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadLeftRoom, loadSoloGame, loadStoryGame, useGameState } from '../../contexts/GameStateContext';
import { chapterOf } from '../../campaign';
import type { RoomVisibility } from '../../services/gameRooms';
import { useSlowComputer } from '../LivingBoard/LivingBoard';
import DailyPanel from '../Daily/DailyPanel';
import HolidayBanner from '../Holiday/HolidayBanner';
import LetterPile from '../OwlPost/LetterPile';
import ProfileChip from '../Profile/ProfileChip';
import BrewCorner from '../Potions/BrewCorner';
import Cauldron from '../Village/Cauldron';
import VillageSquare from '../Village/VillageSquare';
import FirstGameInvite from '../../firstGame/FirstGameInvite';
import FriendsPlaying from '../Watch/FriendsPlaying';
import HallPage from './HallPage';
import PublicGames from './PublicGames';
import VisibilityPicker from './VisibilityPicker';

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
  const { activeRoomCode, resumeSoloGame, resumeStoryGame } = useGameState();
  const navigate = useNavigate();
  const isSlow = useSlowComputer();
  // Read again on every visit, because games come and go while this page is closed.
  const [soloGame] = useState(loadSoloGame);
  const [storyGame] = useState(loadStoryGame);
  const [leftRoom] = useState(loadLeftRoom);
  const hasLeftRoom = leftRoom !== null && leftRoom.uid === uid && leftRoom.code !== activeRoomCode;

  const returnToSolo = () => {
    resumeSoloGame();
    navigate('/game');
  };

  const returnToStory = () => {
    resumeStoryGame();
    navigate('/game');
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onJoin(codeInput.trim());
  };

  return (
    <HallPage
      title="Witchy Warthog"
      isWide
      subtitle="Gather your allies and claim arcane glory"
      aside={<div className="hall-profile">{uid && <ProfileChip uid={uid} />}</div>}
    >
      {error && <p className="hall-error" role="alert">{error}</p>}
      <div className="hall-returns">
        {canReturnToGame && (
          <section className="hall-return" aria-label="Your game">
            <p>Your online game {activeRoomCode} is waiting for you</p>
            <Link to="/game" className="hall-btn">Return to game</Link>
          </section>
        )}
        {hasLeftRoom && (
          <section className="hall-return" aria-label="Your other online game">
            <p>Your online game {leftRoom.code} is waiting for you</p>
            <button type="button" className="hall-btn" onClick={() => onJoin(leftRoom.code)} disabled={busy}>Return to game</button>
          </section>
        )}
        {soloGame && !soloGame.gameEnded && (
          <section className="hall-return" aria-label="Your solo game">
            <p>Your solo game is waiting in round {soloGame.turnNumber}</p>
            <button type="button" className="hall-btn" onClick={returnToSolo}>Return to solo game</button>
          </section>
        )}
        {uid && <FirstGameInvite uid={uid} />}
        {storyGame && !storyGame.gameEnded && (
          <section className="hall-return" aria-label="Your story">
            <p>{chapterOf(storyGame)?.title} is waiting in round {storyGame.turnNumber}</p>
            <button type="button" className="hall-btn" onClick={returnToStory}>Return to the story</button>
          </section>
        )}
        {uid && <FriendsPlaying uid={uid} />}
      </div>
      {uid && <LetterPile uid={uid} />}

      <VillageSquare uid={uid} isStill={isSlow} />
      {uid && <HolidayBanner uid={uid} />}

      <div className="hall-columns join-columns">
        <section className="hall-panel hall-join notice-board" aria-labelledby="hall-join-heading">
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

        <section className="hall-panel cauldron-corner" aria-labelledby="hall-create-heading">
          <h2 id="hall-create-heading">Create a game</h2>
          <Cauldron label={`Create ${newVisibility} game`} disabled={busy || !uid} isStill={isSlow} onPress={onCreate} />
          <VisibilityPicker value={newVisibility} onChange={onVisibilityChange} disabled={busy} />
          {uid && <BrewCorner uid={uid} isStill={isSlow} />}
        </section>

        <div className="hall-start">
          <DailyPanel uid={uid} />

          <section className="hall-panel hall-parchment" aria-labelledby="hall-solo-heading">
            <h2 id="hall-solo-heading">Play solo</h2>
            <p>Face 1 to 5 AI players, from beginner to expert.</p>
            <div className="solo-ways">
              <Link to="/story" className="hall-btn hall-btn-wide">Play the story</Link>
              <Link to="/solo" className="hall-btn hall-btn-wide">Set up a solo game</Link>
            </div>
          </section>
        </div>
      </div>
    </HallPage>
  );
};

export default GameHall;
