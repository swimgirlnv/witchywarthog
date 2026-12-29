import React, { useEffect, useState } from 'react';
import { useAiTurns } from '../../ai/useAiTurns';
import { useGameState } from '../../contexts/GameStateContext';
import { dungeonIsOpen, hasCast } from '../../rules';
import { duelWizard, lostOwnDuel, wonOwnDuel } from '../../duel';
import { isInDungeon, promptFor } from '../../spellEffects';
import { useScene } from '../Backdrop/Backdrop';
import DuelDialog from '../Duel/DuelDialog';
import DuelOutcome from '../Duel/DuelOutcome';
import { useBidClock } from '../Duel/useBidClock';
import DungeonModal from '../Dungeon/DungeonModal';
import HelperSidekick from '../HelperSidekick/HelperSidekick';
import Achievements from '../Market/Achievements';
import Market from '../Market/Market';
import ReagentTracks from '../Market/ReagentTracks';
import PlayerStats from '../Player/PlayerStats';
import Rivals from '../Player/Rivals';
import Tableau from '../Player/Tableau';
import ProgressEffects from '../Progress/ProgressEffects';
import RoundTrack from '../Progress/RoundTrack';
import { useProgressEffects, useTurnTitle } from '../Progress/useProgressEffects';
import { useFlair, useFlairs } from '../Flair/FlairContext';
import { kingdomOf, useKingdomPage } from '../Kingdom/kingdom';
import ActionBar from '../PlayerActions/ActionBar';
import PromptDialog from '../PlayerActions/PromptDialog';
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
  | { name: 'done' };

const CHOOSING: TurnStep = { name: 'choosing' };

