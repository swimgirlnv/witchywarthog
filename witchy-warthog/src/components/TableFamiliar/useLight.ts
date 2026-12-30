import { useEffect } from 'react';
import '../../firstGame/Guide.css';

// How often to look for what to light up. Windows open and close in between.
const LOOK_MS = 120;

const find = (keys: string[]) => {
  const openWindow = document.querySelector('.ww-dialog');
  let isPicked = false;
  for (const [index, key] of keys.entries()) {
    const element = (openWindow ?? document).querySelector<HTMLElement>(`[data-guide="${CSS.escape(key)}"]:not(:disabled)`);
    if (!element) continue;
    // Once something in a window is picked, the light moves on to the next thing.
    if (openWindow && element.getAttribute('aria-pressed') === 'true') isPicked = true;
    // The button that ends it only counts once everything before it is picked, because the player may have opened another window.
    else if (key !== 'confirm' || index === 0 || isPicked) return element;
  }
  return null;
};

// Lights up the first of these that is on screen, by its data-guide. An open window comes before the board.
export const useLight = (keys: string[] | null) => {
  const wanted = keys?.join(' ') ?? '';
  useEffect(() => {
    if (!wanted) return undefined;
    let lit: HTMLElement | null = null;
    const light = (element: HTMLElement | null) => {
      if (element === lit) return;
      lit?.removeAttribute('data-lit');
      element?.setAttribute('data-lit', '');
      element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      lit = element;
    };
    const look = () => light(find(wanted.split(' ')));
    look();
    const timer = window.setInterval(look, LOOK_MS);
    return () => {
      window.clearInterval(timer);
      light(null);
    };
  }, [wanted]);
};
