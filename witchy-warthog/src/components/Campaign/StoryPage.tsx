import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CHAPTERS, chapterOf, chapterOptions, nextChapter, type Chapter } from '../../campaign';
import { loadStoryGame, useGameState } from '../../contexts/GameStateContext';
import HallPage from '../JoinGame/HallPage';
import QuestPanel from '../Quest/QuestPanel';
import StoryMap from './StoryMap';
import { useWonChapters } from './useStory';
import './Campaign.css';

const StoryPage: React.FC = () => {
  const { won, failed } = useWonChapters();
  const { resumeStoryGame } = useGameState();
  const [savedGame] = useState(loadStoryGame);
  const [picked, setPicked] = useState<Chapter | null>(null);
  const chapter = picked ?? nextChapter(won ?? []);
  const number = CHAPTERS.indexOf(chapter) + 1;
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
          <QuestPanel
            key={chapter.id}
            quest={chapter}
            options={chapterOptions(chapter)}
            label={`Chapter ${number} · ${chapter.rounds} rounds`}
            beginLabel={`Begin chapter ${number}`}
            savedGame={savedGame}
            savedQuest={savedGame ? chapterOf(savedGame) : undefined}
            onResume={resumeStoryGame}
          />
        </div>
      )}
    </HallPage>
  );
};

export default StoryPage;