const GameBoard: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId, isMyTurn, takeTurn, endTurn, roomStatus, refusedMoves } = useGameState();
  const [step, setStep] = useState<TurnStep>(CHOOSING);
  // Everything that happened this turn, in order.
  const [report, setReport] = useState<string[]>([]);
  // The dungeon stays open after a defeat, until the player has read about it.
  const [dungeonOpen, setDungeonOpen] = useState(false);
  const [hiddenDuel, setHiddenDuel] = useState<string | null>(null);
  useAiTurns();
  const secondsLeft = useBidClock();
  const { banner, notes, justEnded } = useProgressEffects(useFlairs());
  useTurnTitle(isMyTurn && viewerPlayerId !== null && !gameState.gameEnded && gameState.players.length > 1);

  // Each turn starts fresh, and so does one whose last move was turned down.
  const { turnNumber, currentPlayerIndex } = gameState;
  useEffect(() => {
    setStep(CHOOSING);
    setReport([]);
    setDungeonOpen(false);
  }, [turnNumber, currentPlayerIndex, refusedMoves]);

  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  // Your own area stays at the bottom. When everyone shares one screen, it belongs to whoever's turn it is.
  const seated = gameState.players.find(player => player.id === viewerPlayerId) ?? activePlayer;
  const { title } = useFlair(seated.id);
  const isLoading = Boolean(activeRoomCode) && (roomStatus === 'loading' || roomStatus === 'gone');
  useScene(gameState.gameEnded && !isLoading ? 'scores' : 'board');
  // On a shared screen the final scores belong to nobody.
  useKingdomPage(isLoading || (gameState.gameEnded && !viewerPlayerId) ? undefined : seated.name);

  // Until the room loads there is only a placeholder game.
  if (isLoading) return <RoomLoading />;
  if (gameState.gameEnded) return <GameOver isReveal={justEnded} />;

  const seatIndex = gameState.players.indexOf(seated);
  // Rivals in turn order, starting with whoever plays after you.
  const rivals = [...gameState.players.slice(seatIndex + 1), ...gameState.players.slice(0, seatIndex)];

  const { duel } = gameState;
  const isMyBid = Boolean(duel) && (!viewerPlayerId || duel?.bidderId === viewerPlayerId);
  // Closing the duel hides it only until it is your turn to bid.
  const duelView = duel ? `${duel.wizardId} ${isMyBid ? duel.highestBid : 'watching'}` : null;
  const turnMessage = wonOwnDuel(gameState) ? gameState.lastDuel?.message : step.name === 'done' ? report.join(' ') || 'Your action is done.' : null;

  const inDungeon = isMyTurn && (dungeonOpen || isInDungeon(gameState));
  if (isMyTurn && isInDungeon(gameState) && !dungeonOpen) setDungeonOpen(true);
  const mustKeepSpell = isMyTurn && !inDungeon && Boolean(gameState.pendingResearch);
  const promptView = isMyTurn && !inDungeon && !mustKeepSpell ? promptFor(gameState) : null;
  const isBusy = inDungeon || mustKeepSpell || Boolean(promptView);
  // Haste gives another action after the first.
  const hasBonusAction = step.name === 'done' && !isBusy && Boolean(gameState.bonusActions);
  const canAct = isMyTurn && !isBusy && !duel && (hasBonusAction || (!turnMessage && step.name === 'choosing'));
  const finishAction = (message: string) => {
    if (message) setReport(lines => [...lines, message]);
    setStep({ name: 'done' });
  };

  // Only with the spell Divination.
  const enterDungeon = async () => finishAction((await takeTurn(activePlayer.id, 'enterDungeon')).message);

  return (
    <main className="ww-board">
      <header className="ww-topbar">
        <RoundTrack />
        <Rivals rivals={rivals} />
        <HelperSidekick />
      </header>

      <div className="ww-shared">
        <ReagentTracks />
        <Achievements />
      </div>

      <Market canAct={canAct} onPick={(type, cardId) => setStep({ name: 'acting', action: { type, cardId } })} />

      <section data-progress={`player-${seated.id}`} className={`ww-mat ${isMyTurn ? 'active' : 'resting'}`} aria-label={`${seated.name}'s area`}>
        <div className="ww-mat-top">
          <h2>{kingdomOf(seated.name) && <img className="ww-mat-emblem" src={kingdomOf(seated.name)!.emblem} alt="" />}{seated.name}{title && <span className="player-title">{title}</span>}{isMyTurn && viewerPlayerId && <span className="ww-mat-turn">Your turn</span>}</h2>
          <PlayerStats key={seated.id} player={seated} />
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
        ) : turnMessage && isMyTurn && !hasBonusAction ? (
          <div className="ww-turn-done" role="status">
            <p>{turnMessage}</p>
            {!isBusy && <button type="button" className="ww-confirm" onClick={endTurn} autoFocus>End your turn</button>}
          </div>
        ) : isMyTurn ? (
          <>
            {lostOwnDuel(gameState) && <p className="ww-waiting" role="status">{gameState.lastDuel?.message} It is still your turn, so choose another action.</p>}
            {hasBonusAction && (
              <div className="ww-turn-done" role="status">
                <p>{report.join(' ')} Choose another action, or end your turn.</p>
                <button type="button" className="ww-confirm" onClick={endTurn}>End your turn</button>
              </div>
            )}
            <ActionBar
              onChoose={type => setStep({ name: 'acting', action: { type } })}
              onEnterDungeon={hasCast(activePlayer, 'divination') && dungeonIsOpen(gameState) ? enterDungeon : undefined}
            />
          </>
        ) : (
          <p className="ww-waiting" role="status">Waiting for {activePlayer.name}. You can look around the board in the meantime.</p>
        )}

        <Tableau player={seated} />
      </section>

      <ProgressEffects banner={banner} notes={notes} />
      <DuelOutcome />
      {duel && hiddenDuel !== duelView && (
        <DuelDialog duel={duel} secondsLeft={secondsLeft} onClose={() => setHiddenDuel(duelView)} />
      )}
      {isMyTurn && !duel && step.name === 'acting' && (
        <ActionDialog
          action={step.action}
          onClose={() => setStep(report.length > 0 ? { name: 'done' } : CHOOSING)}
          onDone={finishAction}
        />
      )}
      {mustKeepSpell && step.name !== 'acting' && <ResearchChoice onDone={finishAction} />}
      {inDungeon && <DungeonModal onDone={message => { setDungeonOpen(false); finishAction(message); }} />}
      {promptView && step.name !== 'acting' && (
        <PromptDialog key={JSON.stringify([gameState.prompts, promptView.choices.length])} view={promptView} onAnswered={finishAction} />
      )}
    </main>
  );
};

export default GameBoard;
