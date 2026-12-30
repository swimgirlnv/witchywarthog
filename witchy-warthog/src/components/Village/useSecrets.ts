import { useEffect, useRef, useState } from 'react';
import { SECRETS } from '../../profile/secrets';
import { saveSecret, subscribeToProfile, type Profile } from '../../services/profiles';

const SHOWN_MS = 6500;

// Saves what was found, and returns the trophy to show for as long as it is news.
export const useSecrets = (uid: string | null) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  // Found on this visit, in case the profile hasn't loaded yet.
  const [waiting, setWaiting] = useState<string[]>([]);
  const [shown, setShown] = useState<string | null>(null);
  const saving = useRef(new Set<string>());

  useEffect(() => {
    setProfile(null);
    if (!uid) return;
    return subscribeToProfile(uid, setProfile, () => {});
  }, [uid]);

  useEffect(() => {
    if (!uid || !profile) return;
    waiting.forEach(id => {
      if (saving.current.has(id) || profile.secrets?.includes(id)) return;
      saving.current.add(id);
      saveSecret(uid, id).then(
        () => setShown(id),
        // Finding it again tries again.
        () => { saving.current.delete(id); setWaiting(current => current.filter(entry => entry !== id)); },
      );
    });
  }, [uid, profile, waiting]);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  const find = (id: string) => setWaiting(current => (current.includes(id) ? current : [...current, id]));
  return { find, found: SECRETS.find(secret => secret.id === shown) };
};
