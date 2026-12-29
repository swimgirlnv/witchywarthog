import React from 'react';
import type { ScoreBreakdown } from '../../scoring';

export const SCORE_LABELS: [keyof Omit<ScoreBreakdown, 'total'>, string][] = [
  ['gold', 'Gold'],
  ['pairs', 'Wizards and towers'],
  ['matchedSpells', 'Matching spells'],
  ['spellEffects', 'Spell effects'],
  ['items', 'Dungeon items'],
  ['achievements', 'Achievements'],
];

const ScoreDetails: React.FC<{ name: string; score: ScoreBreakdown }> = ({ name, score }) => (
  <div className="ww-details">
    <strong className="ww-details-name">{name}: {score.total} VP if the game ended now</strong>
    <dl className="ww-details-score">
      {SCORE_LABELS.map(([key, label]) => (
        <React.Fragment key={key}><dt>{label}</dt><dd>{score[key]}</dd></React.Fragment>
      ))}
    </dl>
  </div>
);

export default ScoreDetails;
