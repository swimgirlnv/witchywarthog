import { useEffect, useState } from 'react';
import { listReplays } from '../../replay/store';

// The finished games that can be replayed in this browser, by their id.
export const useReplays = (uid: string): Set<string> => {
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    let current = true;
    listReplays()
      .then(infos => {
        if (current) setIds(new Set(infos.filter(info => info.isFinished && (!info.ownerUid || info.ownerUid === uid)).map(({ id }) => id)));
      })
      // Without storage there is nothing to replay.
      .catch(() => {});
    return () => { current = false; };
  }, [uid]);
  return ids;
};
