import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { isSoloGame, useGameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';
import { subscribeToProfile, type Profile } from '../../services/profiles';
import { playSound } from '../../sound/sound';
import { LOBBY_KEY } from '../JoinGame/lobby';
import OpenLetter from './OpenLetter';
import Owl from './Owl';
import { nextLetter } from './letters';
import { openLetter, putAside, useLetters, usePost } from './post';

// How long an owl waits while the player looks at the page. Its letter then goes to the pile on the join page.
const WAITS_SECONDS = 60;
// As long as the flights in OwlPost.css.
const LEAVE_MS = 1700;
const SEND_MS = 2600;

const useSender = (uid?: string) => {
  const [sender, setSender] = useState<{ uid: string; profile: Profile | null } | null>(null);
  useEffect(() => {
    if (!uid) return;
    // Without a profile the letter still comes, from "a wizard".
    return subscribeToProfile(uid, profile => setSender({ uid, profile }), () => setSender({ uid, profile: null }));
  }, [uid]);
  return sender && sender.uid === uid ? sender : null;
};

// Brings game invites and friend requests on every page, one owl at a time.
const OwlPost: React.FC = () => {
  const uid = useAuthUser()?.uid ?? null;
  const { pathname } = useLocation();
  const { gameState, activeRoomCode } = useGameState();
  const { aside, open, sent } = usePost();
  const letters = useLetters(uid);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const wasHere = useRef(false);

  const isInOnlineGame = pathname === '/game' && activeRoomCode !== null && !isSoloGame(gameState) && !gameState.gameEnded;
  const opened = letters.find(letter => letter.key === open);
  const waiting = opened ? undefined : nextLetter(letters, aside, isInOnlineGame);
  const letter = opened ?? waiting;
  const sender = useSender(letter?.from);
  const me = useSender(isSending && uid ? uid : undefined);
  // The seal needs the sender's kingdom, so the owl leaves only once that is known.
  const isHere = Boolean(waiting && sender && !isLeaving);

  useEffect(() => {
    if (isHere) {
      wasHere.current = true;
      playSound('owl');
      return;
    }
    if (!wasHere.current) return;
    wasHere.current = false;
    setIsLeaving(true);
  }, [isHere]);

  useEffect(() => {
    if (!isLeaving) return;
    const timer = setTimeout(() => setIsLeaving(false), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [isLeaving]);

  const waitingKey = isHere ? waiting!.key : null;
  useEffect(() => {
    if (!waitingKey) return;
    let seconds = 0;
    const timer = setInterval(() => {
      // Behind an open window nobody sees the owl.
      if (!document.hidden && !document.querySelector('.ww-dialog-overlay')) seconds += 1;
      if (seconds >= WAITS_SECONDS) putAside(waitingKey);
    }, 1000);
    return () => clearInterval(timer);
  }, [waitingKey]);

  useEffect(() => {
    if (sent === 0) return;
    setIsSending(true);
    playSound('owl', 0.7);
    const timer = setTimeout(() => setIsSending(false), SEND_MS);
    return () => clearTimeout(timer);
  }, [sent]);

  if (!uid) return null;

  const name = sender?.profile?.displayName ?? 'A wizard';
  const kingdomId = sender?.profile?.favoriteKingdom;

  return (
    <div className={`owl-post ${pathname === '/game' ? 'on-board' : ''}`}>
      <span className="ww-visually-hidden" role="status">{isHere ? `An owl brings a letter from ${name}` : ''}</span>
      {isHere && (
        <div key={waitingKey} className="owl-visit">
          <button
            type="button"
            className="owl-flight owl-arrives"
            aria-label={`Open the letter from ${name}`}
            onClick={() => {
              playSound('letter');
              openLetter(waitingKey!);
            }}
          >
            <Owl hasLetter kingdomId={kingdomId} />
          </button>
          <button type="button" className="owl-later" onClick={() => putAside(waitingKey!)} aria-label="Keep for later">×</button>
        </div>
      )}
      {isLeaving && <span className="owl-flight owl-leaves"><Owl hasLetter={false} /></span>}
      {isSending && me && <span key={sent} className="owl-flight owl-sent"><Owl hasLetter kingdomId={me.profile?.favoriteKingdom} /></span>}
      {opened && sender && (
        <OpenLetter key={opened.key} uid={uid} letter={opened} sender={sender.profile ?? undefined} isInLobby={pathname.startsWith('/join') && localStorage.getItem(LOBBY_KEY) !== null} />
      )}
    </div>
  );
};

export default OwlPost;
