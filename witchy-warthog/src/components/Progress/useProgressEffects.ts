import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { callName } from '../../names';
import { useGameState } from '../../contexts/GameStateContext';
import { emptyDeck, noticeProgress, turnsAfterThis, type Progress, type Seen } from '../../progress';
import { REAGENT_LABELS } from '../../cardLists/reagents';
import { hasRule, hatRule, houseRule, struckReagent } from '../../houseRules';
import { isFinalRound } from '../../rules';
import { remarkOn } from '../../ai/remarks';
import { readingTime } from '../../ai/useRivalTalk';
import type { GameState, Player } from '../../contexts/GameStateContext';
import { NIGHT_EFFECTS, wildNight } from '../../rules';
import { playMomentSounds, playTurnSound } from '../../sound/progressSounds';
import type { Flairs } from '../Flair/FlairContext';
import { BETWEEN_MOMENTS_MS, findAnchor, passSpark, playMoments } from './magic';
import { loadSchoolEffects } from './schoolEffects';
import { useBoardInView } from './useBoardInView';

export interface Banner {
  id: number;
  title: string;
  text: string;
  tone: 'turn' | 'final';
  // The name of the player it is about, for the color.
  kingdom?: string;
}

// A small note pinned to a player's area or to a deck.
export interface Note {
  id: number;
  // The data-progress value of the element that it points at.
  anchor: string;
  title?: string;
  // What an AI rival says.
  quote?: { player: Player; line: string };
  pieces?: string[];
  kingdom?: string;
  text?: string;
  // When it goes away.
  until: number;
}

const ACHIEVEMENT_TITLE = 'Achievement!';
const BANNER_MS = 2000;
const FINAL_BANNER_MS = 3800;
const NOTE_MS = 2800;
// The game waits until a line can be read, and then it stays a little longer.
const QUOTE_EXTRA_MS = 3000;
const DECK_NOTE_MS = 5000;
// A card lands before the turn moves on.
const SPARK_WAIT_MS = 600;
const RIVAL_NEWS_MS = 10 * 1000;

const DECK_CARD = { towers: 'tower', wizards: 'wizard', familiars: 'familiar', spells: 'spell' };

// On small screens the rivals don't all fit, so bring the one who is playing into view.
const showRival = (playerId: string) => {
  const tile = findAnchor(`player-${playerId}`);
  // With their familiar, if they have one.
  const rival = tile?.closest('.ww-rival-seat') ?? tile;
  const row = rival?.closest('.ww-rivals');
  if (rival && row) row.scrollLeft += rival.getBoundingClientRect().left - row.getBoundingClientRect().left;
};

// What a twist brings this round.
const twistNews = (state: GameState) => {
  const { houseRules, startedAt = 0, turnNumber } = state;
  const hatNews = houseRules?.includes('wildHat') && (turnNumber === 1 || hatRule(turnNumber) !== hatRule(turnNumber - 1))
    ? `The hat brings ${houseRule(hatRule(turnNumber)).name}` : '';
  const strike = hasRule(state, 'storm') ? `Lightning strikes ${REAGENT_LABELS[struckReagent(startedAt, turnNumber)]}` : '';
  const night = wildNight(state);
  // The effect ends in a full stop, so it comes last.
  const nightNews = night ? `${NIGHT_EFFECTS[night].name}! ${NIGHT_EFFECTS[night].effect}` : '';
  return [hatNews, strike, nightNews].filter(Boolean).join('. ');
};

const describeBanner = (state: GameState, progress: Progress, viewerId: string | null): Omit<Banner, 'id'> | null => {
  const active = state.players[state.currentPlayerIndex];
  const isViewer = active.id === viewerId;
  const deck = emptyDeck(state);
  const isFinal = isFinalRound(state);
  const turnsLeft = turnsAfterThis(state);

  if (progress.finalRound) {
    const ending = turnsLeft === 0
      ? 'The game ends after this turn.'
      : `The game ends after ${state.players[state.players.length - 1].id === viewerId ? 'your' : `${callName(state.players[state.players.length - 1])}'s`} turn.`;
    return {
      title: 'Final round!',
      text: `${deck ? `The last ${DECK_CARD[deck]} is taken. ` : ''}${progress.turn && isViewer ? 'It is your last turn. ' : ''}${ending}`,
      tone: 'final',
    };
  }
  // Everyone on one screen needs to know who to hand it to.
  const achievement = progress.moments.find(moment => moment.kind === 'achievement' && moment.playerId === viewerId);
  if (achievement?.kind === 'achievement') {
    return { title: ACHIEVEMENT_TITLE, text: `${achievement.title}: ${achievement.points} VP`, tone: 'turn' };
  }
  if (!progress.turn || (viewerId && !isViewer) || state.players.length === 1) return null;
  return {
    title: isViewer ? 'Your turn' : `${callName(active)}'s turn`,
    text: isFinal ? 'This is your last turn of the game' : [`Round ${state.turnNumber}`, twistNews(state)].filter(Boolean).join('. '),
    tone: isFinal ? 'final' : 'turn',
    kingdom: active.name,
  };
};

