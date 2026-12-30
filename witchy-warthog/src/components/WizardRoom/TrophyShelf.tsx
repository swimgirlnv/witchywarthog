import React from 'react';
import { BADGES, earnedBadges } from '../../profile/rewards';
import type { PlayerStats } from '../../profile/stats';
import Tooltip from '../ui/Tooltip';
import Relic from './Relic';
import './WizardRoom.css';

const TrophyShelf: React.FC<{ stats: PlayerStats }> = ({ stats }) => {
  const earned = earnedBadges(stats);
  return (
    <section className="hall-panel trophy-shelf">
      <h2>Trophy shelf <span className="hall-count">{earned.length} of {BADGES.length}</span></h2>
      <ul>
        {BADGES.map(badge => {
          const isEarned = earned.includes(badge);
          const status = isEarned ? 'Earned' : `${Math.min(badge.progress(stats), badge.goal)} / ${badge.goal}`;
          return (
            <li key={badge.id}>
              <Tooltip content={<><strong>{badge.name}</strong><p>{badge.description}</p></>}>
                <div className="trophy" tabIndex={0} role="group" aria-label={`${badge.name}. ${badge.description} ${status}`}>
                  <Relic badgeId={badge.id} isEarned={isEarned} />
                  <span className="trophy-plank" />
                  <span className="trophy-label" aria-hidden="true">
                    <strong>{badge.name}</strong>
                    {!isEarned && <span>{status}</span>}
                  </span>
                </div>
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default TrophyShelf;
