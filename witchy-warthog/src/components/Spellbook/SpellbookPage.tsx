import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuthUser, useMyProfile, usePlayerCard, useSpellbook } from '../../profile/hooks';
import type { Spellbook } from '../../profile/spellbook';
import HallPage from '../JoinGame/HallPage';
import Book from './Book';
import './Spellbook.css';

const LOAD_ERROR = 'This spellbook could not be opened. Please try again later.';

// When this player last opened their own book, on this device.
const seenKey = (uid: string) => `witchyWarthog.spellbookSeen.${uid}`;
const readSeen = (uid: string) => {
  try {
    return Number(localStorage.getItem(seenKey(uid))) || 0;
  } catch {
    return 0;
  }
};

const OwnBook: React.FC<{ uid: string; book: Spellbook }> = ({ uid, book }) => {
  const { profile, failed } = useMyProfile(uid);
  const [seenAt] = useState(() => readSeen(uid));
  useEffect(() => {
    try {
      localStorage.setItem(seenKey(uid), String(Date.now()));
    } catch {
      // Then the same cards are new again next time.
    }
  }, [uid]);
  if (!profile) return <p className="hall-panel" role={failed ? 'alert' : undefined}>{failed ? LOAD_ERROR : 'Opening your spellbook…'}</p>;
  return <Book book={book} owner={profile.displayName} seenAt={seenAt} />;
};

const FriendBook: React.FC<{ uid: string; book: Spellbook }> = ({ uid, book }) => {
  const { card, failed } = usePlayerCard(uid);
  if (failed) return <p className="hall-panel" role="alert">{LOAD_ERROR}</p>;
  if (!card) return <p className="hall-panel">Opening the spellbook…</p>;
  return <Book book={book} owner={card.profile?.displayName ?? 'a wizard'} seenAt={Infinity} />;
};

const LoadedBook: React.FC<{ uid: string; isOwn: boolean }> = ({ uid, isOwn }) => {
  const { book, failed } = useSpellbook(uid, isOwn);
  if (!book) return <p className="hall-panel" role={failed ? 'alert' : undefined}>{failed ? LOAD_ERROR : 'Opening the spellbook…'}</p>;
  return isOwn ? <OwnBook uid={uid} book={book} /> : <FriendBook uid={uid} book={book} />;
};

const SpellbookPage: React.FC = () => {
  const user = useAuthUser();
  const { uid = user?.uid } = useParams();
  if (user === null) return <Navigate to="/" replace />;
  const isOwn = uid === user?.uid;
  return (
    <HallPage
      title="Spellbook"
      subtitle="Every card ever played"
      scene="study"
      aside={<Link to={isOwn ? '/profile' : `/profile/${uid}`} className="hall-back">{isOwn ? '← Back to your profile' : '← Back to their profile'}</Link>}
    >
      {user && uid ? <LoadedBook key={uid} uid={uid} isOwn={isOwn} /> : <p className="hall-panel">Checking your sign-in status…</p>}
    </HallPage>
  );
};

export default SpellbookPage;
