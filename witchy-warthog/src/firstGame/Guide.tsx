import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGameState, type GameState } from '../contexts/GameStateContext';
import { isInDungeon } from '../spellEffects';
import { dungeonLine, LESSONS, type Lesson } from './firstGame';
import './Guide.css';

// How often to look for the next thing to press. Windows open and cards turn over by themselves.
const LOOK_MS = 120;
const EDGE = 8;
const GAP = 14;

// The moves of the game. While one of them is lit, the others don't respond, so that nobody gets stuck.
const MOVES = 'button[data-guide], .ww-action, .ww-dialog .ww-confirm, .ww-dialog .ww-secondary, .ww-dialog .ww-check, .ww-picker-row button';
// The amount of a bid is up to the player, and anything high enough will do.
const isFree = (element: Element) => Boolean(element.closest('.ww-stepper'));

interface Spot {
  element: HTMLElement;
  line: string;
}

const find = (selector: string) => document.querySelector<HTMLElement>(`${selector}:not(:disabled)`);

const inWindow = ({ picks, confirmLine, line }: Lesson): Spot | null => {
  for (const { key, until, line: pickLine } of picks) {
    const element = document.querySelector<HTMLButtonElement>(`.ww-dialog [data-guide="${key}"]`);
    if (!element) return null;
    const isDone = until === undefined ? element.getAttribute('aria-pressed') === 'true' : Number(element.dataset.count) >= until;
    if (!isDone) return element.disabled ? null : { element, line: pickLine ?? line };
  }
  const element = find('.ww-dialog .ww-confirm');
  return element && { element, line: confirmLine ?? line };
};

const nextSpot = (state: GameState): Spot | null => {
  // Nothing to press while the player looks at the board.
  if (document.querySelector('.ww-tucked')) return null;
  if (isInDungeon(state)) {
    const { dungeonDrawnThisExpedition: drawn, dungeonHits: hits } = state.players[state.currentPlayerIndex];
    const element = find(hits > 0 ? '.ww-dialog-dungeon .ww-secondary' : '.ww-dialog-dungeon .ww-confirm');
    return element && { element, line: dungeonLine(drawn.length, hits) };
  }
  const lesson = LESSONS[state.turnNumber - 1];
  if (!lesson) return null;
  if (document.querySelector('.ww-dialog')) return inWindow(lesson);
  const element = find(`[data-guide="action-${lesson.action}"]`);
  return element && { element, line: lesson.line };
};

// The warthog, who lights up what to press next and has a few words about it. Render it only on the player's turn.
const Guide: React.FC = () => {
  const { gameState, isPaused } = useGameState();
  const [spot, setSpot] = useState<Spot | null>(null);
  const lit = useRef<HTMLElement | null>(null);
  const bubble = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isPaused) return undefined;
    const light = (element: HTMLElement | null) => {
      if (lit.current === element) return;
      lit.current?.removeAttribute('data-lit');
      element?.setAttribute('data-lit', '');
      element?.scrollIntoView({ block: 'nearest' });
      lit.current = element;
    };
    const look = () => {
      const next = nextSpot(gameState);
      light(next?.element ?? null);
      setSpot(current => (current?.element === next?.element && current?.line === next?.line ? current : next));
    };
    look();
    const timer = setInterval(look, LOOK_MS);

    const holdBack = (event: MouseEvent) => {
      const pressed = (event.target as Element).closest(MOVES);
      const element = lit.current;
      if (!pressed || !element?.isConnected || pressed === element || isFree(pressed)) return;
      // A card on the board opens the same window as its action.
      const lesson = LESSONS[gameState.turnNumber - 1];
      const isShortcut = !document.querySelector('.ww-dialog') && lesson?.picks.some(({ key }) => key === pressed.getAttribute('data-guide'));
      if (isShortcut) return;
      event.preventDefault();
      event.stopPropagation();
      element.scrollIntoView({ block: 'nearest' });
      element.animate([{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], 320);
    };
    document.addEventListener('click', holdBack, true);
    return () => {
      clearInterval(timer);
      document.removeEventListener('click', holdBack, true);
      light(null);
      setSpot(null);
    };
  }, [gameState, isPaused]);

  // Beside what is lit, also while the page or the window scrolls.
  useLayoutEffect(() => {
    if (!spot) return undefined;
    let frame = 0;
    const place = () => {
      const box = bubble.current;
      if (box) {
        const target = spot.element.getBoundingClientRect();
        const { offsetWidth: width, offsetHeight: height } = box;
        const below = target.bottom + GAP;
        const isBelow = below + height + EDGE < window.innerHeight;
        const top = isBelow ? below : Math.max(EDGE, target.top - height - GAP);
        const left = Math.max(EDGE, Math.min(target.left + target.width / 2 - width / 2, window.innerWidth - width - EDGE));
        box.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      }
      frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [spot]);

  if (!spot) return null;
  return createPortal(
    <div ref={bubble} className="ww-guide" role="status">
      <img src="/witchy-warthog-face-right.png" alt="" />
      <q key={spot.line}>{spot.line}</q>
    </div>,
    document.body,
  );
};

export default Guide;