// Watches the game and says which effects to show. Each plays once, for people who are looking at the page.
export const useProgressEffects = (flairs: Flairs) => {
  const { gameState, activeRoomCode, viewerPlayerId, watcherUid, roomStatus } = useGameState();
  const isLoading = Boolean(activeRoomCode) && (roomStatus === 'loading' || roomStatus === 'gone');
  const seen = useRef<Seen | null>(null);
  const nextId = useRef(1);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  // Read when an effect starts, so that a profile that loads or changes does not replay anything.
  const latestFlairs = useRef(flairs);
  latestFlairs.current = flairs;
  const whenBoardInView = useBoardInView();
  const [banner, setBanner] = useState<Banner | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const latestNotes = useRef<Note[]>([]);
  const [justEnded, setJustEnded] = useState(false);

  // Before painting, so that the final scores don't flash up ahead of their reveal.
  useLayoutEffect(() => {
    if (isLoading) return;
    const after = (ms: number, run: () => void) => {
      const timer = setTimeout(() => { timers.current.delete(timer); run(); }, ms);
      timers.current.add(timer);
    };

    const noticed = noticeProgress(seen.current, `${activeRoomCode ?? 'here'} ${gameState.startedAt ?? ''}`, gameState);
    const previous = seen.current;
    seen.current = noticed.seen;
    const { progress } = noticed;
    if (!progress) return;
    if (!progress.ended) playTurnSound(progress, viewerPlayerId);
    if (document.hidden) return;

    if (progress.ended) {
      setJustEnded(true);
      return;
    }

    const nextBanner = describeBanner(gameState, progress, viewerPlayerId);
    let announceAchievement: (() => void) | undefined;
    if (nextBanner) {
      const id = nextId.current++;
      const show = () => {
        setBanner({ id, ...nextBanner });
        after(nextBanner.tone === 'final' ? FINAL_BANNER_MS : BANNER_MS, () => setBanner(current => (current?.id === id ? null : current)));
      };
      if (nextBanner.title === ACHIEVEMENT_TITLE) announceAchievement = show;
      else show();
    }
    if (progress.moments.length > 0) {
      // Your own are worth waiting for, such as a medal from the dungeon. Old news about others is not.
      const isOwn = progress.moments.some(({ playerId }) => playerId === viewerPlayerId);
      whenBoardInView(() => {
        playMomentSounds(progress.moments, viewerPlayerId, BETWEEN_MOMENTS_MS);
        // An achievement is announced once the card, the spell and the medal have been seen.
        after(playMoments(progress.moments, viewerPlayerId, latestFlairs.current), () => announceAchievement?.());
      }, isOwn ? Infinity : RIVAL_NEWS_MS);
    }

    const addNote = (note: Omit<Note, 'id' | 'until'>, ms: number) => {
      const id = nextId.current++;
      // A rival isn't cut off by the summary of the same turn.
      const now = Date.now();
      const old = latestNotes.current.find(({ anchor, quote: line, until }) => anchor === note.anchor && line && until > now);
      const until = Math.max(now + ms, note.quote ? 0 : old?.until ?? 0);
      latestNotes.current = [...latestNotes.current.filter(({ anchor }) => anchor !== note.anchor), { id, quote: old?.quote, ...note, until }];
      setNotes(latestNotes.current);
      after(until - now, () => {
        latestNotes.current = latestNotes.current.filter(other => other.id !== id);
        setNotes(latestNotes.current);
      });
    };
    const { turn } = progress;
    const remark = previous && remarkOn(previous.latest, gameState);
    const speaker = remark && gameState.players.find(({ id }) => id === remark.playerId);
    const quote = speaker ? { quote: { player: speaker, line: remark.line } } : {};
    const quoteMs = remark ? readingTime(remark.line) + QUOTE_EXTRA_MS : 0;
    const isInRecap = Boolean(turn && speaker?.id === turn.fromId && turn.recap.length > 0);
    if (speaker && !isInRecap) addNote({ anchor: `player-${speaker.id}`, kingdom: speaker.name, ...quote }, quoteMs);
    if (turn && (viewerPlayerId || watcherUid) && turn.fromId !== turn.toId) {
      showRival(turn.toId);
      after(progress.moments.length > 0 ? SPARK_WAIT_MS : 0, () => passSpark(turn.fromId, turn.toId));
      if (turn.recap.length > 0) {
        addNote({
          anchor: `player-${turn.fromId}`,
          title: turn.fromId === viewerPlayerId ? 'What your turn brought' : 'Turn over',
          pieces: turn.recap,
          kingdom: gameState.players.find(({ id }) => id === turn.fromId)?.name,
          ...(isInRecap ? quote : {}),
        }, isInRecap ? quoteMs : NOTE_MS);
      }
    }
    progress.lowDecks.filter(({ left }) => left > 0).forEach(({ name, left }) => addNote({
      anchor: `deck-${name}`,
      title: left === 1 ? `Only 1 ${DECK_CARD[name]} left` : `Only ${left} ${name} left`,
      text: 'Taking the last one starts the final round.',
    }, DECK_NOTE_MS));
  }, [activeRoomCode, gameState, isLoading, viewerPlayerId, watcherUid, whenBoardInView]);

  useEffect(loadSchoolEffects, []);

  useEffect(() => {
    const pending = timers.current;
    return () => { pending.forEach(clearTimeout); pending.clear(); };
  }, []);

  return { banner, notes, justEnded };
};
