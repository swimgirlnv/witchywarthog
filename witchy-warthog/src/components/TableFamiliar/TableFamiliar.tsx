import React, { useEffect, useRef, useState } from 'react';
import type { Companion as CompanionInfo } from '../../profile/familiars';
import { useBoardInView } from '../Progress/useBoardInView';
import { sparkleAround } from '../Progress/magic';
import Companion from '../WizardRoom/Companion';
import './TableFamiliar.css';

const SPARKLES = 8;
// Points are worth two hops.
const SECOND_HOP_MS = 720;

interface Props {
  familiar: CompanionInfo;
  // It dozes until it is this player's turn.
  isAwake: boolean;
  points: number;
  // Only your own can be petted.
  isOwn?: boolean;
  onAsk?: () => void;
  // What it says.
  children?: React.ReactNode;
}

// A player's familiar beside their part of the board. It perks up when their turn starts, and hops when they score.
const TableFamiliar: React.FC<Props> = ({ familiar, isAwake, points, isOwn = false, onAsk, children }) => {
  const seat = useRef<HTMLDivElement>(null);
  const last = useRef({ isAwake, points });
  const secondHop = useRef(0);
  const [cheers, setCheers] = useState(0);
  const whenBoardInView = useBoardInView();
  useEffect(() => () => window.clearTimeout(secondHop.current), []);

  useEffect(() => {
    const scored = points > last.current.points;
    const wokeUp = isAwake && !last.current.isAwake;
    last.current = { isAwake, points };
    const hop = () => setCheers(count => count + 1);
    // A window often covers the board while points come in.
    if (scored) {
      whenBoardInView(() => {
        hop();
        window.clearTimeout(secondHop.current);
        secondHop.current = window.setTimeout(hop, SECOND_HOP_MS);
        if (seat.current) sparkleAround(seat.current, SPARKLES);
      }, Infinity);
    } else if (wokeUp) hop();
  }, [isAwake, points, whenBoardInView]);

  return (
    <div ref={seat} className={`table-familiar ${isOwn ? 'own' : ''}`}>
      <Companion companion={familiar} cheers={cheers} isAsleep={!isAwake} isStill={!isOwn} onAsk={onAsk} />
      {children}
    </div>
  );
};

export default TableFamiliar;
