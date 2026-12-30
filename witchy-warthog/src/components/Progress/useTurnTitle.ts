import { useEffect } from 'react';
import { everySecond } from '../../services/ticker';

export const secondsUntil = (at: number) => Math.max(0, Math.ceil((at - Date.now()) / 1000));

export const formatTimeLeft = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// Shows in the browser tab that the game is waiting for you. It flashes while you are looking at something else.
export const useTurnTitle = (isYourMove: boolean, playsAt: number | null) => {
  useEffect(() => {
    if (!isYourMove) return;
    const title = document.title;
    let isFlash = false;
    const show = () => {
      isFlash = document.hidden && !isFlash;
      const left = playsAt === null ? 0 : secondsUntil(playsAt);
      const calm = left > 0 ? `⏰ ${formatTimeLeft(left)} left` : document.hidden ? title : `⭐ Your turn! ${title}`;
      document.title = isFlash ? '⭐ Your turn!' : calm;
    };
    show();
    const stopTicking = everySecond(show);
    document.addEventListener('visibilitychange', show);
    return () => {
      stopTicking();
      document.removeEventListener('visibilitychange', show);
      document.title = title;
    };
  }, [isYourMove, playsAt]);
};
