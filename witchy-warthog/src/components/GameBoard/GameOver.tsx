import React from 'react';
import { ownName } from '../../names';
import { winnersLine } from '../../winners';
import { isQueen, isTeamGame } from '../../team';
import '../Team/Team.css';
import { Link, useNavigate } from 'react-router-dom';
import { isSoloGame, useGameState } from '../../contexts/GameStateContext';
import { calculateFinalScores, pointsOf } from '../../scoring';
import { chapterOf } from '../../campaign';
import { holidayOf } from '../../holidays';
import ChapterEnd from '../Campaign/ChapterEnd';
import DailyResult from '../Daily/DailyResult';
import HolidayEnd from '../Holiday/HolidayEnd';
import GameRewards from '../Profile/GameRewards';
import { SCORE_LABELS } from '../Player/ScoreDetails';
import GameRecap from '../Recap/GameRecap';
import Confetti from '../Progress/Confetti';
import { useFlairs } from '../Flair/FlairContext';
import { lastWord } from '../../ai/remarks';
import { kingdomBeside, kingdomOf, kingdomTint } from '../Kingdom/kingdom';
import ReplayLink from '../Replay/ReplayLink';
import SecretQuestReveal from '../SecretQuest/SecretQuestReveal';
import SoundButtons from '../../sound/SoundButtons';
import { useOpeningSound } from '../../sound/sound';
import { playerPicture } from '../Kingdom/portrait';
import Quote from '../Rival/Quote';
import Icon from '../ui/Icon';
import '../Progress/Progress.css';

// The reveal starts as the curtain lifts, and goes from last place to first.
const CURTAIN_MS = 1500;
const ROW_MS = 450;
const wait = (ms: number) => ({ '--wait': `${ms}ms` }) as React.CSSProperties;

// The reveal is for players who saw the game end, not for those who come back to the scores later.
const GameOver: React.FC<{ isReveal: boolean }> = ({ isReveal: justEnded }) => {
  const { gameState, viewerPlayerId, watcherUid } = useGameState();
  // Nobody won, so there is nothing to reveal.
  const { endedEarly } = gameState;
  const isReveal = justEnded && !endedEarly;
  const flairs = useFlairs();
  const navigate = useNavigate();
  const scores = calculateFinalScores(gameState);
  const columns: typeof SCORE_LABELS = scores.some(({ player }) => player.secretQuest) ? [...SCORE_LABELS, ['secretQuest', 'Secret quest']] : SCORE_LABELS;
  // What comes next is only for whoever played.
  const chapter = watcherUid ? undefined : chapterOf(gameState);
  const holiday = watcherUid ? undefined : holidayOf(gameState);
  const remark = endedEarly ? null : lastWord(gameState);
  const speaker = gameState.players.find(player => player.id === remark?.playerId);
  // Everyone at the table lost together, so nobody feels like confetti.
  const isDefeat = isTeamGame(gameState) && scores.some(({ player, rank }) => isQueen(player) && rank === 1);
  const winnerWait = CURTAIN_MS + scores.length * ROW_MS;
  useOpeningSound('gameOver', 0, isReveal);
  useOpeningSound('victory', winnerWait, isReveal && !isDefeat);

  return (
    <main className={`ww-board ww-game-over ${isReveal ? 'ww-reveal' : ''}`}>
      {isReveal && (
        <div className="ww-curtain" aria-hidden="true">
          <strong>The game is over</strong>
          <span>Counting the victory points…</span>
        </div>
      )}
      {isReveal && !isDefeat && <Confetti delayMs={winnerWait} />}
      <div className="ww-mat">
        <SoundButtons />
        <h1 className="ww-revealed" style={wait(winnerWait)}>{endedEarly ? 'The game ended early' : winnersLine(gameState)}</h1>
        {endedEarly && <p>It doesn’t count for stats, badges or Renown.</p>}
        {remark && speaker && (
          <div className="ww-last-word ww-revealed" style={wait(winnerWait + ROW_MS)}>
            <Quote player={speaker} line={remark.line} named />
          </div>
        )}
        {chapter && <ChapterEnd chapter={chapter} waitMs={isReveal ? winnerWait + 2 * ROW_MS : 0} />}
        {holiday && <HolidayEnd holiday={holiday} waitMs={isReveal ? winnerWait + 2 * ROW_MS : 0} />}
        <div className="ww-score-scroll">
          <table className="ww-scores">
            <thead>
              <tr>
                <th scope="col">Player</th>
                {columns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {scores.map(({ player, score, rank }, index) => (
                <tr key={player.id} className={`ww-revealed ${rank === 1 && !endedEarly ? 'winner' : ''}`} data-kingdom={kingdomOf(player.name)?.id} style={{ ...kingdomTint(player.name).style, ...wait(CURTAIN_MS + (scores.length - 1 - index) * ROW_MS) }}>
                  <th scope="row">{rank === 1 && !endedEarly ? <Icon name="trophy" /> : isTeamGame(gameState) ? '' : `${rank}.`} {playerPicture(player) && <img className={playerPicture(player)!.className} src={playerPicture(player)!.src} alt="" />}{ownName(player)}{player.id === viewerPlayerId && ' (you)'}{kingdomBeside(player) && <span className="ww-scores-kingdom"><i> · </i>{kingdomBeside(player)}</span>}{flairs[player.id] && <span className="player-title">{flairs[player.id].title}</span>}</th>
                  {columns.map(([key]) => <td key={key}>{score[key]}</td>)}
                  <td><strong>{score.total} VP</strong></td>
                </tr>
              ))}
              {isTeamGame(gameState) && (
                <tr className="ww-revealed team-total" style={wait(winnerWait)}>
                  {/* In one cell, so that a phone shows it without scrolling the table. */}
                  <th scope="row" colSpan={columns.length + 2}>Your team together: {pointsOf(scores).team} VP</th>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <SecretQuestReveal scores={scores} className="ww-revealed" style={wait(winnerWait)} />
        <ReplayLink />
        {!endedEarly && <GameRecap waitMs={isReveal ? winnerWait + ROW_MS : 0} />}
        {gameState.daily && !watcherUid && <DailyResult />}
        <GameRewards />
        {isSoloGame(gameState) && !watcherUid && !chapter && !holiday && !gameState.daily && (
          <button type="button" className="ww-confirm" onClick={() => navigate('/solo')}>New Solo Game</button>
        )}
        <Link to="/join" className="ww-back-to-games">Back to games</Link>
      </div>
    </main>
  );
};

export default GameOver;
