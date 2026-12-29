import React, { useState } from 'react';
import { AI_DIFFICULTY_LABELS } from '../../ai/difficulty';
import { Player, useGameState } from '../../contexts/GameStateContext';
import { emptyDeck, turnsAfterThis } from '../../progress';
import { scorePlayer } from '../../scoring';
import { GOLD_ICON, MANA_ICON, reagentTotal, storageLimit } from '../ui/gameInfo';
import Dialog from '../ui/Dialog';
import Reagents from '../ui/Reagents';
import { CARD_BACKS, icon } from '../ui/art';
import { useFlairs } from '../Flair/FlairContext';
import { kingdomOf, kingdomTint } from '../Kingdom/kingdom';
import Tooltip from '../ui/Tooltip';
import ScoreDetails from './ScoreDetails';
import Tableau from './Tableau';

// Every kingdom starts with "The", and space is short.
const shortName = (name: string) => name.replace(/^The /, '');

const Rivals: React.FC<{ rivals: Player[] }> = ({ rivals }) => {
  const { gameState } = useGameState();
  const flairs = useFlairs();
  const [openId, setOpenId] = useState<string | null>(null);
  const { players, currentPlayerIndex, duel } = gameState;
  const activeId = players[currentPlayerIndex].id;
  const nextId = players[(currentPlayerIndex + 1) % players.length].id;
  const isLastTurn = Boolean(emptyDeck(gameState)) && turnsAfterThis(gameState) === 0;
  const waitingText = (id: string) => {
    if (isLastTurn) return 'Finished';
    return id === nextId ? 'Plays next' : 'Waiting';
  };
  const statusOf = (id: string) => {
    if (id === duel?.bidderId) return 'Bidding now';
    return id === activeId ? 'Playing now' : null;
  };
  const open = rivals.find(rival => rival.id === openId);

  return (
    <div className="ww-rivals">
      {rivals.map(rival => {
        const score = scorePlayer(rival, gameState.players);
        const lastMove = gameState.aiMoves?.find(move => move.playerId === rival.id)?.message;
        const flair = flairs[rival.id];
        const status = statusOf(rival.id);
        const cards = rival.wizards.length + rival.towers.length + rival.familiars.length + rival.spells.length;
        return (
          <Tooltip
            key={rival.id}
            content={(
              <>
                <ScoreDetails name={rival.name} score={score} />
                {flair && <p className="ww-details-more">Title: {flair.title}</p>}
                {rival.aiDifficulty && <p className="ww-details-more">AI player, {AI_DIFFICULTY_LABELS[rival.aiDifficulty]} level.</p>}
                {lastMove && <p className="ww-details-more"><strong>Last move:</strong> {lastMove}</p>}
                <p className="ww-details-more">
                  Wizards: {rival.wizards.length}. Towers: {rival.towers.length}. Familiars: {rival.familiars.length}. Spells: {rival.spells.length}.
                  Select to see the cards.
                </p>
              </>
            )}
          >
            <button
              type="button"
              data-progress={`player-${rival.id}`}
              className={`ww-rival ${rival.id === activeId ? 'active' : ''}`}
              onClick={() => setOpenId(rival.id)}
              {...kingdomTint(rival.name)}
            >
              <span className="ww-rival-top">
                {kingdomOf(rival.name) && <img className="ww-rival-emblem" src={kingdomOf(rival.name)!.emblem} alt="" />}
                <strong>{kingdomOf(rival.name) ? shortName(rival.name) : rival.name}</strong>
                <span className="ww-vp">{score.total} VP</span>
              </span>
              <span className="ww-rival-stats">
                <span><img src={MANA_ICON} alt="mana" />{rival.resources.mana}</span>
                <span><img src={GOLD_ICON} alt="gold" />{rival.resources.gold}</span>
                <span><img src={icon('gather')} alt="" /> {reagentTotal({ ...rival.resources })}<span className="ww-visually-hidden"> reagents</span></span>
                <span><img src={CARD_BACKS.spell} style={{ filter: flair?.cardBack.filter }} alt="" /> {cards}<span className="ww-visually-hidden"> cards</span></span>
              </span>
              <span className="ww-rival-bottom">
                <span className={`ww-rival-move ${status ? 'now' : ''}`} aria-live="polite">
                  {status ?? lastMove ?? waitingText(rival.id)}
                </span>
                {flair && <span className="player-title">{flair.title}</span>}
                {rival.aiDifficulty && <span className="ww-badge">AI</span>}
              </span>
            </button>
          </Tooltip>
        );
      })}
      {open && (
        <Dialog
          title={`${open.name}'s cards`}
          hint={`${open.resources.mana} mana, ${open.resources.gold} gold, ${reagentTotal({ ...open.resources })} of ${storageLimit(open)} reagents`}
          kingdom={open.name}
          onClose={() => setOpenId(null)}
        >
          {reagentTotal({ ...open.resources }) > 0 && <p><Reagents bundle={{ ...open.resources }} named /></p>}
          <Tableau player={open} />
        </Dialog>
      )}
    </div>
  );
};

export default Rivals;
