import React, { useEffect, useRef, useState } from 'react';
import { callName } from '../../names';
import { useGameState } from '../../contexts/GameStateContext';
import { ChatMessage, MAX_MESSAGE_LENGTH, sendChatMessage, subscribeToChat } from '../../services/roomChat';
import { describeReaction, readReaction } from '../../reactions';
import { useReactionEffects } from '../Reactions/useReactionEffects';
import './Chat.css';

const formatTime = (date: Date) => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const GameChat: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId } = useGameState();
  if (!activeRoomCode || !viewerPlayerId || gameState.players.length < 2) return null;

  const names = Object.fromEntries(gameState.players.map(player => [player.id, callName(player)]));
  return <ChatPanel key={activeRoomCode} roomCode={activeRoomCode} uid={viewerPlayerId} names={names} />;
};

const ChatPanel: React.FC<{ roomCode: string; uid: string; names: Record<string, string> }> = ({ roomCode, uid, names }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [disconnected, setDisconnected] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const hasLoaded = useRef(false);
  const announcement = useReactionEffects(messages, uid, names);

  useEffect(() => {
    setDisconnected(false);
    return subscribeToChat(
      roomCode,
      nextMessages => {
        // Messages from before you opened the page don't count as unread.
        if (!hasLoaded.current) {
          hasLoaded.current = true;
          setReadIds(new Set(nextMessages.map(message => message.id)));
        }
        setMessages(nextMessages);
        setDisconnected(false);
      },
      () => setDisconnected(true),
    );
  }, [roomCode, attempt]);

  useEffect(() => {
    if (!open || !messages) return;
    setReadIds(new Set(messages.map(message => message.id)));
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [open, messages]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const unread = open || !messages
    ? 0
    : messages.filter(message => message.uid !== uid && !readIds.has(message.id) && !readReaction(message, names)).length;

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setSendError('');
    try {
      await sendChatMessage(roomCode, uid, text);
    } catch (error) {
      console.error('Could not send the message:', error);
      setSendError('Your message was not sent. Please try again.');
      // Give the text back, unless they have started typing something else.
      setDraft(current => current || text);
    }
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

          <div className="chat-messages" ref={listRef} role="log" aria-live="polite" tabIndex={0}>
            {messages?.length === 0 && <p className="chat-note">No messages yet. Say hello!</p>}
            {!messages && !disconnected && <p className="chat-note">Loading messages…</p>}
            {messages?.map(message => {
              const found = readReaction(message, names);
              if (found) {
                return (
                  <p key={message.id} className="chat-reaction">
                    <span aria-hidden="true">{found.reaction.emoji}</span> {describeReaction(found.reaction, message.uid, found.toId, uid, names)}
                  </p>
                );
              }
              return (
                <div key={message.id} className={`chat-message ${message.uid === uid ? 'mine' : ''}`}>
                  <span className="chat-meta">
                    <strong>{message.uid === uid ? 'You' : names[message.uid] ?? 'Player'}</strong>
                    <time dateTime={message.sentAt.toISOString()}>{formatTime(message.sentAt)}</time>
                  </span>
                  <span className="chat-text">{message.text}</span>
                </div>
              );
            })}
          </div>

          {disconnected && (
            <p className="chat-error" role="alert">
              Chat isn't connected.
              <button type="button" onClick={() => setAttempt(current => current + 1)}>Try again</button>
            </p>
          )}
          {sendError && <p className="chat-error" role="alert">{sendError}</p>}

          <form className="chat-form" onSubmit={handleSend}>
            <input
              ref={inputRef}
              value={draft}
              onChange={event => setDraft(event.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="Write a message"
              aria-label="Write a message"
              autoComplete="off"
            />
            <button type="submit" disabled={!draft.trim() || disconnected}>Send</button>
          </form>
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
        <span aria-hidden="true">💬</span>
        {unread > 0 && <span className="chat-unread" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
      </button>
    </div>
  );
};

export default GameChat;
