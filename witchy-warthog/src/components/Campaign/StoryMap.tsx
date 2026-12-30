import React from 'react';
import valleyArt from '../../assets/art/Db4bw2e.webp';
import { CHAPTERS, LAST_CHAPTER, isOpen, nextChapter, type Chapter } from '../../campaign';
import { PORTRAITS } from '../Kingdom/portrait';
import Icon from '../ui/Icon';
import { painted } from '../ui/painted';

const STAR = painted('story-star');

const trail = (chapters: Chapter[]) => chapters.map(({ x, y }) => `${x},${y}`).join(' ');

interface StoryMapProps {
  won: string[];
  selected: Chapter;
  onSelect: (chapter: Chapter) => void;
}

const StoryMap: React.FC<StoryMapProps> = ({ won, selected, onSelect }) => {
  const next = nextChapter(won);
  const stars = CHAPTERS.filter(chapter => chapter !== LAST_CHAPTER);
  const starsWon = stars.filter(({ id }) => won.includes(id)).length;
  return (
    <section className="story-map" aria-label="Map of the valley">
      <img src={valleyArt} width="1920" height="1087" alt="" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={trail(CHAPTERS)} />
        <polyline className="walked" points={trail(CHAPTERS.slice(0, CHAPTERS.indexOf(next) + 1))} />
      </svg>
      <p className="story-stars" role="img" aria-label={`${starsWon} of ${stars.length} stars`}>
        {stars.map(({ id }) => <img key={id} className={won.includes(id) ? '' : 'missing'} src={STAR} alt="" />)}
      </p>
      <ol>
        {CHAPTERS.map((chapter, index) => {
          const isWon = won.includes(chapter.id);
          const isLocked = !isOpen(chapter, won);
          const state = isWon ? 'won' : isLocked ? 'locked' : 'next';
          return (
            <li key={chapter.id} style={{ left: `${chapter.x}%`, top: `${chapter.y}%` }}>
              <button
                type="button"
                className={`story-stop ${state} ${chapter === LAST_CHAPTER ? 'last' : ''}`}
                aria-pressed={chapter === selected}
                aria-label={`Chapter ${index + 1}, ${chapter.title}${isWon ? ', won' : isLocked ? ', locked' : ''}`}
                disabled={isLocked}
                onClick={() => onSelect(chapter)}
              >
                {chapter.rivals.map(({ id }) => <img key={id} className="story-face" src={PORTRAITS[id]} alt="" />)}
                {isWon && <img className="story-mark" src={chapter === LAST_CHAPTER ? painted('relic-campaign-still') : STAR} alt="" />}
                {isLocked && <span className="story-mark"><Icon name="lock" /></span>}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default StoryMap;
