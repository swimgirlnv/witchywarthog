import React from 'react';
import type { Said } from '../../ai/useRivalTalk';
import { characterOf } from '../../ai/characters';
import { useGameState } from '../../contexts/GameStateContext';
import Dialog from '../ui/Dialog';
import Quote from './Quote';

// A button that opens everything the AI rivals have said, for lines that went by unread.
const TalkLog: React.FC<{ said: Said[]; isOpen: boolean; onToggle: (isOpen: boolean) => void }> = ({ said, isOpen, onToggle }) => {
  const { gameState: { players } } = useGameState();
  if (!players.some(characterOf)) return null;
  const label = 'What your rivals said';
  return (
    <div className="ww-sound">
      <button type="button" onClick={() => onToggle(true)} aria-label={label} title={label}><span aria-hidden="true">💬</span></button>
      {isOpen && (
        <Dialog title={label} hint="The newest line is on top. The game waits while you read." size="medium" onClose={() => onToggle(false)}>
          {said.length === 0 && <p>Nobody has said a word yet. Give them a moment.</p>}
          <ol className="ww-talk">
            {[...said].reverse().map(({ id, playerId, line, round }) => {
              const player = players.find(other => other.id === playerId);
              return player && <li key={id}><Quote player={player} line={line} named /><span className="ww-talk-round">Round {round}</span></li>;
            })}
          </ol>
        </Dialog>
      )}
    </div>
  );
};

export default TalkLog;
