import React, { useEffect, useState } from 'react';
import { useAiTurns } from '../../ai/useAiTurns';
import { useGameState } from '../../contexts/GameStateContext';
import { duelWizard, lostOwnDuel, wonOwnDuel } from '../../duel';
import DuelDialog from '../Duel/DuelDialog';
import DuelResultNotice from '../Duel/DuelResultNotice';
import { useBidClock } from '../Duel/useBidClock';
import DungeonModal from '../Dungeon/DungeonModal';
import HelperSidekick from '../HelperSidekick/HelperSidekick';
import Achievements from '../Market/Achievements';
import Market from '../Market/Market';
import ReagentTracks from '../Market/ReagentTracks';
import PlayerStats from '../Player/PlayerStats';
import Rivals from '../Player/Rivals';
import Tableau from '../Player/Tableau';
import ActionBar from '../PlayerActions/ActionBar';
import ActionDialog from '../PlayerActions/ActionDialog';
import ResearchChoice from '../PlayerActions/ResearchChoice';
import type { ChosenAction } from '../PlayerActions/actions';
import GameOver from './GameOver';
import RoomLoading from './RoomLoading';
import './GameBoard.css';

// Where the active player is in their turn. The six actions are open only while choosing.
type TurnStep =
  | { name: 'choosing' }
  | { name: 'acting'; action: ChosenAction }
  | { name: 'dungeon' }
  | { name: 'done'; message: string };

const CHOOSING: TurnStep = { name: 'choosing' };

const GameBoard: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId, isMyTurn, endTurn, roomStatus, refusedMoves } = useGameState();
  const [step, setStep] = useState<TurnStep>(CHOOSING);
  const [hiddenDuel, setHiddenDuel] = useState<string | null>(null);
  useAiTurns();
  const secondsLeft = useBidClock();

  // Each turn starts fresh, and so does one whose last move was turned down.
  const { turnNumber, currentPlayerIndex } = gameState;
  useEffect(() => setStep(CHOOSING), [turnNumber, currentPlayerIndex, refusedMoves]);

  // Until the room loads there is only a placeholder game.
  if (activeRoomCode && (roomStatus === 'loading' || roomStatus === 'gone')) return <RoomLoading />;
  if (gameState.gameEnded) return <GameOver />;

  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  // Your own area stays at the bottom. When everyone shares one screen, it belongs to whoever's turn it is.
  const seated = gameState.players.find(player => player.id === viewerPlayerId) ?? activePlayer;
  const seatIndex = gameState.players.indexOf(seated);
  // Rivals in turn order, starting with whoever plays after you.
  const rivals = [...gameState.players.slice(seatIndex + 1), ...gameState.players.slice(0, seatIndex)];

  const { duel } = gameState;
  const isMyBid = Boolean(duel) && (!viewerPlayerId || duel?.bidderId === viewerPlayerId);
  // Closing the duel hides it only until it is your turn to bid.
  const duelView = duel ? `${duel.wizardId} ${isMyBid ? duel.highestBid : 'watching'}` : null;
  const turnMessage = step.name === 'done' ? step.message : wonOwnDuel(gameState) ? gameState.lastDuel?.message : null;

  const mustKeepSpell = isMyTurn && Boolean(gameState.pendingResearch);
  const canAct = isMyTurn && !mustKeepSpell && !duel && !turnMessage && step.name === 'choosing';
  const finishAction = (message: string) => setStep({ name: 'done', message });

  return (
    <main className="ww-board">
      <header className="ww-topbar">
        <div className="ww-turn">
          <strong>{isMyTurn && viewerPlayerId ? 'Your turn' : `${activePlayer.name}'s turn`}</strong>
          <span>Round {gameState.turnNumber}{activeRoomCode ? `, room ${activeRoomCode}` : ''}</span>
        </div>
        <Rivals rivals={rivals} />
        <HelperSidekick />
      </header>

      <div className="ww-shared">
        <ReagentTracks />
        <Achievements />
      </div>

      <Market canAct={canAct} onPick={(type, cardId) => setStep({ name: 'acting', action: { type, cardId } })} />

      <section className={`ww-mat ${isMyTurn ? 'active' : ''}`} aria-label={`${seated.name}'s area`}>
        <div className="ww-mat-top">
          <h2>{seated.name}</h2>
          <PlayerStats player={seated} />
        </div>

        {duel ? (
          <div className="ww-turn-done ww-duel-bar" role="status">
            <p>
              Duel for {duelWizard(gameState)?.name}: {duel.highestBid} mana is the bid to beat.
              {isMyBid ? ' It is your turn to bid.' : ''}
              {secondsLeft !== null ? ` ${secondsLeft} seconds left.` : ''}
            </p>
            <button type="button" className="ww-confirm" onClick={() => setHiddenDuel(null)}>Show the duel</button>
          </div>
        ) : turnMessage && isMyTurn ? (
          <div className="ww-turn-done" role="status">
            <p>{turnMessage}</p>
            <button type="button" className="ww-confirm" onClick={endTurn} autoFocus>End your turn</button>
          </div>
        ) : isMyTurn ? (
          <>
            {lostOwnDuel(gameState) && <p className="ww-waiting" role="status">{gameState.lastDuel?.message} It is still your turn, so choose another action.</p>}
            <ActionBar onChoose={type => setStep({ name: 'acting', action: { type } })} />
          </>
        ) : (
          <p className="ww-waiting" role="status">Waiting for {activePlayer.name}. You can look around the board in the meantime.</p>
        )}

        <Tableau player={seated} />
      </section>

      <DuelResultNotice />
      {duel && hiddenDuel !== duelView && (
        <DuelDialog duel={duel} secondsLeft={secondsLeft} onClose={() => setHiddenDuel(duelView)} />
      )}
      {isMyTurn && !duel && step.name === 'acting' && (
        <ActionDialog
          action={step.action}
          onClose={() => setStep(CHOOSING)}
          onDone={finishAction}
          onEnterDungeon={() => setStep({ name: 'dungeon' })}
        />
      )}
      {mustKeepSpell && step.name !== 'acting' && <ResearchChoice onDone={finishAction} />}
      {isMyTurn && step.name === 'dungeon' && <DungeonModal onDone={finishAction} />}
    </main>
  );
};

export default GameBoard;
