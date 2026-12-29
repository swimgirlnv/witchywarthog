import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AI_DIFFICULTIES, AI_DIFFICULTY_HINTS, AI_DIFFICULTY_LABELS, MAX_AI_PLAYERS, MIN_AI_PLAYERS, type AiDifficulty,
} from '../../ai/difficulty';
import { useGameState } from '../../contexts/GameStateContext';
import HallPage from '../JoinGame/HallPage';
import KingdomPicker from '../JoinGame/KingdomPicker';
import { KINGDOMS } from '../JoinGame/kingdoms';
import './SoloSetup.css';

const AI_COUNTS = Array.from({ length: MAX_AI_PLAYERS - MIN_AI_PLAYERS + 1 }, (_, index) => MIN_AI_PLAYERS + index);

const SoloSetup: React.FC = () => {
  const [kingdomId, setKingdomId] = useState(KINGDOMS[0].id);
  const [aiCount, setAiCount] = useState(MIN_AI_PLAYERS);
  // One entry per possible opponent, so lowering the count and raising it again keeps the choices.
  const [difficulties, setDifficulties] = useState<AiDifficulty[]>(() => Array(MAX_AI_PLAYERS).fill('medium'));
  const { startSoloGame } = useGameState();
  const navigate = useNavigate();

  const rivals = KINGDOMS.filter(kingdom => kingdom.id !== kingdomId).slice(0, aiCount);
  const sharedDifficulty = difficulties.slice(0, aiCount).every(level => level === difficulties[0]) ? difficulties[0] : null;

  const setDifficulty = (index: number, level: AiDifficulty) =>
    setDifficulties(previous => previous.map((current, i) => (i === index ? level : current)));

  const handleStart = () => {
    startSoloGame(
      KINGDOMS.find(kingdom => kingdom.id === kingdomId)!.name,
      rivals.map((kingdom, index) => ({ name: kingdom.name, difficulty: difficulties[index] })),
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

          {aiCount > 1 && (
            <>
              <h3>Or set each rival on its own</h3>
              <div className="lobby-player-list">
                {rivals.map((kingdom, index) => (
                  <label key={kingdom.id} className="lobby-player-row">
                    <span className="lobby-emblem" style={{ borderColor: kingdom.color }} aria-hidden="true"><img src={kingdom.emblem} alt="" /></span>
                    <span className="lobby-player-name">{kingdom.name}</span>
                    <select
                      className="solo-select"
                      value={difficulties[index]}
                      onChange={event => setDifficulty(index, event.target.value as AiDifficulty)}
                    >
                      {AI_DIFFICULTIES.map(level => (
                        <option key={level} value={level}>{AI_DIFFICULTY_LABELS[level]}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <footer className="hall-footer">
        <button type="button" className="hall-btn hall-start-btn" onClick={handleStart}>Begin the journey!</button>
      </footer>
    </HallPage>
  );
};

export default SoloSetup;
