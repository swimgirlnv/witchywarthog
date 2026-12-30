import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AI_DIFFICULTY_LABELS } from '../../ai/difficulty';
import { characterById } from '../../ai/characters';
import { useGameState, type GameOptions, type GameState } from '../../contexts/GameStateContext';
import { houseRule } from '../../houseRules';
import { useAuthUser, useMyProfile } from '../../profile/hooks';
import type { Quest } from '../../quest';
import { KINGDOMS } from '../JoinGame/kingdoms';
import { PORTRAITS } from '../Kingdom/portrait';
import { kingdomTint } from '../Kingdom/kingdom';
import { avatarPicture } from '../Profile/Avatar';
import { startQuest } from './startQuest';
import './Quest.css';

const extrasOf = ({ rivals, headStart, gift }: Quest) => [
  ...(headStart?.gold ? [`${rivals.length > 1 ? 'Each rival starts' : 'Your rival starts'} with ${headStart.gold} gold.`] : []),
  ...(headStart?.mana ? [`${rivals.length > 1 ? 'Each rival starts' : 'Your rival starts'} with ${headStart.mana} more mana.`] : []),
  ...(gift ? [`The stars give you ${gift} more mana.`] : []),
];

interface Props {
  quest: Quest;
  options: GameOptions;
  // Above the title.
  label: string;
  beginLabel: string;
  // The game in this quest's place in the browser, which a new one would replace, and what it is called.
  savedGame: GameState | null;
  savedQuest?: Quest;
  onResume: () => void;
}

// What a chapter of the story or a holiday's challenge is about, with the way to begin it.
const QuestPanel: React.FC<Props> = ({ quest, options, label, beginLabel, savedGame, savedQuest, onResume }) => {
  const { startSoloGame } = useGameState();
  const { profile } = useMyProfile(useAuthUser()?.uid ?? null);
  const navigate = useNavigate();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [isReplacing, setIsReplacing] = useState(false);

  const openGame = savedGame && !savedGame.gameEnded ? savedGame : null;
  const isUnderWay = openGame !== null && savedQuest === quest;
  const rivals = quest.rivals.map(({ id, difficulty }) => ({ ...characterById(id), difficulty }));
  // The rivals play for their own kingdoms.
  const free = KINGDOMS.filter(({ name }) => !rivals.some(({ kingdom }) => kingdom === name));
  const kingdom = free.find(({ id }) => id === chosenId) ?? free.find(({ id }) => id === profile?.favoriteKingdom) ?? free[0];

  const handleStart = () => {
    // Only one of these games is kept.
    if (openGame && !isReplacing) {
      setIsReplacing(true);
      return;
    }
    startQuest(startSoloGame, quest, options, kingdom.name, profile?.displayName);
    navigate('/game');
  };
  const handleReturn = () => {
    onResume();
    navigate('/game');
  };

  return (
    <section className="hall-panel hall-parchment quest" aria-labelledby="quest-title">
      <span className="quest-label">{label}</span>
      <h2 id="quest-title">{quest.title}</h2>
      <blockquote>
        <img src={avatarPicture('wise-warthog')} alt="The Witchy Warthog" />
        <p>{quest.before}</p>
      </blockquote>
      <ul className="quest-rivals">
        {rivals.map(rival => (
          <li key={rival.id} {...kingdomTint(rival.name)}>
            <img className="ww-portrait" src={PORTRAITS[rival.id]} alt="" />
            <span><strong>{rival.name}</strong>{rival.title}</span>
            <em>{AI_DIFFICULTY_LABELS[rival.difficulty]}</em>
          </li>
        ))}
      </ul>
      <div className="quest-twist">
        {quest.rules.map(houseRule).map(({ id, name, description }) => <p key={id}><strong>{name}</strong> {description}</p>)}
        {extrasOf(quest).map(text => <p key={text}>{text}</p>)}
      </div>
      <div className="quest-kingdoms" role="group" aria-label="Your kingdom">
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
      {isReplacing && openGame && <p className="quest-warning" role="alert">{isUnderWay ? 'This game' : savedQuest?.title} in round {openGame.turnNumber} will be lost.</p>}
      <div className="quest-buttons">
        {isUnderWay && <button type="button" className="hall-btn" onClick={handleReturn}>Go on in round {openGame.turnNumber}</button>}
        <button type="button" className={`hall-btn ${isUnderWay ? 'quest-quiet' : ''}`} onClick={handleStart}>
          {isReplacing ? 'Replace it and begin' : isUnderWay ? 'Start over' : beginLabel}
        </button>
      </div>
    </section>
  );
};

export default QuestPanel;
