import React, { useEffect, useRef, useState } from 'react';
import { ChatMessage, MAX_MESSAGE_LENGTH, sendChatMessage, sendTableReaction, subscribeToChat } from '../../services/roomChat';
import { describeReaction, readReaction, TABLE_REACTIONS, type TableReactionKind } from '../../reactions';
import Icon from '../ui/Icon';
import './Chat.css';

const formatTime = (date: Date) => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// Nobody can flood the chat with reactions.
const REACTION_REST_MS = 3000;

// The messages of one room, and the message being written. Kept apart from ChatBox, so that closing the chat loses neither.
export const useRoomChat = (roomCode: string, uid: string) => {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [disconnected, setDisconnected] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [isResting, setIsResting] = useState(false);

  useEffect(() => {
    if (!isResting) return;
    const timer = setTimeout(() => setIsResting(false), REACTION_REST_MS);
    return () => clearTimeout(timer);
  }, [isResting]);

  useEffect(() => {
    setDisconnected(false);
    return subscribeToChat(
      roomCode,
      nextMessages => {
        setMessages(nextMessages);
        setDisconnected(false);
      },
      () => setDisconnected(true),
    );
  }, [roomCode, attempt]);

  const send = async () => {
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

  const react = async (kind: TableReactionKind) => {
    if (isResting) return;
    setIsResting(true);
    setSendError('');
    try {
      await sendTableReaction(roomCode, uid, kind);
    } catch (error) {
      console.error('Could not send the reaction:', error);
      setSendError('Your reaction was not sent. Please try again.');
    }
  };

  return { messages, draft, setDraft, sendError, disconnected, send, react, isResting, retry: () => setAttempt(current => current + 1) };
};

interface ChatBoxProps {
  chat: ReturnType<typeof useRoomChat>;
  uid: string;
  names: Record<string, string>;
  // Those who write along without playing.
  watcherIds?: string[];
  // Puts the cursor in the message box as soon as the chat appears.
  focusOnOpen?: boolean;
}

// The messages and the form, for the chat window in a game and the chat in the lobby.
const ChatBox: React.FC<ChatBoxProps> = ({ chat, uid, names, watcherIds = [], focusOnOpen = false }) => {
  const { messages, draft, setDraft, sendError, disconnected, send, react, isResting, retry } = chat;
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (focusOnOpen) inputRef.current?.focus();
  }, [focusOnOpen]);

  const handleSend = (event: React.FormEvent) => {
    event.preventDefault();
    send();
  };

  return (
    <>
      <div className="chat-messages" ref={listRef} role="log" aria-label="Messages" aria-live="polite" tabIndex={0}>
        {messages?.length === 0 && <p className="chat-note">No messages yet. Say hello!</p>}
        {!messages && !disconnected && <p className="chat-note">Loading messages…</p>}
        {messages?.map(message => {
          const found = readReaction(message, names);
          if (found) {
            return (
              <p key={message.id} className="chat-reaction">
                <Icon name={found.reaction.icon} /> {describeReaction(found, message.uid, uid, names)}
              </p>
            );
          }
          return (
            <div key={message.id} className={`chat-message ${message.uid === uid ? 'mine' : ''}`}>
              <span className="chat-meta">
                <strong className={watcherIds.includes(message.uid) ? 'chat-watcher' : ''}>{watcherIds.includes(message.uid) && <><Icon name="eye" /><span className="ww-visually-hidden">Watching: </span></>}{message.uid === uid ? 'You' : names[message.uid] ?? 'Player'}</strong>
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
          <button type="button" onClick={retry}>Try again</button>
        </p>
      )}
      {sendError && <p className="chat-error" role="alert">{sendError}</p>}

      <div className="chat-reactions" role="group" aria-label="React to everyone">
        {TABLE_REACTIONS.map(({ kind, icon, label }) => (
          <button
            key={kind}
            type="button"
            onClick={() => { if (!disconnected) react(kind); }}
            aria-disabled={isResting || disconnected}
            aria-label={label}
            title={label}
          >
            <Icon name={icon} />
          </button>
        ))}
      </div>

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
    </>
  );
};

export default ChatBox;
