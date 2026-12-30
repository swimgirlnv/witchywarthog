import React from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { useTable } from '../../services/soloShare';
import { listNames } from '../GameMenu/names';
import Icon from '../ui/Icon';
import { useWatchers } from './useWatchers';
import './Watch.css';

const MOST_NAMES = 2;

const watchingText = (names: string[]) => {
  const shown = names.length > MOST_NAMES ? [names[0], `${names.length - 1} others`] : names;
  return `${listNames(shown)} ${names.length === 1 && names[0] !== 'You' ? 'is' : 'are'} watching`;
};

// Tells everyone at the table who is looking on.
const Watchers: React.FC = () => {
  const { watcherUid } = useGameState();
  const here = useWatchers(useTable().code).filter(({ isHere }) => isHere)
    .sort((a, b) => Number(b.uid === watcherUid) - Number(a.uid === watcherUid));
  const names = here.map(({ uid, name }) => (uid === watcherUid ? 'You' : name));

  return (
    // Always there, so that screen readers notice when someone comes.
    <div className="ww-watchers" role="status">
      {names.length > 0 && (
        <p key={here.map(({ uid }) => uid).join()} title={listNames(names)}><Icon name="eye" /> <span>{watchingText(names)}</span></p>
      )}
    </div>
  );
};

export default Watchers;
