import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';
import { flairUnlockedBy } from '../../profile/flair';
import { companionOf } from '../../profile/familiars';
import { KEEPSAKES } from '../../profile/keepsakes';
import { BADGES } from '../../profile/rewards';
import { resultForPlayer } from '../../profile/stats';
import { recordGame, type GameReward } from '../../services/profiles';
import CurioDrawing from '../Merchant/CurioDrawing';
import { useMyFlair } from '../Flair/FlairContext';
import NewPages from '../Spellbook/NewPages';
import Icon from '../ui/Icon';
import GrownFamiliar from '../WizardRoom/GrownFamiliar';
import Relic from '../WizardRoom/Relic';
import './Profile.css';

// Shown on the game over screen. Saves the finished game to the player's stats.
const GameRewards: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId, hasUnsavedMoves } = useGameState();
  const user = useAuthUser();
  const { outfit } = useMyFlair();
  const [reward, setReward] = useState<GameReward | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const uid = user?.uid;

  useEffect(() => {
    const result = resultForPlayer(gameState, viewerPlayerId, activeRoomCode);
    // The server only counts a game that it knows has ended.
    if (!uid || !result || hasUnsavedMoves) return;
    let current = true;
    setFailed(false);
    recordGame(uid, result)
      .then(saved => { if (current) setReward(saved); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [activeRoomCode, attempt, gameState, hasUnsavedMoves, uid, viewerPlayerId]);

  if (user === undefined || !resultForPlayer(gameState, viewerPlayerId, activeRoomCode)) return null;
  if (!user) return <p className="game-rewards">Sign in before your next game to earn badges and keep stats.</p>;
  if (failed) {
    return (
      <div className="game-rewards" role="alert">
        This game could not be saved to your profile.{' '}
        <button type="button" className="profile-btn small" onClick={() => setAttempt(attempt + 1)}>Try again</button>
      </div>
    );
  }
  if (!reward) return <p className="game-rewards">Saving this game to your profile…</p>;

  const badges = BADGES.filter(badge => reward.badgeIds.includes(badge.id));
  const keepsakes = KEEPSAKES.filter(({ id }) => reward.keepsakeIds?.includes(id));
  const familiar = companionOf(reward.familiar?.id);
  return (
    <section className="game-rewards" aria-label="Your rewards">
      <strong>+{reward.renown} Renown</strong>
      {badges.length + keepsakes.length > 0 && (
        <ul className="badge-grid">
          {badges.map(badge => (
            <li key={badge.id} className="badge earned">
              <Relic badgeId={badge.id} isEarned />
              <strong>New badge: {badge.name}</strong>
              <span>{badge.description}</span>
              {flairUnlockedBy(badge.name).map(name => <span key={name}><Icon name="unlocked" /> {name}</span>)}
            </li>
          ))}
          {keepsakes.map(({ id, name, description }) => (
            <li key={id} className="badge earned">
              {/* The hat comes with its first star. */}
              <CurioDrawing id={id} stars={[true]} />
              <strong>New curiosity: {name}</strong>
              <span>{description}</span>
            </li>
          ))}
        </ul>
      )}
      {familiar && reward.familiar!.to > reward.familiar!.from && <GrownFamiliar companion={familiar} from={reward.familiar!.from} to={reward.familiar!.to} outfit={outfit} />}
      <NewPages uid={user.uid} since={gameState.startedAt} />
      <Link to="/profile">See your profile</Link>
    </section>
  );
};

export default GameRewards;
