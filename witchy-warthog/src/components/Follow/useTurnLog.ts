import { useEffect, useRef, useState } from 'react';
import { useGameState, type GameState } from '../../contexts/GameStateContext';
import { dungeonEnding, publicRecap, turnKey } from '../../follow';
import { isPickingStart } from '../../spellEffects';
import { noticeProgress, type Seen } from '../../progress';

export interface LoggedTurn {
  key: string;
  playerId: string;
  pieces: string[];
}

interface Log {
  // The turns of the others since your own last one, oldest first.
  turns: LoggedTurn[];
  // How the dungeon trip of the turn being played ended.
  ending: { turn: string; text: string } | null;
}

// Remembers what the others did, for players who looked away.
export const useTurnLog = (isLoading: boolean) => {
  const { gameState, activeRoomCode, viewerPlayerId } = useGameState();
  const seen = useRef<Seen | null>(null);
  const previous = useRef<GameState | null>(null);
  const [log, setLog] = useState<Log>({ turns: [], ending: null });

  useEffect(() => {
    if (isLoading || !viewerPlayerId) return;
    const before = seen.current;
    const noticed = noticeProgress(before, `${activeRoomCode ?? 'here'} ${gameState.startedAt ?? ''}`, gameState);
    seen.current = noticed.seen;
    const last = previous.current;
    previous.current = gameState;
    if (!before || !noticed.progress) {
      setLog({ turns: [], ending: null });
      return;
    }

    const ending = last && dungeonEnding(last, gameState);
    if (ending) setLog(current => ({ ...current, ending: { turn: turnKey(last), text: ending } }));

    const { turn } = noticed.progress;
    if (!turn) return;
    const { turnStart } = before;
    // After a gap there is no telling which of the turns did what.
    const isOneTurn = noticed.seen.turn - before.turn === 1 && !isPickingStart(turnStart);
    const pieces = isOneTurn ? publicRecap(turnStart, gameState, turn.fromId) : [];
    setLog(current => ({
      ...current,
      turns: turn.fromId === viewerPlayerId ? []
        : pieces.length > 0 ? [...current.turns, { key: turnKey(turnStart), playerId: turn.fromId, pieces }] : current.turns,
    }));
  }, [activeRoomCode, gameState, isLoading, viewerPlayerId]);

  return { turns: log.turns, ending: log.ending?.turn === turnKey(gameState) ? log.ending.text : null };
};
