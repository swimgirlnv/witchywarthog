import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadLeftRoom, loadSoloGame, loadStoryGame, useGameState } from '../../contexts/GameStateContext';
import { chapterOf } from '../../campaign';
import { useSlowComputer } from '../LivingBoard/LivingBoard';
import HolidayReturn from '../Holiday/HolidayReturn';
import LetterPile from '../OwlPost/LetterPile';
import ProfileChip from '../Profile/ProfileChip';
import { SEASON } from '../Village/season';
import Walkers from '../Village/Walkers';
import { VILLAGES } from '../Backdrop/Backdrop';
import FirstGameInvite from '../../firstGame/FirstGameInvite';
import type { RoomVisibility } from '../../services/gameRooms';
import ActivityCards from './ActivityCards';
import FriendsNow from './FriendsNow';
import HallPage from './HallPage';
import PlayTogether from './PlayTogether';
import './HallCards.css';

interface GameHallProps {
  uid: string | null;
  busy: boolean;
  canReturnToGame: boolean;
  error: string;
  onCreate: (visibility: RoomVisibility) => void;
  onJoin: (code: string) => void;
}

// The join page before the player is in a game.
const GameHall: React.FC<GameHallProps> = ({
  uid, busy, canReturnToGame, error, onCreate, onJoin,
}) => {
  const { activeRoomCode, resumeSoloGame, resumeStoryGame } = useGameState();
  const navigate = useNavigate();
  const isSlow = useSlowComputer();
  const [isVillageOpen, setIsVillageOpen] = useState(false);
  // Read again on every visit, because games come and go while this page is closed.
  const [soloGame] = useState(loadSoloGame);
  const [storyGame] = useState(loadStoryGame);
  const [leftRoom] = useState(loadLeftRoom);
  const hasLeftRoom = leftRoom !== null && leftRoom.uid === uid && leftRoom.code !== activeRoomCode;

  useEffect(() => {
    if (!isVillageOpen) return undefined;
    window.scrollTo(0, 0);
    // An open window, such as the merchant's, takes the key for itself.
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('.ww-dialog-overlay')) setIsVillageOpen(false);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [isVillageOpen]);

  const returnToSolo = () => {
    resumeSoloGame();
    navigate('/game');
  };

  const returnToStory = () => {
    resumeStoryGame();
    navigate('/game');
  };

  return (
    <HallPage
      title="Witchy Warthog"
      isWide
      isCleared={isVillageOpen}
      subtitle="Gather your allies and claim arcane glory"
      aside={(
        <div className="hall-aside">
          <button type="button" className="village-visit" onClick={() => setIsVillageOpen(!isVillageOpen)}>
            <strong>{isVillageOpen ? 'Back to the games' : 'Village square'}</strong>
          </button>
          <div className="hall-profile">{uid && <ProfileChip uid={uid} />}</div>
        </div>
      )}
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
        <HolidayReturn />
      </div>
      {uid && <LetterPile uid={uid} />}

      <div className="hall-cards">
        <PlayTogether uid={uid} busy={busy} onCreate={onCreate} onJoin={onJoin} />
        {uid && <ActivityCards uid={uid} isStill={isSlow} />}
        {uid && <FriendsNow uid={uid} />}
      </div>
      {isVillageOpen && <Walkers uid={uid} picture={VILLAGES[SEASON]} />}
    </HallPage>
  );
};

export default GameHall;
