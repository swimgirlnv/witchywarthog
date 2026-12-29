import React from 'react';
import { useNavigate } from 'react-router-dom';
import { isSoloGame, useGameState } from '../../contexts/GameStateContext';
import { calculateFinalScores } from '../../scoring';
import GameRewards from '../Profile/GameRewards';
import { SCORE_LABELS } from '../Player/ScoreDetails';

const GameOver: React.FC = () => {
  const { gameState } = useGameState();
  const navigate = useNavigate();
  const scores = calculateFinalScores(gameState);
  const winners = scores.filter(({ rank }) => rank === 1).map(({ player }) => player.name);

  return (
    <main className="ww-board ww-game-over">
      <div className="ww-mat">
        <h1>{winners.join(' and ')} {winners.length > 1 ? 'win' : 'wins'}!</h1>
        <p>A deck ran out and the round is finished. Ties go to whoever has the most mana.</p>
        <div className="ww-score-scroll">
          <table className="ww-scores">
            <thead>
              <tr>
                <th scope="col">Player</th>
                {SCORE_LABELS.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {scores.map(({ player, score, rank }) => (
                <tr key={player.id} className={rank === 1 ? 'winner' : ''}>
                  <th scope="row">{rank === 1 ? '🏆' : `${rank}.`} {player.name}</th>
                  {SCORE_LABELS.map(([key]) => <td key={key}>{score[key]}</td>)}
                  <td><strong>{score.total} VP</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <GameRewards />
        {isSoloGame(gameState) && (
          <button type="button" className="ww-confirm" onClick={() => navigate('/solo')}>New Solo Game</button>
        )}
      </div>
    </main>
  );
};

export default GameOver;
