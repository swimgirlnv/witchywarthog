import React, { useEffect, useState } from 'react';
import { useAiTurns } from '../../ai/useAiTurns';
import { useStandIn } from '../../ai/useStandIn';
import { useSayHere } from '../../services/useSayHere';
import { playerToMove } from '../../ai/aiPlayer';
import { turnIsDone, useGameState } from '../../contexts/GameStateContext';
import { dungeonIsOpen, hasCast } from '../../rules';
import { duelWizard, lostOwnDuel, wonOwnDuel } from '../../duel';
import { isInDungeon, promptFor } from '../../spellEffects';
import { nightfall } from '../../progress';
import { useScene } from '../Backdrop/Backdrop';
import DuelDialog from '../Duel/DuelDialog';
import DuelOutcome from '../Duel/DuelOutcome';
import { useBidClock } from '../Duel/useBidClock';
import DungeonModal from '../Dungeon/DungeonModal';
import GameMenu from '../GameMenu/GameMenu';
import HelperSidekick from '../HelperSidekick/HelperSidekick';
import Achievements from '../Market/Achievements';
import LivingBoard from '../LivingBoard/LivingBoard';
import Market from '../Market/Market';
import ReagentTracks from '../Market/ReagentTracks';
import PlayerStats from '../Player/PlayerStats';
import Rivals from '../Player/Rivals';
import Tableau from '../Player/Tableau';
import ProgressEffects from '../Progress/ProgressEffects';
import RoundTrack from '../Progress/RoundTrack';
import TurnDone from '../Progress/TurnDone';
import { useProgressEffects, useTurnTitle } from '../Progress/useProgressEffects';
import { useFlair, useFlairs } from '../Flair/FlairContext';
import { kingdomOf, useKingdomPage } from '../Kingdom/kingdom';
import ActionBar from '../PlayerActions/ActionBar';
import PromptDialog from '../PlayerActions/PromptDialog';
import ActionDialog from '../PlayerActions/ActionDialog';
import ResearchChoice from '../PlayerActions/ResearchChoice';
import type { ChosenAction } from '../PlayerActions/actions';
import SoundButtons from '../../sound/SoundButtons';
import { useForestMusic } from '../../sound/sound';
import GameOver from './GameOver';
import RoomLoading from './RoomLoading';
import './GameBoard.css';

