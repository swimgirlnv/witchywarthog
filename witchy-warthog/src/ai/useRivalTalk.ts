import { useCallback, useState } from 'react';
import { useGameState, type GameState } from '../contexts/GameStateContext';
import { bidRemark, remarkOn } from './remarks';

export interface Said {
  id: number;
  playerId: string;
  line: string;
  round: number;
  // The wizard they are bidding for, when they say it in a duel.
  wizardId?: string;
}

const KEEP = 30;

// How long it takes to notice a line and read it at an easy pace.
export const readingTime = (line: string) => Math.min(4500, Math.max(2200, 1300 + 45 * line.length));

interface Talk {
  state: GameState;
  said: Said[];
  // Whether the last line belongs to what is on the board right now.
  isFresh: boolean;
}

const listen = (talk: Talk, state: GameState): Talk => {
  const isSameGame = talk.state.startedAt === state.startedAt;
  const said = isSameGame ? talk.said : [];
  const last = said[said.length - 1];
  const add = (remark: { playerId: string; line: string }, wizardId?: string): Talk => ({
    state,
    said: [...said, { ...remark, id: (last?.id ?? 0) + 1, round: state.turnNumber, wizardId }].slice(-KEEP),
    isFresh: true,
  });

  const { duel } = state;
  if (duel) {
    // One line in each duel, from the first rival who bids. A line for every bid would go by unread.
    const remark = last?.wizardId === duel.wizardId ? null : bidRemark(state, duel);
    return remark ? add(remark, duel.wizardId) : { state, said, isFresh: false };
  }
  const remark = isSameGame ? remarkOn(talk.state, state) : null;
  return remark ? add(remark) : { state, said, isFresh: false };
};

// Everything the AI rivals have said since the board was opened, and whether the last line may be skipped.
export const useRivalTalk = () => {
  const { gameState } = useGameState();
  const [talk, setTalk] = useState<Talk>(() => listen({ state: gameState, said: [], isFresh: false }, gameState));
  const [skippedId, setSkippedId] = useState(0);
  // During rendering, so that a new line is known before the next AI move is timed.
  const current = talk.state === gameState ? talk : listen(talk, gameState);
  if (current !== talk) setTalk(current);

  const { said, isFresh } = current;
  const last: Said | undefined = said[said.length - 1];
  const lastId = last?.id ?? 0;
  const skip = useCallback(() => setSkippedId(lastId), [lastId]);
  return { said, last, isFresh, isSkipped: Boolean(last) && skippedId === lastId, skip };
};

export type RivalTalk = ReturnType<typeof useRivalTalk>;
