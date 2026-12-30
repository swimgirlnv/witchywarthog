import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AI_DIFFICULTY_LABELS } from '../../ai/difficulty';
import { characterById } from '../../ai/characters';
import { CHAPTERS, chapterOf, nextChapter, type Chapter } from '../../campaign';
import { loadStoryGame, useGameState } from '../../contexts/GameStateContext';
import { houseRule } from '../../houseRules';
import { useAuthUser, useMyProfile } from '../../profile/hooks';
import { KINGDOMS } from '../JoinGame/kingdoms';
import HallPage from '../JoinGame/HallPage';
import { PORTRAITS } from '../Kingdom/portrait';
import { kingdomTint } from '../Kingdom/kingdom';
import { avatarPicture } from '../Profile/Avatar';
import StoryMap from './StoryMap';
import { startChapter, useWonChapters } from './useStory';
import './Campaign.css';

const extrasOf = ({ rivals, headStart, gift }: Chapter) => [
  ...(headStart?.gold ? [`${rivals.length > 1 ? 'Each rival starts' : 'Your rival starts'} with ${headStart.gold} gold.`] : []),
  ...(headStart?.mana ? [`${rivals.length > 1 ? 'Each rival starts' : 'Your rival starts'} with ${headStart.mana} more mana.`] : []),
  ...(gift ? [`The stars give you ${gift} more mana.`] : []),
];

const ChapterPanel: React.FC<{ chapter: Chapter }> = ({ chapter }) => {
  const { startSoloGame, resumeStoryGame } = useGameState();
  const { profile } = useMyProfile(useAuthUser()?.uid ?? null);
  const navigate = useNavigate();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [savedGame] = useState(loadStoryGame);
  const [isReplacing, setIsReplacing] = useState(false);

  const hasSavedGame = savedGame !== null && !savedGame.gameEnded;
  const isUnderWay = hasSavedGame && chapterOf(savedGame) === chapter;
  const number = CHAPTERS.indexOf(chapter) + 1;
  const rivals = chapter.rivals.map(({ id, difficulty }) => ({ ...characterById(id), difficulty }));
  // The rivals play for their own kingdoms.
  const free = KINGDOMS.filter(({ name }) => !rivals.some(({ kingdom }) => kingdom === name));
  const kingdom = free.find(({ id }) => id === chosenId) ?? free.find(({ id }) => id === profile?.favoriteKingdom) ?? free[0];

  const handleStart = () => {
    // Only one game of the story is kept.
    if (hasSavedGame && !isReplacing) {
      setIsReplacing(true);
      return;
    }
    startChapter(startSoloGame, chapter, kingdom.name, profile?.displayName);
    navigate('/game');
  };
  const handleReturn = () => {
    resumeStoryGame();
    navigate('/game');
  };

  return (
    <section className="hall-panel hall-parchment story-chapter" aria-labelledby="chapter-title">
      <span className="story-number">Chapter {number} · {chapter.rounds} rounds</span>
      <h2 id="chapter-title">{chapter.title}</h2>
      <blockquote>
        <img src={avatarPicture('wise-warthog')} alt="The Witchy Warthog" />
        <p>{chapter.before}</p>
      </blockquote>
      <ul className="story-rivals">
        {rivals.map(rival => (
          <li key={rival.id} {...kingdomTint(rival.name)}>
            <img className="ww-portrait" src={PORTRAITS[rival.id]} alt="" />
            <span><strong>{rival.name}</strong>{rival.title}</span>
            <em>{AI_DIFFICULTY_LABELS[rival.difficulty]}</em>
          </li>
        ))}
      </ul>
      <div className="story-twist">
        {chapter.rules.map(houseRule).map(({ id, name, description }) => <p key={id}><strong>{name}</strong> {description}</p>)}
        {extrasOf(chapter).map(text => <p key={text}>{text}</p>)}
      </div>
      <div className="story-kingdoms" role="group" aria-label="Your kingdom">
        {free.map(({ id, name, emblem, color }) => (
          <button
            key={id}
            type="button"
            style={{ '--kingdom': color } as React.CSSProperties}
            aria-label={name}
            aria-pressed={id === kingdom.id}
            onClick={() => setChosenId(id)}
          >
            <img src={emblem} alt="" />
          </button>
        ))}
        <span>{kingdom.name}</span>
      </div>
      {isReplacing && <p className="story-warning" role="alert">{isUnderWay ? 'This game' : chapterOf(savedGame!)?.title} in round {savedGame!.turnNumber} will be lost.</p>}
      <div className="story-buttons">
        {isUnderWay && <button type="button" className="hall-btn" onClick={handleReturn}>Go on in round {savedGame.turnNumber}</button>}
        <button type="button" className={`hall-btn ${isUnderWay ? 'story-quiet' : ''}`} onClick={handleStart}>
          {isReplacing ? 'Replace it and begin' : isUnderWay ? 'Start over' : `Begin chapter ${number}`}
        </button>
      </div>
    </section>
  );
};

const StoryPage: React.FC = () => {
  const { won, failed } = useWonChapters();
  const [picked, setPicked] = useState<Chapter | null>(null);
  const chapter = picked ?? nextChapter(won ?? []);
  return (
    <HallPage
      title="The Stolen Hat"
      scene="valley"
      subtitle="Nine stars, one hat and a very smug unicorn"
      aside={<Link to="/join" className="hall-back">← Back to games</Link>}
    >
      {failed && <p className="hall-error" role="alert">Your progress could not be loaded. Check your connection and open this page again.</p>}
      {won && (
        <div className="story">
          <StoryMap won={won} selected={chapter} onSelect={setPicked} />
          <ChapterPanel key={chapter.id} chapter={chapter} />
        </div>
      )}
    </HallPage>
  );
};

export default StoryPage;
