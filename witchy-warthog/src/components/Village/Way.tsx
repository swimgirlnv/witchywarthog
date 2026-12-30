import React from 'react';
import { Link } from 'react-router-dom';

interface PlankProps {
  name: string;
  // What is new about it, in a word or two.
  note?: string | false;
}

export const Plank: React.FC<PlankProps> = ({ name, note }) => (
  <span className="way-plank"><strong>{name}</strong>{note && <small>{note}</small>}</span>
);

interface WayProps extends PlankProps {
  // Where it stands in the village, in VillageWays.css.
  place: string;
  picture: React.ReactNode;
  to?: string;
  onOpen?: () => void;
}

// A thing in the village with its name on a plank under it. Leads to a page, or opens a window.
export const Way: React.FC<WayProps> = ({ place, picture, name, note, to, onOpen }) => {
  const inside = (
    <>
      <span className="way-picture" aria-hidden="true">{picture}</span>
      <Plank name={name} note={note} />
    </>
  );
  return (
    <li className={`way-${place}`}>
      {to
        ? <Link className="way" to={to}>{inside}</Link>
        : <button type="button" className="way" aria-haspopup="dialog" onClick={onOpen}>{inside}</button>}
    </li>
  );
};
