import React from 'react';
import { callName } from '../../names';
import type { FinalScore } from '../../scoring';
import { secretQuestOf } from '../../secretQuests';
import { kingdomTint } from '../Kingdom/kingdom';
import { painted } from '../ui/painted';
import './SecretQuest.css';

// What everyone was after all along, on the final scores.
const SecretQuestReveal: React.FC<{ scores: FinalScore[]; style?: React.CSSProperties; className?: string }> = ({ scores, style, className = '' }) => {
  const quests = scores.flatMap(({ player, score }) => {
    const quest = secretQuestOf(player);
    return quest ? [{ player, quest, vp: score.secretQuest }] : [];
  });
  if (quests.length === 0) return null;
  return (
    <section className={`ww-quest-reveal ${className}`} style={style} aria-labelledby="quest-reveal-heading">
      <h2 id="quest-reveal-heading">Secret quests</h2>
      <ul>
        {quests.map(({ player, quest, vp }) => (
          <li key={player.id} className={vp > 0 ? 'met' : ''} {...kingdomTint(player.name)}>
            <img src={painted(vp > 0 ? 'story-star' : 'wax-plain')} alt="" />
            <div>
              <em>{callName(player)}</em>
              <strong>{quest.title}</strong>
              <span>{quest.description}</span>
            </div>
            <b>{vp > 0 ? `+${vp} VP` : `${Math.min(quest.goal, quest.count(player))} of ${quest.goal}`}</b>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default SecretQuestReveal;
