import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadHolidayGame, useGameState } from '../../contexts/GameStateContext';
import { dateName, holidayOf } from '../../holidays';
import Relic from '../WizardRoom/Relic';
import { useHoliday, useWonHolidays } from './hooks';
import './Holiday.css';

// The way to a holiday's challenge from the join page, for as long as the holiday lasts.
const HolidayBanner: React.FC<{ uid: string }> = ({ uid }) => {
  const holiday = useHoliday();
  const { won } = useWonHolidays(uid);
  const { resumeHolidayGame } = useGameState();
  const navigate = useNavigate();
  const [saved] = useState(loadHolidayGame);
  const openGame = saved && !saved.gameEnded ? saved : null;
  const openHoliday = openGame ? holidayOf(openGame) : undefined;

  const goBack = () => {
    resumeHolidayGame();
    navigate('/game');
  };

  return (
    <>
      {openGame && openHoliday && (
        <section className="hall-return holiday-return" aria-label="Your holiday game">
          <p>{openHoliday.title} is waiting in round {openGame.turnNumber}</p>
          <button type="button" className="hall-btn" onClick={goBack}>Return to game</button>
        </section>
      )}
      {holiday && holiday !== openHoliday && (
        <section className="holiday-banner" aria-labelledby="holiday-heading">
          <Relic badgeId={`holiday-${holiday.id}`} isEarned />
          <div>
            <h2 id="holiday-heading">{holiday.title}</h2>
            <p>{holiday.name} · {won?.includes(holiday.id) ? `${holiday.badge} earned` : `Until ${dateName(holiday.to)}`}</p>
          </div>
          <Link to="/holiday" className="hall-btn">{won?.includes(holiday.id) ? 'Play again' : 'Take the challenge'}</Link>
        </section>
      )}
    </>
  );
};

export default HolidayBanner;
