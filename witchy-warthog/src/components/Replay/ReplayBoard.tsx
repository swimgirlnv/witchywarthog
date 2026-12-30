import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { callName } from '../../names';
import { useGameState } from '../../contexts/GameStateContext';
import { nightfall } from '../../progress';
import { decidingStep, type Step } from '../../replay/course';
import { gainsOf, isKeyLesson, keyTurns, type Lesson, type Review } from '../../replay/review';
import { calculateFinalScores } from '../../scoring';
import { isPickingStart } from '../../spellEffects';
import { wildMagic } from '../../wildMagic';
import { fullName, kingdomOf, kingdomTint, useKingdomPage } from '../Kingdom/kingdom';
import { playerPicture } from '../Kingdom/portrait';
import LivingBoard from '../LivingBoard/LivingBoard';
import Achievements from '../Market/Achievements';
import Market from '../Market/Market';
import ReagentTracks from '../Market/ReagentTracks';
import PlayerStats from '../Player/PlayerStats';
import Tableau from '../Player/Tableau';
import SecretQuestCard from '../SecretQuest/SecretQuestCard';
import Icon from '../ui/Icon';
import PointsChart from './PointsChart';
import './Replay.css';

const cannotPick = () => {};

const LessonCard: React.FC<{ lesson: Lesson }> = ({ lesson }) => {
  if (!isKeyLesson(lesson)) return <p className="ww-replay-good"><Icon name="sparkle" /> As good as an expert’s choice.</p>;
  return (
    <div className="ww-replay-lesson">
      <Icon name="hat" />
      <div>
        <p><strong>An expert would {lesson.better}.</strong> <span className="ww-replay-loss">About {Math.round(lesson.loss)} VP better</span></p>
        <p>You chose to {lesson.yours}.</p>
        {lesson.reasons.length > 0 && <ul>{lesson.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>}
        {lesson.next && <p>Next turn: {lesson.next}.</p>}
      </div>
    </div>
  );
};

interface ReplayBoardProps {
  steps: Step[];
  at: number;
  onGo: (step: number) => void;
  viewerId: string;
  reviews: { reviews: Review[]; isDone: boolean };
}

// The board as it was when a turn began, with what was done on it and what an expert would have done.
const ReplayBoard: React.FC<ReplayBoardProps> = ({ steps, at, onGo, viewerId, reviews: { reviews, isDone } }) => {
  const { gameState } = useGameState();
  const navigate = useNavigate();
  const location = useLocation();
  // Whose cards are in the seat at the bottom.
  const [seatId, setSeatId] = useState(viewerId);
  const step = steps[at];
  const isEnd = step.playerId === null;
  const active = gameState.players.find(({ id }) => id === step.playerId);
  const seated = gameState.players.find(({ id }) => id === seatId) ?? gameState.players[0];
  const keys = useMemo(() => (isDone ? keyTurns(reviews) : []), [reviews, isDone]);
  const deciding = useMemo(() => decidingStep(steps), [steps]);
  const good = reviews.filter(({ lesson }) => lesson && !isKeyLesson(lesson)).length;
  const reviewed = reviews.filter(({ lesson }) => lesson).length;
  const lesson = reviews.find(review => review.step === at)?.lesson;
  // What a rival's turn was good for.
  const gains = useMemo(() => (active && active.id !== viewerId && steps[at].missing === 0 && steps[at + 1]?.playerId
    ? gainsOf(gameState, steps[at + 1].state, active.id) : []), [active, at, gameState, steps, viewerId]);
  const winners = isEnd && !gameState.endedEarly ? calculateFinalScores(gameState).filter(({ rank }) => rank === 1).map(({ player }) => callName(player)) : [];
  const picture = active && playerPicture(active);
  useKingdomPage(seated.name);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      // The slider moves by itself.
      if (event.target instanceof HTMLInputElement || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowLeft') onGo(Math.max(0, at - 1));
      if (event.key === 'ArrowRight') onGo(Math.min(steps.length - 1, at + 1));
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [at, onGo, steps.length]);

  const title = isEnd
    ? gameState.endedEarly ? 'The game ended early' : `${winners.join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}!`
    : isPickingStart(gameState) ? 'Before the first turn'
    : `Round ${gameState.turnNumber}, ${step.playerId === viewerId ? 'your' : `${callName(active!)}’s`} turn`;

  return (
    <main className="ww-board ww-replay">
      <LivingBoard night={nightfall(gameState)} wild={wildMagic(gameState)} />

      <section className="ww-mat ww-replay-panel" aria-label="Replay">
        <div className="ww-replay-top">
          <h1>Replay</h1>
          {isDone && reviewed > 0 && <p>Expert choices: <strong>{good} of {reviewed}</strong> turns</p>}
          {!isDone && <p role="status">An expert is looking over your turns…</p>}
          <button type="button" className="ww-secondary" onClick={() => (location.key === 'default' ? navigate('/join') : navigate(-1))}>Close</button>
        </div>

        <PointsChart steps={steps} at={at} onGo={onGo} viewerId={viewerId} marked={keys.map(key => key.step)} deciding={deciding?.index} />
        <input
          type="range"
          className="ww-replay-slider"
          min={0}
          max={steps.length - 1}
          value={at}
          onChange={event => onGo(Number(event.target.value))}
          aria-label="Turn"
          aria-valuetext={title}
        />

        {(keys.length > 0 || deciding) && (
          <ul className="ww-replay-keys" aria-label="Turns that mattered">
            {keys.map(key => (
              <li key={key.step}>
                <button type="button" aria-pressed={key.step === at} onClick={() => { setSeatId(viewerId); onGo(key.step); }}>
                  <Icon name="hat" /> Round {steps[key.step].state.turnNumber} <span>{Math.round(key.lesson!.loss)} VP missed</span>
                </button>
              </li>
            ))}
            {deciding && (
              <li>
                <button type="button" aria-pressed={deciding.index === at} onClick={() => onGo(deciding.index)}>
                  <Icon name="trophy" /> Round {steps[deciding.index].state.turnNumber} <span>{callName(gameState.players.find(({ id }) => id === deciding.winnerId)!)} took the lead for good</span>
                </button>
              </li>
            )}
          </ul>
        )}

        <div className="ww-replay-turn" {...kingdomTint(active?.name)}>
          <button type="button" className="ww-confirm" onClick={() => onGo(at - 1)} disabled={at === 0} aria-label="Previous turn">‹</button>
          <div className="ww-replay-story" aria-live="polite">
            <h2>{picture && <img className={picture.className} src={picture.src} alt="" />}{title}</h2>
            {step.story && <p>{step.story}</p>}
            {gains.length > 0 && <p className="ww-replay-gains">{gains.join(' ')}</p>}
            {step.missing > 0 && <p>{step.missing === 1 ? 'The next turn is' : `The next ${step.missing} turns are`} missing.</p>}
          </div>
          <button type="button" className="ww-confirm" onClick={() => onGo(at + 1)} disabled={isEnd} aria-label="Next turn">›</button>
        </div>
        {lesson && <LessonCard lesson={lesson} />}
      </section>

      <div className="ww-shared">
        <ReagentTracks />
        <Achievements />
      </div>
      <Market
        canAct={false}
        onPick={cannotPick}
        watched={step.takenId && active ? { cardId: step.takenId, by: active } : undefined}
        advisedId={isKeyLesson(lesson ?? null) ? lesson!.cardId : undefined}
      />

      <section className={`ww-mat ${seated === active ? 'active' : 'resting'}`} aria-label={`${callName(seated)}'s area`}>
        <div className="ww-replay-seats" role="group" aria-label="Whose cards to show">
          {gameState.players.map(player => (
            <button key={player.id} type="button" aria-pressed={player === seated} onClick={() => setSeatId(player.id)} {...kingdomTint(player.name)}>
              {playerPicture(player) && <img className={playerPicture(player)!.className} src={playerPicture(player)!.src} alt="" />}{callName(player)} <span>{step.points[player.id]} VP</span>
            </button>
          ))}
        </div>
        <div className="ww-mat-top">
          <h2>{kingdomOf(seated.name) && <img className="ww-mat-emblem" src={kingdomOf(seated.name)!.emblem} alt="" />}{fullName(seated)}</h2>
          <PlayerStats key={seated.id} player={seated} />
        </div>
        <SecretQuestCard player={seated} label="Secret quest" />
        <Tableau player={seated} />
      </section>
    </main>
  );
};

export default ReplayBoard;
