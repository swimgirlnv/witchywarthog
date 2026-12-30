import React, { useEffect, useState } from 'react';
import { callName } from '../../names';
import { useNavigate } from 'react-router-dom';
import { endEarly, isSoloGame, useGameState } from '../../contexts/GameStateContext';
import { auth } from '../../firebaseConfig';
import { propose, resumeRoom, type Proposal as OpenProposal } from '../../services/gameRooms';
import { sayLeft } from '../../services/presence';
import Dialog from '../ui/Dialog';
import Icon from '../ui/Icon';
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
  const others = gameState.players.filter(player => player.id !== viewerPlayerId && !player.aiDifficulty);
  const absent = useAbsentPlayers(isOpen ? activeRoomCode : null, others.map(player => player.id));
  const absentNames = listNames(others.filter(player => absent.includes(player.id)).map(callName));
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
    if (!isOnline && gameState.campaign) navigate('/story');
    else if (!isOnline && gameState.holiday) navigate('/holiday');
    // The games page is only for players who are signed in.
    else navigate(isOnline || auth.currentUser ? '/join' : '/solo');
  };
  const end = () => (isOnline ? ask('end') : setGameState(endEarly));

  const leaveText = () => {
    if (gameState.isFirstGame) return 'You can start it again any time.';
    if (!isOnline) return isSoloGame(gameState) ? 'Your game is saved in this browser.' : 'This game is not saved.';
    return gameState.players.length > 1 ? 'An AI player takes your turns until you are back.' : 'You can come back later.';
  };

  return (
    <>
      <div className="ww-sound">
        <button type="button" onClick={open} aria-label="Pause, leave or end the game" title="Pause, leave or end the game">
          <Icon name="pause" />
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
            You can&rsquo;t continue it later, and it won&rsquo;t count for stats, badges or Renown.
            {gameState.daily && ' It is your only try at this daily challenge.'}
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
          size="small"
          onClose={onClose}
        >
          {isPaused && isOnline && absentNames && (
            <p className="ww-game-menu-note">
              Not here right now: {absentNames}. If you go on, an AI player takes their turns.
            </p>
          )}
          {error && <p className="ww-game-menu-note" role="alert">{error}</p>}
          <div className="ww-game-menu">
            {isPaused ? (
              <button type="button" className="main" onClick={goOn} disabled={busy}>
                <strong>Go on</strong>
              </button>
            ) : (
              <button type="button" className="main" onClick={() => ask('pause')} disabled={busy || table.proposal?.kind === 'end'}>
                <strong>{isAlone ? 'Pause' : 'Ask to pause'}</strong>
              </button>
            )}
            <button type="button" onClick={leave}>
              <strong>Leave</strong>
              <span>{leaveText()}</span>
            </button>
            <button type="button" onClick={() => setIsEnding(true)} disabled={table.proposal?.kind === 'pause'}>
              <strong>End the game</strong>
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
};

export default GameMenu;
