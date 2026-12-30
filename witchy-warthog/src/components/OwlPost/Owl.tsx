import React from 'react';
import { painted } from '../ui/painted';
import Envelope from './Envelope';
import './OwlPost.css';

// The Enchanted Owl from the cards, cut into parts by art/owl-post/cut.py.
const Owl: React.FC<{ kingdomId?: string | null; hasLetter: boolean }> = ({ kingdomId, hasLetter }) => (
  <span className="owl" aria-hidden="true">
    <img className="owl-tail" src={painted('post-owl-tail')} alt="" />
    <img className="owl-wing" src={painted('post-owl-wing')} alt="" />
    <span className="owl-other-side"><img className="owl-wing" src={painted('post-owl-wing')} alt="" /></span>
    {hasLetter && <Envelope kingdomId={kingdomId} />}
    <img className="owl-body" src={painted('post-owl-body')} alt="" />
  </span>
);

export default Owl;
