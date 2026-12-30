import { useEffect, useRef, useState } from 'react';
import { describeReaction, readReaction } from '../../reactions';
import type { ChatMessage } from '../../services/roomChat';
import { playReaction, playTableReaction } from '../Progress/magic';
import { useBoardInView } from '../Progress/useBoardInView';
import './Reactions.css';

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
      return found ? [{ found, fromId: message.uid }] : [];
    }).slice(-MOST_AT_ONCE);
    fresh.forEach(({ found, fromId }, index) => {
      const text = describeReaction(found, fromId, viewerId, latestNames.current);
      const fromName = latestNames.current[fromId];
      const details = { fromId, fromName, text, delay: index * BETWEEN_MS };
      // For everyone, so it plays in front of any window. One tossed at a player waits until the board can be seen.
      if (found.toId === null) {
        playTableReaction({ ...details, reaction: found.reaction });
        setAnnouncement(text);
        return;
      }
      const { reaction, toId } = found;
      whenBoardInView(() => {
        playReaction({ ...details, reaction, toId });
        setAnnouncement(text);
      }, MAX_WAIT_MS);
    });
  }, [messages, viewerId, whenBoardInView]);

  return announcement;
};
