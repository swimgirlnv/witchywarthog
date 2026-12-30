import React from 'react';
import { COLLECTIONS, isComplete, type Belongings } from '../../profile/collections';
import { BADGES, earnedBadges } from '../../profile/rewards';
import { SECRETS } from '../../profile/secrets';
import Tooltip from '../ui/Tooltip';
import Relic, { CoveredRelic } from './Relic';
import './WizardRoom.css';

const TrophyShelf: React.FC<{ belongings: Belongings; secrets?: string[] }> = ({ belongings, secrets = [] }) => {
  const { stats } = belongings;
  const earned = earnedBadges(stats);
  const found = SECRETS.filter(({ id }) => secrets.includes(id));
  // Both kinds look the same on the shelf. Only badges give Renown.
  const trophies = [
    ...BADGES.map(badge => ({ ...badge, count: badge.progress(stats), isEarned: earned.includes(badge) })),
    ...COLLECTIONS.map(collection => ({ ...collection, count: collection.progress(belongings), isEarned: isComplete(collection, belongings) })),
  ];
  return (
    <section className="hall-panel trophy-shelf">
      <h2>Trophy shelf <span className="hall-count">{trophies.filter(({ isEarned }) => isEarned).length + found.length} of {trophies.length + SECRETS.length}</span></h2>
      <ul>
        {trophies.map(({ id, name, description, goal, count, isEarned }) => {
          const status = isEarned ? 'Earned' : `${Math.min(count, goal)} / ${goal}`;
          return (
            <li key={id}>
              <Tooltip content={<><strong>{name}</strong><p>{description}</p></>}>
                <div className="trophy" tabIndex={0} role="group" aria-label={`${name}. ${description} ${status}`}>
                  <Relic badgeId={id} isEarned={isEarned} />
                  <span className="trophy-plank" />
                  <span className="trophy-label" aria-hidden="true">
                    <strong>{name}</strong>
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
