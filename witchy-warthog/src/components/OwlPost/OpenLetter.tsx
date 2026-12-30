import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRequest } from '../../profile/hooks';
import { acceptFriendRequest, removeFriendship } from '../../services/friends';
import { deleteGameInvite } from '../../services/gameInvites';
import type { Profile } from '../../services/profiles';
import { gameLinkPath } from '../../shareLinks';
import { painted } from '../ui/painted';
import { WaxSeal } from './Envelope';
import type { Letter } from './letters';
import { closeLetter, putAside } from './post';

interface OpenLetterProps {
  uid: string;
  letter: Letter;
  sender?: Profile;
  // Joining another game closes or leaves this one.
  isInLobby: boolean;
}

const OpenLetter: React.FC<OpenLetterProps> = ({ uid, letter, sender, isInLobby }) => {
  const navigate = useNavigate();
  const { busy, error, run } = useRequest();
  const sheet = useRef<HTMLElement>(null);
  const name = sender?.displayName ?? 'A wizard';
  const later = () => putAside(letter.key);

  useEffect(() => { sheet.current?.focus({ preventScroll: true }); }, []);

  const answer = async (request: () => Promise<unknown>) => {
    if (await run(request, 'That did not work. Please try again.')) closeLetter();
  };
  const join = () => {
    // The game opens either way. An invite that could not be removed is found to be used up next time.
    deleteGameInvite(letter.code!, uid).catch(() => {});
    closeLetter();
    navigate(gameLinkPath(letter.code!));
  };

  return (
    <section
      ref={sheet}
      className="owl-letter"
      role="dialog"
      aria-label={`Letter from ${name}`}
      tabIndex={-1}
      onKeyDown={event => { if (event.key === 'Escape') later(); }}
    >
      <span className="owl-letter-envelope" aria-hidden="true">
        <img src={painted('envelope-back')} alt="" />
        <img className="owl-letter-flap" src={painted('envelope-flap')} alt="" />
      </span>
      <div className="owl-letter-sheet">
        <button type="button" className="owl-later" onClick={later} aria-label="Keep for later">×</button>
        <p className="owl-letter-words">
          {letter.kind === 'game'
            ? <><Link to={`/profile/${letter.from}`}>{name}</Link> invites you to a game</>
            : <><Link to={`/profile/${letter.from}`}>{name}</Link> wants to be friends</>}
        </p>
        {error && <p className="owl-letter-error" role="alert">{error}</p>}
        <div className="owl-letter-answers">
          {letter.kind === 'game' ? (
            <>
              <button type="button" disabled={busy} onClick={join}>{isInLobby ? 'Leave this lobby and join' : 'Join'}</button>
              <button type="button" className="quiet" disabled={busy} onClick={() => answer(() => deleteGameInvite(letter.code!, uid))}>Decline</button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => answer(() => acceptFriendRequest(uid, letter.from))}>Accept</button>
              <button type="button" className="quiet" disabled={busy} onClick={() => answer(() => removeFriendship(uid, letter.from))}>Decline</button>
            </>
          )}
        </div>
      </div>
      <span className="owl-letter-envelope" aria-hidden="true">
        <img src={painted('envelope-front')} alt="" />
        <span className="owl-half"><WaxSeal kingdomId={sender?.favoriteKingdom} /></span>
        <span className="owl-half owl-other-half"><WaxSeal kingdomId={sender?.favoriteKingdom} /></span>
      </span>
    </section>
  );
};

export default OpenLetter;
