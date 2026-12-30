import React, { cloneElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
}

const GAP = 10;
const HOVER_DELAY_MS = 150;

// Shows on hover, on keyboard focus, and on tap for anything that is not a button.
// It is drawn on the body so that no panel can clip it.
const Tooltip: React.FC<TooltipProps> = ({ content, children }) => {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number>();
  const touchedRef = useRef(false);

  const show = (element: HTMLElement, delay = 0) => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setAnchor(element), delay);
  };
  const hide = () => {
    window.clearTimeout(timerRef.current);
    setAnchor(null);
    setPosition(null);
  };

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  useEffect(() => {
    if (!anchor) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' && !anchor.contains(event.target as Node)) hide();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [anchor]);

  useLayoutEffect(() => {
    if (!anchor || !bubbleRef.current) return;
    const target = anchor.getBoundingClientRect();
    const bubble = bubbleRef.current.getBoundingClientRect();
    const above = target.top - bubble.height - GAP;
    const below = target.bottom + GAP;
    const top = above >= GAP ? above : Math.min(below, window.innerHeight - bubble.height - GAP);
    const left = target.left + target.width / 2 - bubble.width / 2;
    setPosition({
      top: Math.max(GAP, top),
      left: Math.max(GAP, Math.min(left, window.innerWidth - bubble.width - GAP)),
    });
  }, [anchor, content]);

  const trigger = cloneElement(children, {
    'aria-describedby': anchor ? id : undefined,
    onPointerEnter: (event: React.PointerEvent<HTMLElement>) => {
      touchedRef.current = event.pointerType === 'touch';
      if (!touchedRef.current) show(event.currentTarget, HOVER_DELAY_MS);
    },
    onPointerLeave: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType !== 'touch') hide();
    },
    // Beside a window that was moved, the board is only there to look at, so a tap on a card tells about it.
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      const isBehindWindow = !event.currentTarget.closest('.ww-dialog') && document.querySelector('.ww-aside');
      if (event.pointerType === 'touch' && isBehindWindow) show(event.currentTarget);
    },
    onFocus: (event: React.FocusEvent<HTMLElement>) => {
      const tapped = touchedRef.current && event.currentTarget.tagName !== 'BUTTON';
      if (tapped || event.currentTarget.matches(':focus-visible')) show(event.currentTarget);
    },
    onBlur: hide,
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      if (event.currentTarget.tagName === 'BUTTON') hide();
      children.props.onClick?.(event);
    },
  });

  return (
    <>
      {trigger}
      {anchor && createPortal(
        <div
          ref={bubbleRef}
          id={id}
          role="tooltip"
          className="ww-tooltip"
          style={position ?? { left: 0, top: 0, visibility: 'hidden' }}
        >
          {content}
        </div>,
        document.body,
      )}
    </>
  );
};

export default Tooltip;
