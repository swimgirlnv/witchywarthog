import React, { useEffect, useState } from 'react';
import { adviseTurn } from '../../ai/advice';
import { useGameState } from '../../contexts/GameStateContext';
import { hintFor, isHintGame, needsHints, OUTGROWN, type Hint } from '../../familiarHints';
import { COMPANIONS, type Companion as CompanionInfo } from '../../profile/familiars';
import { useAuthUser } from '../../profile/hooks';
import type { Outfit } from '../../profile/outfit';
import type { PlayerStats } from '../../profile/stats';
import { subscribeToStats } from '../../services/profiles';
import { useFlairs } from '../Flair/FlairContext';
import TableFamiliar from './TableFamiliar';
import { useLight } from './useLight';

// Keeps players company who haven't picked a familiar yet, for as long as they get hints.
const VISITOR = COMPANIONS[0];
const FAREWELL_MS = 6000;

// Whether the player still gets hints. Null until that is known.
const useNeedsHints = (isAsked: boolean) => {
  const user = useAuthUser();
  const uid = user?.uid;
  const [stats, setStats] = useState<PlayerStats | null>(null);
  useEffect(() => {
    setStats(null);
    if (!uid || !isAsked) return undefined;
    // Without the stats the familiar can still be petted.
    return subscribeToStats(uid, setStats, () => {});
  }, [uid, isAsked]);
  if (user === undefined || (user && !stats)) return null;
  return needsHints(stats);
};

interface Props {
  // The one the player picked, if any.
  familiar?: CompanionInfo;
  level: number;
  outfit?: Outfit;
  isAwake: boolean;
  points: number;
  // It is time for the player to choose an action.
  canAsk: boolean;
}

// Your own familiar at the table. In games against AI players, it has a hint for whoever is still learning.
const OwnFamiliar: React.FC<Props> = ({ familiar, level, outfit, isAwake, points, canAsk }) => {
  const { gameState, activeRoomCode, viewerPlayerId } = useGameState();
  const user = useAuthUser();
  const flairs = useFlairs();
  const hasHints = viewerPlayerId !== null && isHintGame(gameState, activeRoomCode);
  const isLearning = useNeedsHints(hasHints);
  const [hint, setHint] = useState<Hint | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  // It says goodbye to its hints once in each game.
  const [farewell, setFarewell] = useState<'due' | 'now' | 'done'>('due');

  // A hint is only good for the position it was given in.
  useEffect(() => { setHint(null); }, [gameState, canAsk]);
  useLight(hint && (isAnswered ? hint.answerLights : hint.nudgeLights));
  useEffect(() => {
    if (farewell !== 'now') return undefined;
    const timer = window.setTimeout(() => setFarewell('done'), FAREWELL_MS);
    return () => window.clearTimeout(timer);
  }, [farewell]);

  // The picked one arrives with the profile, so wait for that before sending the visitor.
  const isSettled = user === null || Boolean(viewerPlayerId && flairs[viewerPlayerId]);
  const companion = familiar ?? (hasHints && isLearning && isSettled ? VISITOR : undefined);
  if (!companion) return null;

  const handleAsk = () => {
    if (!hint) {
      const advice = adviseTurn(gameState);
      setHint(advice && hintFor(gameState, advice, companion.id));
      setIsAnswered(false);
    } else if (!isAnswered) setIsAnswered(true);
    else setHint(null);
  };
  const onAsk = !hasHints || !canAsk ? undefined
    : isLearning ? handleAsk
    : isLearning === false && farewell === 'due' ? () => setFarewell('now') : undefined;

  return (
    <TableFamiliar key={companion.id} familiar={companion} level={level} outfit={outfit} isAwake={isAwake} points={points} isOwn onAsk={onAsk}>
      {(hint || farewell === 'now') && (
        <div className="familiar-says">
          <p role="status">{!hint ? OUTGROWN : isAnswered ? hint.answer : hint.nudge}</p>
          {hint && !isAnswered && <button type="button" className="familiar-says-more" onClick={() => setIsAnswered(true)}>Show me</button>}
          <button type="button" className="familiar-says-close" aria-label="Close" onClick={() => { setHint(null); setFarewell('done'); }}>×</button>
        </div>
      )}
    </TableFamiliar>
  );
};

export default OwnFamiliar;
