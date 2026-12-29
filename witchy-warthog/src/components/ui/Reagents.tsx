import React from 'react';
import { REAGENT_INFO, reagentEntries } from './gameInfo';

interface ReagentsProps {
  bundle: Record<string, number>;
  // Adds the reagent names, for places with room to spell them out.
  named?: boolean;
}

const Reagents: React.FC<ReagentsProps> = ({ bundle, named = false }) => (
  <span className="ww-reagents">
    {reagentEntries(bundle).map(([reagent, amount]) => (
      <span key={reagent} className="ww-reagent">
        <span>{amount}</span>
        <img src={REAGENT_INFO[reagent].icon} alt={named ? '' : REAGENT_INFO[reagent].label} />
        {named && <span>{REAGENT_INFO[reagent].label}</span>}
      </span>
    ))}
  </span>
);

export default Reagents;
