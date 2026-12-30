import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { adviseStep } from '../../ai/stepAdvice';
import { turnIsDone, useGameState } from '../../contexts/GameStateContext';
import { lessonFor, type Lesson } from '../../learning';
import { COMPANIONS, type Companion } from '../../profile/familiars';
import type { Outfit } from '../../profile/outfit';
import { useLight } from '../TableFamiliar/useLight';
import FamiliarDrawing from '../WizardRoom/FamiliarDrawing';
import './NextStep.css';

// Lets the board show the last move first, because working out the next one takes a moment.
const THINK_MS = 60;

const LearningContext = createContext<{ lesson: Lesson; familiar: Companion; level: number; outfit?: Outfit } | null>(null);

interface ProviderProps {
  // The game waits for the player at this screen.
  isActive: boolean;
  familiar?: Companion;
  level: number;
  outfit?: Outfit;
  children: React.ReactNode;
}

// In learning mode, works out the next step whenever the game waits for the player, and lights it up.
export const LearningProvider: React.FC<ProviderProps> = ({ isActive, familiar = COMPANIONS[0], level, outfit, children }) => {
  const { gameState } = useGameState();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const isWanted = isActive && Boolean(gameState.isLearning) && (Boolean(gameState.duel) || !turnIsDone(gameState));
  useEffect(() => {
    setLesson(null);
    if (!isWanted) return undefined;
    const timer = window.setTimeout(() => {
      const step = adviseStep(gameState);
      setLesson(step && lessonFor(gameState, step));
    }, THINK_MS);
    return () => window.clearTimeout(timer);
  }, [gameState, isWanted]);
  useLight(lesson && lesson.lights);
  const value = useMemo(() => lesson && { lesson, familiar, level, outfit }, [lesson, familiar, level, outfit]);
  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
};

// The step and why, from the player's familiar. Shows nothing outside learning mode.
const NextStep: React.FC = () => {
  const advice = useContext(LearningContext);
  if (!advice) return null;
  const { lesson, familiar, level, outfit } = advice;
  return (
    <div className="ww-next-step" role="status">
      <span className="ww-next-step-familiar" aria-hidden="true"><FamiliarDrawing id={familiar.id} level={level} outfit={outfit} /></span>
      <p><strong>{lesson.step}</strong> {lesson.why}</p>
    </div>
  );
};

export default NextStep;
