import React, { useState } from 'react';
import { Player, useGameState } from '../../contexts/GameStateContext';
import { Duel, duelWizard } from '../../duel';
import ErrorModal from '../ErrorModal/ErrorModal';
import { ConfirmButton, Stepper } from '../PlayerActions/controls';
import Dialog from '../ui/Dialog';
import GameCard from '../ui/GameCard';

const bidStatus = (duel: Duel, { id }: Player) => {
  if (duel.passedIds.includes(id)) return 'Passed';
  if (id === duel.leaderId) return `Leads with ${duel.highestBid} mana`;
  if (id === duel.bidderId) return 'Deciding…';
  return duel.bids[id] ? `Bid ${duel.bids[id]} mana` : 'Still to bid';
};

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
      <p>If you win, you keep {mana - bid} of your {mana} mana. If you lose, you pay nothing.</p>
      <div className="ww-duel-buttons">
        <button type="button" className="ww-secondary" disabled={isSending} onClick={() => send('passDuel')}>Pass</button>
        <ConfirmButton disabled={isSending} onClick={() => send('bidInDuel', { bidAmount: bid })}>Bid {bid} mana</ConfirmButton>
      </div>
      <p>Once you pass, you can't bid for this wizard again.</p>
    </>
  );
};

const DuelDialog: React.FC<{ duel: Duel; secondsLeft: number | null; onClose: () => void }> = ({ duel, secondsLeft, onClose }) => {
  const { gameState, viewerPlayerId } = useGameState();
  const [error, setError] = useState<string | null>(null);
  const { players } = gameState;
  const wizard = duelWizard(gameState);
  const bidder = players.find(player => player.id === duel.bidderId);
  if (!wizard || !bidder) return null;

  const starterSeat = players.findIndex(player => player.id === duel.starterId);
  const inBiddingOrder = [...players.slice(starterSeat), ...players.slice(0, starterSeat)];
  // When everyone shares one screen, it belongs to whoever has to bid.
  const viewer = players.find(player => player.id === viewerPlayerId) ?? bidder;
  const isMyBid = viewer === bidder;
  const school = wizard.power.name;
  const ownOfSchool = (cards: { power: { name: string } }[]) => cards.filter(card => card.power.name === school).length;

  return (
    <Dialog
      title="⚔️ Wizard's Duel"
      hint={`${players[starterSeat].name} wants ${wizard.name}. The highest bid wins.`}
      onClose={onClose}
    >
      <div className="ww-split">
        <div className="ww-duel">
          <GameCard kind="wizard" card={wizard} size="large" />
          <ol className="ww-duel-players" aria-live="polite">
            {inBiddingOrder.map(player => (
              <li
                key={player.id}
                className={`${player.id === duel.leaderId ? 'leader' : ''} ${player.id === duel.bidderId ? 'bidding' : ''} ${duel.passedIds.includes(player.id) ? 'passed' : ''}`}
              >
                <strong>{player.name}{player.id === viewerPlayerId ? ' (you)' : ''}</strong>
                <span>{bidStatus(duel, player)}</span>
              </li>
            ))}
          </ol>
        </div>
        <aside className="ww-summary">
          <h3>{isMyBid ? `${viewerPlayerId ? 'Your' : `${bidder.name}'s`} turn to bid` : `Waiting for ${bidder.name}`}</h3>
          <p>Bid to beat: <strong>{duel.highestBid} mana</strong></p>
          {isMyBid && <BidForm key={`${bidder.id} ${duel.highestBid}`} duel={duel} bidder={bidder} onError={setError} />}
          {!isMyBid && duel.passedIds.includes(viewer.id) && <p>You are out of this duel.</p>}
          {!isMyBid && duel.leaderId === viewer.id && <p>You have the highest bid.</p>}
          {secondsLeft !== null && (
            <p className={secondsLeft <= 10 ? 'ww-warning' : ''}>
              {secondsLeft > 0 ? `${secondsLeft} seconds left to bid.` : 'Time is up. Passing…'}
            </p>
          )}
          <p>
            {school} cards you own: {ownOfSchool(viewer.towers)} towers, {ownOfSchool(viewer.wizards)} wizards.
            Close this window to look around the board.
          </p>
        </aside>
      </div>
      {error && <ErrorModal message={error} onClose={() => setError(null)} />}
    </Dialog>
  );
};

export default DuelDialog;
