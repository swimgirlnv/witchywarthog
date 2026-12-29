import React, { useCallback, useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { onAuthStateChanged, type User } from 'firebase/auth';
import './JoinGame.css';
import { useGameState } from '../../contexts/GameStateContext';
import { auth } from '../../firebaseConfig';
import {
  checkInLobby, closeRoom, createRoom, joinRoom, removeFromLobby, selectKingdom,
  setRoomVisibility, startGame, subscribeToRoom, GameRoom, LOBBY_CHECK_IN_MS, RoomVisibility,
} from '../../services/gameRooms';
import GameInvites from './GameInvites';
import InviteFriends from './InviteFriends';
import PublicGames from './PublicGames';
import VisibilityPicker from './VisibilityPicker';
import { ensureProfile } from '../../services/profiles';
import AddFriendButton from '../Profile/AddFriendButton';
import ProfileChip from '../Profile/ProfileChip';
import ShareLinkButton from '../ShareLinkButton';
import { cleanCode, gameLinkPath, returnState } from '../../shareLinks';

export const KINGDOMS = [
  { id: 'emerald-enclave', name: 'The Emerald Enclave', emblem: '🌿', color: '#2d7a3a', description: 'Masters of Druidry, keepers of ancient forests' },
  { id: 'crimson-citadel', name: 'The Crimson Citadel', emblem: '🔥', color: '#c0392b', description: 'Fearsome sorcerers, wielders of flame and fury' },
  { id: 'azure-arcanum',   name: 'The Azure Arcanum',   emblem: '💧', color: '#1a6fa8', description: 'Scholars of conjuring, collectors of forbidden wisdom' },
  { id: 'golden-griffin',  name: 'The Golden Griffin',  emblem: '⚡', color: '#b8860b', description: 'Alchemists of fortune, turners of lead to gold' },
  { id: 'shadow-sanctum',  name: 'The Shadow Sanctum',  emblem: '🌙', color: '#5b2d8e', description: 'Necromancers who walk the veil between worlds' },
  { id: 'ivory-spire',     name: 'The Ivory Spire',     emblem: '✨', color: '#5a7a8a', description: 'Enchanters of sublime grace, weavers of fate' },
];

// Remembers the lobby, so that reloading the page or a phone closing it doesn't lose your place.
const LOBBY_KEY = 'witchyWarthog.lobbyCode';

type Mode = 'choice' | 'joining' | 'lobby';

const JoinGame: React.FC = () => {
  const [mode, setMode]           = useState<Mode>(() => (localStorage.getItem(LOBBY_KEY) ? 'lobby' : 'choice'));
  const [codeInput, setCodeInput] = useState('');
  const [newVisibility, setNewVisibility] = useState<RoomVisibility>('private');
  const [roomCode, setRoomCode]   = useState(() => localStorage.getItem(LOBBY_KEY) ?? '');
  const [room, setRoom]           = useState<GameRoom | null>(null);
  const [joinError, setJoinError] = useState('');
  const [busy, setBusy]           = useState(false);
  const [copied, setCopied]       = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser]           = useState<User | null>(auth.currentUser);
  const unsubRef                  = useRef<(() => void) | null>(null);

  const { initializeGame, attachToRoom, activeRoomCode, roomStatus, viewerPlayerId, gameState } = useGameState();
  const navigate = useNavigate();
  // Set when the player opened a shared game link.
  const { code: linkedCode } = useParams();
  const handledLink = useRef('');

  const uid = user?.uid ?? null;

  // Playing must still work if the profile can't be loaded.
  const getPlayerName = async (playerUid: string) => {
    try {
      return (await ensureProfile(playerUid)).displayName;
    } catch {
      return user?.email?.split('@')[0] ?? 'Wizard';
    }
  };

  useEffect(() => {
    return onAuthStateChanged(auth, nextUser => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setJoinError('Please sign in before creating or joining a game.');
        setMode('choice');
        setRoomCode('');
        setRoom(null);
        unsubRef.current?.();
        unsubRef.current = null;
        navigate('/', { state: returnState(linkedCode ? gameLinkPath(linkedCode) : '/join') });
      }
    });
  }, [linkedCode, navigate]);

  const enterLobby = (code: string) => {
    localStorage.setItem(LOBBY_KEY, code);
    setRoomCode(code);
    setMode('lobby');
  };

  const exitLobby = useCallback((message = '') => {
    localStorage.removeItem(LOBBY_KEY);
    unsubRef.current?.();
    unsubRef.current = null;
    setRoomCode('');
    setRoom(null);
    setCopied(false);
    setJoinError(message);
    setMode('choice');
  }, []);

  // Subscribe to room changes whenever roomCode is set
  useEffect(() => {
    if (!roomCode || !uid) return;
    // The first snapshot can be an old cached copy from before this player joined.
    let seenInRoom = false;
    unsubRef.current = subscribeToRoom(roomCode, { onRoom: (updatedRoom, fromServer) => {
      const inRoom = updatedRoom.players.some(player => player.uid === uid);
      if (!inRoom && (seenInRoom || fromServer)) {
        exitLobby('You are no longer in that game. The host may have removed you.');
        return;
      }
      seenInRoom = inRoom;
      setRoom(updatedRoom);
      // All players navigate when host starts
      if (updatedRoom.status === 'playing' && updatedRoom.gameState) {
        localStorage.removeItem(LOBBY_KEY);
        attachToRoom(updatedRoom.code, uid);
        navigate('/game');
      }
    }, onClosed: () => exitLobby('That game was closed.') });
    return () => unsubRef.current?.();
  }, [attachToRoom, exitLobby, navigate, roomCode, uid]);

  // Keeps a public game in the list while its host is here.
  const isPublicHost = room?.visibility === 'public' && room.status === 'lobby' && room.hostUid === uid;
  useEffect(() => {
    if (!isPublicHost || !roomCode) return;
    const timer = setInterval(() => {
      // A missed check-in is retried by the next one.
      checkInLobby(roomCode).catch(() => {});
    }, LOBBY_CHECK_IN_MS);
    return () => clearInterval(timer);
  }, [isPublicHost, roomCode]);

  const handleCreate = async () => {
    if (!uid) {
      setJoinError('Please sign in before creating a game.');
      return;
    }

    try {
      setJoinError('');
      setBusy(true);
      const code = await createRoom(uid, await getPlayerName(uid), newVisibility);
      enterLobby(code);
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not create game.');
    } finally {
      setBusy(false);
    }
  };

  const joinByCode = async (code: string) => {
    if (!uid) {
      setJoinError('Please sign in before joining a game.');
      return;
    }

    setJoinError('');
    try {
      setBusy(true);
      const result = await joinRoom(code, uid, await getPlayerName(uid));
      if (result.ok) {
        enterLobby(code);
      } else {
        setJoinError(result.error ?? 'Could not join game.');
      }
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not join game.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!uid || !linkedCode || handledLink.current === linkedCode) return;
    handledLink.current = linkedCode;
    // The code leaves the address, so that reloading after leaving the game does not join it again.
    navigate('/join', { replace: true });
    joinByCode(cleanCode(linkedCode));
  });

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    joinByCode(codeInput.trim().toUpperCase());
  };

  const handleVisibilityChange = async (visibility: RoomVisibility) => {
    try {
      setJoinError('');
      await setRoomVisibility(roomCode, visibility);
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not change who can join.');
    }
  };

  const handleRemovePlayer = async (playerUid: string) => {
    try {
      setJoinError('');
      await removeFromLobby(roomCode, playerUid);
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not remove that player.');
    }
  };

  const handleLeave = async () => {
    if (!uid) return;
    // Stop listening first, so leaving is not reported as being removed.
    unsubRef.current?.();
    try {
      setBusy(true);
      if (room?.hostUid === uid) await closeRoom(roomCode);
      else await removeFromLobby(roomCode, uid);
      exitLobby();
    } catch (error: any) {
      exitLobby(error?.message ?? 'Could not leave the game cleanly.');
    } finally {
      setBusy(false);
    }
  };

  const handleKingdomSelect = async (kingdomId: string) => {
    try {
      if (!uid) {
        setJoinError('Please sign in before choosing a kingdom.');
        return;
      }
      setJoinError('');
      const k = KINGDOMS.find(k => k.id === kingdomId)!;
      await selectKingdom(roomCode, uid, k.id, k.name);
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not claim that kingdom.');
    }
  };

  const handleStart = async () => {
    try {
      if (!uid) {
        setJoinError('Please sign in before starting a game.');
        return;
      }
      setJoinError('');
      if (!room) return;
      const initialState = initializeGame(
        room.players.map(player => ({
          uid: player.uid,
          name: player.kingdomName ?? player.displayName,
        })),
      );
      await startGame(roomCode, uid, initialState);
      // Navigation is handled by the onSnapshot listener above
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not start the game.');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setJoinError(`Could not copy the code. Share ${roomCode} instead.`);
    }
  };

  const myKingdom  = uid ? room?.players.find(p => p.uid === uid)?.kingdomId ?? null : null;
  const isHost     = room?.hostUid === uid;
  const allPicked  = room?.players.every(p => p.kingdomId !== null) ?? false;
  const hostReady  = myKingdom !== null && allPicked;
  const takenIds   = room?.players
    .filter(p => p.uid !== uid && p.kingdomId)
    .map(p => p.kingdomId!) ?? [];

  const canReturnToGame = activeRoomCode !== null && uid !== null && viewerPlayerId === uid &&
    (roomStatus === 'live' || roomStatus === 'reconnecting') && !gameState.gameEnded;

  if (!authReady) {
    return (
      <div className="join-game">
        <div className="setup-panel choice-panel">
          <p className="setup-subtitle">Checking your sign-in status…</p>
        </div>
      </div>
    );
  }

  // ── Choice screen ─────────────────────────────────────────
  if (mode === 'choice') {
    return (
      <div className="join-game">
        <div className="setup-panel choice-panel">
          <div className="setup-header">
            <img src="/witchy-warthog-face-right.png" alt="Witchy Warthog" className="setup-mascot" />
            <div>
              <h1 className="setup-title">Witchy Warthog</h1>
              <p className="setup-subtitle">Gather your allies and claim arcane glory</p>
            </div>
          </div>

          {uid && <ProfileChip uid={uid} />}

          <div className="choice-buttons">
            {joinError && <p className="join-error choice-error" role="alert">{joinError}</p>}
            {canReturnToGame && (
              <button className="choice-btn primary" onClick={() => navigate('/game')}>
                <span className="choice-icon">🧙</span>
                <span className="choice-label">Return to Your Game</span>
                <span className="choice-hint">Your game is still going</span>
              </button>
            )}
            {uid && <GameInvites uid={uid} busy={busy} onJoin={joinByCode} />}
            <VisibilityPicker value={newVisibility} onChange={setNewVisibility} disabled={busy} />
            <button className="choice-btn primary" onClick={handleCreate} disabled={busy || !uid}>
              <span className="choice-icon">⚔️</span>
              <span className="choice-label">Create a Game</span>
              <span className="choice-hint">
                {newVisibility === 'public' ? 'Appears in the public games list' : 'Get a code to share with friends'}
              </span>
            </button>

            <button className="choice-btn primary choice-solo" onClick={() => navigate('/solo')}>
              <span className="choice-icon">🔮</span>
              <span className="choice-label">Play Solo</span>
              <span className="choice-hint">Face 1 to 5 AI players</span>
            </button>

            <div className="choice-divider"><span>or</span></div>

            <form className="join-code-form" onSubmit={handleJoin}>
              <label className="join-code-label">Enter Game Code</label>
              <div className="join-code-row">
                <input
                  className="join-code-input"
                  type="text"
                  placeholder="ABC123"
                  value={codeInput}
                  onChange={e => setCodeInput(e.target.value.toUpperCase())}
                  maxLength={6}
                  required
                />
                <button className="choice-btn secondary" type="submit" disabled={busy || !uid || codeInput.length < 4}>
                  Join →
                </button>
              </div>
            </form>

            {uid && <PublicGames uid={uid} busy={busy} onJoin={joinByCode} />}
          </div>
        </div>
      </div>
    );
  }

  // ── Lobby screen ──────────────────────────────────────────
  return (
    <div className="join-game">
      <div className="setup-panel">
        <div className="setup-header">
          <img src="/witchy-warthog-face-right.png" alt="Witchy Warthog" className="setup-mascot" />
          <div>
            <h1 className="setup-title">Game Lobby</h1>
            <p className="setup-subtitle">Choose your kingdom while you wait for others to join</p>
          </div>
        </div>

        {/* Share code */}
        <div className="room-code-banner">
          <span className="room-code-label">Invite Code</span>
          <span className="room-code">{roomCode}</span>
          <button className="copy-btn" onClick={handleCopy}>
            {copied ? '✓ Copied!' : 'Copy code'}
          </button>
          <ShareLinkButton path={gameLinkPath(roomCode)} title="Join my Witchy Warthog game" />
        </div>

        {isHost && (
          <VisibilityPicker value={room?.visibility ?? 'private'} onChange={handleVisibilityChange} />
        )}
        {!isHost && room?.visibility === 'public' && (
          <p className="public-games-empty">This is a public game, so anyone can join.</p>
        )}
        {joinError && <p className="join-error lobby-error" role="alert">{joinError}</p>}

        {/* Connected players */}
        <div className="lobby-players">
          <h3 className="lobby-section-heading">Players in Lobby</h3>
          <div className="lobby-player-list">
            {room?.players.map(player => {
              const k = KINGDOMS.find(k => k.id === player.kingdomId);
              return (
                <div key={player.uid} className="lobby-player-row">
                  <span className="lobby-player-name">
                    {player.displayName}
                    {player.uid === room.hostUid && <span className="host-badge">Host</span>}
                    {uid && player.uid !== uid && <AddFriendButton uid={uid} otherUid={player.uid} />}
                  </span>
                  {k
                    ? <span className="lobby-kingdom-chip" style={{ borderColor: k.color, color: k.color }}>
                        {k.emblem} {k.name}
                      </span>
                    : <span className="lobby-kingdom-pending">choosing…</span>
                  }
                  {isHost && player.uid !== uid && (
                    <button
                      type="button"
                      className="lobby-remove-btn"
                      onClick={() => handleRemovePlayer(player.uid)}
                      aria-label={`Remove ${player.displayName} from this game`}
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
            {(!room || room.players.length < 4) && (
              <div className="lobby-waiting-slot">{room?.visibility === 'public' ? 'Waiting for players to join from the public list…' : 'Waiting for players… share the link or code above'}</div>
            )}
          </div>
        </div>

        {uid && room && <InviteFriends uid={uid} code={roomCode} players={room.players} />}

        {/* Kingdom picker for current player */}
        <div className="kingdom-section">
          <h3 className="lobby-section-heading">Your Kingdom</h3>
          <div className="kingdom-grid">
            {KINGDOMS.map(kingdom => {
              const isSelected = myKingdom === kingdom.id;
              const isTaken    = takenIds.includes(kingdom.id);
              return (
                <button
                  key={kingdom.id}
                  className={`kingdom-tile ${isSelected ? 'selected' : ''} ${isTaken ? 'taken' : ''}`}
                  style={isSelected ? { borderColor: kingdom.color, background: `${kingdom.color}22` } : {}}
                  onClick={() => !isTaken && handleKingdomSelect(kingdom.id)}
                  disabled={isTaken}
                >
                  <span className="kingdom-emblem">{kingdom.emblem}</span>
                  <span className="kingdom-name" style={isSelected ? { color: kingdom.color } : {}}>
                    {kingdom.name}
                  </span>
                  <span className="kingdom-desc">{kingdom.description}</span>
                  {isTaken && <span className="kingdom-taken-badge">Taken</span>}
                </button>
              );
            })}
          </div>
        </div>

        {isHost && (
          <button
            className={`start-btn ${hostReady ? 'ready' : ''}`}
            onClick={handleStart}
            disabled={!hostReady}
          >
            {hostReady
              ? '⚔️ Begin the Journey!'
              : 'All players must pick kingdoms before the host can start'}
          </button>
        )}
        {!isHost && (
          <p className="waiting-for-host">
            {allPicked ? 'All kingdoms chosen! Waiting for the host to start…' : 'Pick your kingdom above, then wait for the host to begin.'}
          </p>
        )}
        <button type="button" className="lobby-leave-btn" onClick={handleLeave} disabled={busy}>
          {isHost ? 'Close this game' : 'Leave this game'}
        </button>
      </div>
    </div>
  );
};

export default JoinGame;
