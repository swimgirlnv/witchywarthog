import {
  onSnapshot, type DocumentReference, type DocumentSnapshot, type Query, type QuerySnapshot,
} from 'firebase/firestore';
import { onWake } from './connection';

const FIRST_RETRY_MS = 2 * 1000;
const LONGEST_RETRY_MS = 30 * 1000;

// Firestore gives up on a listener for good after an error. This starts it again, so nobody has to refresh the page.
const keepListening = <Snapshot>(
  listen: (onNext: (snap: Snapshot) => void, onError: (error: Error) => void) => () => void,
  onNext: (snap: Snapshot) => void,
  onError?: (error: Error) => void,
): (() => void) => {
  let stopListening = () => {};
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryMs = FIRST_RETRY_MS;

  const start = () => {
    retryTimer = null;
    stopListening = listen(
      snap => {
        retryMs = FIRST_RETRY_MS;
        onNext(snap);
      },
      error => {
        retryTimer = setTimeout(start, retryMs);
        retryMs = Math.min(LONGEST_RETRY_MS, retryMs * 2);
        // Last, because it may stop this listener.
        onError?.(error);
      },
    );
  };

  start();
  const stopWaking = onWake(() => {
    if (retryTimer === null) return;
    clearTimeout(retryTimer);
    start();
  });

  return () => {
    stopWaking();
    if (retryTimer !== null) clearTimeout(retryTimer);
    retryTimer = null;
    stopListening();
  };
};

export const listenToDoc = (
  ref: DocumentReference, onNext: (snap: DocumentSnapshot) => void, onError?: (error: Error) => void,
) => keepListening<DocumentSnapshot>((next, fail) => onSnapshot(ref, next, fail), onNext, onError);

export const listenToQuery = (
  ref: Query, onNext: (snap: QuerySnapshot) => void, onError?: (error: Error) => void,
) => keepListening<QuerySnapshot>((next, fail) => onSnapshot(ref, next, fail), onNext, onError);

// Says whether the live connection behind a document is up.
export const listenToConnection = (ref: DocumentReference, onConnection: (connected: boolean) => void) =>
  keepListening<DocumentSnapshot>(
    (next, fail) => onSnapshot(ref, { includeMetadataChanges: true }, next, fail),
    snap => onConnection(!snap.metadata.fromCache),
    () => onConnection(false),
  );
