import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadHolidayGame, useGameState } from '../../contexts/GameStateContext';
import { holidayOf } from '../../holidays';

// The way back to a holiday's challenge that isn't finished, on the join page.
const HolidayReturn: React.FC = () => {
  const { resumeHolidayGame } = useGameState();
  const navigate = useNavigate();
  const [saved] = useState(loadHolidayGame);
  const holiday = saved && !saved.gameEnded ? holidayOf(saved) : undefined;
  if (!saved || !holiday) return null;

  const goBack = () => {
    resumeHolidayGame();
    navigate('/game');
  };

  return (
    <section className="hall-return" aria-label="Your holiday game">
      <p>{holiday.title} is waiting in round {saved.turnNumber}</p>
      <button type="button" className="hall-btn" onClick={goBack}>Return to game</button>
    </section>
  );
};

export default HolidayReturn;
