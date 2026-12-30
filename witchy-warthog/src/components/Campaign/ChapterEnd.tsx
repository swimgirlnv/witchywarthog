import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CHAPTERS, LAST_CHAPTER, wonChapter, type Chapter } from '../../campaign';
import { useGameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';
import { avatarPicture } from '../Profile/Avatar';
import { art } from '../ui/art';
import { painted } from '../ui/painted';
import { rememberWon, startChapter } from './useStory';
import './Campaign.css';

const OH_NO = art('https://i.imgur.com/1sk4dDI.png');

// How the story goes on, on the game over screen.
const ChapterEnd: React.FC<{ chapter: Chapter; waitMs: number }> = ({ chapter, waitMs }) => {
  const { gameState, viewerPlayerId, startSoloGame } = useGameState();
  const user = useAuthUser();
  const navigate = useNavigate();
  const isWon = wonChapter(gameState, viewerPlayerId) !== undefined;
  const isLast = chapter === LAST_CHAPTER;

  useEffect(() => {
    if (isWon && user === null) rememberWon(chapter);
  }, [isWon, user, chapter]);

  const tryAgain = () => {
    const me = gameState.players.find(({ id }) => id === viewerPlayerId);
    if (me) startChapter(startSoloGame, chapter, me.name, me.displayName);
  };

  return (
    <section className="ww-chapter-end ww-revealed" style={{ '--wait': `${waitMs}ms` } as React.CSSProperties} aria-labelledby="chapter-end-title">
      {isWon ? <img className="ww-chapter-prize" src={painted(isLast ? 'relic-campaign-still' : 'story-star')} alt="" /> : <img src={OH_NO} alt="" />}
      <div>
        <h2 id="chapter-end-title">
          {!isWon ? chapter.title : isLast ? 'The hat is home!' : `Star ${CHAPTERS.indexOf(chapter) + 1} of ${CHAPTERS.length - 1}`}
        </h2>
        <blockquote>
          <img src={avatarPicture('wise-warthog')} alt="The Witchy Warthog" />
          <p>{isWon ? chapter.after : 'Oh no! Never mind. Dust off your robe, we’ll get them next time.'}</p>
        </blockquote>
        <div className="ww-chapter-buttons">
          {!isWon && <button type="button" className="ww-confirm" onClick={tryAgain}>Try again</button>}
          <button type="button" className={isWon ? 'ww-confirm' : 'ww-chapter-map'} onClick={() => navigate('/story')}>
            {isWon && !isLast ? 'Next chapter' : 'Back to the map'}
          </button>
        </div>
      </div>
    </section>
  );
};

export default ChapterEnd;
