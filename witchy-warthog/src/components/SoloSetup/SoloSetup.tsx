import React, { useState } from 'react';
import { useAuthUser, useMyProfile } from '../../profile/hooks';
import { Link, useNavigate } from 'react-router-dom';
import {
  AI_DIFFICULTIES, AI_DIFFICULTY_HINTS, AI_DIFFICULTY_LABELS, MAX_AI_PLAYERS, MIN_AI_PLAYERS, type AiDifficulty,
} from '../../ai/difficulty';
import { inviteGuests } from '../../ai/characters';
import { loadSoloGame, useGameState } from '../../contexts/GameStateContext';
import { kingdomTint } from '../Kingdom/kingdom';
import { PORTRAITS } from '../Kingdom/portrait';
import type { HouseRuleId } from '../../houseRules';
import LearningPicker from './LearningPicker';
import HouseRulePicker from '../HouseRules/HouseRulePicker';
import LengthPicker from '../HouseRules/LengthPicker';
import FriendlyPicker from '../JoinGame/FriendlyPicker';
import HallPage from '../JoinGame/HallPage';
import KingdomPicker from '../JoinGame/KingdomPicker';
import { KINGDOMS } from '../JoinGame/kingdoms';
import './SoloSetup.css';

const AI_COUNTS = Array.from({ length: MAX_AI_PLAYERS - MIN_AI_PLAYERS + 1 }, (_, index) => MIN_AI_PLAYERS + index);

const SoloSetup: React.FC = () => {
  const [kingdomId, setKingdomId] = useState(KINGDOMS[0].id);
  const [friendly, setFriendly] = useState(false);
  const [learning, setLearning] = useState(false);
  const [aiCount, setAiCount] = useState(MIN_AI_PLAYERS);
  // One entry per possible opponent, so lowering the count and raising it again keeps the choices.
  const [difficulties, setDifficulties] = useState<AiDifficulty[]>(() => Array(MAX_AI_PLAYERS).fill('medium'));
  // Who shows up, one from each kingdom. Whoever is from your own kingdom stays home.
  const [guests, setGuests] = useState(inviteGuests);
  const [houseRules, setHouseRules] = useState<HouseRuleId[]>([]);
  const { startSoloGame, resumeSoloGame } = useGameState();
  const [savedGame] = useState(loadSoloGame);
  const hasSavedGame = savedGame !== null && !savedGame.gameEnded;
  const [isReplacing, setIsReplacing] = useState(false);
  const { profile } = useMyProfile(useAuthUser()?.uid ?? null);
  const navigate = useNavigate();

  const ownKingdom = KINGDOMS.find(kingdom => kingdom.id === kingdomId)!.name;
  const rivals = guests.filter(guest => guest.kingdom !== ownKingdom).slice(0, aiCount);
  const sharedDifficulty = difficulties.slice(0, aiCount).every(level => level === difficulties[0]) ? difficulties[0] : null;

  const setDifficulty = (index: number, level: AiDifficulty) =>
    setDifficulties(previous => previous.map((current, i) => (i === index ? level : current)));

  const handleReturn = () => {
    resumeSoloGame();
    navigate('/game');
  };

  const handleStart = () => {
    // Only one solo game is kept.
    if (hasSavedGame && !isReplacing) {
      setIsReplacing(true);
      return;
    }
    startSoloGame(
      ownKingdom,
      rivals.map((rival, index) => ({ name: rival.name, difficulty: difficulties[index] })),
      profile?.displayName,
      { friendly, houseRules, learning },
    );
    navigate('/game');
  };

  return (
    <HallPage
      title="Solo game"
      scene="valley"
      subtitle="Friends busy? Take on the computer instead"
      aside={<Link to="/join" className="hall-back">← Back to games</Link>}
    >
      <div className="hall-columns">
        <KingdomPicker selectedId={kingdomId} onSelect={setKingdomId} />

        <section className="hall-panel solo-rivals" aria-labelledby="solo-rivals-heading">
          <h2 id="solo-rivals-heading">Your rivals</h2>

          <h3 id="solo-count-label">AI players</h3>
          <div className="solo-counts" role="group" aria-labelledby="solo-count-label">
            {AI_COUNTS.map(count => (
              <button
                key={count}
                type="button"
                className="solo-option"
                aria-pressed={count === aiCount}
                onClick={() => setAiCount(count)}
              >
                {count}
              </button>
            ))}
          </div>

          <h3 id="solo-difficulty-label">Difficulty</h3>
          <div className="solo-difficulties" role="group" aria-labelledby="solo-difficulty-label">
            {AI_DIFFICULTIES.map(level => (
              <button
                key={level}
                type="button"
                className="solo-option"
                aria-pressed={level === sharedDifficulty}
                onClick={() => setDifficulties(Array(MAX_AI_PLAYERS).fill(level))}
              >
                <strong>{AI_DIFFICULTY_LABELS[level]}</strong>
                <span>{AI_DIFFICULTY_HINTS[level]}</span>
              </button>
            ))}
          </div>

          <LengthPicker rules={houseRules} onChange={setHouseRules} />
          <LearningPicker value={learning} onChange={setLearning} />
          <FriendlyPicker value={friendly} onChange={setFriendly} />

          <div className="solo-guests-heading">
            <h3>Playing against</h3>
            <button type="button" className="solo-shuffle" onClick={() => setGuests(inviteGuests())}>Shuffle rivals</button>
          </div>
          <div className="lobby-player-list" aria-live="polite">
            {rivals.map((rival, index) => (
              <div key={rival.id} className="lobby-player-row solo-guest" {...kingdomTint(rival.name)}>
                <img className="ww-portrait solo-portrait" src={PORTRAITS[rival.id]} alt="" />
                <span className="solo-guest-text">
                  <strong>{rival.name}</strong>
                  <span>{rival.title}. {rival.style}.</span>
                </span>
                {aiCount > 1 && (
                  <select
                    className="solo-select"
                    aria-label={`Difficulty for ${rival.name}`}
                    value={difficulties[index]}
                    onChange={event => setDifficulty(index, event.target.value as AiDifficulty)}
                  >
                    {AI_DIFFICULTIES.map(level => (
                      <option key={level} value={level}>{AI_DIFFICULTY_LABELS[level]}</option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <HouseRulePicker value={houseRules} onChange={setHouseRules} />

      <footer className="hall-footer">
        <Link to="/first-game" className="hall-quiet-btn">Your first game</Link>
        {hasSavedGame && <button type="button" className="hall-quiet-btn" onClick={handleReturn}>Return to your saved game</button>}
        {isReplacing && <p role="alert">Your saved game in round {savedGame!.turnNumber} will be lost.</p>}
        <button type="button" className="hall-btn hall-start-btn" onClick={handleStart}>{isReplacing ? 'Replace it and begin' : 'Begin the journey!'}</button>
      </footer>
    </HallPage>
  );
};

export default SoloSetup;
