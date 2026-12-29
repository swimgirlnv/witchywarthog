import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { REAGENTS, REAGENT_INFO, TRACK_MAX } from '../ui/gameInfo';
import Change from '../Progress/Change';
import Tooltip from '../ui/Tooltip';

const ReagentTracks: React.FC = () => {
  const { gameState } = useGameState();
  return (
    <section className="ww-panel ww-tracks" aria-label="Reagent values">
      <h2>Reagent values</h2>
      <div className="ww-tracks-row">
        {REAGENTS.map(reagent => {
          const value = gameState.resources[reagent];
          const { label, icon } = REAGENT_INFO[reagent];
          return (
            <Tooltip
              key={reagent}
              content={(
                <div className="ww-details">
                  <strong className="ww-details-name">{label} is worth {value} mana</strong>
                  <p>That is what you get for each one you convert.</p>
                  <p>Converting lowers the value by 1 for each one you turn in. Gather cards raise it. It stays between 1 and {TRACK_MAX}.</p>
                </div>
              )}
            >
              <div className="ww-track" tabIndex={0}>
                <img src={icon} alt="" />
                <span className="ww-track-name">{label}</span>
                <strong className="ww-track-value">{value}<span className="ww-visually-hidden"> mana each</span></strong>
                <Change value={value} />
                <span className="ww-track-steps" aria-hidden="true">
                  {Array.from({ length: TRACK_MAX }, (_, step) => (
                    <i key={step} className={step < value ? 'on' : ''} />
                  ))}
                </span>
              </div>
            </Tooltip>
          );
        })}
      </div>
    </section>
  );
};

export default ReagentTracks;
