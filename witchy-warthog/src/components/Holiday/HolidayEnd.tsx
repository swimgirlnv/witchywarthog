import React from 'react';
import { Link } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { holidayOptions, wonHoliday, type Holiday } from '../../holidays';
import QuestEnd from '../Quest/QuestEnd';
import Relic from '../WizardRoom/Relic';
import { useHoliday } from './hooks';

// How a holiday's challenge went, on the game over screen.
const HolidayEnd: React.FC<{ holiday: Holiday; waitMs: number }> = ({ holiday, waitMs }) => {
  const { gameState, viewerPlayerId } = useGameState();
  const isStillOn = useHoliday() === holiday;
  return (
    <QuestEnd
      quest={holiday}
      isWon={wonHoliday(gameState, viewerPlayerId) !== undefined}
      wonTitle={`${holiday.badge}!`}
      prize={<Relic badgeId={`holiday-${holiday.id}`} isEarned />}
      retryOptions={isStillOn ? holidayOptions(holiday) : undefined}
      waitMs={waitMs}
    >
      <Link to="/holiday" className="ww-quest-back">Back to {holiday.name}</Link>
    </QuestEnd>
  );
};

export default HolidayEnd;
