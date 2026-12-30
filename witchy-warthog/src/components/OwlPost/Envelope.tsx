import React from 'react';
import { KINGDOMS } from '../JoinGame/kingdoms';
import { painted } from '../ui/painted';
import './OwlPost.css';

// Wax in the color of the sender's kingdom, with its emblem pressed into it. Plain red for those without one.
export const WaxSeal: React.FC<{ kingdomId?: string | null }> = ({ kingdomId }) => {
  const kingdom = KINGDOMS.find(({ id }) => id === kingdomId);
  return (
    <span className="owl-seal">
      <img src={painted(`wax-${kingdom?.id ?? 'plain'}`)} alt="" />
      {kingdom && <img className="owl-seal-emblem" src={kingdom.emblem} alt="" />}
    </span>
  );
};

const Envelope: React.FC<{ kingdomId?: string | null }> = ({ kingdomId }) => (
  <span className="owl-envelope" aria-hidden="true">
    <img src={painted('envelope-front')} alt="" />
    <img src={painted('envelope-flap')} alt="" />
    <WaxSeal kingdomId={kingdomId} />
  </span>
);

export default Envelope;
