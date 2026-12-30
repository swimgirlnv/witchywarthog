import React, { useCallback, useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useGameState } from '../../contexts/GameStateContext';
import { auth } from '../../firebaseConfig';
import {
  checkInLobby, closeRoom, createRoom, joinRoom, removeFromLobby, selectKingdom,
  setHouseRules, setRoomFriendly, setRoomQueen, setRoomVisibility, startGame, subscribeToRoom, GameRoom, LOBBY_CHECK_IN_MS, RoomVisibility,
} from '../../services/gameRooms';
import Campfire from './Campfire';
import FriendlyPicker from './FriendlyPicker';
import GameHall from './GameHall';
import InviteFriends from './InviteFriends';
import HallPage from './HallPage';
import LobbyChat from './LobbyChat';
import type { HouseRuleId } from '../../houseRules';
import HouseRulesSetting from '../HouseRules/HouseRulesSetting';
import LengthPicker from '../HouseRules/LengthPicker';
import KingdomPicker from './KingdomPicker';
import VisibilityPicker from './VisibilityPicker';
import QueenPicker from '../Team/QueenPicker';
import { FEWEST_FRIENDS, type QueenMood } from '../../team';
import { KINGDOMS } from './kingdoms';
import { LOBBY_KEY } from './lobby';
import { ensureProfile } from '../../services/profiles';
import ShareLinkButton from '../ShareLinkButton';
import { cleanCode, gameLinkPath, returnState } from '../../shareLinks';

type Mode = 'choice' | 'joining' | 'lobby';

const JoinGame: React.FC = () => {
  const [mode, setMode]           = useState<Mode>(() => (localStorage.getItem(LOBBY_KEY) ? 'lobby' : 'choice'));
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
      return 'Wizard';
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
        // Invites and links also reach players who are in another lobby.
        if (room && room.code !== code) {
          unsubRef.current?.();
          setRoom(null);
          (room.hostUid === uid ? closeRoom(room.code) : removeFromLobby(room.code, uid)).catch(() => {});
        }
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
    // The same game can invite this player again.
    if (!linkedCode) handledLink.current = '';
    if (!uid || !linkedCode || handledLink.current === linkedCode) return;
    handledLink.current = linkedCode;
    // The code leaves the address, so that reloading after leaving the game does not join it again.
    navigate('/join', { replace: true });
    joinByCode(cleanCode(linkedCode));
  });

  const handleVisibilityChange = async (visibility: RoomVisibility) => {
    try {
      setJoinError('');
      await setRoomVisibility(roomCode, visibility);
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not change who can join.');
    }
  };

  const handleHouseRulesChange = async (houseRules: HouseRuleId[]) => {
    try {
      setJoinError('');
      await setHouseRules(roomCode, houseRules);
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not change the house rules.');
    }
  };

  const handleFriendlyChange = async (friendly: boolean) => {
    try {
      setJoinError('');
      await setRoomFriendly(roomCode, friendly);
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not change the spells.');
    }
  };

  const handleQueenChange = async (queen: QueenMood | null) => {
    try {
      setJoinError('');
      await setRoomQueen(roomCode, queen);
    } catch (error: any) {
      setJoinError(error?.message ?? 'Could not change who you play against.');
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
          displayName: player.displayName,
        })),
        { friendly: room.friendly, houseRules: room.houseRules, queen: room.queen ?? undefined },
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
  const needsFriend = Boolean(room?.queen) && room!.players.length < FEWEST_FRIENDS;
  const hostReady  = myKingdom !== null && allPicked && !needsFriend;
  const takenIds   = room?.players
    .filter(p => p.uid !== uid && p.kingdomId)
    .map(p => p.kingdomId!) ?? [];

  const canReturnToGame = activeRoomCode !== null && uid !== null && viewerPlayerId === uid &&
    (roomStatus === 'live' || roomStatus === 'reconnecting') && !gameState.gameEnded;

  if (!authReady) {
    return (
      <HallPage title="Witchy Warthog" subtitle="Checking your sign-in status…" />
    );
  }

  // ── Choice screen ─────────────────────────────────────────
  if (mode === 'choice') {
    return (
      <GameHall
        uid={uid}
        busy={busy}
        canReturnToGame={canReturnToGame}
        error={joinError}
        newVisibility={newVisibility}
        onVisibilityChange={setNewVisibility}
        onCreate={handleCreate}
        onJoin={joinByCode}
      />
    );
  }

  // ── Lobby screen ──────────────────────────────────────────
  return (
    <HallPage
      title="Game lobby"
      isWide
      subtitle={room?.queen ? 'Pick a kingdom while your friends gather' : 'Pick a kingdom while your rivals gather'}
      aside={(
        <section className="hall-panel lobby-code" aria-label="Invite code">
          <p>
            Invite code
            <strong className="room-code">{roomCode}</strong>
          </p>
          <div className="lobby-code-actions">
            <button type="button" className="copy-btn" onClick={handleCopy}>
              {copied ? '✓ Copied!' : 'Copy code'}
            </button>
            <ShareLinkButton path={gameLinkPath(roomCode)} title="Join my Witchy Warthog game" />
            {uid && room && <InviteFriends key={roomCode} uid={uid} code={roomCode} players={room.players} />}
          </div>
        </section>
      )}
    >
      {joinError && <p className="hall-error" role="alert">{joinError}</p>}

      <div className="lobby-columns">
        <div className="lobby-main">
          <Campfire room={room} uid={uid} onRemove={isHost ? handleRemovePlayer : undefined} />
          <KingdomPicker selectedId={myKingdom} takenIds={takenIds} onSelect={handleKingdomSelect} />
        </div>

        <div className="lobby-setup">
          <section className="hall-panel lobby-settings" aria-labelledby="lobby-settings-heading">
            <h2 id="lobby-settings-heading">Your game</h2>
            <QueenPicker value={room?.queen ?? null} onChange={isHost ? handleQueenChange : undefined} />
            {isHost && (
              <VisibilityPicker value={room?.visibility ?? 'private'} onChange={handleVisibilityChange} />
            )}
            <LengthPicker rules={room?.houseRules ?? []} onChange={handleHouseRulesChange} disabled={!isHost} isTeam={Boolean(room?.queen)} />
            <FriendlyPicker value={room?.friendly ?? false} onChange={handleFriendlyChange} disabled={!isHost} />
            <HouseRulesSetting value={room?.houseRules ?? []} onChange={isHost ? handleHouseRulesChange : undefined} />
          </section>

          <footer className="lobby-footer">
            {isHost ? (
              <button type="button" className="hall-btn hall-start-btn" onClick={handleStart} disabled={!hostReady}>
                {hostReady ? 'Begin the journey!' : needsFriend && allPicked ? 'Waiting for a friend to join' : 'Waiting for everyone to pick a kingdom'}
              </button>
            ) : (
              <p role="status">
                {allPicked ? 'All kingdoms chosen! Waiting for the host to start…' : myKingdom ? 'Waiting for the others to pick a kingdom…' : 'Pick your kingdom'}
              </p>
            )}
            <button type="button" className="hall-quiet-btn" onClick={handleLeave} disabled={busy}>
              {isHost ? 'Close this game' : 'Leave this game'}
            </button>
          </footer>
        </div>

        <div className="lobby-social">
          {uid && room && <LobbyChat key={roomCode} roomCode={roomCode} uid={uid} players={room.players} />}
        </div>
      </div>
    </HallPage>
  );
};

export default JoinGame;
