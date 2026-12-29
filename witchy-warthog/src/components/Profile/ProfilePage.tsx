import React from 'react';
import { signOut } from 'firebase/auth';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { auth } from '../../firebaseConfig';
import { useAuthUser, useMyProfile, usePlayerCard, useRequest } from '../../profile/hooks';
import { BADGES, earnedBadges, rankOf, shownAvatar, shownTitle } from '../../profile/rewards';
import type { ModeStats, PlayerStats } from '../../profile/stats';
import type { Profile } from '../../services/profiles';
import { KINGDOMS } from '../JoinGame/JoinGame';
import AddFriendButton from './AddFriendButton';
import FriendsPanel from './FriendsPanel';
import ProfileEditor from './ProfileEditor';
import RecentGames from './RecentGames';
import '../JoinGame/JoinGame.css';
import './Profile.css';

export const Page: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="join-game">
    <main className="setup-panel profile-page">
      <Link to="/join" className="profile-back">← Back to games</Link>
      {children}
    </main>
  </div>
);

const Header: React.FC<{ profile: Profile; stats: PlayerStats }> = ({ profile, stats }) => {
  const rank = rankOf(stats);
  const title = shownTitle(profile.title, stats);
  const kingdom = KINGDOMS.find(entry => entry.id === profile.favoriteKingdom);
  return (
    <header className="profile-header">
      <span className="profile-avatar" style={kingdom ? { borderColor: kingdom.color } : {}} aria-hidden="true">
        {shownAvatar(profile.avatar, stats)}
      </span>
      <div>
        <h1 className="setup-title">{profile.displayName}</h1>
        <p className="profile-title">{title}</p>
        {kingdom && <p className="profile-note">Loyal to {kingdom.name} {kingdom.emblem}</p>}
        {profile.bio && <p className="profile-bio">{profile.bio}</p>}
        <p className="profile-note">
          {title !== rank.name && `${rank.name}, `}{rank.renown} Renown.
          {rank.next && ` ${rank.next.renown - rank.renown} more to reach ${rank.next.name}.`}
        </p>
      </div>
    </header>
  );
};

const ModeRow: React.FC<{ label: string; stats: ModeStats }> = ({ label, stats }) => (
  <tr>
    <th scope="row">{label}</th>
    <td>{stats.played}</td>
    <td>{stats.wins}</td>
    <td>{stats.played ? `${Math.round((100 * stats.wins) / stats.played)}%` : '–'}</td>
    <td>{stats.played ? stats.bestScore : '–'}</td>
    <td>{stats.played ? Math.round(stats.totalScore / stats.played) : '–'}</td>
  </tr>
);

const StatsPanel: React.FC<{ stats: PlayerStats }> = ({ stats }) => {
  const totals: [string, number][] = [
    ['Spells cast', stats.totals.spellsCast],
    ['Towers built', stats.totals.towers],
    ['Wizards recruited', stats.totals.wizards],
    ['Familiars summoned', stats.totals.familiars],
    ['Treasures found', stats.totals.treasures],
    ['Achievement tiles', stats.totals.achievementTiles],
    ['Win streak (online)', stats.winStreak],
    ['Best streak (online)', stats.bestWinStreak],
  ];
  return (
    <section className="profile-section">
      <h2 className="lobby-section-heading">Stats</h2>
      <div className="stats-table-wrap">
        <table className="stats-table">
          <thead>
            <tr><th scope="col">Games</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Win rate</th><th scope="col">Best VP</th><th scope="col">Average VP</th></tr>
          </thead>
          <tbody>
            <ModeRow label="Online" stats={stats.online} />
            <ModeRow label="Solo" stats={stats.solo} />
          </tbody>
        </table>
      </div>
      <dl className="stat-totals">
        {totals.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
  );
};

const BadgesPanel: React.FC<{ stats: PlayerStats }> = ({ stats }) => {
  const earned = earnedBadges(stats);
  return (
    <section className="profile-section">
      <h2 className="lobby-section-heading">Badges ({earned.length} of {BADGES.length})</h2>
      <ul className="badge-grid">
        {BADGES.map(badge => {
          const isEarned = earned.includes(badge);
          return (
            <li key={badge.id} className={`badge ${isEarned ? 'earned' : ''}`}>
              <span className="badge-icon" aria-hidden="true">{badge.icon}</span>
              <strong>{badge.name}</strong>
              <span>{badge.description}</span>
              <span className="badge-progress">
                {isEarned ? 'Earned' : `${Math.min(badge.progress(stats), badge.goal)} / ${badge.goal}`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const LOAD_ERROR = 'Profiles are not available right now. You can still play, and try again later.';

const MyProfile: React.FC<{ uid: string }> = ({ uid }) => {
  const { profile, failed } = useMyProfile(uid);
  const { card, failed: cardFailed } = usePlayerCard(uid);
  if (failed || cardFailed) return <p role="alert">{LOAD_ERROR}</p>;
  if (!profile || !card) return <p>Loading your profile…</p>;
  return (
    <>
      <Header profile={profile} stats={card.stats} />
      <ProfileEditor uid={uid} profile={profile} stats={card.stats} />
      <FriendsPanel uid={uid} friendCode={profile.friendCode} />
      <BadgesPanel stats={card.stats} />
      <StatsPanel stats={card.stats} />
      <RecentGames uid={uid} />
    </>
  );
};

export const OtherProfile: React.FC<{ uid: string; viewerUid: string }> = ({ uid, viewerUid }) => {
  const { card, failed } = usePlayerCard(uid);
  if (failed) return <p role="alert">{LOAD_ERROR}</p>;
  if (!card) return <p>Loading profile…</p>;
  if (!card.profile) return <p>This player doesn't have a profile yet.</p>;
  return (
    <>
      <Header profile={card.profile} stats={card.stats} />
      <AddFriendButton uid={viewerUid} otherUid={uid} />
      <BadgesPanel stats={card.stats} />
      <StatsPanel stats={card.stats} />
    </>
  );
};

const SignOutButton: React.FC = () => {
  const { activeRoomCode, leaveRoom } = useGameState();
  const { busy, error, run } = useRequest();
  const handleSignOut = () => run(async () => {
    await signOut(auth);
    // The next player on this device must not open this player's online game.
    if (activeRoomCode) leaveRoom();
  }, 'Could not sign you out. Please try again.');
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="lobby-leave-btn" onClick={handleSignOut} disabled={busy}>Sign out</button>
    </>
  );
};

const ProfilePage: React.FC = () => {
  const user = useAuthUser();
  const { uid } = useParams();
  if (user === undefined) return <Page><p>Checking your sign-in status…</p></Page>;
  if (!user) return <Navigate to="/" replace />;
  return (
    <Page>
      {!uid || uid === user.uid ? <><MyProfile uid={user.uid} /><SignOutButton /></> : <OtherProfile uid={uid} viewerUid={user.uid} />}
    </Page>
  );
};

export default ProfilePage;
