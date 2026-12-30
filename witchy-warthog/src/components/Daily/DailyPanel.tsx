import React from 'react';
import { Link } from 'react-router-dom';
import { loadDailyGame } from '../../contexts/GameStateContext';
import { dayName } from '../../daily';
import { useDailyEntry, useToday } from './hooks';

// The way to the daily challenge from the join page.
const DailyPanel: React.FC<{ uid: string | null }> = ({ uid }) => {
  const today = useToday();
  const { entry } = useDailyEntry(today, uid);
  const saved = loadDailyGame();
  const isPlaying = saved?.daily?.day === today && saved.daily.uid === uid && !saved.gameEnded;
  const isFinished = Boolean(entry?.finishedAt);

  return (
    <section className="hall-panel hall-parchment" aria-labelledby="hall-daily-heading">
      <h2 id="hall-daily-heading">Daily challenge</h2>
      <p>
        {typeof entry?.score === 'number'
          ? `You scored ${entry.score} VP on ${dayName(today)}.`
          : 'One game a day, with the same shuffle for everyone.'}
      </p>
      <Link to="/daily" className="hall-btn hall-btn-wide">
        {isFinished ? 'See the leaderboard' : isPlaying ? 'Return to your challenge' : 'Play today’s challenge'}
      </Link>
    </section>
  );
};

export default DailyPanel;
