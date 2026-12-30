import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { auth } from '../../firebaseConfig';
import { useAuthUser, useMyProfile, usePlayerCard, useRequest, useSpellbook } from '../../profile/hooks';
import { flairOf } from '../../profile/flair';
import { companionOf } from '../../profile/familiars';
import { growthOf, type Trick } from '../../profile/growth';
import { wornOutfit } from '../../profile/outfit';
import { sayGoodbye } from '../../profile/playerStatus';
import { rankOf, shownAvatar } from '../../profile/rewards';
import Avatar from './Avatar';
import type { ModeStats, PlayerStats } from '../../profile/stats';
import type { Profile } from '../../services/profiles';
import MagicStar from '../Flair/MagicStar';
import HallPage from '../JoinGame/HallPage';
import { KINGDOMS } from '../JoinGame/kingdoms';
import Companion from '../WizardRoom/Companion';
import FamiliarGrowth from '../WizardRoom/FamiliarGrowth';
import CurioShelf from '../Merchant/CurioShelf';
import PotionShelf from '../Potions/PotionShelf';
import SpellbookPanel from '../Spellbook/SpellbookPanel';
import Wardrobe from '../WizardRoom/Wardrobe';
import Tower from '../WizardRoom/Tower';
import TrophyShelf from '../WizardRoom/TrophyShelf';
import { useWorkingPotion } from '../Potions/activePotion';
import Hexed from '../Potions/Hexed';
import HexName from '../Potions/HexName';
import AddFriendButton from './AddFriendButton';
import FriendsPanel from './FriendsPanel';
import ProfileEditor from './ProfileEditor';
import RecentGames from './RecentGames';
import './Profile.css';

export const Page: React.FC<{ title?: string; children: React.ReactNode }> = ({ title = 'Player profile', children }) => (
  <HallPage
    title={title}
    subtitle="Badges, stats and arcane glory"
    scene="study"
    aside={<Link to="/join" className="hall-back">← Back to games</Link>}
  >
    <div className="profile-page">{children}</div>
  </HallPage>
);

const kingdomOf = (profile: Profile) => KINGDOMS.find(entry => entry.id === profile.favoriteKingdom);

interface HeaderProps {
  profile: Profile;
  stats: PlayerStats;
  // Only on a player's own profile, which has an empty cushion until they pick a familiar.
  onPickFamiliar?: () => void;
  // Only on a player's own profile, whose familiar can be dressed up.
  ownUid?: string;
  children: React.ReactNode;
}

const Header: React.FC<HeaderProps> = ({ profile, stats, onPickFamiliar, ownUid, children }) => {
  const { title, circle } = flairOf(profile, stats);
  const kingdom = kingdomOf(profile);
  const companion = companionOf(profile.familiar);
  const hex = useWorkingPotion(profile.hex);
  const [show, setShow] = useState<{ trick: Trick; count: number }>();
  const [isDressing, setIsDressing] = useState(false);
  return (
    <section className="hall-panel hall-parchment" aria-label="About this player">
      <div className="profile-header">
        <span className="profile-emblem" style={{ color: kingdom?.color }} aria-hidden="true">
          <MagicStar colors={circle.colors} />
          <Hexed hexId={hex?.id} isFamiliar>
            <span className="profile-avatar" style={kingdom ? { borderColor: kingdom.color } : {}}><Avatar id={shownAvatar(profile.avatar, stats).id} /></span>
          </Hexed>
        </span>
        <div className="profile-about">
          <h2>{profile.displayName}</h2>
          <p className="profile-title">{title}</p>
          {hex && <p><HexName potion={hex} /></p>}
          {kingdom && <p>Loyal to {kingdom.name} <img className="kingdom-mark" src={kingdom.emblem} alt="" /></p>}
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
        </div>
        {companion && <Companion key={companion.id} companion={companion} level={growthOf(stats, companion.id).level} outfit={wornOutfit(profile, stats)} show={show} />}
        {!companion && onPickFamiliar && (
          <div className="companion-empty">
            <button type="button" className="profile-btn plain" onClick={onPickFamiliar}>Pick a familiar</button>
            <span className="companion-cushion" />
          </div>
        )}
      </div>
      {companion && !isDressing && <FamiliarGrowth companion={companion} stats={stats} onShow={trick => setShow({ trick, count: (show?.count ?? 0) + 1 })} />}
      {companion && ownUid && (
        <>
          <button type="button" className="profile-btn plain wardrobe-door" aria-expanded={isDressing} onClick={() => setIsDressing(!isDressing)}>{isDressing ? 'Close wardrobe' : `Dress up ${companion.name}`}</button>
          {isDressing && <Wardrobe uid={ownUid} profile={profile} stats={stats} />}
        </>
      )}
      {children}
    </section>
  );
};

