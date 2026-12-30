import React from 'react';
import { BADGES, earnedBadges } from '../../profile/rewards';
import { SECRETS } from '../../profile/secrets';
import type { PlayerStats } from '../../profile/stats';
import Tooltip from '../ui/Tooltip';
import Relic, { CoveredRelic } from './Relic';
import './WizardRoom.css';

const TrophyShelf: React.FC<{ stats: PlayerStats; secrets?: string[] }> = ({ stats, secrets = [] }) => {
  const earned = earnedBadges(stats);
  const found = SECRETS.filter(({ id }) => secrets.includes(id));
  return (
    <section className="hall-panel trophy-shelf">
      <h2>Trophy shelf <span className="hall-count">{earned.length + found.length} of {BADGES.length + SECRETS.length}</span></h2>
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
        {SECRETS.map(secret => {
          const isFound = found.includes(secret);
          const name = isFound ? secret.name : 'Hidden trophy';
          const text = isFound ? secret.description : secret.riddle;
          return (
            <li key={secret.id}>
              <Tooltip content={<><strong>{name}</strong><p>{text}</p></>}>
                <div className="trophy" tabIndex={0} role="group" aria-label={`${name}. ${text}`}>
                  {isFound ? <Relic badgeId={secret.id} isEarned /> : <CoveredRelic />}
                  <span className="trophy-plank" />
                  <span className="trophy-label" aria-hidden="true"><strong>{name}</strong></span>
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
