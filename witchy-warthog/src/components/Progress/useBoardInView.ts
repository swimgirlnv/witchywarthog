import { useCallback, useEffect, useRef } from 'react';

// One window often closes just as the next one opens, and the button to end your turn can scroll the page.
const SETTLE_MS = 120;

// Looks for a window itself. In development, react-modal's class on the body stays behind after a window closes.
const isCovered = () => document.querySelector('.ww-dialog-overlay') !== null;

// Runs something once no window, such as the dungeon, covers the board. It is dropped if that takes longer than maxWaitMs.
export const useBoardInView = () => {
  const waiting = useRef<{ run: () => void; until: number }[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const settle = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (isCovered()) return;
      const ready = waiting.current;
      waiting.current = [];
      if (!document.hidden) ready.filter(({ until }) => until >= Date.now()).forEach(({ run }) => run());
    }, SETTLE_MS);
  }, []);

  useEffect(() => {
    const observer = new MutationObserver(() => { if (waiting.current.length > 0) settle(); });
    // Each window is added to the body, and removed from it when it closes.
    observer.observe(document.body, { childList: true });
    return () => {
      observer.disconnect();
      clearTimeout(timer.current);
    };
  }, [settle]);

  return useCallback((run: () => void, maxWaitMs: number) => {
    waiting.current.push({ run, until: Date.now() + maxWaitMs });
    settle();
  }, [settle]);
};
