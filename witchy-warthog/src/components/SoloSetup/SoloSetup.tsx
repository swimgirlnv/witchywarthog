import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AI_DIFFICULTIES, AI_DIFFICULTY_HINTS, AI_DIFFICULTY_LABELS, MAX_AI_PLAYERS, MIN_AI_PLAYERS, type AiDifficulty,
} from '../../ai/difficulty';
import { useGameState } from '../../contexts/GameStateContext';
import { KINGDOMS } from '../JoinGame/JoinGame';
import '../JoinGame/JoinGame.css';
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
    <div className="join-game">
      <div className="setup-panel">
        <div className="setup-header">
          <img src="/witchy-warthog-face-right.png" alt="Witchy Warthog" className="setup-mascot" />
          <div>
            <h1 className="setup-title">Solo Game</h1>
            <p className="setup-subtitle">Friends busy? Take on the computer instead</p>
          </div>
        </div>

        <section className="solo-section">
          <h3 className="lobby-section-heading" id="solo-count-label">AI Players</h3>
          <div className="solo-options" role="group" aria-labelledby="solo-count-label">
            {AI_COUNTS.map(count => (
              <button
                key={count}
                className={`solo-option ${count === aiCount ? 'selected' : ''}`}
                aria-pressed={count === aiCount}
                onClick={() => setAiCount(count)}
              >
                {count}
              </button>
            ))}
          </div>
        </section>

        <section className="solo-section">
          <h3 className="lobby-section-heading" id="solo-difficulty-label">Difficulty</h3>
          <div className="solo-options" role="group" aria-labelledby="solo-difficulty-label">
            {AI_DIFFICULTIES.map(level => (
              <button
                key={level}
                className={`solo-option solo-difficulty ${level === sharedDifficulty ? 'selected' : ''}`}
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
              <p className="solo-note">Or set each rival on its own:</p>
              <div className="lobby-player-list">
                {rivals.map((kingdom, index) => (
                  <label key={index} className="lobby-player-row">
                    <span className="lobby-player-name">{kingdom.emblem} {kingdom.name}</span>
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

        <section className="solo-section">
          <h3 className="lobby-section-heading">Your Kingdom</h3>
          <div className="kingdom-grid">
            {KINGDOMS.map(kingdom => {
              const isSelected = kingdom.id === kingdomId;
              return (
                <button
                  key={kingdom.id}
                  className={`kingdom-tile ${isSelected ? 'selected' : ''}`}
                  style={isSelected ? { borderColor: kingdom.color, background: `${kingdom.color}22` } : {}}
                  aria-pressed={isSelected}
                  onClick={() => setKingdomId(kingdom.id)}
                >
                  <span className="kingdom-emblem">{kingdom.emblem}</span>
                  <span className="kingdom-name" style={isSelected ? { color: kingdom.color } : {}}>{kingdom.name}</span>
                  <span className="kingdom-desc">{kingdom.description}</span>
                </button>
              );
            })}
          </div>
        </section>

        <button className="start-btn ready" onClick={handleStart}>⚔️ Begin the Journey!</button>
      </div>
    </div>
  );
};

export default SoloSetup;
