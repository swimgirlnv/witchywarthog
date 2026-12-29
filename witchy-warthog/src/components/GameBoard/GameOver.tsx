import React from 'react';
import { useNavigate } from 'react-router-dom';
import { isSoloGame, useGameState } from '../../contexts/GameStateContext';
import { calculateFinalScores } from '../../scoring';
import GameRewards from '../Profile/GameRewards';
import { SCORE_LABELS } from '../Player/ScoreDetails';
import GameRecap from '../Recap/GameRecap';
import Confetti from '../Progress/Confetti';
import { kingdomOf, kingdomTint } from '../Kingdom/kingdom';
import SoundButtons from '../../sound/SoundButtons';
import { useOpeningSound } from '../../sound/sound';
import '../Progress/Progress.css';

// The reveal starts as the curtain lifts, and goes from last place to first.
const CURTAIN_MS = 1500;
const ROW_MS = 450;
const wait = (ms: number) => ({ '--wait': `${ms}ms` }) as React.CSSProperties;

// The reveal is for players who saw the game end, not for those who come back to the scores later.
const GameOver: React.FC<{ isReveal: boolean }> = ({ isReveal }) => {
  const { gameState } = useGameState();
  const navigate = useNavigate();
  const scores = calculateFinalScores(gameState);
  const winners = scores.filter(({ rank }) => rank === 1).map(({ player }) => player.name);
  const winnerWait = CURTAIN_MS + scores.length * ROW_MS;
  useOpeningSound('gameOver', 0, isReveal);
  useOpeningSound('victory', winnerWait, isReveal);

  return (
    <main className={`ww-board ww-game-over ${isReveal ? 'ww-reveal' : ''}`}>
      {isReveal && (
        <div className="ww-curtain" aria-hidden="true">
          <strong>The game is over</strong>
          <span>Counting the victory points…</span>
        </div>
      )}
      {isReveal && <Confetti delayMs={winnerWait} />}
      <div className="ww-mat">
        <SoundButtons />
        <h1 className="ww-revealed" style={wait(winnerWait)}>{winners.join(' and ')} {winners.length > 1 ? 'win' : 'wins'}!</h1>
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
              {scores.map(({ player, score, rank }, index) => (
                <tr key={player.id} className={`ww-revealed ${rank === 1 ? 'winner' : ''}`} data-kingdom={kingdomOf(player.name)?.id} style={{ ...kingdomTint(player.name).style, ...wait(CURTAIN_MS + (scores.length - 1 - index) * ROW_MS) }}>
                  <th scope="row">{rank === 1 ? '🏆' : `${rank}.`} {kingdomOf(player.name) && <img src={kingdomOf(player.name)!.emblem} alt="" />}{player.name}</th>
                  {SCORE_LABELS.map(([key]) => <td key={key}>{score[key]}</td>)}
                  <td><strong>{score.total} VP</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <GameRecap waitMs={isReveal ? winnerWait + ROW_MS : 0} />
        <GameRewards />
        {isSoloGame(gameState) && (
          <button type="button" className="ww-confirm" onClick={() => navigate('/solo')}>New Solo Game</button>
        )}
      </div>
    </main>
  );
};

export default GameOver;
