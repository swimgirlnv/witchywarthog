import React from 'react';
import type { Player } from '../../contexts/GameStateContext';
import { SECRET_QUEST_VP, secretQuestOf } from '../../secretQuests';
import { painted } from '../ui/painted';
import './SecretQuest.css';

// Only for the eyes of the player whose quest it is, or for everyone once the game is over.
const SecretQuestCard: React.FC<{ player: Player; label?: string }> = ({ player, label = 'Your secret quest' }) => {
  const quest = secretQuestOf(player);
  if (!quest) return null;
  const count = Math.min(quest.goal, quest.count(player));
  const isMet = count >= quest.goal;
  return (
    <section className={`ww-secret-quest ${isMet ? 'met' : ''}`} aria-label="Secret quest">
      <img src={painted(isMet ? 'story-star' : 'wax-plain')} alt="" />
      <div>
        <em>{label}</em>
        <strong>{quest.title}</strong>
        <span>{quest.description}</span>
      </div>
      <progress value={count} max={quest.goal} aria-hidden="true" />
      <span className="ww-secret-quest-count">{count} of {quest.goal}</span>
      <span className="ww-secret-quest-vp">{SECRET_QUEST_VP} VP</span>
    </section>
  );
};

export default SecretQuestCard;
