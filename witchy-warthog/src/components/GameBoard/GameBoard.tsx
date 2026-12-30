import React, { useCallback, useEffect, useRef, useState } from 'react';
import { callName } from '../../names';
import { useAiTurns } from '../../ai/useAiTurns';
import { useRivalTalk } from '../../ai/useRivalTalk';
import { useQueen } from '../../ai/useQueen';
import { useStandIn } from '../../ai/useStandIn';
import { useSayHere } from '../../services/useSayHere';
import { playerToMove } from '../../ai/aiPlayer';
import { turnIsDone, useGameState } from '../../contexts/GameStateContext';
import { canDelve, researchCost } from '../../rules';
import { duelWizard, lostOwnDuel, wonOwnDuel } from '../../duel';
import { isInDungeon, isPickingStart, promptFor } from '../../spellEffects';
import { nightfall } from '../../progress';
import { wildMagic } from '../../wildMagic';
import { NO_GLANCE, sightOf, type Glance } from '../../follow';
import { scorePlayer } from '../../scoring';
import { checkPlan, hasTurnsLeft, makePlan, type Plan } from '../../plan';
import { useScene } from '../Backdrop/Backdrop';
import DuelDialog from '../Duel/DuelDialog';
import DuelOutcome from '../Duel/DuelOutcome';
import { useBidClock } from '../Duel/useBidClock';
import DungeonModal from '../Dungeon/DungeonModal';
import FollowAlong, { TurnLog } from '../Follow/FollowAlong';
import PlanBar from '../Follow/PlanBar';
import { useRivalGlance, useShareGlance } from '../Follow/useGlances';
import { useTurnLog } from '../Follow/useTurnLog';
import GameMenu from '../GameMenu/GameMenu';
import HouseRulesButton from '../HouseRules/HouseRulesButton';
import HelperSidekick from '../HelperSidekick/HelperSidekick';
import Achievements from '../Market/Achievements';
import LivingBoard from '../LivingBoard/LivingBoard';
import Market from '../Market/Market';
import ReagentTracks from '../Market/ReagentTracks';
import PlayerStats from '../Player/PlayerStats';
import Rivals from '../Player/Rivals';
import Tableau from '../Player/Tableau';
import ProgressEffects from '../Progress/ProgressEffects';
import TalkLog from '../Rival/TalkLog';
import RoundTrack from '../Progress/RoundTrack';
import TurnDone from '../Progress/TurnDone';
import StillThere from '../Progress/StillThere';
import { useProgressEffects } from '../Progress/useProgressEffects';
import { useTurnTitle } from '../Progress/useTurnTitle';
import { useFlair, useFlairs } from '../Flair/FlairContext';
import { fullName, kingdomOf, useKingdomPage } from '../Kingdom/kingdom';
import NextStep, { LearningProvider } from '../Learning/NextStep';
import OwnFamiliar from '../TableFamiliar/OwnFamiliar';
import ActionBar from '../PlayerActions/ActionBar';
import StartDialog from '../PlayerActions/StartDialog';
import PromptDialog from '../PlayerActions/PromptDialog';
import ActionDialog from '../PlayerActions/ActionDialog';
import ResearchChoice from '../PlayerActions/ResearchChoice';
import type { ChosenAction } from '../PlayerActions/actions';
import SoundButtons from '../../sound/SoundButtons';
import { useForestMusic } from '../../sound/sound';
import GiftButton from '../Team/GiftButton';
import GiftsReceived from '../Team/GiftsReceived';
import TeamScore from '../Team/TeamScore';
import Watchers from '../Watch/Watchers';
import Guide from '../../firstGame/Guide';
import SecretQuestCard from '../SecretQuest/SecretQuestCard';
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
  // The card picked in that window.
  const [lookingAt, setLookingAt] = useState('');
  // The move lined up while waiting.
  const [plan, setPlan] = useState<Plan | null>(null);
  // Everything that happened this turn, in order.
  const [report, setReport] = useState<string[]>([]);
  // The dungeon stays open after a defeat, until the player has read about it.
  const [dungeonOpen, setDungeonOpen] = useState(false);
  const [hiddenDuel, setHiddenDuel] = useState<string | null>(null);
  const [isReadingBack, setIsReadingBack] = useState(false);
  const talk = useRivalTalk();
  const isHeld = useAiTurns(talk, isReadingBack);
  useForestMusic();
  const secondsLeft = useBidClock();
  const standIn = useStandIn();
  useQueen();
  const isMyMove = !isPaused && viewerPlayerId !== null && !gameState.gameEnded && playerToMove(gameState).id === viewerPlayerId;
  const playsAt = useSayHere(activeRoomCode, viewerPlayerId, isMyMove, isPaused);
  const { banner, notes, justEnded } = useProgressEffects(useFlairs());
  useTurnTitle(isMyMove && gameState.players.length > 1, playsAt);

  // Each turn starts fresh, and so does one whose last move was turned down.
  const { turnNumber, currentPlayerIndex } = gameState;
  const wasMyTurn = useRef(hasTurn);
  const lastRefused = useRef(refusedMoves);
  useEffect(() => {
    // A window that was opened to plan ahead stays open while the others play, and when your turn begins.
    if (wasMyTurn.current || lastRefused.current !== refusedMoves) setAction(null);
    if (wasMyTurn.current && !hasTurn) setPlan(null);
    wasMyTurn.current = hasTurn;
    lastRefused.current = refusedMoves;
    setReport([]);
    setDungeonOpen(false);
  }, [turnNumber, currentPlayerIndex, refusedMoves, hasTurn]);

  const openAction = useCallback((next: ChosenAction) => { setLookingAt(''); setAction(next); }, []);
  const glance: Glance = gameState.duel ? NO_GLANCE
    : gameState.pendingResearch ? { action: 'keepSpell', cardId: lookingAt }
    : action ? { action: action.type, cardId: lookingAt } : NO_GLANCE;
  useShareGlance(glance);
  const rivalGlance = useRivalGlance(standIn !== null);

  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  // Your own area stays at the bottom. When everyone shares one screen, it belongs to whoever's turn it is.
  const seated = gameState.players.find(player => player.id === viewerPlayerId) ?? activePlayer;
  const { title, familiar, familiarLevel, outfit } = useFlair(seated.id);
  const isLoading = Boolean(activeRoomCode) && (roomStatus === 'loading' || roomStatus === 'gone');
  const { turns: turnLog, ending } = useTurnLog(isLoading);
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
  const bidLine = duel && talk.last?.wizardId === duel.wizardId
    ? { playerId: talk.last.playerId, line: talk.last.line, onNext: isHeld ? talk.skip : undefined } : undefined;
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
  const canPlan = viewerPlayerId !== null && !hasTurn && !isPaused && !duel && !gameState.isFirstGame && !isPickingStart(gameState) &&
    hasTurnsLeft(gameState, viewerPlayerId);
  const planCheck = plan && viewerPlayerId && (canPlan || canAct) ? checkPlan(gameState, viewerPlayerId, plan) : null;
  const sight = sightOf(gameState, rivalGlance);
  const turnMessage = (wonOwnDuel(gameState) ? gameState.lastDuel?.message : report.join(' ')) || (isDone ? 'That was your action for this turn.' : 'Make your choice.');
  const finishAction = (message: string) => {
    if (message) setReport(lines => [...lines, message]);
    setAction(null);
  };

  const playPlan = async () => {
    if (!plan) return;
    const result = await takeTurn(activePlayer.id, plan.action, plan.payload);
    if (!result.ok) return;
    setPlan(null);
    // The board follows a duel by itself.
    if (plan.action !== 'recruitWizard') finishAction(result.message + plan.note);
  };
  const planBar = plan && planCheck && (
    <PlanBar
      check={planCheck}
      onPlay={canAct ? playPlan : undefined}
      onChange={() => openAction({ type: plan.action, cardId: planCheck.problem ? undefined : plan.card?.id })}
      onDrop={() => setPlan(null)}
    />
  );

  // Only with the spell Divination, or when the rules of this game allow it.
  const enterDungeon = async () => finishAction((await takeTurn(activePlayer.id, 'enterDungeon')).message);

  return (
    <LearningProvider isActive={isMyMove} familiar={familiar} level={familiarLevel} outfit={outfit}>
    <main className="ww-board">
      <LivingBoard night={nightfall(gameState)} wild={wildMagic(gameState)} />
      <header className="ww-topbar">
        <RoundTrack onEndTurn={isMyTurn && hasBonusAction ? () => endTurn() : undefined} />
        <Rivals rivals={rivals} />
        <TalkLog said={talk.said} isOpen={isReadingBack} onToggle={setIsReadingBack} />
        <HouseRulesButton />
        <GameMenu isOpen={menuOpen} onOpen={() => setMenuOpen(true)} onClose={() => setMenuOpen(false)} />
        <SoundButtons />
        <HelperSidekick />
      </header>
      <Watchers />
      <TeamScore />

      <div className="ww-shared">
        <ReagentTracks />
        <Achievements />
      </div>

      <Market
        canAct={canAct || canPlan}
        onPick={(type, cardId) => openAction({ type, cardId })}
        watched={!hasTurn && sight.card ? { cardId: sight.card.card.id, by: activePlayer } : undefined}
      />

      <section data-progress={`player-${seated.id}`} className={`ww-mat ${isMyTurn ? 'active' : 'resting'}`} aria-label={`${callName(seated)}'s area`}>
        <OwnFamiliar familiar={familiar} level={familiarLevel} outfit={outfit} isAwake={isMyMove} points={scorePlayer(seated, gameState.players).total} canAsk={canAct} />
        <div className="ww-mat-top">
          <h2>{kingdomOf(seated.name) && <img className="ww-mat-emblem" src={kingdomOf(seated.name)!.emblem} alt="" />}{fullName(seated)}{title && <span className="player-title">{title}</span>}{isMyTurn && viewerPlayerId && <span className="ww-mat-turn">Your turn</span>}</h2>
          <PlayerStats key={seated.id} player={seated} />
        </div>
        {/* On a shared screen everyone would see it. */}
        {seated.id === viewerPlayerId && <SecretQuestCard player={seated} />}

        {missedTurn && (
          <p className="ww-waiting" role="status"><strong>Welcome back!</strong> While you were away, your last turn was played for you. {missedTurn}</p>
        )}

        <GiftsReceived player={seated} />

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
            {lostOwnDuel(gameState) && <p className="ww-waiting" role="status">{gameState.lastDuel?.message} It is still your turn.</p>}
            {hasBonusAction && (
              <div className="ww-turn-done" role="status">
                <p>{report.join(' ')} You have an extra action.</p>
                <button type="button" className="ww-confirm" onClick={endTurn}>End your turn</button>
              </div>
            )}
            {planBar}
            <NextStep />
            <GiftButton player={activePlayer} />
            <ActionBar
              onChoose={type => openAction({ type })}
              onEnterDungeon={canDelve(gameState, activePlayer) ? enterDungeon : undefined}
            />
            <TurnLog turns={turnLog} />
          </>
        ) : (
          <>
            {/* What the others do comes last, because it grows and shrinks and must not push the buttons around. */}
            {planBar}
            {canPlan && <ActionBar isPlan onChoose={type => openAction({ type })} />}
            {standIn ? (
              <p className="ww-waiting" role="status">
                {standIn === 'away' && `${callName(activePlayer)} seems to be away. An AI player will soon take this turn if they don't come back.`}
                {standIn === 'playing' && `${callName(activePlayer)} is away, so an AI player is taking this turn. They get their seat back when they return.`}
              </p>
            ) : <FollowAlong player={activePlayer} sight={sight} ending={ending} />}
            <TurnLog turns={turnLog} />
          </>
        )}

        <Tableau key={seated.id} player={seated} isLively={!isPaused && !duel && !gameState.isFirstGame} />
      </section>

      <ProgressEffects banner={banner} notes={notes} held={isHeld && talk.last ? { line: talk.last.line, onNext: talk.skip } : undefined} />
      {playsAt !== null && <StillThere playsAt={playsAt} />}
      <DuelOutcome />
      {gameState.isFirstGame && isMyTurn && !isDone && !duel && <Guide />}
      {duel && !isPaused && hiddenDuel !== duelView && (
        <DuelDialog duel={duel} secondsLeft={secondsLeft} bidLine={bidLine} onClose={() => setHiddenDuel(duelView)} />
      )}
      {isMyTurn && isDone && !inDungeon && !action && <TurnDone message={turnMessage} />}
      {(isMyTurn || canPlan) && !duel && action && (
        <ActionDialog
          // A duel closes the window for a while. It then opens again with the same card.
          action={{ ...action, cardId: lookingAt || action.cardId }}
          onClose={() => setAction(null)}
          onDone={finishAction}
          onLook={setLookingAt}
          onPlan={isMyTurn ? undefined : (type, payload, note) => {
            setPlan(makePlan(gameState, seated.id, type, payload, note));
            setAction(null);
          }}
        />
      )}
      {mustKeepSpell && !action && <ResearchChoice onDone={finishAction} onLook={setLookingAt} />}
      {inDungeon && <DungeonModal onDone={message => { setDungeonOpen(false); finishAction(message); }} />}
      {promptView && isPickingStart(gameState) && <StartDialog key={activePlayer.id} onAnswered={finishAction} />}
      {promptView && !isPickingStart(gameState) && !action && (
        <PromptDialog key={JSON.stringify([gameState.prompts, promptView.choices.length])} view={promptView} onAnswered={finishAction} />
      )}
    </main>
    </LearningProvider>
  );
};

export default GameBoard;
