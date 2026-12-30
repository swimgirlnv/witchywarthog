import React, { useState } from 'react';
import { CURIOS, type CurioShelf as Shelf } from '../../merchant';
import { KEEPSAKES, starsOf, wonKeepsakes } from '../../profile/keepsakes';
import type { PlayerStats } from '../../profile/stats';
import { playSound } from '../../sound/sound';
import Tooltip from '../ui/Tooltip';
import CurioDrawing from './CurioDrawing';

// What was won in games and the merchant's gifts, on the profile page. They have opinions.
const CurioShelf: React.FC<{ stats: PlayerStats; shelf?: Shelf }> = ({ stats, shelf = {} }) => {
  const [touched, setTouched] = useState<{ id: string; count: number } | null>(null);
  const owned = [...wonKeepsakes(stats), ...CURIOS.filter(({ id }) => id in shelf)];
  if (owned.length === 0) return null;
  const speaker = owned.find(({ id }) => id === touched?.id);
  const touch = (id: string) => {
    playSound('sparkle');
    setTouched({ id, count: touched?.id === id ? touched.count + 1 : 0 });
  };
  return (
    <section className="hall-panel trophy-shelf curio-shelf">
      <h2>Curiosities <span className="hall-count">{owned.length} of {KEEPSAKES.length + CURIOS.length}</span></h2>
      <ul>
        {owned.map(curio => (
          <li key={curio.id}>
            <Tooltip content={<><strong>{curio.name}</strong><p>{curio.description}</p></>}>
              <button type="button" className="trophy" onClick={() => touch(curio.id)} aria-label={`${curio.name}. ${curio.description}`}>
                <span key={touched?.id === curio.id ? touched.count : 'still'} className={touched?.id === curio.id ? 'curio-touched' : undefined}>
                  <CurioDrawing id={curio.id} stars={starsOf(stats)} />
                </span>
                <span className="trophy-plank" />
                <span className="trophy-label" aria-hidden="true"><strong>{curio.name}</strong></span>
              </button>
            </Tooltip>
          </li>
        ))}
      </ul>
      <p className="curio-saying" role="status">
        {speaker && touched && <span key={`${touched.id} ${touched.count}`}>{speaker.sayings[touched.count % speaker.sayings.length]}</span>}
      </p>
    </section>
  );
};

export default CurioShelf;
