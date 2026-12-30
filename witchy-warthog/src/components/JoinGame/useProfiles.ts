import { useEffect, useState } from 'react';
import { subscribeToProfile, type Profile } from '../../services/profiles';

// Looks up the profiles of the given players, by uid.
export const useProfiles = (uids: string[]): Record<string, Profile> => {
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const key = [...uids].sort().join(',');

  useEffect(() => {
    if (!key) return;
    const stops = key.split(',').map(uid => subscribeToProfile(
      uid,
      profile => { if (profile) setProfiles(known => ({ ...known, [uid]: profile })); },
      // The list still works with a placeholder name.
      () => {},
    ));
    return () => stops.forEach(stop => stop());
  }, [key]);

  return profiles;
};
