import { useEffect, useRef, useState } from 'react';
import type { DungeonCard, Player } from '../../contexts/GameStateContext';
import { playSound } from '../../sound/sound';

// A card lies face down until the torch has reached it. In step with Dungeon.css.
const REVEAL_MS = 850;
// After that a monster lunges, and the last one gets time to do it before the torch goes out.
const LAST_STAND_MS = 1500;
const DARK_MS = 1500;

export type RunEnd = 'none' | 'dark' | 'over';

export const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const revealSound = ({ type, hits = 0 }: DungeonCard) => (type === 'treasure' || type === 'item' ? 'treasure' : hits > 0 ? 'hit' : 'confirm');

// Follows a trip through the dungeon card by card, including the card that ends it in defeat.
export const useRun = (player: Player, volume = 1) => {
  const drawn = player.dungeonDrawnThisExpedition;
  const foe = player.beatenBy;
  // A defeat puts all cards back in the deck, so remember what lay there.
  const before = useRef(drawn);
  if (!foe) before.current = drawn;
  const cards = foe ? [...before.current, foe] : drawn;

  // Cards that were there already don't have to be turned over again. If a trip and its defeat arrive at once, then
  // the monster that ended it still does.
  const [known] = useState(foe ? 0 : cards.length);
  const [shown, setShown] = useState(known);
  const [end, setEnd] = useState<RunEnd>('none');
  const count = cards.length;
  const newest = cards[count - 1];
  const latest = useRef({ newest, volume });
  latest.current = { newest, volume };

  useEffect(() => {
    if (count <= shown) {
      if (count < shown) setShown(count);
      return undefined;
    }
    const { newest: card, volume: loudness } = latest.current;
    const wait = isCalm() ? 0 : REVEAL_MS;
    playSound('torch', loudness * 0.8);
    playSound(revealSound(card), loudness, wait);
    if (card.type === 'monster') playSound('growl', loudness, wait);
    const timer = setTimeout(() => setShown(count), wait);
    return () => clearTimeout(timer);
  }, [count, shown]);

  const isBeaten = Boolean(foe);
  const isShown = shown >= count;
  useEffect(() => {
    if (!isBeaten) {
      setEnd('none');
      return undefined;
    }
    if (!isShown || end === 'over') return undefined;
    const isDark = end === 'dark';
    if (isDark) playSound('defeat', latest.current.volume);
    const timer = setTimeout(() => setEnd(isDark ? 'over' : 'dark'), isDark ? DARK_MS : LAST_STAND_MS);
    return () => clearTimeout(timer);
  }, [isBeaten, isShown, end]);

  const seen = cards.slice(0, shown);
  return {
    cards,
    seen,
    hits: seen.reduce((sum, { hits = 0 }) => sum + hits, 0),
    // The place of the card that is being turned over, or was the last to be.
    fresh: count > known || count < known || isBeaten ? count - 1 : -1,
    isShown,
    end,
  };
};

export type Run = ReturnType<typeof useRun>;
