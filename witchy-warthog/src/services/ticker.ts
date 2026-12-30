// Calls back every second, also in a hidden tab. Browsers slow the timers of hidden pages down to one a minute,
// but not those of a worker.
const WORKER_CODE = 'setInterval(() => postMessage(0), 1000);';

const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

const callAll = () => [...listeners].forEach(listener => listener());

const start = () => {
  try {
    const url = URL.createObjectURL(new Blob([WORKER_CODE], { type: 'text/javascript' }));
    const worker = new Worker(url);
    worker.onmessage = callAll;
    stop = () => { worker.terminate(); URL.revokeObjectURL(url); };
  } catch {
    const timer = setInterval(callAll, 1000);
    stop = () => clearInterval(timer);
  }
};

export const everySecond = (listener: () => void): (() => void) => {
  listeners.add(listener);
  if (!stop) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    stop?.();
    stop = null;
  };
};
