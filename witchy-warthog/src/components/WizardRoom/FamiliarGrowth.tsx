import React from 'react';
import type { Companion } from '../../profile/familiars';
import { growthOf, LEGENDS, MAX_LEVEL, TRICK_LEVELS, TRICKS, type Trick } from '../../profile/growth';
import type { PlayerStats } from '../../profile/stats';
import Icon from '../ui/Icon';

interface Props {
  companion: Companion;
  stats: PlayerStats;
  onShow: (trick: Trick) => void;
}

// How far a familiar has come, and its tricks. The learned ones can be watched.
const FamiliarGrowth: React.FC<Props> = ({ companion, stats, onShow }) => {
  const { level, stage, progress } = growthOf(stats, companion.id, companion.id);
  return (
    <div className="familiar-growth">
      <p><strong>{companion.name}</strong> {stage.name}, level {level}</p>
      {level < MAX_LEVEL && <progress value={progress} max={1} aria-label={`Progress toward level ${level + 1}`} />}
      <ul aria-label="What it learns">
        {TRICKS[companion.id].map((trick, index) => (
          <li key={trick.move}>
            {TRICK_LEVELS[index] <= level
              ? <button type="button" className="familiar-trick" onClick={() => onShow(trick)}>{trick.name}</button>
              : <span className="familiar-trick locked"><Icon name="lock" /> {trick.name} <small>Level {TRICK_LEVELS[index]}</small></span>}
          </li>
        ))}
        {level < MAX_LEVEL && <li><span className="familiar-trick locked"><Icon name="lock" /> {LEGENDS[companion.id]} coat <small>Level {MAX_LEVEL}</small></span></li>}
      </ul>
    </div>
  );
};

export default FamiliarGrowth;
