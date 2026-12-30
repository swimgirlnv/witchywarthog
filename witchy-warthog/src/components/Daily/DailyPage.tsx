import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AI_DIFFICULTY_LABELS } from '../../ai/difficulty';
import { loadDailyGame, useGameState } from '../../contexts/GameStateContext';
import { challengeOf, dayBefore, dayName } from '../../daily';
import { useAuthUser, useMyProfile, useRequest } from '../../profile/hooks';
import { enterDaily } from '../../services/daily';
import { returnState } from '../../shareLinks';
import HallPage from '../JoinGame/HallPage';
import { kingdomOf, kingdomTint } from '../Kingdom/kingdom';
import { PORTRAITS } from '../Kingdom/portrait';
import DailyBoard from './DailyBoard';
import { useDailyEntry, useSaveDaily, useToday } from './hooks';
import '../Profile/Profile.css';
import '../SoloSetup/SoloSetup.css';
import './Daily.css';

const DailyPage: React.FC = () => {
  const user = useAuthUser();
  const uid = user?.uid ?? null;
  const today = useToday();
  const [isYesterday, setIsYesterday] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const [saved] = useState(loadDailyGame);
  const { entry, failed } = useDailyEntry(today, uid);
  const { profile } = useMyProfile(uid);
  const { startDailyGame, resumeDailyGame } = useGameState();
  const { busy, error, run } = useRequest();
  const navigate = useNavigate();
  // In case the page was closed before the result had been saved.
  const { isDaily: isOver, status, retry } = useSaveDaily(saved, uid);

  if (user === null) return <Navigate to="/" replace state={returnState('/daily')} />;

  const { kingdom, rivals, difficulty } = challengeOf(today);
  const emblem = kingdomOf(kingdom)?.emblem;
  const openGame = saved && !saved.gameEnded && saved.daily?.uid === uid ? saved : null;
  const openDay = openGame?.daily?.day;
  const isFinished = Boolean(entry?.finishedAt);

  const goBack = () => {
    resumeDailyGame();
    navigate('/game');
  };

  const start = () => {
    // Only one daily game is kept, so an older one makes way.
    if (openGame && !isReplacing) {
      setIsReplacing(true);
      return;
    }
    run(async () => {
      if (!uid || !(await enterDaily(today, uid))) return;
      startDailyGame(today, uid, profile?.displayName);
      navigate('/game');
    }, 'The challenge could not be started. Please try again.');
  };

  return (
    <HallPage
      title="Daily challenge"
      subtitle={dayName(today)}
      scene="valley"
      aside={<Link to="/join" className="hall-back">← Back to games</Link>}
    >
      {(error || failed) && <p className="hall-error" role="alert">{error || 'Today’s challenge could not be loaded.'}</p>}
      {isOver && status === 'failed' && (
        <p className="hall-error" role="alert">
          Your last score could not be saved. <button type="button" className="profile-btn small" onClick={retry}>Try again</button>
        </p>
      )}
      {openGame && openDay && openDay !== today && (
        <section className="hall-return" aria-label="Your earlier challenge">
          <p>Your challenge from {dayName(openDay)} is waiting in round {openGame.turnNumber}</p>
          <button type="button" className="hall-btn" onClick={goBack}>Return to it</button>
        </section>
      )}

      <div className="hall-columns">
        <section className="hall-panel" aria-labelledby="daily-table-heading">
          <h2 id="daily-table-heading">Today’s table</h2>
          <div className="lobby-player-list">
            <div className="lobby-player-row solo-guest" {...kingdomTint(kingdom)}>
              {emblem && <img className="daily-emblem" src={emblem} alt="" />}
              <span className="solo-guest-text">
                <strong>You</strong>
                <span>{kingdom}</span>
              </span>
            </div>
            {rivals.map(rival => (
              <div key={rival.id} className="lobby-player-row solo-guest" {...kingdomTint(rival.name)}>
                <img className="ww-portrait solo-portrait" src={PORTRAITS[rival.id]} alt="" />
                <span className="solo-guest-text">
                  <strong>{rival.name}</strong>
                  <span>{rival.title}. {rival.style}.</span>
                </span>
                <span className="daily-level">{AI_DIFFICULTY_LABELS[difficulty]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="hall-panel" aria-labelledby="daily-board-heading">
          <div className="daily-heading">
            <h2 id="daily-board-heading">Leaderboard</h2>
            <div className="daily-days" role="group" aria-label="Day">
              <button type="button" className="solo-option" aria-pressed={!isYesterday} onClick={() => setIsYesterday(false)}>Today</button>
              <button type="button" className="solo-option" aria-pressed={isYesterday} onClick={() => setIsYesterday(true)}>Yesterday</button>
            </div>
          </div>
          {uid && <DailyBoard day={isYesterday ? dayBefore(today) : today} uid={uid} />}
        </section>
      </div>

      <footer className="hall-footer">
        {isReplacing && openGame && openDay !== today && <p role="alert">Your unfinished challenge from {dayName(openDay!)} will be lost.</p>}
        {isFinished ? (
          <p role="status">{typeof entry?.score === 'number' ? `You scored ${entry.score} VP today` : 'You ended today’s challenge early'}</p>
        ) : openDay === today ? (
          <button type="button" className="hall-btn hall-start-btn" onClick={goBack}>Return to your challenge</button>
        ) : (
          <button type="button" className="hall-btn hall-start-btn" onClick={start} disabled={busy || entry === undefined || (isOver && status === 'saving')}>
            {isReplacing ? 'Replace it and begin' : 'Take the challenge!'}
          </button>
        )}
      </footer>
    </HallPage>
  );
};

export default DailyPage;
