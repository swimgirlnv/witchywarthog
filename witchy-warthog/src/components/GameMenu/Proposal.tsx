import React, { useEffect, useRef, useState } from 'react';
import { callName } from '../../names';
import { createPortal } from 'react-dom';
import { useGameState } from '../../contexts/GameStateContext';
import { agree, carryOut, dropProposal, type Proposal as OpenProposal } from '../../services/gameRooms';
import { listNames } from './names';
import { useAbsentPlayers } from './useAbsentPlayers';
import '../LiveNotices.css';

const RETRY_MS = 5 * 1000;
const DECLINED_SHOW_MS = 8 * 1000;

// The question whether to pause or end an online game, for everyone at the table.
const Proposal: React.FC = () => {
  const { gameState, activeRoomCode, viewerPlayerId, table, isPaused } = useGameState();
  const proposal = (activeRoomCode && viewerPlayerId && table.proposal) || null;
  const others = gameState.players.filter(player => player.id !== viewerPlayerId && !player.aiDifficulty);
  const absent = useAbsentPlayers(proposal ? activeRoomCode : null, others.map(player => player.id));
  const [error, setError] = useState('');
  const [declined, setDeclined] = useState<OpenProposal['kind'] | null>(null);
  const previous = useRef<OpenProposal | null>(null);
  const tookBack = useRef(false);

  const isMine = proposal?.by === viewerPlayerId;
  const hasAgreed = Boolean(proposal && viewerPlayerId && proposal.agreed.includes(viewerPlayerId));
  const waitingFor = others.filter(player => !proposal?.agreed.includes(player.id) && !absent.includes(player.id));
  const isSettled = hasAgreed && waitingFor.length === 0;

  // Every player who agreed tries this, because the one who asked may be gone by now. Only the first one counts.
  const settle = useRef(() => Promise.resolve());
  settle.current = async () => { if (activeRoomCode && proposal) await carryOut(activeRoomCode, proposal); };
  useEffect(() => {
    if (!isSettled) return;
    const tryToSettle = () => { settle.current().catch(() => {}); };
    tryToSettle();
    const timer = setInterval(tryToSettle, RETRY_MS);
    return () => clearInterval(timer);
  }, [isSettled]);

  // Tells the player who asked that someone said no.
  useEffect(() => {
    const last = previous.current;
    previous.current = proposal;
    setError('');
    if (proposal) {
      setDeclined(null);
      return;
    }
    const wasCarriedOut = last?.kind === 'pause' ? isPaused : gameState.gameEnded;
    if (last && last.by === viewerPlayerId && !tookBack.current && !wasCarriedOut) setDeclined(last.kind);
    tookBack.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only news about the question itself counts
  }, [proposal]);
  useEffect(() => {
    if (!declined) return;
    const timer = setTimeout(() => setDeclined(null), DECLINED_SHOW_MS);
    return () => clearTimeout(timer);
  }, [declined]);

  if (!activeRoomCode || !viewerPlayerId || gameState.gameEnded || (!proposal && !declined)) return null;

  const send = async (request: Promise<void>) => {
    setError('');
    try {
      await request;
    } catch (cause) {
      console.error('Could not answer:', cause);
      setError('Your answer was not sent. Please try again.');
    }
  };
  const doIt = proposal?.kind === 'end' ? 'end the game for everyone' : 'pause the game';
  const askedBy = gameState.players.find(player => player.id === proposal?.by);
  const asker = askedBy && callName(askedBy);

  return createPortal(
    <div className="live-notices" role="status">
      {declined && (
        <p>{declined === 'end' ? 'Not everyone wants to end the game, so it goes on.' : 'Not everyone wants to pause, so the game goes on.'}</p>
      )}
      {proposal && !hasAgreed && (
        <p>
          <span>{asker} would like to {doIt}. {proposal.kind === 'end' ? 'It won’t count for anyone’s stats.' : ''}</span>
          <button type="button" onClick={() => send(agree(activeRoomCode, viewerPlayerId, proposal))}>
            {proposal.kind === 'end' ? 'End it' : 'Pause'}
          </button>
          <button type="button" className="quiet" onClick={() => send(dropProposal(activeRoomCode, proposal))}>Keep playing</button>
        </p>
      )}
      {proposal && hasAgreed && !isSettled && (
        <p>
          <span>{isMine ? `You asked to ${doIt}.` : `You agreed to ${doIt}.`} Waiting for {listNames(waitingFor.map(callName))}.</span>
          <button
            type="button"
            className="quiet"
            onClick={() => {
              tookBack.current = true;
              send(dropProposal(activeRoomCode, proposal));
            }}
          >
            Never mind
          </button>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>,
    document.body,
  );
};

export default Proposal;
