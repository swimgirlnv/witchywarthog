import React, { useEffect, useRef, useState } from 'react';
import { callName } from '../../names';
import { useGameState } from '../../contexts/GameStateContext';
import { readReaction } from '../../reactions';
import { useReactionEffects } from '../Reactions/useReactionEffects';
import { useWatchers } from '../Watch/useWatchers';
import Icon from '../ui/Icon';
import ChatBox, { useRoomChat } from './ChatBox';

const GameChat: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId, watcherUid } = useGameState();
  const watchers = useWatchers(activeRoomCode);
  const uid = viewerPlayerId ?? watcherUid;
  if (!activeRoomCode || !uid || (gameState.players.length < 2 && watchers.length === 0)) return null;

  const names = Object.fromEntries([
    ...watchers.map(({ uid: id, name }) => [id, name]),
    ...gameState.players.map(player => [player.id, callName(player)]),
  ]);
  const watcherIds = watchers.map(({ uid: id }) => id);
  return <ChatPanel key={activeRoomCode} roomCode={activeRoomCode} uid={uid} names={names} watcherIds={watcherIds} />;
};

const ChatPanel: React.FC<{ roomCode: string; uid: string; names: Record<string, string>; watcherIds: string[] }> = ({ roomCode, uid, names, watcherIds }) => {
  const chat = useRoomChat(roomCode, uid);
  const { messages } = chat;
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const toggleRef = useRef<HTMLButtonElement>(null);
  const hasLoaded = useRef(false);
  const announcement = useReactionEffects(messages, uid, names);

  useEffect(() => {
    // Messages from before you opened the page don't count as unread.
    if (!messages || (!open && hasLoaded.current)) return;
    hasLoaded.current = true;
    setReadIds(new Set(messages.map(message => message.id)));
  }, [open, messages]);

  const unread = open || !messages || !hasLoaded.current
    ? 0
    : messages.filter(message => message.uid !== uid && !readIds.has(message.id) && !readReaction(message, names)).length;

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <div className="game-chat">
      {/* The open chat reads new lines out by itself. */}
      <span className="ww-visually-hidden" role="status">{open ? '' : announcement}</span>
      {open && (
        <section
          id="game-chat-panel"
          className="chat-panel"
          aria-label="Game chat"
          onKeyDown={event => { if (event.key === 'Escape') close(); }}
        >
          <header className="chat-header">
            <h2>Chat</h2>
            <button type="button" className="chat-close" onClick={close} aria-label="Close chat">×</button>
          </header>

          <ChatBox chat={chat} uid={uid} names={names} watcherIds={watcherIds} focusOnOpen />
        </section>
      )}

      <button
        ref={toggleRef}
        type="button"
        className="chat-toggle"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls="game-chat-panel"
        aria-label={unread > 0 ? `Chat, ${unread} unread` : 'Chat'}
      >
        <Icon name="chat" />
        {unread > 0 && <span className="chat-unread" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
      </button>
    </div>
  );
};

export default GameChat;
