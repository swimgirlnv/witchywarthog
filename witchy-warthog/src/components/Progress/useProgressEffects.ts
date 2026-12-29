import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { emptyDeck, noticeProgress, turnsAfterThis, type Progress, type Seen } from '../../progress';
import type { GameState } from '../../contexts/GameStateContext';

export interface Banner {
  id: number;
  title: string;
  text: string;
  tone: 'turn' | 'final';
}

// A small note pinned to a player's area or to a deck.
export interface Note {
  id: number;
  // The data-progress value of the element that it points at.
  anchor: string;
  title: string;
  pieces?: string[];
  text?: string;
}

const BANNER_MS = 2000;
const FINAL_BANNER_MS = 3800;
const NOTE_MS = 2800;
const DECK_NOTE_MS = 5000;
const SPARK_MS = 550;

const DECK_CARD = { towers: 'tower', wizards: 'wizard', familiars: 'familiar', spells: 'spell' };

const findAnchor = (anchor: string) => document.querySelector(`[data-progress="${CSS.escape(anchor)}"]`);

const prefersLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// On small screens the rivals don't all fit, so bring the one who is playing into view.
const showRival = (playerId: string) => {
  const rival = findAnchor(`player-${playerId}`);
  const row = rival?.closest('.ww-rivals');
  if (rival && row) row.scrollLeft += rival.getBoundingClientRect().left - row.getBoundingClientRect().left;
};

// Passes a spark from the player who finished to the player who is next.
const passSpark = (fromId: string, toId: string) => {
  const from = findAnchor(`player-${fromId}`)?.getBoundingClientRect();
  const to = findAnchor(`player-${toId}`)?.getBoundingClientRect();
  if (!from || !to || prefersLessMotion()) return;
  const spark = document.createElement('div');
  spark.className = 'ww-spark';
  spark.setAttribute('aria-hidden', 'true');
  document.body.append(spark);
  // The middle of the part near the top, because a player's own area can be taller than the screen.
  const at = (rect: DOMRect, scale: number) =>
    `translate(${rect.left + rect.width / 2}px, ${Math.min(rect.top + 30, window.innerHeight - 30)}px) scale(${scale})`;
  const flight = spark.animate(
    [{ transform: at(from, 0.5) }, { transform: at(to, 1.3) }],
    { duration: SPARK_MS, easing: 'ease-in-out' },
  );
  flight.onfinish = () => spark.remove();
  flight.oncancel = () => spark.remove();
};

const describeBanner = (state: GameState, progress: Progress, viewerId: string | null): Omit<Banner, 'id'> | null => {
  const active = state.players[state.currentPlayerIndex];
  const isViewer = active.id === viewerId;
  const deck = emptyDeck(state);
  const turnsLeft = turnsAfterThis(state);

  if (progress.finalRound && deck) {
    const ending = turnsLeft === 0
      ? 'The game ends after this turn.'
      : `The game ends after ${state.players[state.players.length - 1].id === viewerId ? 'your' : `${state.players[state.players.length - 1].name}'s`} turn.`;
    return {
      title: 'Final round!',
      text: `The last ${DECK_CARD[deck]} is taken. ${progress.turn && isViewer ? 'It is your last turn. ' : ''}${ending}`,
      tone: 'final',
    };
  }
  // Everyone on one screen needs to know who to hand it to.
  if (!progress.turn || (viewerId && !isViewer) || state.players.length === 1) return null;
  return {
    title: isViewer ? 'Your turn' : `${active.name}'s turn`,
    text: deck ? 'This is your last turn of the game' : `Round ${state.turnNumber}`,
    tone: deck ? 'final' : 'turn',
  };
};

// Watches the game and says which effects to show. Each plays once, for people who are looking at the page.
export const useProgressEffects = () => {
  const { gameState, activeRoomCode, viewerPlayerId, roomStatus } = useGameState();
  const isLoading = Boolean(activeRoomCode) && (roomStatus === 'loading' || roomStatus === 'gone');
  const seen = useRef<Seen | null>(null);
  const nextId = useRef(1);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const [banner, setBanner] = useState<Banner | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [justEnded, setJustEnded] = useState(false);

  // Before painting, so that the final scores don't flash up ahead of their reveal.
  useLayoutEffect(() => {
    if (isLoading) return;
    const after = (ms: number, run: () => void) => {
      const timer = setTimeout(() => { timers.current.delete(timer); run(); }, ms);
      timers.current.add(timer);
    };

    const noticed = noticeProgress(seen.current, `${activeRoomCode ?? 'here'} ${gameState.startedAt ?? ''}`, gameState);
    seen.current = noticed.seen;
    const { progress } = noticed;
    if (!progress || document.hidden) return;

    if (progress.ended) {
      setJustEnded(true);
      return;
    }

    const nextBanner = describeBanner(gameState, progress, viewerPlayerId);
    if (nextBanner) {
      const id = nextId.current++;
      setBanner({ id, ...nextBanner });
      after(nextBanner.tone === 'final' ? FINAL_BANNER_MS : BANNER_MS, () => setBanner(current => (current?.id === id ? null : current)));
    }

    const addNote = (note: Omit<Note, 'id'>, ms: number) => {
      const id = nextId.current++;
      setNotes(current => [...current.filter(({ anchor }) => anchor !== note.anchor), { id, ...note }]);
      after(ms, () => setNotes(current => current.filter(other => other.id !== id)));
    };
    const { turn } = progress;
    if (turn && viewerPlayerId && turn.fromId !== turn.toId) {
      showRival(turn.toId);
      passSpark(turn.fromId, turn.toId);
      if (turn.recap.length > 0) {
        addNote({
          anchor: `player-${turn.fromId}`,
          title: turn.fromId === viewerPlayerId ? 'Your turn is over' : 'Turn over',
          pieces: turn.recap,
        }, NOTE_MS);
      }
    }
    progress.lowDecks.filter(({ left }) => left > 0).forEach(({ name, left }) => addNote({
      anchor: `deck-${name}`,
      title: left === 1 ? `Only 1 ${DECK_CARD[name]} left` : `Only ${left} ${name} left`,
      text: 'Taking the last one starts the final round.',
    }, DECK_NOTE_MS));
  }, [activeRoomCode, gameState, isLoading, viewerPlayerId]);

  useEffect(() => {
    const pending = timers.current;
    return () => { pending.forEach(clearTimeout); pending.clear(); };
  }, []);

  return { banner, notes, justEnded };
};

// Shows in the browser tab when it is your turn, for players who are looking at something else.
export const useTurnTitle = (isYourTurn: boolean) => {
  useEffect(() => {
    if (!isYourTurn) return;
    const title = document.title;
    document.title = `⭐ Your turn! ${title}`;
    return () => { document.title = title; };
  }, [isYourTurn]);
};
