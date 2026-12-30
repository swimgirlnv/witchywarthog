import React from 'react';
import hatArt from '../../assets/painted/relic-campaign-still.webp';
import wizardArt from '../../assets/avatars/wise-warthog.webp';
import queenArt from '../../assets/avatars/unicorn-usurper.webp';
import { useGameState } from '../../contexts/GameStateContext';
import { isTeamAhead, sidePoints } from '../../scoring';
import { isTeamGame } from '../../team';
import './Team.css';

// How far a lead of this many points pulls the hat to one side.
const FULL_PULL_VP = 60;

// Both sides pull at the hat. Whoever is ahead has it nearer.
const TeamScore: React.FC = () => {
  const { gameState } = useGameState();
  if (!isTeamGame(gameState)) return null;
  const points = sidePoints(gameState);
  const pull = Math.max(-1, Math.min(1, (points.queen - points.team) / FULL_PULL_VP));
  return (
    <section className={`team-score ${isTeamAhead(points) ? 'ahead' : 'behind'}`} aria-label="Your team against Queen Glitterhoof">
      <span className="team-side">
        <img src={wizardArt} alt="" />
        <span><strong>Your team</strong><b>{points.team} VP</b></span>
      </span>
      <span className="team-rope" aria-hidden="true"><img src={hatArt} alt="" style={{ left: `${50 + 42 * pull}%` }} /></span>
      <span className="team-side queen">
        <span><strong>Queen Glitterhoof</strong><b>{points.queen} VP</b></span>
        <img src={queenArt} alt="" />
      </span>
    </section>
  );
};

export default TeamScore;
