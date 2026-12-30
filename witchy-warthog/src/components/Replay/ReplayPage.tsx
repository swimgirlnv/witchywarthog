import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { GameStateContext, useGameState } from '../../contexts/GameStateContext';
import { useAuthUser } from '../../profile/hooks';
import { stepsOf, type Step } from '../../replay/course';
import { loadReplay } from '../../replay/store';
import { useScene } from '../Backdrop/Backdrop';
import { FlairProvider } from '../Flair/FlairContext';
import ReplayBoard from './ReplayBoard';
import { useReviews } from './useReviews';
import '../GameBoard/GameBoard.css';

const nothing = async () => {};
const cannotMove = async () => { throw new Error('This game is over.'); };

interface Loaded { steps: Step[]; viewerId: string }

// Puts one moment of a finished game in place of the current one, for the board inside. The player's own game stays as it was.
const Replay: React.FC<Loaded> = ({ steps, viewerId }) => {
  const own = useGameState();
  const [at, setAt] = useState(0);
  const reviews = useReviews(steps);
  const gameState = steps[at].state;
  const value = useMemo(() => ({
    ...own,
    gameState,
    setGameState: () => {},
    takeTurn: cannotMove,
    drawDungeonCard: cannotMove,
    endDungeonExpedition: nothing,
    endTurn: nothing,
    playForOther: nothing,
    activeRoomCode: null,
    viewerPlayerId: viewerId,
    watcherUid: null,
    isMyTurn: steps[at].playerId === viewerId,
    roomStatus: 'live' as const,
    hasUnsavedMoves: false,
    refusedMoves: 0,
    isPaused: false,
    table: {},
  }), [own, gameState, viewerId, steps, at]);

  return (
    <GameStateContext.Provider value={value}>
      <FlairProvider><ReplayBoard steps={steps} at={at} onGo={setAt} viewerId={viewerId} reviews={reviews} /></FlairProvider>
    </GameStateContext.Provider>
  );
};

const ReplayPage: React.FC = () => {
  const { id = '' } = useParams();
  const user = useAuthUser();
  // Null when there is no such replay in this browser.
  const [loaded, setLoaded] = useState<Loaded | null | undefined>();
  const uid = user?.uid;
  useScene('board');

  useEffect(() => {
    if (user === undefined) return;
    let current = true;
    setLoaded(undefined);
    loadReplay(id).catch(() => null).then(saved => {
      if (!current) return;
      const isTheirs = saved && (!saved.info.ownerUid || saved.info.ownerUid === uid);
      const steps = isTheirs && saved.replay.end ? stepsOf(saved.replay) : [];
      setLoaded(steps.length > 1 ? { steps, viewerId: saved!.replay.viewerId } : null);
    });
    return () => { current = false; };
  }, [id, uid, user]);

  if (loaded) return <Replay key={id} {...loaded} />;
  return (
    <main className="ww-board ww-game-over">
      <div className="ww-mat" role="status">
        <h1>{loaded === null ? 'This game has no replay here' : 'Turning back time…'}</h1>
        {loaded === null && <p>Replays stay in the browser where the game was played.</p>}
        {loaded === null && <Link to="/join" className="ww-confirm">Back to games</Link>}
      </div>
    </main>
  );
};

export default ReplayPage;
