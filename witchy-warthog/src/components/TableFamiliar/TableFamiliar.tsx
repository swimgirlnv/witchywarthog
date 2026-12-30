import React, { useEffect, useRef, useState } from 'react';
import type { Companion as CompanionInfo } from '../../profile/familiars';
import { tricksAt, type Trick } from '../../profile/growth';
import type { Outfit } from '../../profile/outfit';
import { useBoardInView } from '../Progress/useBoardInView';
import { sparkleAround } from '../Progress/magic';
import Hexed from '../Potions/Hexed';
import Companion from '../WizardRoom/Companion';
import { TRICK_MS } from '../WizardRoom/tricks';
import './TableFamiliar.css';

const SPARKLES = 8;
// Points are worth a trick, or two hops before it has learned one.
const SECOND_HOP_MS = 720;

interface Props {
  familiar: CompanionInfo;
  level: number;
  outfit?: Outfit;
  // It dozes until it is this player's turn.
  isAwake: boolean;
  points: number;
  // The potion that works on its owner.
  hexId?: string;
  // Only your own can be petted.
  isOwn?: boolean;
  onAsk?: () => void;
  // What it says.
  children?: React.ReactNode;
}

// A player's familiar beside their part of the board. It perks up when their turn starts, and shows off when they score.
const TableFamiliar: React.FC<Props> = ({ familiar, level, outfit, isAwake, points, hexId, isOwn = false, onAsk, children }) => {
  const seat = useRef<HTMLDivElement>(null);
  const last = useRef({ isAwake, points });
  const secondHop = useRef(0);
  const [cheers, setCheers] = useState(0);
  const [show, setShow] = useState<{ trick: Trick; count: number }>();
  const busyUntil = useRef(0);
  const tricks = useRef<Trick[]>([]);
  tricks.current = tricksAt(familiar.id, level);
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
        const known = tricks.current;
        if (known.length === 0) {
          hop();
          window.clearTimeout(secondHop.current);
          secondHop.current = window.setTimeout(hop, SECOND_HOP_MS);
        } else if (Date.now() < busyUntil.current) {
          hop();
        } else {
          busyUntil.current = Date.now() + TRICK_MS;
          setShow(last => ({ trick: known[Math.floor(Math.random() * known.length)], count: (last?.count ?? 0) + 1 }));
        }
        if (seat.current) sparkleAround(seat.current, SPARKLES);
      }, Infinity);
    } else if (wokeUp) hop();
  }, [isAwake, points, whenBoardInView]);

  return (
    <div ref={seat} className={`table-familiar ${isOwn ? 'own' : ''}`}>
      <Hexed hexId={hexId} isFamiliar>
        <Companion companion={familiar} level={level} outfit={outfit} cheers={cheers} show={show} isAsleep={!isAwake} isStill={!isOwn} onAsk={onAsk} />
      </Hexed>
      {children}
    </div>
  );
};

export default TableFamiliar;
