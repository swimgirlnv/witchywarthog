import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { loadHolidayGame, useGameState } from '../../contexts/GameStateContext';
import { dateName, holidayDates, holidayOf, holidayOptions, nextHoliday } from '../../holidays';
import { useAuthUser } from '../../profile/hooks';
import { returnState } from '../../shareLinks';
import HallPage from '../JoinGame/HallPage';
import QuestPanel from '../Quest/QuestPanel';
import HolidayBanner from './HolidayBanner';
import HolidayPrize from './HolidayPrize';
import { useHoliday, useWonHolidays } from './hooks';
import './Holiday.css';

const HolidayHall: React.FC<{ uid: string }> = ({ uid }) => {
  const current = useHoliday();
  const { won, failed } = useWonHolidays(uid);
  const { resumeHolidayGame } = useGameState();
  const [savedGame] = useState(loadHolidayGame);
  const holiday = current ?? nextHoliday(new Date());

  return (
    <HallPage
      title={holiday.name}
      subtitle={holidayDates(holiday)}
      aside={<Link to="/join" className="hall-back">← Back to games</Link>}
    >
      {failed && <p className="hall-error" role="alert">Your rewards could not be loaded. Check your connection and open this page again.</p>}
      {!current && <HolidayBanner uid={uid} />}
      <div className="holiday">
        <HolidayPrize holiday={holiday} isWon={won?.includes(holiday.id) ?? false} />
        {current ? (
          <QuestPanel
            key={current.id}
            quest={current}
            options={holidayOptions(current)}
            label={`${current.rounds} rounds`}
            beginLabel="Take the challenge"
            savedGame={savedGame}
            savedQuest={savedGame ? holidayOf(savedGame) : undefined}
            onResume={resumeHolidayGame}
          />
        ) : (
          <section className="hall-panel hall-parchment holiday-soon">
            <h2>{holiday.title}</h2>
            <p>Begins {dateName(holiday.from)}</p>
          </section>
        )}
      </div>
    </HallPage>
  );
};

// Winning is saved on the profile, so the challenge is for players who are signed in.
const HolidayPage: React.FC = () => {
  const user = useAuthUser();
  if (user === null) return <Navigate to="/" replace state={returnState('/holiday')} />;
  return user ? <HolidayHall uid={user.uid} /> : null;
};

export default HolidayPage;