const GameBoard: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId, takeTurn, endTurn, roomStatus, refusedMoves, isPaused, isMyTurn: hasTurn } = useGameState();
  // While the game is paused, the board is only there to look at.
  const isMyTurn = hasTurn && !isPaused;
  const [menuOpen, setMenuOpen] = useState(false);
  // The action whose window is open.
  const [action, setAction] = useState<ChosenAction | null>(null);
  // Everything that happened this turn, in order.
  const [report, setReport] = useState<string[]>([]);
  // The dungeon stays open after a defeat, until the player has read about it.
  const [dungeonOpen, setDungeonOpen] = useState(false);
  const [hiddenDuel, setHiddenDuel] = useState<string | null>(null);
  useAiTurns();
  useForestMusic();
  const secondsLeft = useBidClock();
  const standIn = useStandIn();
  const isMyMove = !isPaused && viewerPlayerId !== null && !gameState.gameEnded && playerToMove(gameState).id === viewerPlayerId;
  const seemsAway = useSayHere(activeRoomCode, viewerPlayerId, isMyMove);
  const { banner, notes, justEnded } = useProgressEffects(useFlairs());
  useTurnTitle(isMyTurn && viewerPlayerId !== null && !gameState.gameEnded && gameState.players.length > 1);

  // Each turn starts fresh, and so does one whose last move was turned down.
  const { turnNumber, currentPlayerIndex } = gameState;
  useEffect(() => {
    setAction(null);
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
  // What an AI player did in your place while you were away.
  const missedTurn = activeRoomCode ? gameState.aiMoves?.find(move => move.playerId === viewerPlayerId)?.message : undefined;
  const isMyBid = Boolean(duel) && (!viewerPlayerId || duel?.bidderId === viewerPlayerId);
  // Closing the duel hides it only until it is your turn to bid.
  const duelView = duel ? `${duel.wizardId} ${isMyBid ? duel.highestBid : 'watching'}` : null;

  const inDungeon = isMyTurn && (dungeonOpen || isInDungeon(gameState));
  if (isMyTurn && isInDungeon(gameState) && !dungeonOpen) setDungeonOpen(true);
  const mustKeepSpell = isMyTurn && !inDungeon && Boolean(gameState.pendingResearch);
  const promptView = isMyTurn && !inDungeon && !mustKeepSpell ? promptFor(gameState) : null;
  const isBusy = inDungeon || mustKeepSpell || Boolean(promptView);
  const isDone = turnIsDone(gameState);
  // Haste gives another action after the first. Using it is up to the player, so only then do they end the turn themselves.
  const hasBonusAction = !isDone && !isBusy && Boolean(gameState.hasActed && gameState.bonusActions);
  const canAct = isMyTurn && !isBusy && !duel && !isDone;
  const turnMessage = (wonOwnDuel(gameState) ? gameState.lastDuel?.message : report.join(' ')) || (isDone ? 'That was your action for this turn.' : 'Make your choice to go on.');
  const finishAction = (message: string) => {
    if (message) setReport(lines => [...lines, message]);
    setAction(null);
  };

  // Only with the spell Divination.
  const enterDungeon = async () => finishAction((await takeTurn(activePlayer.id, 'enterDungeon')).message);

  return (
    <main className="ww-board">
      <LivingBoard night={nightfall(gameState)} />
      <header className="ww-topbar">
        <RoundTrack onEndTurn={isMyTurn && hasBonusAction ? () => endTurn() : undefined} />
        <Rivals rivals={rivals} />
        <GameMenu isOpen={menuOpen} onOpen={() => setMenuOpen(true)} onClose={() => setMenuOpen(false)} />
        <SoundButtons />
        <HelperSidekick />
      </header>

      <div className="ww-shared">
        <ReagentTracks />
        <Achievements />
      </div>

      <Market canAct={canAct} onPick={(type, cardId) => setAction({ type, cardId })} />

      <section data-progress={`player-${seated.id}`} className={`ww-mat ${isMyTurn ? 'active' : 'resting'}`} aria-label={`${seated.name}'s area`}>
        <div className="ww-mat-top">
          <h2>{kingdomOf(seated.name) && <img className="ww-mat-emblem" src={kingdomOf(seated.name)!.emblem} alt="" />}{seated.name}{title && <span className="player-title">{title}</span>}{isMyTurn && viewerPlayerId && <span className="ww-mat-turn">Your turn</span>}</h2>
          <PlayerStats key={seated.id} player={seated} />
        </div>

        {seemsAway && isMyMove && (
          <p className="ww-waiting" role="alert"><strong>Are you still there?</strong> Move or tap anywhere, or an AI player will soon play for you.</p>
        )}
        {missedTurn && (
          <p className="ww-waiting" role="status"><strong>Welcome back!</strong> While you were away, your last turn was played for you. {missedTurn}</p>
        )}

        {isPaused ? (
          <div className="ww-turn-done" role="status">
            <p>The game is paused.</p>
            <button type="button" className="ww-confirm" onClick={() => setMenuOpen(true)}>Go on or leave</button>
          </div>
        ) : duel ? (
          <div className="ww-turn-done ww-duel-bar" role="status">
            <p>
              Duel for {duelWizard(gameState)?.name}: {duel.highestBid} mana is the bid to beat.
              {isMyBid ? ' It is your turn to bid.' : ''}
              {secondsLeft !== null ? ` ${secondsLeft} seconds left.` : ''}
            </p>
            <button type="button" className="ww-confirm" onClick={() => setHiddenDuel(null)}>Show the duel</button>
          </div>
        ) : isMyTurn && (isDone || isBusy) ? (
          <div className="ww-turn-done"><p>{turnMessage}</p></div>
        ) : isMyTurn ? (
          <>
            {lostOwnDuel(gameState) && <p className="ww-waiting" role="status">{gameState.lastDuel?.message} It is still your turn, so choose another action.</p>}
            {hasBonusAction && (
              <div className="ww-turn-done" role="status">
                <p>{report.join(' ')} You have an extra action. Choose one, or end your turn.</p>
                <button type="button" className="ww-confirm" onClick={endTurn}>End your turn</button>
              </div>
            )}
            <ActionBar
              onChoose={type => setAction({ type })}
              onEnterDungeon={hasCast(activePlayer, 'divination') && dungeonIsOpen(gameState) ? enterDungeon : undefined}
            />
          </>
        ) : (
          <p className="ww-waiting" role="status">
            {!standIn && `Waiting for ${activePlayer.name}. You can look around the board in the meantime.`}
            {standIn === 'away' && `${activePlayer.name} seems to be away. An AI player will soon take this turn if they don't come back.`}
            {standIn === 'playing' && `${activePlayer.name} is away, so an AI player is taking this turn. They get their seat back when they return.`}
          </p>
        )}

        <Tableau player={seated} />
      </section>

      <ProgressEffects banner={banner} notes={notes} />
      <DuelOutcome />
      {duel && !isPaused && hiddenDuel !== duelView && (
        <DuelDialog duel={duel} secondsLeft={secondsLeft} onClose={() => setHiddenDuel(duelView)} />
      )}
      {isMyTurn && isDone && !inDungeon && !action && <TurnDone message={turnMessage} />}
      {isMyTurn && !duel && action && (
        <ActionDialog
          action={action}
          onClose={() => setAction(null)}
          onDone={finishAction}
        />
      )}
      {mustKeepSpell && !action && <ResearchChoice onDone={finishAction} />}
      {inDungeon && <DungeonModal onDone={message => { setDungeonOpen(false); finishAction(message); }} />}
      {promptView && !action && (
        <PromptDialog key={JSON.stringify([gameState.prompts, promptView.choices.length])} view={promptView} onAnswered={finishAction} />
      )}
    </main>
  );
};

export default GameBoard;
