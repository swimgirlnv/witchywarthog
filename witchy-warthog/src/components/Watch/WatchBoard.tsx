import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { callName } from '../../names';
import { useGameState } from '../../contexts/GameStateContext';
import { duelWizard } from '../../duel';
import { useFriendStatus } from '../../profile/playerStatus';
import { sightOf } from '../../follow';
import { nightfall } from '../../progress';
import { scorePlayer } from '../../scoring';
import { wildMagic } from '../../wildMagic';
import { useForestMusic } from '../../sound/sound';
import SoundButtons from '../../sound/SoundButtons';
import { useScene } from '../Backdrop/Backdrop';
import DuelDialog from '../Duel/DuelDialog';
import DuelOutcome from '../Duel/DuelOutcome';
import { useBidClock } from '../Duel/useBidClock';
import { useFlair, useFlairs } from '../Flair/FlairContext';
import FollowAlong, { TurnLog } from '../Follow/FollowAlong';
import { useRivalGlance } from '../Follow/useGlances';
import { useTurnLog } from '../Follow/useTurnLog';
import GameOver from '../GameBoard/GameOver';
import HelperSidekick from '../HelperSidekick/HelperSidekick';
import HouseRulesButton from '../HouseRules/HouseRulesButton';
import { fullName, kingdomOf, useKingdomPage } from '../Kingdom/kingdom';
import LivingBoard from '../LivingBoard/LivingBoard';
import Achievements from '../Market/Achievements';
import Market from '../Market/Market';
import ReagentTracks from '../Market/ReagentTracks';
import PlayerStats from '../Player/PlayerStats';
import Rivals from '../Player/Rivals';
import Tableau from '../Player/Tableau';
import ProgressEffects from '../Progress/ProgressEffects';
import RoundTrack from '../Progress/RoundTrack';
import { useProgressEffects } from '../Progress/useProgressEffects';
import TableFamiliar from '../TableFamiliar/TableFamiliar';
import TeamScore from '../Team/TeamScore';
import Watchers from './Watchers';
import '../GameBoard/GameBoard.css';

const cannotPick = () => {};

// A friend's game as it is being played, with the friend in the seat at the bottom. Nothing on it can be played.
const WatchBoard: React.FC<{ friendId: string }> = ({ friendId }) => {
  const { gameState, roomStatus: status, isPaused, activeRoomCode } = useGameState();
  const friend = useFriendStatus(friendId);
  // Nobody plays on in a solo game that its player has left.
  const isSolo = /^(solo|daily)-/.test(activeRoomCode ?? '');
  const hasLeft = isSolo && friend !== null && friend.gameCode !== activeRoomCode;
  const roomStatus = status === 'loading' && hasLeft ? 'gone' : status;
  const [hiddenDuel, setHiddenDuel] = useState<string | null>(null);
  const isLoading = roomStatus === 'loading' || roomStatus === 'gone';
  const { banner, notes, justEnded } = useProgressEffects(useFlairs());
  const { turns, ending } = useTurnLog(isLoading);
  const glance = useRivalGlance(false);
  const secondsLeft = useBidClock();
  const seated = gameState.players.find(({ id }) => id === friendId) ?? gameState.players[0];
  const { title, familiar, familiarLevel, outfit } = useFlair(seated.id);
  useForestMusic();
  useScene(gameState.gameEnded && !isLoading ? 'scores' : 'board');
  useKingdomPage(isLoading || gameState.gameEnded ? undefined : seated.name);

  if (isLoading) {
    return (
      <main className="ww-board ww-game-over">
        <div className="ww-mat" role="status">
          <h1>{roomStatus === 'gone' ? 'You can’t watch this game' : 'Finding a good seat…'}</h1>
          {roomStatus === 'gone' && <Link to="/join" className="ww-confirm">Back to games</Link>}
        </div>
      </main>
    );
  }
  if (gameState.gameEnded) return <GameOver isReveal={justEnded} />;

  const seatIndex = gameState.players.indexOf(seated);
  const rivals = [...gameState.players.slice(seatIndex + 1), ...gameState.players.slice(0, seatIndex)];
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const isActive = seated === activePlayer;
  const sight = sightOf(gameState, glance);
  const { duel } = gameState;

  return (
    <main className="ww-board">
      <LivingBoard night={nightfall(gameState)} wild={wildMagic(gameState)} />
      <header className="ww-topbar">
        <RoundTrack />
        <Rivals rivals={rivals} />
        <HouseRulesButton />
        <SoundButtons />
        <HelperSidekick />
        <Link to="/join" className="ww-stop-watching">Stop watching</Link>
      </header>
      <Watchers />
      <TeamScore />

      <div className="ww-shared">
        <ReagentTracks />
        <Achievements />
      </div>

      <Market canAct={false} onPick={cannotPick} watched={sight.card ? { cardId: sight.card.card.id, by: activePlayer } : undefined} />

      <section data-progress={`player-${seated.id}`} className={`ww-mat ${isActive ? 'active' : 'resting'}`} aria-label={`${callName(seated)}'s area`}>
        {familiar && <TableFamiliar key={familiar.id} familiar={familiar} level={familiarLevel} outfit={outfit} isAwake={isActive} points={scorePlayer(seated, gameState.players).total} />}
        <div className="ww-mat-top">
          <h2>{kingdomOf(seated.name) && <img className="ww-mat-emblem" src={kingdomOf(seated.name)!.emblem} alt="" />}{fullName(seated)}{title && <span className="player-title">{title}</span>}</h2>
          <PlayerStats key={seated.id} player={seated} />
        </div>

        {roomStatus === 'reconnecting' && <p className="ww-waiting" role="status">Connection lost. Reconnecting…</p>}
        {hasLeft ? <p className="ww-waiting" role="status">{callName(seated)} has left the game.</p> : isPaused ? <p className="ww-waiting" role="status">The game is paused.</p> : duel ? (
          <div className="ww-turn-done ww-duel-bar" role="status">
            <p>Duel for {duelWizard(gameState)?.name}: {duel.highestBid} mana is the bid to beat.</p>
            <button type="button" className="ww-confirm" onClick={() => setHiddenDuel(null)}>Show the duel</button>
          </div>
        ) : <FollowAlong player={activePlayer} sight={sight} ending={ending} />}
        <TurnLog turns={turns} />

        <Tableau key={seated.id} player={seated} isLively />
      </section>

      <ProgressEffects banner={banner} notes={notes} />
      <DuelOutcome />
      {duel && !isPaused && hiddenDuel !== duel.wizardId && (
        <DuelDialog duel={duel} secondsLeft={secondsLeft} onClose={() => setHiddenDuel(duel.wizardId)} />
      )}
    </main>
  );
};

export default WatchBoard;
