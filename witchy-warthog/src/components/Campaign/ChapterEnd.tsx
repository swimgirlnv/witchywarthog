import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CHAPTERS, LAST_CHAPTER, chapterOptions, wonChapter, type Chapter } from '../../campaign';
import { useGameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';
import QuestEnd from '../Quest/QuestEnd';
import { painted } from '../ui/painted';
import { rememberWon } from './useStory';

// How the story goes on, on the game over screen.
const ChapterEnd: React.FC<{ chapter: Chapter; waitMs: number }> = ({ chapter, waitMs }) => {
  const { gameState, viewerPlayerId } = useGameState();
  const user = useAuthUser();
  const navigate = useNavigate();
  const isWon = wonChapter(gameState, viewerPlayerId) !== undefined;
  const isLast = chapter === LAST_CHAPTER;

  useEffect(() => {
    if (isWon && user === null) rememberWon(chapter);
  }, [isWon, user, chapter]);

  return (
    <QuestEnd
      quest={chapter}
      isWon={isWon}
      wonTitle={isLast ? 'The hat is home!' : `Star ${CHAPTERS.indexOf(chapter) + 1} of ${CHAPTERS.length - 1}`}
      prize={<img src={painted(isLast ? 'relic-campaign-still' : 'story-star')} alt="" />}
      retryOptions={chapterOptions(chapter)}
      waitMs={waitMs}
    >
      <button type="button" className={isWon ? 'ww-confirm' : 'ww-quest-back'} onClick={() => navigate('/story')}>
        {isWon && !isLast ? 'Next chapter' : 'Back to the map'}
      </button>
    </QuestEnd>
  );
};

export default ChapterEnd;
