import { useEffect, useMemo, useRef, useState } from 'react';
import { POTIONS } from '../../potions';
import { savePotion, subscribeToProfile } from '../../services/profiles';

const keyFor = (uid: string) => `witchyWarthog.potions.${uid}`;

const readLocal = (uid: string): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(uid)) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

// The potions this player has brewed. They are kept on the profile, and on this device until they are saved there.
export const useFoundPotions = (uid: string) => {
  const [saved, setSaved] = useState<string[] | null>(null);
  const [local, setLocal] = useState(() => readLocal(uid));
  const saving = useRef(new Set<string>());

  useEffect(() => subscribeToProfile(uid, profile => setSaved(profile ? profile.potions ?? [] : null), () => {}), [uid]);

  useEffect(() => {
    if (!saved) return;
    local.filter(id => !saved.includes(id) && !saving.current.has(id)).forEach(id => {
      saving.current.add(id);
      // One that couldn't be saved is tried again the next time the window opens.
      savePotion(uid, id).catch(() => {});
    });
  }, [uid, saved, local]);

  const found = useMemo(() => POTIONS.map(({ id }) => id).filter(id => local.includes(id) || saved?.includes(id)), [local, saved]);

  const find = (id: string) => {
    if (local.includes(id)) return;
    const next = [...local, id];
    setLocal(next);
    try {
      localStorage.setItem(keyFor(uid), JSON.stringify(next));
    } catch {
      // It is still saved on the profile.
    }
  };
  return { found, find };
};