const TowerPanel: React.FC<{ profile: Profile; stats: PlayerStats; ownerUid?: string }> = ({ profile, stats, ownerUid }) => {
  const rank = rankOf(stats);
  return (
    <section className="hall-panel tower-panel" aria-label="Tower and Renown">
      <Tower renown={rank.renown} color={kingdomOf(profile)?.color} ownerUid={ownerUid} />
      <div className="profile-rank">
        <p><strong>{rank.renown} Renown</strong> ({rank.name})</p>
        {rank.next && (
          <>
            <progress value={rank.renown} max={rank.next.renown} aria-label={`Renown toward ${rank.next.name}`} />
            <p>{rank.next.renown - rank.renown} more to reach {rank.next.name}</p>
          </>
        )}
      </div>
    </section>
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
    <section className="hall-panel">
      <h2>Stats</h2>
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

// Everything this player has collected.
const Shelves: React.FC<{ uid: string; profile: Profile | null; stats: PlayerStats }> = ({ uid, profile, stats }) => {
  // The closed book beside it starts a new one where there is none, see SpellbookPanel.
  const { book } = useSpellbook(uid, false);
  const { potions, curios, secrets } = profile ?? {};
  return (
    <>
      <TrophyShelf belongings={{ stats, potions, curios, book }} secrets={secrets} />
      <CurioShelf stats={stats} shelf={curios} />
      <PotionShelf potions={potions} />
    </>
  );
};

const LOAD_ERROR = 'Profiles are not available right now. You can still play, and try again later.';

const MyProfile: React.FC<{ uid: string }> = ({ uid }) => {
  const { profile, failed } = useMyProfile(uid);
  const { card, failed: cardFailed } = usePlayerCard(uid);
  const [editing, setEditing] = useState<'profile' | 'familiar' | null>(null);
  if (failed || cardFailed) return <p className="hall-panel" role="alert">{LOAD_ERROR}</p>;
  if (!profile || !card) return <p className="hall-panel">Loading your profile…</p>;
  return (
    <div className="profile-columns">
      <div className="profile-main">
        <Header profile={profile} stats={card.stats} ownUid={uid} onPickFamiliar={editing ? undefined : () => setEditing('familiar')}>
          {editing
            ? <ProfileEditor uid={uid} profile={profile} stats={card.stats} startAtFamiliar={editing === 'familiar'} onClose={() => setEditing(null)} />
            : <button type="button" className="profile-btn" onClick={() => setEditing('profile')}>Edit profile</button>}
        </Header>
        <Shelves uid={uid} profile={card.profile} stats={card.stats} />
        <StatsPanel stats={card.stats} />
        <RecentGames uid={uid} />
      </div>
      <div className="profile-side">
        <TowerPanel profile={profile} stats={card.stats} ownerUid={uid} />
        <SpellbookPanel uid={uid} isOwn />
        <FriendsPanel uid={uid} friendCode={profile.friendCode} />
      </div>
    </div>
  );
};

export const OtherProfile: React.FC<{ uid: string; viewerUid: string }> = ({ uid, viewerUid }) => {
  const { card, failed } = usePlayerCard(uid);
  if (failed) return <p className="hall-panel" role="alert">{LOAD_ERROR}</p>;
  if (!card) return <p className="hall-panel">Loading profile…</p>;
  if (!card.profile) return <p className="hall-panel">This player doesn't have a profile yet.</p>;
  return (
    <div className="profile-columns">
      <div className="profile-main">
        <Header profile={card.profile} stats={card.stats}>
          <AddFriendButton uid={viewerUid} otherUid={uid} showStatus />
        </Header>
        <Shelves uid={uid} profile={card.profile} stats={card.stats} />
        <StatsPanel stats={card.stats} />
      </div>
      <div className="profile-side">
        <TowerPanel profile={card.profile} stats={card.stats} />
        <SpellbookPanel uid={uid} isOwn={uid === viewerUid} />
      </div>
    </div>
  );
};

const SignOutButton: React.FC = () => {
  const { activeRoomCode, leaveRoom } = useGameState();
  const { busy, error, run } = useRequest();
  const handleSignOut = () => run(async () => {
    await sayGoodbye();
    await signOut(auth);
    // The next player on this device must not open this player's online game.
    if (activeRoomCode) leaveRoom();
  }, 'Could not sign you out. Please try again.');
  return (
    <footer className="hall-footer">
      <button type="button" className="hall-quiet-btn" onClick={handleSignOut} disabled={busy}>Sign out</button>
      {error && <p role="alert">{error}</p>}
    </footer>
  );
};

const ProfilePage: React.FC = () => {
  const user = useAuthUser();
  const { uid } = useParams();
  if (user === undefined) return <Page><p className="hall-panel">Checking your sign-in status…</p></Page>;
  if (!user) return <Navigate to="/" replace />;
  return (
    <Page title={!uid || uid === user.uid ? 'Your profile' : undefined}>
      {!uid || uid === user.uid ? <><MyProfile uid={user.uid} /><SignOutButton /></> : <OtherProfile uid={uid} viewerUid={user.uid} />}
    </Page>
  );
};

export default ProfilePage;
