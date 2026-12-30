import {
  addDoc, collection, limitToLast, orderBy, query, serverTimestamp,
} from 'firebase/firestore';
import { ReactionKind, TableReactionKind, writeReaction, writeTableReaction } from '../reactions';
import { roomRef } from './gameRooms';
import { listenToQuery } from './live';

// firestore.rules enforces the same limit.
export const MAX_MESSAGE_LENGTH = 300;
const MESSAGES_SHOWN = 100;

export interface ChatMessage {
  id: string;
  uid: string;
  text: string;
  sentAt: Date;
}

const messagesRef = (code: string) => collection(roomRef(code), 'messages');

export const subscribeToChat = (
  code: string,
  onMessages: (messages: ChatMessage[]) => void,
  onError: () => void,
): (() => void) =>
  listenToQuery(
    query(messagesRef(code), orderBy('createdAt'), limitToLast(MESSAGES_SHOWN)),
    snap => onMessages(snap.docs.map(message => {
      // A message you just sent has no server time yet, so use an estimate until it does.
      const { uid, text, createdAt } = message.data({ serverTimestamps: 'estimate' });
      return { id: message.id, uid, text, sentAt: createdAt.toDate() };
    })),
    error => {
      console.error('Chat stopped:', error);
      onError();
    },
  );

export const sendChatMessage = async (code: string, uid: string, text: string): Promise<void> => {
  await addDoc(messagesRef(code), { uid, text, createdAt: serverTimestamp() });
};

export const sendReaction = (code: string, uid: string, kind: ReactionKind, toId: string): Promise<void> =>
  sendChatMessage(code, uid, writeReaction(kind, toId));

export const sendTableReaction = (code: string, uid: string, kind: TableReactionKind): Promise<void> =>
  sendChatMessage(code, uid, writeTableReaction(kind));
