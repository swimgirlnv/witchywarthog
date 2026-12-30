import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { endEarly, isSoloGame, useGameState } from '../../contexts/GameStateContext';
import { auth } from '../../firebaseConfig';
import { propose, resumeRoom, type Proposal as OpenProposal } from '../../services/gameRooms';
import { sayLeft } from '../../services/presence';
import Dialog from '../ui/Dialog';
import { listNames } from './names';
import Proposal from './Proposal';
import { useAbsentPlayers } from './useAbsentPlayers';
import './GameMenu.css';

interface GameMenuProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}

// Pausing, leaving and ending a game. A game on this computer pauses as soon as this opens.
// In an online game, pausing and ending take everyone who is there. See services/gameRooms.ts.
const GameMenu: React.FC<GameMenuProps> = ({ isOpen, onOpen, onClose }) => {
  const { gameState, setGameState, activeRoomCode, viewerPlayerId, isPaused, table } = useGameState();
  const navigate = useNavigate();
  const [isEnding, setIsEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isOnline = Boolean(activeRoomCode);
  const others = gameState.players.filter(player => player.id !== viewerPlayerId);
  const absent = useAbsentPlayers(isOpen ? activeRoomCode : null, others.map(player => player.id));
  const absentNames = listNames(others.filter(player => absent.includes(player.id)).map(player => player.name));
  const isAlone = others.length === absent.length;

  // Shows everyone when a pause begins, and gets out of the way when someone else ends it.
  useEffect(() => {
    if (isPaused) onOpen();
    else onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the pause itself changes
  }, [isPaused]);
  useEffect(() => {
    if (!isOpen) return;
    setIsEnding(false);
    setError('');
  }, [isOpen]);

  const send = async (request: () => Promise<void>, onSent: () => void) => {
    setError('');
    setBusy(true);
    try {
      await request();
      onSent();
    } catch (cause: any) {
      console.error('The game menu could not do that:', cause);
      setError(cause?.code || !cause?.message ? 'That didn’t work. Please try again.' : cause.message);
    } finally {
      setBusy(false);
    }
  };
  const ask = (kind: OpenProposal['kind']) => {
    if (activeRoomCode && viewerPlayerId) send(() => propose(activeRoomCode, viewerPlayerId, kind), onClose);
  };
  const setLocalPause = (paused: boolean) => setGameState(state => ({ ...state, isPaused: paused }));

  const open = () => {
    if (!isOnline) setLocalPause(true);
    onOpen();
  };
  const goOn = () => {
    if (activeRoomCode) send(() => resumeRoom(activeRoomCode), onClose);
    else setLocalPause(false);
  };
  const leave = () => {
    // If this doesn't get through, the others play on once this player has been silent for a while.
    if (activeRoomCode && viewerPlayerId) sayLeft(activeRoomCode, viewerPlayerId).catch(() => {});
    // The games page is only for players who are signed in.
    navigate(isOnline || auth.currentUser ? '/join' : '/solo');
  };
  const end = () => (isOnline ? ask('end') : setGameState(endEarly));

  const leaveText = () => {
    if (!isOnline) return isSoloGame(gameState) ? 'Your game stays saved in this browser until you come back.' : 'This game is not saved.';
    return `${gameState.players.length > 1 ? 'An AI player takes over your seat right away. ' : ''}Come back any time from the games page, or with the code ${activeRoomCode}.`;
  };

  return (
    <>
      <div className="ww-sound">
        <button type="button" onClick={open} aria-label="Pause, leave or end the game" title="Pause, leave or end the game">
          <span aria-hidden="true">⏸</span>
        </button>
      </div>
      <Proposal />
      {isOpen && isEnding && (
        <Dialog
          title={isOnline ? 'End the game for everyone?' : 'End this game?'}
          size="small"
          onClose={() => setIsEnding(false)}
        >
          <p className="ww-game-menu-note">
            The game stops here and can&rsquo;t be continued. You will see the scores so far, but nobody wins and it won&rsquo;t count for stats, badges or Renown.
            {isOnline && !isAlone && ' The game only ends if the other players agree.'}
          </p>
          {error && <p className="ww-game-menu-note" role="alert">{error}</p>}
          <div className="ww-game-menu">
            <button type="button" className="main" onClick={() => setIsEnding(false)}><strong>Keep the game</strong></button>
            <button type="button" onClick={end} disabled={busy}>
              <strong>{isOnline && !isAlone ? 'Ask everyone to end it' : 'End the game'}</strong>
            </button>
          </div>
        </Dialog>
      )}
      {isOpen && !isEnding && (
        <Dialog
          title={isPaused ? 'Game paused' : 'Take a break?'}
          hint={isPaused ? 'Nobody moves until you go on. Close this to look at the board.' : undefined}
          size="small"
          onClose={onClose}
        >
          {isPaused && isOnline && absentNames && (
            <p className="ww-game-menu-note">
              Not here right now: {absentNames}. If you go on without them, an AI player takes their turns until they are back.
            </p>
          )}
          {error && <p className="ww-game-menu-note" role="alert">{error}</p>}
          <div className="ww-game-menu">
            {isPaused ? (
              <button type="button" className="main" onClick={goOn} disabled={busy}>
                <strong>Go on</strong>
                {isOnline && <span>For everyone. Any player can do this.</span>}
              </button>
            ) : (
              <button type="button" className="main" onClick={() => ask('pause')} disabled={busy || table.proposal?.kind === 'end'}>
                <strong>Pause</strong>
                <span>{isAlone ? 'Nobody else is here, so it pauses right away.' : 'Everyone who is here has to agree. Any player can go on again.'}</span>
              </button>
            )}
            <button type="button" onClick={leave}>
              <strong>Leave</strong>
              <span>{leaveText()}</span>
            </button>
            <button type="button" onClick={() => setIsEnding(true)} disabled={table.proposal?.kind === 'pause'}>
              <strong>End the game</strong>
              <span>{isOnline && !isAlone ? 'Stop here for good, if everyone agrees.' : 'Stop here for good.'}</span>
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
};

export default GameMenu;
