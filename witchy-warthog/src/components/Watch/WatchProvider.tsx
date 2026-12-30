import React, { useEffect, useMemo, useState } from 'react';
import {
  GameStateContext, upgradeGameState, useGameState, type GameState, type RoomStatus,
} from '../../contexts/GameStateContext';
import { onWake, subscribeToRoom, type GameRoom } from '../../services/gameRooms';
import { SAY_WATCHING_MS, sayStoppedWatching, sayWatching } from '../../services/watchers';

interface WatchProviderProps {
  code: string;
  uid: string;
  friendId: string;
  // What the players see this watcher as.
  name: string;
  children: React.ReactNode;
}

const RETRY_MS = 3 * 1000;

const cannotMove = async () => { throw new Error('Watchers can\'t play.'); };

// Puts a friend's game in place of the player's own, for the pages inside it. Nothing in here can change that game,
// and the player's own game stays as it was.
const WatchProvider: React.FC<WatchProviderProps> = ({ code, uid, friendId, name, children }) => {
  const own = useGameState();
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [table, setTable] = useState<Pick<GameRoom, 'proposal' | 'paused'>>({});
  const [roomStatus, setRoomStatus] = useState<RoomStatus>('loading');

  useEffect(() => {
    setGameState(null);
    setTable({});
    setRoomStatus('loading');
    let stopped = false;
    let isLoaded = false;
    let lastMove = -1;
    let stopRoom = () => {};
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const follow = () => {
      stopRoom = subscribeToRoom(code, {
        onRoom: room => {
          // The live listener and the regular check can answer in either order, so never go back to an older move.
          if (!room.gameState || (room.moveNumber ?? 0) < lastMove) return;
          lastMove = room.moveNumber ?? 0;
          setGameState(upgradeGameState(room.gameState));
          setTable({ proposal: room.proposal, paused: room.paused });
          isLoaded = true;
          setRoomStatus(status => (status === 'reconnecting' ? status : 'live'));
        },
        onClosed: () => {
          isLoaded = false;
          setRoomStatus('gone');
        },
        onConnection: connected => { if (isLoaded) setRoomStatus(connected ? 'live' : 'reconnecting'); },
      });
    };
    const begin = async () => {
      try {
        await sayWatching(code, uid, friendId, name);
        if (!stopped) follow();
      } catch (error: any) {
        if (stopped) return;
        if (error?.code === 'permission-denied') setRoomStatus('gone');
        else retryTimer = setTimeout(begin, RETRY_MS);
      }
    };
    begin();

    // Someone with the page in the background isn't watching.
    const say = () => {
      if (isLoaded && document.visibilityState === 'visible') sayWatching(code, uid, friendId, name).catch(() => {});
    };
    // Sent even if the first message is still on its way, because they arrive in order.
    const leave = () => { sayStoppedWatching(code, uid, friendId, name).catch(() => {}); };
    const timer = setInterval(say, SAY_WATCHING_MS);
    const stopWaking = onWake(say);
    window.addEventListener('pagehide', leave);
    return () => {
      stopped = true;
      clearInterval(timer);
      clearTimeout(retryTimer);
      stopWaking();
      window.removeEventListener('pagehide', leave);
      stopRoom();
      leave();
    };
  }, [code, uid, friendId, name]);

  const value = useMemo(() => ({
    ...own,
    gameState: gameState ?? own.gameState,
    setGameState: () => {},
    takeTurn: cannotMove,
    drawDungeonCard: cannotMove,
    endDungeonExpedition: cannotMove,
    endTurn: cannotMove,
    playForOther: cannotMove,
    activeRoomCode: code,
    viewerPlayerId: null,
    watcherUid: uid,
    isMyTurn: false,
    roomStatus: gameState || roomStatus === 'gone' ? roomStatus : 'loading' as const,
    hasUnsavedMoves: false,
    refusedMoves: 0,
    isPaused: Boolean(gameState && !gameState.gameEnded && (table.paused || gameState.isPaused)),
    table,
  }), [own, gameState, code, uid, roomStatus, table]);

  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
};

export default WatchProvider;
