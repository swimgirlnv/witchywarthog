import React, { useRef } from 'react';
import { callName, markSharedNames } from '../../names';
import type { RoomPlayer } from '../../services/gameRooms';
import { MuteButton } from '../../sound/SoundButtons';
import { useReactionEffects } from '../Reactions/useReactionEffects';
import ChatBox, { useRoomChat } from '../Chat/ChatBox';

interface LobbyChatProps {
  roomCode: string;
  uid: string;
  players: RoomPlayer[];
}

// The same chat goes on in the game once it starts.
const LobbyChat: React.FC<LobbyChatProps> = ({ roomCode, uid, players }) => {
  const chat = useRoomChat(roomCode, uid);

  // Someone who left keeps their name on what they wrote.
  const names = useRef<Record<string, string>>({});
  const seats = markSharedNames(players.map(({ displayName, kingdomName }) => ({ name: kingdomName ?? '', displayName })));
  seats.forEach((seat, index) => {
    names.current[players[index].uid] = seat.name ? callName(seat) : seat.displayName;
  });

  useReactionEffects(chat.messages, uid, names.current);

  return (
    <section className="lobby-chat" aria-labelledby="lobby-chat-heading">
      <header>
        <h2 id="lobby-chat-heading">Chat</h2>
        <MuteButton />
      </header>
      <ChatBox chat={chat} uid={uid} names={names.current} />
    </section>
  );
};

export default LobbyChat;
