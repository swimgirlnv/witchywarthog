import React from 'react';
import { callName, ownName } from '../../names';
import { isSoloGame, useGameState, type Player } from '../../contexts/GameStateContext';
import { turnsAfterThis } from '../../progress';
import { NIGHT_EFFECTS, isFinalRound, wildNight } from '../../rules';
import { isPickingStart } from '../../spellEffects';
import { fullName, kingdomTint } from '../Kingdom/kingdom';
import Icon from '../ui/Icon';
import Tooltip from '../ui/Tooltip';

// Kingdoms are called "The Emerald Enclave" and so on, so the first word says nothing.
const initialOf = (name: string) => name.trim().replace(/^the\s+/i, '').charAt(0).toUpperCase();

// Whose turn it is, and who has played or is still to play this round.
// onEndTurn is set while the player has an extra action, which they may also leave unused.
const RoundTrack: React.FC<{ onEndTurn?: () => void }> = ({ onEndTurn }) => {
  const { gameState, activeRoomCode, viewerPlayerId, isMyTurn } = useGameState();
  const { players, currentPlayerIndex, turnNumber, roundLimit } = gameState;
  const active = players[currentPlayerIndex];
  const isFinal = isFinalRound(gameState);
  const night = wildNight(gameState);
  const isYours = isMyTurn && Boolean(viewerPlayerId);
  const turnsLeft = turnsAfterThis(gameState);
  const nameOf = (player: Player) => (player.id === viewerPlayerId ? 'You' : fullName(player));
  const isPicking = isPickingStart(gameState);
  const stateOf = (index: number) => (index < currentPlayerIndex && !isPicking ? 'done' : index === currentPlayerIndex ? 'now' : 'later');
  const STATE_LABELS = { done: 'has played', now: isPicking ? 'picking reagents' : 'playing now', later: 'still to play' };

  return (
    <div className={`ww-turn ${isYours ? 'yours' : ''} ${isFinal ? 'final' : ''}`}>
      <strong>{isYours ? 'Your' : `${callName(active)}'s`} {isPicking ? 'pick' : 'turn'}</strong>
      <span className="ww-round">
        <span key={turnNumber} className="ww-round-name">{isFinal ? 'Final round' : `Round ${turnNumber}${roundLimit ? ` of ${roundLimit}` : ''}`}</span>
        {isFinal && `, ${turnsLeft === 0 ? 'last turn' : `${turnsLeft} more after this`}`}
        {night && <span title={NIGHT_EFFECTS[night].effect}>, {NIGHT_EFFECTS[night].name.toLowerCase()}</span>}
        {activeRoomCode && !isSoloGame(gameState) ? `, room ${activeRoomCode}` : ''}
      </span>
      {onEndTurn && (
        <span className="ww-extra-action">
          <b><Icon name="bolt" /> Extra action</b>
          <button type="button" className="ww-confirm" onClick={onEndTurn}>End your turn</button>
        </span>
      )}
      {players.length > 1 && (
        <Tooltip
          content={(
            <div className="ww-details">
              <strong className="ww-details-name">This round</strong>
              <dl>
                {players.map((player, index) => (
                  <React.Fragment key={player.id}>
                    <dt>{nameOf(player)}</dt>
                    <dd>{STATE_LABELS[stateOf(index)]}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </div>
          )}
        >
          <ol className="ww-round-track" tabIndex={0} aria-label="Turns this round">
            {players.map((player, index) => (
              <li key={player.id} className={stateOf(index)} {...kingdomTint(player.name)}>
                <span aria-hidden="true">{stateOf(index) === 'done' ? '✓' : initialOf(ownName(player))}</span>
                <span className="ww-visually-hidden">{nameOf(player)}, {STATE_LABELS[stateOf(index)]}</span>
              </li>
            ))}
          </ol>
        </Tooltip>
      )}
    </div>
  );
};

export default RoundTrack;
