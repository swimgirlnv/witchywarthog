import { useEffect, useState } from 'react';
import { getProfile } from '../../services/profiles';

// Looks up the profile names of the given players, by uid.
export const usePlayerNames = (uids: string[]): Record<string, string> => {
  const [names, setNames] = useState<Record<string, string>>({});
  const key = [...uids].sort().join(',');

  useEffect(() => {
    if (!key) return;
    let current = true;
    key.split(',').forEach(uid => {
      getProfile(uid)
        .then(profile => {
          if (current && profile) setNames(known => ({ ...known, [uid]: profile.displayName }));
        })
        // The list still works with a placeholder name.
        .catch(() => {});
    });
    return () => { current = false; };
  }, [key]);

  return names;
};
