import { useEffect, useState } from 'react';
import { subscribeToProfile } from '../../services/profiles';

// Looks up the profile names of the given players, by uid.
export const usePlayerNames = (uids: string[]): Record<string, string> => {
  const [names, setNames] = useState<Record<string, string>>({});
  const key = [...uids].sort().join(',');

  useEffect(() => {
    if (!key) return;
    const stops = key.split(',').map(uid => subscribeToProfile(
      uid,
      profile => { if (profile) setNames(known => ({ ...known, [uid]: profile.displayName })); },
      // The list still works with a placeholder name.
      () => {},
    ));
    return () => stops.forEach(stop => stop());
  }, [key]);

  return names;
};
