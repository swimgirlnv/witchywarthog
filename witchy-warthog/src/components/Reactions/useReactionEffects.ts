import { useEffect, useRef, useState } from 'react';
import { describeReaction, readReaction } from '../../reactions';
import type { ChatMessage } from '../../services/roomChat';
import { playReaction } from '../Progress/magic';
import { useBoardInView } from '../Progress/useBoardInView';

const MOST_AT_ONCE = 3;
const BETWEEN_MS = 500;
// A window can cover the board for a while. After this, a reaction is old news.
const MAX_WAIT_MS = 15 * 1000;

// Plays each new reaction once, for people who are looking at the page. Returns the newest in words, for screen readers.
export const useReactionEffects = (messages: ChatMessage[] | null, viewerId: string, names: Record<string, string>) => {
  const seenIds = useRef<Set<string> | null>(null);
  const latestNames = useRef(names);
  latestNames.current = names;
  const whenBoardInView = useBoardInView();
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (!messages) return;
    const seen = seenIds.current;
    seenIds.current = new Set(messages.map(({ id }) => id));
    // Whatever was there before you opened the page has already played.
    if (!seen || document.hidden) return;

    const fresh = messages.filter(({ id }) => !seen.has(id)).flatMap(message => {
      const found = readReaction(message, latestNames.current);
      return found ? [{ ...found, fromId: message.uid }] : [];
    }).slice(-MOST_AT_ONCE);
    fresh.forEach(({ reaction, fromId, toId }, index) => {
      const text = describeReaction(reaction, fromId, toId, viewerId, latestNames.current);
      const fromName = latestNames.current[fromId];
      whenBoardInView(() => {
        playReaction({ reaction, fromId, toId, fromName, text, delay: index * BETWEEN_MS });
        setAnnouncement(text);
      }, MAX_WAIT_MS);
    });
  }, [messages, viewerId, whenBoardInView]);

  return announcement;
};
