import React, { useState } from 'react';
import { callName } from '../../names';
import { Player, useGameState } from '../../contexts/GameStateContext';
import { Duel, duelWizard } from '../../duel';
import ErrorModal from '../ErrorModal/ErrorModal';
import { ConfirmButton, Stepper } from '../PlayerActions/controls';
import { kingdomTint } from '../Kingdom/kingdom';
import Dialog from '../ui/Dialog';
import { iconPicture } from '../ui/Icon';
import GameCard from '../ui/GameCard';
import DuelPlayers, { type BidLine } from './DuelPlayers';

const BidForm: React.FC<{ duel: Duel; bidder: Player; onError: (message: string) => void }> = ({ duel, bidder, onError }) => {
  const { takeTurn } = useGameState();
  const lowest = duel.highestBid + 1;
  const { mana } = bidder.resources;
  const [bid, setBid] = useState(lowest);
  const [isSending, setIsSending] = useState(false);

  const send = async (action: string, payload = {}) => {
    setIsSending(true);
    try {
      const result = await takeTurn(bidder.id, action, payload);
      if (!result.ok) onError(result.message);
    } catch {
      onError('That did not go through. Check your connection and try again.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <Stepper label="Your bid" value={bid} min={lowest} max={mana} onChange={setBid} />
      <p>You keep {mana - bid} of your {mana} mana if you win.</p>
      <div className="ww-duel-buttons">
        <button type="button" data-guide="pass" className="ww-secondary" disabled={isSending} onClick={() => send('passDuel')}>Pass</button>
        <ConfirmButton disabled={isSending} onClick={() => send('bidInDuel', { bidAmount: bid })}>Bid {bid} mana</ConfirmButton>
      </div>
    </>
  );
};

const DuelDialog: React.FC<{ duel: Duel; secondsLeft: number | null; bidLine?: BidLine; onClose: () => void }> = ({ duel, secondsLeft, bidLine, onClose }) => {
  const { gameState, viewerPlayerId, watcherUid } = useGameState();
  const [error, setError] = useState<string | null>(null);
  const { players } = gameState;
  const wizard = duelWizard(gameState);
  const bidder = players.find(player => player.id === duel.bidderId);
  if (!wizard || !bidder) return null;

  const starter = players.find(player => player.id === duel.starterId);
  // When everyone shares one screen, it belongs to whoever has to bid.
  const viewer = players.find(player => player.id === viewerPlayerId) ?? bidder;
  const isMyBid = viewer === bidder && !watcherUid;
  const school = wizard.power.name;
  const ownOfSchool = (cards: { power: { name: string } }[]) => cards.filter(card => card.power.name === school).length;

  return (
    <Dialog
      title="Wizard's Duel"
      icon={iconPicture('swords')}
      hint={`${starter && callName(starter)} wants ${wizard.name}`}
      tone="forest"
      kingdom={starter?.name}
      onClose={onClose}
      recall={isMyBid && bidder.id}
    >
      <div className="ww-split">
        <div className="ww-duel">
          <GameCard kind="wizard" card={wizard} size="large" />
          <DuelPlayers duel={duel} bidLine={bidLine} />
        </div>
        {/* The bid is in the color of whoever makes it. */}
        <aside className="ww-summary" {...kingdomTint(viewer.name)}>
          <h3>{isMyBid ? `${viewerPlayerId ? 'Your' : `${callName(bidder)}'s`} turn to bid` : `Waiting for ${callName(bidder)}`}</h3>
          <p>Bid to beat: <strong>{duel.highestBid} mana</strong></p>
          {isMyBid && <BidForm key={`${bidder.id} ${duel.highestBid}`} duel={duel} bidder={bidder} onError={setError} />}
          {!isMyBid && !watcherUid && duel.passedIds.includes(viewer.id) && (
            <p>{duel.shortOfManaIds?.includes(viewer.id) ? 'You don\'t have enough mana to bid higher.' : 'You are out of this duel.'}</p>
          )}
          {!isMyBid && !watcherUid && duel.leaderId === viewer.id && <p>You have the highest bid.</p>}
          {secondsLeft !== null && (
            <p className={secondsLeft <= 10 ? 'ww-warning' : ''}>
              {secondsLeft > 0 ? `${secondsLeft} seconds left to bid.` : 'Time is up. Passing…'}
            </p>
          )}
          <p>
            {school} cards {watcherUid ? `${callName(viewer)} owns` : 'you own'}: {ownOfSchool(viewer.towers)} towers, {ownOfSchool(viewer.wizards)} wizards.
          </p>
        </aside>
      </div>
      {error && <ErrorModal message={error} onClose={() => setError(null)} />}
    </Dialog>
  );
};

export default DuelDialog;
