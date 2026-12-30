import React, { useEffect, useState } from 'react';
import { callName, ownName } from '../../names';
import { AI_DIFFICULTY_LABELS } from '../../ai/difficulty';
import { Player, useGameState } from '../../contexts/GameStateContext';
import { turnsAfterThis } from '../../progress';
import { isFinalRound } from '../../rules';
import type { ReactionKind } from '../../reactions';
import { scorePlayer } from '../../scoring';
import { actionsPerTurn, areTeammates, isQueen, moodOf } from '../../team';
import { sendReaction } from '../../services/roomChat';
import { GOLD_ICON, MANA_ICON, reagentTotal, storageLimit } from '../ui/gameInfo';
import Dialog from '../ui/Dialog';
import Reagents from '../ui/Reagents';
import { CARD_BACKS, icon } from '../ui/art';
import { useFlairs } from '../Flair/FlairContext';
import { characterOf } from '../../ai/characters';
import { fullName, kingdomTint } from '../Kingdom/kingdom';
import { workingPotion } from '../../potions';
import TableCharacter from '../TableFamiliar/TableCharacter';
import TossButton from '../Reactions/TossButton';
import { playerPicture } from '../Kingdom/portrait';
import Tooltip from '../ui/Tooltip';
import ScoreDetails from './ScoreDetails';
import Tableau from './Tableau';

// Every kingdom starts with "The", and space is short.
const shortName = (name: string) => name.replace(/^The /, '');

const TOSS_REST_MS = 3000;

const Rivals: React.FC<{ rivals: Player[] }> = ({ rivals }) => {
  const { gameState, activeRoomCode, viewerPlayerId } = useGameState();
  const flairs = useFlairs();
  const [openId, setOpenId] = useState<string | null>(null);
  const [isResting, setIsResting] = useState(false);
  const [tossError, setTossError] = useState('');
  useEffect(() => {
    if (!isResting) return;
    const timer = setTimeout(() => setIsResting(false), TOSS_REST_MS);
    return () => clearTimeout(timer);
  }, [isResting]);
  const toss = async (toId: string, kind: ReactionKind) => {
    if (!activeRoomCode || !viewerPlayerId || isResting) return;
    setIsResting(true);
    setTossError('');
    try {
      await sendReaction(activeRoomCode, viewerPlayerId, kind, toId);
    } catch (error) {
      console.error('Could not send the reaction:', error);
      setTossError('Your reaction was not sent. Please try again.');
    }
  };
  const { players, currentPlayerIndex, duel } = gameState;
  const activeId = players[currentPlayerIndex].id;
  const nextId = players[(currentPlayerIndex + 1) % players.length].id;
  const isLastTurn = isFinalRound(gameState) && turnsAfterThis(gameState) === 0;
  const waitingText = (id: string) => {
    if (isLastTurn) return 'Finished';
    return id === nextId ? 'Plays next' : 'Waiting';
  };
  const statusOf = (id: string) => {
    if (id === duel?.bidderId) return 'Bidding now';
    return id === activeId ? 'Playing now' : null;
  };
  const seated = players.find(player => !rivals.includes(player));
  const open = rivals.find(rival => rival.id === openId);

  return (
    <div className="ww-rivals">
      {rivals.map(rival => {
        const score = scorePlayer(rival, gameState.players);
        const lastMove = gameState.aiMoves?.find(move => move.playerId === rival.id)?.message;
        const flair = flairs[rival.id];
        const character = characterOf(rival);
        const picture = playerPicture(rival);
        const hex = workingPotion(flair?.hex);
        const status = statusOf(rival.id);
        const cards = rival.wizards.length + rival.towers.length + rival.familiars.length + rival.spells.length;
        const card = (
          <Tooltip
            key={rival.id}
            content={(
              <>
                <ScoreDetails name={fullName(rival)} score={score} />
                {flair && <p className="ww-details-more">Title: {flair.title}</p>}
                {hex && <p className="ww-details-more">Potion: {hex.name}</p>}
                {character && <p className="ww-details-more"><strong>{character.title}</strong> of {character.kingdom}. {character.style}.</p>}
                {rival.aiDifficulty && (
                  <p className="ww-details-more">
                    {isQueen(rival) ? `${moodOf(gameState.queen)?.label}. ${actionsPerTurn(gameState, rival)} actions a turn.` : `AI player, ${AI_DIFFICULTY_LABELS[rival.aiDifficulty]} level.`}
                  </p>
                )}
                {lastMove && <p className="ww-details-more"><strong>Last move:</strong> {lastMove}</p>}
                <p className="ww-details-more">
                  Wizards: {rival.wizards.length}. Towers: {rival.towers.length}. Familiars: {rival.familiars.length}. Spells: {rival.spells.length}.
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
                {picture && <img className={`ww-rival-emblem ${picture.className}`} src={picture.src} alt="" />}
                <strong>{character?.shortName ?? shortName(ownName(rival))}</strong>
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
                {/* What they are doing matters more. The title is in the tooltip too. */}
                {flair && !status && rivals.length < 3 && <span className="player-title">{flair.title}</span>}
                {rival.aiDifficulty && !isQueen(rival) && <span className="ww-badge">AI</span>}
                {seated && areTeammates(gameState, seated, rival) && <span className="ww-badge">Friend</span>}
              </span>
            </button>
          </Tooltip>
        );
        // Reactions reach other people, so only online games have them.
        if (!activeRoomCode || !viewerPlayerId) return card;
        return (
          <div key={rival.id} className="ww-rival-seat" {...kingdomTint(rival.name)}>
            {flair && <TableCharacter flair={flair} isAwake={Boolean(status)} points={score.total} />}
            {card}
            <TossButton name={callName(rival)} isResting={isResting} onToss={kind => toss(rival.id, kind)} />
          </div>
        );
      })}
      {tossError && <p className="ww-toss-error" role="alert">{tossError}</p>}
      {open && (
        <Dialog
          title={`${callName(open)}'s cards`}
          hint={`${open.resources.mana} mana, ${open.resources.gold} gold, ${reagentTotal({ ...open.resources })} of ${storageLimit(open)} reagents`}
          kingdom={open.name}
          onClose={() => setOpenId(null)}
        >
          {reagentTotal({ ...open.resources }) > 0 && <p><Reagents bundle={{ ...open.resources }} named /></p>}
          <Tableau player={open} isLively />
        </Dialog>
      )}
    </div>
  );
};

export default Rivals;
