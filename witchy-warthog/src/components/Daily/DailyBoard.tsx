import React from 'react';
import { Link } from 'react-router-dom';
import { standingsOf, type Standing } from '../../daily';
import { usePlayerCard } from '../../profile/hooks';
import { shownAvatar } from '../../profile/rewards';
import Avatar from '../Profile/Avatar';
import Icon from '../ui/Icon';
import { useDailyEntries } from './hooks';
import './Daily.css';

const PLACES = ['', 'Won the game', 'Came second', 'Came third'];

const progressOf = ({ entry }: Standing) => {
  if (!entry.finishedAt) return 'Still playing';
  return typeof entry.score === 'number' ? PLACES[entry.rank ?? 0] ?? '' : 'Ended early';
};

const Row: React.FC<{ standing: Standing; isMe: boolean }> = ({ standing, isMe }) => {
  const { card } = usePlayerCard(standing.uid);
  const { place, entry } = standing;
  return (
    <li className={`lobby-player-row daily-row ${isMe ? 'me' : ''}`}>
      <span className="daily-place">
        {place === 1 ? <Icon name="trophy" /> : place && `${place}.`}
        {place === 1 && <span className="ww-visually-hidden">1.</span>}
      </span>
      <Link to={`/profile/${standing.uid}`} className="friend-link">
        <span className="profile-avatar small" aria-hidden="true">{card && <Avatar id={shownAvatar(card.profile?.avatar ?? '', card.stats).id} />}</span>
        <span className="profile-chip-text">
          <strong>{card ? card.profile?.displayName ?? 'Unknown player' : 'Loading…'}{isMe && ' (you)'}</strong>
          <span>{progressOf(standing)}</span>
        </span>
      </Link>
      {place && <strong className="daily-score">{entry.score} VP</strong>}
    </li>
  );
};

// One day's scores of this player and their friends.
const DailyBoard: React.FC<{ day: string; uid: string }> = ({ day, uid }) => {
  const { entries, hasFriends, failed } = useDailyEntries(day, uid);
  const standings = entries && standingsOf(entries);
  return (
    <>
      {failed && <p className="join-error" role="alert">The scores could not be loaded.</p>}
      {!standings && !failed && <p className="daily-note" role="status">Loading the scores…</p>}
      {standings?.length === 0 && <p className="public-games-empty daily-empty">No scores yet</p>}
      {standings && standings.length > 0 && (
        <ol className="lobby-player-list daily-board">
          {standings.map(standing => <Row key={standing.uid} standing={standing} isMe={standing.uid === uid} />)}
        </ol>
      )}
      {!hasFriends && <Link to="/profile" className="daily-add">Add friends to compete with</Link>}
    </>
  );
};

export default DailyBoard;
