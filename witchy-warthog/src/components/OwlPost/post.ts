import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useFriendships } from '../../profile/hooks';
import { deleteGameInvite, subscribeToGameInvites, type GameInvite } from '../../services/gameInvites';
import { gamesCollection } from '../../services/gameRooms';
import { isOpenInvite, lettersFor, type Letter } from './letters';

// What happened to the letters on this device: which were put aside for later and which one is open.

const STORAGE_KEY = 'witchyWarthog.lettersAside';
const MOST_KEPT = 60;

interface Post {
  aside: string[];
  // The key of the letter being read.
  open: string | null;
  // How many owls this player has sent off.
  sent: number;
}

const readAside = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

let post: Post = { aside: readAside(), open: null, sent: 0 };
const listeners = new Set<() => void>();
const change = (next: Partial<Post>) => {
  post = { ...post, ...next };
  listeners.forEach(listener => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const usePost = () => useSyncExternalStore(subscribe, () => post);

export const openLetter = (key: string) => change({ open: key });
export const closeLetter = () => change({ open: null });
export const putAside = (key: string) => {
  const aside = [...post.aside.filter(other => other !== key), key].slice(-MOST_KEPT);
  change({ aside, open: null });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(aside));
  } catch {
    // Storage can be blocked. The owl then comes again on the next visit.
  }
};

// Shows an owl leaving with this player's invite or friend request.
export const sendOwl = () => change({ sent: post.sent + 1 });

// Each invite is looked up once, however many places show it.
const checks = new Map<string, Promise<boolean>>();
const isStillOpen = ({ code, createdAt }: GameInvite, uid: string) => {
  const key = `${uid}:${code}:${createdAt}`;
  const check = checks.get(key) ?? import('../../services/liteDb')
    .then(({ fetchDoc }) => fetchDoc(`${gamesCollection}/${code}`))
    // Started games are closed to everyone who isn't in them. After any other failure the invite is shown.
    .then(room => isOpenInvite(room, uid), error => error?.code !== 'permission-denied');
  checks.set(key, check);
  return check;
};

const useInvites = (uid: string | null) => {
  const [invites, setInvites] = useState<GameInvite[]>([]);
  useEffect(() => {
    setInvites([]);
    if (!uid) return;
    let latest = 0;
    const stop = subscribeToGameInvites(uid, async received => {
      latest += 1;
      const mine = latest;
      const open = await Promise.all(received.map(invite => isStillOpen(invite, uid)));
      if (mine !== latest) return;
      received.filter((_, index) => !open[index]).forEach(({ code }) => { deleteGameInvite(code, uid).catch(() => {}); });
      setInvites(received.filter((_, index) => open[index]));
    }, () => setInvites([]));
    return () => {
      latest += 1;
      stop();
    };
  }, [uid]);
  return invites;
};

// Every letter that waits for an answer, oldest first.
export const useLetters = (uid: string | null): Letter[] => {
  const invites = useInvites(uid);
  const { friendships } = useFriendships(uid);
  return useMemo(() => (uid ? lettersFor(uid, invites, friendships ?? []) : []), [uid, invites, friendships]);
};
