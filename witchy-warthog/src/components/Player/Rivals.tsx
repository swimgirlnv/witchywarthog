import React, { useState } from 'react';
import { AI_DIFFICULTY_LABELS } from '../../ai/difficulty';
import { Player, useGameState } from '../../contexts/GameStateContext';
import { scorePlayer } from '../../scoring';
import { GOLD_ICON, MANA_ICON, reagentTotal, storageLimit } from '../ui/gameInfo';
import Dialog from '../ui/Dialog';
import Reagents from '../ui/Reagents';
import Tooltip from '../ui/Tooltip';
import ScoreDetails from './ScoreDetails';
import Tableau from './Tableau';

const Rivals: React.FC<{ rivals: Player[] }> = ({ rivals }) => {
  const { gameState } = useGameState();
  const [openId, setOpenId] = useState<string | null>(null);
  const activeId = gameState.players[gameState.currentPlayerIndex].id;
  const open = rivals.find(rival => rival.id === openId);

  return (
    <div className="ww-rivals">
      {rivals.map(rival => {
        const score = scorePlayer(rival, gameState.players);
        const lastMove = gameState.aiMoves?.find(move => move.playerId === rival.id)?.message;
        const cards = rival.wizards.length + rival.towers.length + rival.familiars.length + rival.spells.length;
        return (
          <Tooltip
            key={rival.id}
            content={(
              <>
                <ScoreDetails name={rival.name} score={score} />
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
              className={`ww-rival ${rival.id === activeId ? 'active' : ''}`}
              onClick={() => setOpenId(rival.id)}
            >
              <span className="ww-rival-top">
                <strong>{rival.name}</strong>
                {rival.aiDifficulty && <span className="ww-badge">AI</span>}
                <span className="ww-vp">{score.total} VP</span>
              </span>
              <span className="ww-rival-stats">
                <span><img src={MANA_ICON} alt="mana" />{rival.resources.mana}</span>
                <span><img src={GOLD_ICON} alt="gold" />{rival.resources.gold}</span>
                <span>🌿 {reagentTotal({ ...rival.resources })}<span className="ww-visually-hidden"> reagents</span></span>
                <span>🃏 {cards}<span className="ww-visually-hidden"> cards</span></span>
              </span>
              {lastMove && <span className="ww-rival-move" aria-live="polite">{lastMove}</span>}
            </button>
          </Tooltip>
        );
      })}
      {open && (
        <Dialog
          title={`${open.name}'s cards`}
          hint={`${open.resources.mana} mana, ${open.resources.gold} gold, ${reagentTotal({ ...open.resources })} of ${storageLimit(open)} reagents`}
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
