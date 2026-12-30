import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import { isMostlyInView, isSliver, keepInReach, type Point } from './windowPlace';

// A shorter move is a click.
const DRAG_FROM = 5;
const BOARD = '.ww-topbar, .ww-shared, .ww-market, .ww-mat';

type Place = 'middle' | 'aside' | 'tucked';

const screenSize = () => ({ width: window.innerWidth, height: window.innerHeight });
const headingOf = (dialog: HTMLElement) => dialog.querySelector<HTMLElement>('.ww-dialog-header')?.offsetHeight ?? 0;

// Lets a window be dragged by its heading, or tucked away at the bottom of the screen, to see the board behind it.
// recall: when this changes to something new, a window that is out of view comes back to the middle.
export const useMovableWindow = (title: string, recall?: string | boolean) => {
  const [dialog, setDialog] = useState<HTMLElement | null>(null);
  const [place, setPlace] = useState<Place>('middle');
  const [isDragging, setIsDragging] = useState(false);
  // The top left corner once the window has been dragged. It is kept while tucked, to go back to.
  const corner = useRef<Point | null>(null);
  const drag = useRef<{ x: number; y: number; from: Point; hasMoved: boolean } | null>(null);

  // offsetLeft and offsetTop leave out the move itself, so they tell where the window would be in the middle.
  const spotOf = useCallback((element: HTMLElement, at: Place): Point => {
    const middle = { left: element.offsetLeft, top: element.offsetTop };
    if (at === 'middle') return middle;
    const wanted = corner.current ?? middle;
    const width = element.offsetWidth;
    const inReach = keepInReach(at === 'tucked' ? { left: wanted.left, top: Infinity } : wanted, width, headingOf(element), screenSize());
    // The whole heading shows while it is all there is.
    return at === 'tucked' ? { ...inReach, left: Math.max(0, Math.min(inReach.left, window.innerWidth - width)) } : inReach;
  }, []);

  const settle = useCallback(() => {
    if (!dialog) return;
    const { left, top } = spotOf(dialog, place);
    dialog.style.translate = place === 'middle' ? '' : `${left - dialog.offsetLeft}px ${top - dialog.offsetTop}px`;
  }, [dialog, place, spotOf]);

  // A window that grows, such as the dungeon, stays where it was put.
  useLayoutEffect(() => {
    if (!dialog) return undefined;
    settle();
    const observer = new ResizeObserver(settle);
    observer.observe(dialog);
    window.addEventListener('resize', settle);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', settle);
    };
  }, [dialog, settle]);

  // Otherwise a quick flick counts as scrolling, and phones ignore the tap that follows it.
  useEffect(() => {
    const heading = dialog?.querySelector('.ww-dialog-header');
    if (!heading) return undefined;
    const noScroll = (event: Event) => { if (event.cancelable) event.preventDefault(); };
    heading.addEventListener('touchmove', noScroll, { passive: false });
    return () => heading.removeEventListener('touchmove', noScroll);
  }, [dialog]);

  const toMiddle = useCallback(() => {
    corner.current = null;
    setPlace('middle');
  }, []);

  // The same window can turn into another one, such as a defeat in the dungeon.
  const latest = useRef({ title, recall });
  useLayoutEffect(() => {
    const before = latest.current;
    latest.current = { title, recall };
    const isCalled = before.title !== title || (Boolean(recall) && before.recall !== recall);
    if (!isCalled || !dialog || place === 'middle') return;
    const size = { width: dialog.offsetWidth, height: dialog.offsetHeight };
    if (place === 'tucked' || !isMostlyInView(spotOf(dialog, place), size, screenSize())) toMiddle();
  }, [title, recall, dialog, place, spotOf, toMiddle]);

  // Beside a window that was moved, the board is there to look at. Only the rivals' cards open, on top of it.
  const isOut = place !== 'middle';
  useEffect(() => {
    if (!isOut) return undefined;
    const onBoard = (event: Event) => event.target instanceof Element && event.target.closest(BOARD);
    const holdBack = (event: Event) => {
      if (!onBoard(event) || (event.target as Element).closest('.ww-rivals')) return;
      event.preventDefault();
      event.stopPropagation();
    };
    // The keyboard stays in the window.
    const keepFocus = (event: Event) => { if (onBoard(event)) event.preventDefault(); };
    document.addEventListener('click', holdBack, true);
    document.addEventListener('mousedown', keepFocus, true);
    return () => {
      document.removeEventListener('click', holdBack, true);
      document.removeEventListener('mousedown', keepFocus, true);
    };
  }, [isOut]);

  const toggleTucked = () => {
    if (place !== 'tucked') {
      setPlace('tucked');
      return;
    }
    const size = dialog && { width: dialog.offsetWidth, height: dialog.offsetHeight };
    if (size && corner.current && isMostlyInView(corner.current, size, screenSize())) setPlace('aside');
    else toMiddle();
  };

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (!dialog || !event.isPrimary || event.button !== 0 || (event.target as Element).closest('button, a, input')) return;
    drag.current = { x: event.clientX, y: event.clientY, from: spotOf(dialog, place), hasMoved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const held = drag.current;
    if (!held || !dialog) return;
    const x = event.clientX - held.x;
    const y = event.clientY - held.y;
    if (!held.hasMoved && Math.hypot(x, y) < DRAG_FROM) return;
    corner.current = keepInReach({ left: held.from.left + x, top: held.from.top + y }, dialog.offsetWidth, headingOf(dialog), screenSize());
    if (held.hasMoved) {
      settle();
      return;
    }
    held.hasMoved = true;
    setIsDragging(true);
    setPlace('aside');
  };

  const onPointerEnd = () => {
    const held = drag.current;
    if (!held) return;
    drag.current = null;
    setIsDragging(false);
    if (!held.hasMoved) {
      if (place === 'tucked') toggleTucked();
    } else if (dialog && corner.current && isSliver(corner.current.top, headingOf(dialog), screenSize())) setPlace('tucked');
  };

  return {
    setDialog,
    isTucked: place === 'tucked',
    placeClass: `${isOut ? 'ww-aside' : ''} ${place === 'tucked' ? 'ww-tucked' : ''} ${isDragging ? 'ww-dragging' : ''}`,
    toggleTucked,
    handle: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd },
  };
};
