import React from 'react';
import { Link } from 'react-router-dom';

interface SceneCardProps {
  // The painting on it, one of the places in assets/art.
  picture: string;
  name: string;
  to?: string;
  onOpen?: () => void;
  // Where the player stands with it.
  children?: React.ReactNode;
}

// A painted place with its name on it. Leads to a page, or opens a window.
const SceneCard: React.FC<SceneCardProps> = ({ picture, name, to, onOpen, children }) => {
  const inside = (
    <>
      <img src={picture} alt="" />
      <span className="scene-card-words"><strong>{name}</strong>{children}</span>
    </>
  );
  return to
    ? <Link className="scene-card" to={to}>{inside}</Link>
    : <button type="button" className="scene-card" aria-haspopup="dialog" onClick={onOpen}>{inside}</button>;
};

export default SceneCard;
