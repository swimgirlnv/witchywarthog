import { useLocation } from 'react-router-dom';
import { isSoloGame, useGameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';
import { getSharedSolo } from '../../services/soloShare';
import { useSayStatus } from '../../profile/playerStatus';
import type { Whereabouts } from '../../services/playerStatus';
import { LOBBY_KEY } from '../JoinGame/lobby';

// Tells friends on every page whether this player is in a game, in a lobby or just online.
const StatusKeeper = () => {
  const uid = useAuthUser()?.uid ?? null;
  const { pathname } = useLocation();
  const { gameState, activeRoomCode } = useGameState();

  useSayStatus(uid, (): Whereabouts => {
    if (pathname === '/game' && gameState.players.length > 0 && !gameState.gameEnded) {
      return activeRoomCode && !isSoloGame(gameState) ? { status: 'game', gameCode: activeRoomCode }
        : { status: 'game', gameCode: getSharedSolo()?.code };
    }
    const isInLobby = pathname.startsWith('/join') && localStorage.getItem(LOBBY_KEY) !== null;
    return { status: isInLobby ? 'lobby' : 'online' };
  });

  return null;
};

export default StatusKeeper;
