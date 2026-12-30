import { useEffect, useState } from 'react';
import { subscribeToWatchers, type Watcher } from '../../services/watchers';

const isSame = (a: Watcher[], b: Watcher[]) => JSON.stringify(a) === JSON.stringify(b);

export const useWatchers = (code: string | null): Watcher[] => {
  const [watchers, setWatchers] = useState<Watcher[]>([]);
  useEffect(() => {
    setWatchers([]);
    if (!code) return;
    return subscribeToWatchers(code, next => setWatchers(current => (isSame(current, next) ? current : next)));
  }, [code]);
  return watchers;
};
