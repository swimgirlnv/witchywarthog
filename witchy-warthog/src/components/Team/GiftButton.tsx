import React, { useState } from 'react';
import { noReagents } from '../../cardLists/reagents';
import { useGameState, type Player } from '../../contexts/GameStateContext';
import { callName } from '../../names';
import { storageLimit } from '../../rules';
import { GIFT_MANA, GIFT_REAGENTS, canGive, teammatesOf } from '../../team';
import { ConfirmButton, ReagentPicker, Stepper } from '../PlayerActions/controls';
import { playerPicture } from '../Kingdom/portrait';
import Dialog from '../ui/Dialog';
import { MANA_ICON, reagentTotal } from '../ui/gameInfo';
import Icon, { iconPicture } from '../ui/Icon';
import './Team.css';

const GiftDialog: React.FC<{ player: Player; onDone: (message: string) => void; onClose: () => void }> = ({ player, onDone, onClose }) => {
  const { gameState, takeTurn } = useGameState();
  const friends = teammatesOf(gameState, player);
  const [toId, setToId] = useState(friends[0].id);
  const [reagents, setReagents] = useState(noReagents);
  const [mana, setMana] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const friend = friends.find(({ id }) => id === toId) ?? friends[0];
  const roomFor = (other: Player) => Math.max(0, storageLimit(other) - reagentTotal({ ...other.resources }));
  const limit = Math.min(GIFT_REAGENTS, roomFor(friend));
  const size = reagentTotal(reagents);
  const mostMana = Math.min(GIFT_MANA, player.resources.mana);

  const give = async () => {
    setBusy(true);
    try {
      const result = await takeTurn(player.id, 'giveToFriend', { toId: friend.id, reagents, mana });
      if (result.ok) onDone(result.message);
      else setError(result.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Help a friend"
      icon={iconPicture('heart')}
      size="medium"
      onClose={onClose}
      footer={<ConfirmButton disabled={busy || size + mana === 0 || size > limit} onClick={give}>Give to {callName(friend)}</ConfirmButton>}
    >
      <div className="ww-choices" role="group" aria-label="Friend">
        {friends.map(other => (
          <button key={other.id} type="button" className={`ww-choice gift-friend ${other === friend ? 'selected' : ''}`} aria-pressed={other === friend} onClick={() => setToId(other.id)}>
            {playerPicture(other) && <img className={playerPicture(other)!.className} src={playerPicture(other)!.src} alt="" />}
            <strong>{callName(other)}</strong>
            <span><img src={MANA_ICON} alt="mana" /> {other.resources.mana}, room for {roomFor(other)} {roomFor(other) === 1 ? 'reagent' : 'reagents'}</span>
          </button>
        ))}
      </div>
      {reagentTotal({ ...player.resources }) > 0 && (limit > 0 || size > 0) && (
        <>
          <h3 className="gift-limit">Up to {limit} {limit === 1 ? 'reagent' : 'reagents'}</h3>
          <ReagentPicker from={player.resources} value={reagents} limit={limit} onChange={setReagents} />
        </>
      )}
      {size > limit && <p className="ww-warning">{callName(friend)} only has room for {limit}.</p>}
      {mostMana > 0 && <div className="gift-mana"><Stepper label="Mana" value={mana} min={0} max={mostMana} onChange={setMana} /></div>}
      {error && <p className="ww-warning" role="alert">{error}</p>}
    </Dialog>
  );
};

// Once a turn, before the action. Closes by itself when the turn is over.
const GiftButton: React.FC<{ player: Player }> = ({ player }) => {
  const { gameState } = useGameState();
  const [isOpen, setIsOpen] = useState(false);
  const [given, setGiven] = useState('');
  if (!canGive(gameState, player)) return given ? <p className="ww-waiting" role="status">{given}</p> : null;
  return (
    <>
      <button type="button" className="gift-button" onClick={() => setIsOpen(true)}><Icon name="heart" /> Help a friend</button>
      {isOpen && (
        <GiftDialog
          player={player}
          onClose={() => setIsOpen(false)}
          onDone={message => { setIsOpen(false); setGiven(message); }}
        />
      )}
    </>
  );
};

export default GiftButton;
