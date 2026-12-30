/* eslint-env node */
// Runs only against the Firestore emulator. Use: npm run test:rules
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where,
  writeBatch,
} from 'firebase/firestore';

const CODES = { ann: 'ANNCODE2', bob: 'BOBCODE2', cat: 'CATCODE2' };
const profile = (uid, extra = {}) => ({
  displayName: uid, avatar: 'cat', title: '', bio: '', favoriteKingdom: null,
  friendCode: CODES[uid], createdAt: 1, updatedAt: 1, ...extra,
});
const mode = (played, wins = 0) => ({ played, wins, bestScore: 0, totalScore: 0 });
const statsDoc = (online, solo, lastGameId) => ({ stats: { online, solo }, lastGameId, updatedAt: 1 });
const onlineGame = { mode: 'online', roomCollection: 'games_test', roomCode: 'ROOM01' };

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('firestore rules for profiles', () => {
  let env;
  const as = uid => env.authenticatedContext(uid).firestore();

  const createProfile = (db, uid, extra) => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'friendCodes', CODES[uid]), { uid });
    batch.set(doc(db, 'players', uid), profile(uid, extra));
    return batch.commit();
  };
  const record = (uid, gameId, game, stats) => {
    const db = as(uid);
    const batch = writeBatch(db);
    batch.set(doc(db, 'players', uid, 'games', gameId), game);
    batch.set(doc(db, 'playerStats', uid), stats);
    return batch.commit();
  };
  const seedRoom = (gameState, uids = ['ann', 'bob']) => env.withSecurityRulesDisabled(context =>
    setDoc(doc(context.firestore(), 'games_test/ROOM01'), {
      code: 'ROOM01', hostUid: uids[0], status: 'playing', players: uids.map(uid => ({ uid })), gameState,
    }));

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-warthog-rules', firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    });
  });
  beforeEach(() => env.clearFirestore());
  afterAll(() => env?.cleanup());

  it('lets friends watch a started game, and nobody else', async () => {
    await seedRoom({ gameEnded: false, currentPlayerIndex: 0, players: [{ id: 'ann' }, { id: 'bob' }] });
    const befriend = (a, b, status) => env.withSecurityRulesDisabled(context =>
      setDoc(doc(context.firestore(), `friendships/${a}_${b}`), { members: [a, b], requestedBy: a, status, createdAt: 1 }));
    const room = uid => doc(as(uid), 'games_test/ROOM01');
    const watcher = (uid, by = uid) => doc(as(by), `games_test/ROOM01/watchers/${uid}`);
    const watching = (extra = {}) => ({ friendId: 'bob', name: 'Cat', seenAt: serverTimestamp(), ...extra });
    const message = uid => ({ uid, text: 'Hi', createdAt: serverTimestamp() });
    const chat = uid => collection(as(uid), 'games_test/ROOM01/messages');

    await assertFails(setDoc(watcher('cat'), watching()));
    await befriend('bob', 'cat', 'pending');
    await assertFails(setDoc(watcher('cat'), watching()));
    await befriend('bob', 'cat', 'accepted');
    await assertFails(getDoc(room('cat')));
    await assertFails(setDoc(doc(chat('cat'), 'm0'), message('cat')));
    await assertFails(setDoc(watcher('cat', 'dan'), watching()));
    await assertFails(setDoc(watcher('cat'), watching({ friendId: 'ann' })));
    await assertFails(setDoc(watcher('cat'), watching({ name: 'x'.repeat(25) })));
    await assertFails(setDoc(watcher('cat'), watching({ seenAt: Timestamp.fromMillis(5) })));
    await assertFails(setDoc(watcher('ann'), watching()));
    await assertSucceeds(setDoc(watcher('cat'), watching()));

    await assertSucceeds(getDoc(room('cat')));
    await assertSucceeds(getDocs(chat('cat')));
    await assertSucceeds(setDoc(doc(chat('cat'), 'm1'), message('cat')));
    await assertFails(setDoc(doc(chat('cat'), 'm2'), message('ann')));
    await assertSucceeds(getDoc(doc(as('cat'), 'games_test/ROOM01/glances/ann')));
    await assertFails(setDoc(doc(as('cat'), 'games_test/ROOM01/glances/cat'), { turn: '1', action: '', cardId: '' }));
    await assertFails(setDoc(doc(as('cat'), 'games_test/ROOM01/presence/cat'), { seenAt: serverTimestamp() }));
    await assertFails(updateDoc(room('cat'), { 'gameState.gameEnded': true }));
    await assertFails(updateDoc(room('cat'), { proposal: { kind: 'end', by: 'cat', agreed: ['cat'], at: serverTimestamp() } }));
    // Everyone in the game, and everyone watching it, sees who is watching.
    await assertSucceeds(getDocs(collection(as('ann'), 'games_test/ROOM01/watchers')));
    await assertSucceeds(getDocs(collection(as('cat'), 'games_test/ROOM01/watchers')));
    await assertFails(getDocs(collection(as('dan'), 'games_test/ROOM01/watchers')));
    await assertFails(getDoc(room('dan')));
    await assertSucceeds(setDoc(watcher('cat'), watching({ left: true })));

    await env.withSecurityRulesDisabled(context => deleteDoc(doc(context.firestore(), 'friendships/bob_cat')));
    await assertFails(getDoc(room('cat')));
    await assertFails(setDoc(doc(chat('cat'), 'm3'), message('cat')));
  });

  it('lets a player show a solo game to friends, and a daily challenge only to those who finished it', async () => {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      for (const friend of ['bob', 'cat']) {
        await setDoc(doc(db, `friendships/ann_${friend}`), { members: ['ann', friend], requestedBy: 'ann', status: 'accepted', createdAt: 1 });
      }
      await setDoc(doc(db, 'dailyScores/2026-12-30/players/bob'), { startedAt: 1, finishedAt: 2, score: 9, rank: 1 });
      await setDoc(doc(db, 'dailyScores/2026-12-30/players/cat'), { startedAt: 1 });
    });
    const room = (code, extra = {}) => ({
      code, hostUid: 'ann', status: 'solo', createdAt: 1, updatedAt: 1, players: [{ uid: 'ann' }], gameState: null, ...extra,
    });
    const at = (uid, code) => doc(as(uid), `games_test/${code}`);
    const watch = (uid, code) => setDoc(doc(as(uid), `games_test/${code}/watchers/${uid}`), { friendId: 'ann', name: uid, seenAt: serverTimestamp() });
    const solo = 'solo-ann-5';
    const daily = 'daily-2026-12-30-ann-5';

    await assertFails(setDoc(at('bob', solo), room(solo)));
    await assertFails(setDoc(at('bob', solo), room(solo, { hostUid: 'bob', players: [{ uid: 'bob' }] })));
    await assertFails(setDoc(at('ann', 'ROOM01'), room('ROOM01')));
    await assertFails(setDoc(at('ann', solo), room(solo, { status: 'playing' })));
    await assertFails(setDoc(at('ann', solo), room(solo, { players: [{ uid: 'ann' }, { uid: 'bob' }] })));
    for (const code of [solo, daily]) {
      await assertSucceeds(setDoc(at('ann', code), room(code)));
      await assertSucceeds(updateDoc(at('ann', code), { gameState: { turnNumber: 1 }, moveNumber: 2, updatedAt: 2 }));
      await assertSucceeds(setDoc(doc(as('ann'), 'playerStatuses/ann'), { status: 'game', seenAt: serverTimestamp(), gameCode: code, gameCollection: 'games_test' }));
      await assertFails(getDoc(at('bob', code)));
      await assertSucceeds(watch('bob', code));
      await assertSucceeds(getDoc(at('bob', code)));
      await assertFails(updateDoc(at('bob', code), { gameState: null }));
      await assertFails(watch('dan', code));
    }
    await assertSucceeds(watch('cat', solo));
    await assertFails(watch('cat', daily));
    await assertFails(getDoc(at('cat', daily)));
  });

  it('lets anyone in a team game move for the Queen, and nobody else', async () => {
    const players = [{ id: 'ann' }, { id: 'bob' }, { id: 'queen-glitterhoof' }];
    const state = { queen: 'grumpy', gameEnded: false, currentPlayerIndex: 2, players };
    const room = uid => doc(as(uid), 'games_test/ROOM01');
    const move = (changes = {}) => ({ 'gameState.currentPlayerIndex': 0, moveNumber: 1, lastMoveId: 'm', updatedAt: 2, movedAt: serverTimestamp(), ...changes });
    await seedRoom(state);
    await assertFails(updateDoc(room('cat'), move()));
    await assertSucceeds(updateDoc(room('bob'), move()));
    // Now it is Ann's turn.
    await assertFails(updateDoc(room('bob'), move({ 'gameState.currentPlayerIndex': 1 })));
    // She can also be the one to bid.
    await seedRoom({ ...state, currentPlayerIndex: 0, duel: { bidderId: 'queen-glitterhoof', highestBid: 1, passedIds: [] } });
    await assertSucceeds(updateDoc(room('bob'), move({ 'gameState.duel': null })));
    await seedRoom({ ...state, endedEarly: true });
    await assertFails(updateDoc(room('ann'), move()));
  });

  it('lets only the host choose the Queen', async () => {
    await env.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), 'games_test/ROOM01'), {
      code: 'ROOM01', hostUid: 'ann', status: 'lobby', players: [{ uid: 'ann' }, { uid: 'bob' }], gameState: null,
    }));
    const room = uid => doc(as(uid), 'games_test/ROOM01');
    await assertFails(updateDoc(room('bob'), { queen: 'sleepy' }));
    await assertFails(updateDoc(room('ann'), { queen: 'hungry' }));
    await assertSucceeds(updateDoc(room('ann'), { queen: 'furious' }));
    await assertFails(updateDoc(room('bob'), { queen: null }));
    await assertSucceeds(updateDoc(room('bob'), { players: [{ uid: 'ann' }, { uid: 'bob', kingdomId: 'x' }] }));
    await assertSucceeds(updateDoc(room('ann'), { queen: null }));
  });

  it('lets nobody watch a game that has not started', async () => {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await setDoc(doc(db, 'games_test/ROOM01'), { code: 'ROOM01', hostUid: 'ann', status: 'lobby', players: [{ uid: 'ann' }], gameState: null });
      await setDoc(doc(db, 'friendships/ann_cat'), { members: ['ann', 'cat'], requestedBy: 'ann', status: 'accepted', createdAt: 1 });
    });
    await assertFails(setDoc(doc(as('cat'), 'games_test/ROOM01/watchers/cat'), { friendId: 'ann', name: 'Cat', seenAt: serverTimestamp() }));
  });

  it('takes one daily challenge result a day from each player', async () => {
    const at = (uid, day, by = uid) => doc(as(by), `dailyScores/${day}/players/${uid}`);
    const day = offset => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
    const today = day(0);
    const start = { startedAt: serverTimestamp() };
    const result = { score: 48, rank: 1, finishedAt: serverTimestamp() };
    await assertFails(setDoc(at('ann', today, 'bob'), start));
    await assertFails(setDoc(at('ann', today), { ...start, ...result }));
    await assertFails(setDoc(at('ann', day(-3)), start));
    await assertFails(setDoc(at('ann', day(3)), start));
    await assertFails(setDoc(at('ann', 'someday'), start));
    await assertSucceeds(setDoc(at('ann', today), start));
    await assertFails(updateDoc(at('ann', today, 'bob'), result));
    await assertFails(updateDoc(at('ann', today), { ...result, score: 5000 }));
    await assertFails(updateDoc(at('ann', today), { ...result, startedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(at('ann', today), result));
    await assertFails(updateDoc(at('ann', today), { ...result, score: 60 }));
    await assertFails(deleteDoc(at('ann', today)));
    await assertSucceeds(getDoc(at('ann', today, 'bob')));
    await assertFails(getDocs(collection(as('bob'), `dailyScores/${today}/players`)));
    await assertSucceeds(setDoc(at('bob', today), start));
    await assertSucceeds(updateDoc(at('bob', today), { ...result, score: null, rank: 0 }));
  });

  it('shows a status to friends only', async () => {
    const at = (uid, by = uid) => doc(as(by), `playerStatuses/${uid}`);
    const befriend = status => env.withSecurityRulesDisabled(context =>
      setDoc(doc(context.firestore(), 'friendships/ann_bob'), { members: ['ann', 'bob'], requestedBy: 'bob', status, createdAt: 1 }));
    const online = { status: 'online', seenAt: serverTimestamp() };
    await assertSucceeds(setDoc(at('ann'), online));
    await assertSucceeds(setDoc(at('bob'), { ...online, status: 'lobby' }));
    await assertFails(setDoc(at('ann', 'bob'), online));
    await assertFails(setDoc(at('ann'), { ...online, status: 'dancing' }));
    await assertFails(setDoc(at('ann'), { ...online, seenAt: Timestamp.fromMillis(Date.now() + 1e6) }));
    await assertFails(setDoc(at('ann'), { ...online, extra: 1 }));
    await assertFails(getDoc(at('ann', 'bob')));
    await befriend('pending');
    await assertFails(getDoc(at('ann', 'bob')));
    await befriend('accepted');
    await assertSucceeds(getDoc(at('ann', 'bob')));
    await assertSucceeds(getDoc(at('bob', 'ann')));
    await assertFails(getDoc(at('ann', 'cat')));
    await assertFails(getDocs(collection(as('bob'), 'playerStatuses')));
  });

  it('names an online game only to a player who is in it', async () => {
    const say = (uid, extra) => setDoc(doc(as(uid), `playerStatuses/${uid}`), {
      status: 'game', gameCode: 'ROOM01', gameCollection: 'games_test', seenAt: serverTimestamp(), ...extra,
    });
    await seedRoom({ gameEnded: false });
    await assertSucceeds(say('ann'));
    await assertFails(say('cat'));
    await assertFails(say('ann', { status: 'online' }));
    await assertFails(say('ann', { gameCode: 'ROOM02' }));
    await assertFails(say('ann', { gameCollection: 'friendships' }));
  });

  it('lets a player create and edit only their own profile', async () => {
    await assertSucceeds(createProfile(as('ann'), 'ann'));
    await assertFails(createProfile(as('ann'), 'bob'));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { displayName: 'Ann the Bold' }));
    await assertFails(updateDoc(doc(as('bob'), 'players/ann'), { displayName: 'Pwned' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { displayName: 'x'.repeat(25) }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { cardBack: 'moss', circle: 'gold' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { cardBack: 'x'.repeat(41) }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { familiar: 'owl' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { familiar: 'x'.repeat(41) }));
    await assertFails(updateDoc(doc(as('bob'), 'players/ann'), { familiar: 'cat' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { circle: 7 }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { 'outfit.hat': 'pointy' }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { 'outfit.neck': 'scarf', 'outfit.hat': '' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { 'outfit.hat': 'x'.repeat(41) }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { 'outfit.coat': 'plain' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { 'outfit.coat': 7 }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { 'outfit.shoes': 'boots' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { outfit: 'pointy' }));
    await assertFails(updateDoc(doc(as('bob'), 'players/ann'), { 'outfit.hat': 'pointy' }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { secrets: arrayUnion('secret-cat') }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { secrets: arrayUnion('secret-snow') }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { secrets: arrayUnion('secret-gold') }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { secrets: 'secret-cat' }));
    await assertFails(updateDoc(doc(as('bob'), 'players/ann'), { secrets: arrayUnion('secret-firefly') }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { potions: arrayUnion('frog') }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { potions: arrayUnion('vintage') }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { potions: arrayUnion('love') }));
    await assertFails(updateDoc(doc(as('bob'), 'players/ann'), { potions: arrayUnion('ghost') }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { hex: { id: 'ghost', at: 1798600000000 } }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { hex: { id: '', at: 1798600000001 } }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { hex: { id: 'love', at: 1798600000002 } }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { hex: { id: 'frog', at: 'now' } }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { hex: { id: 'frog', at: 1, note: 'hi' } }));
    await assertFails(updateDoc(doc(as('bob'), 'players/ann'), { hex: { id: 'frog', at: 1798600000003 } }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { 'curios.teapot': '2026-12-30' }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { 'curios.fez': '2027-01-02' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { 'curios.crown': '2027-01-02' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { 'curios.egg': 'yesterday' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { 'curios.egg': '2027-01-05', 'curios.key': '2027-01-05' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { curios: {} }));
    await assertFails(updateDoc(doc(as('bob'), 'players/ann'), { 'curios.egg': '2027-01-05' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { friendCode: 'NEWCODE2' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { email: 'ann@example.com' }));
  });

  it('shows profiles to signed-in players one at a time', async () => {
    await createProfile(as('ann'), 'ann');
    await assertSucceeds(getDoc(doc(as('bob'), 'players/ann')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'players/ann')));
    await assertFails(getDocs(collection(as('bob'), 'players')));
    await assertFails(getDocs(collection(as('bob'), 'friendCodes')));
  });

  it('counts a finished online game once', async () => {
    await seedRoom({ gameEnded: true, startedAt: 5 });
    const first = statsDoc(mode(1, 1), mode(0), 'ROOM01-5');
    await assertSucceeds(record('ann', 'ROOM01-5', onlineGame, first));
    await assertFails(record('ann', 'ROOM01-5', onlineGame, statsDoc(mode(2, 2), mode(0), 'ROOM01-5')));
    await assertFails(setDoc(doc(as('ann'), 'playerStats/ann'), statsDoc(mode(9), mode(0), 'ROOM01-5')));
    await assertFails(record('cat', 'ROOM01-5', onlineGame, first));
  });

  it('counts a room that started before start times existed', async () => {
    await seedRoom({ gameEnded: true });
    await assertSucceeds(record('ann', 'ROOM01-0', onlineGame, statsDoc(mode(1), mode(0), 'ROOM01-0')));
  });

  it('refuses unfinished, one-player and made-up games', async () => {
    const stats = statsDoc(mode(1), mode(0), 'ROOM01-5');
    await assertFails(record('ann', 'ROOM01-5', onlineGame, stats));
    await seedRoom({ gameEnded: false, startedAt: 5 });
    await assertFails(record('ann', 'ROOM01-5', onlineGame, stats));
    await seedRoom({ gameEnded: true, startedAt: 5 }, ['ann']);
    await assertFails(record('ann', 'ROOM01-5', onlineGame, stats));
    await seedRoom({ gameEnded: true, startedAt: 5 });
    await assertFails(record('ann', 'ROOM01-6', onlineGame, statsDoc(mode(1), mode(0), 'ROOM01-6')));
  });

  it('keeps solo games out of the online record', async () => {
    await assertSucceeds(record('ann', 'solo-1', { mode: 'solo' }, statsDoc(mode(0), mode(1), 'solo-1')));
    await assertFails(record('ann', 'solo-2', { mode: 'solo' }, statsDoc(mode(1), mode(1), 'solo-2')));
    await assertSucceeds(record('ann', 'solo-2', { mode: 'solo' }, statsDoc(mode(0), mode(2, 1), 'solo-2')));
  });

  it('only ever adds cards to a spellbook, and only for its owner', async () => {
    const book = uid => doc(as(uid), 'spellbooks/ann');
    await assertFails(setDoc(book('bob'), { cards: {} }));
    await assertFails(setDoc(book('ann'), { cards: {}, note: 'x' }));
    await assertFails(setDoc(book('ann'), { cards: 'all' }));
    await assertSucceeds(setDoc(book('ann'), { cards: { 'tower-azure-keep': 1 } }));
    await assertSucceeds(setDoc(book('ann'), { cards: { 'spell-sorcery-flame-bolt': 2, 'wizard-owl-oracle': 2 } }, { merge: true }));
    await assertFails(setDoc(book('ann'), { cards: { 'tower-azure-keep': 3 } }, { merge: true }));
    await assertFails(setDoc(book('ann'), { cards: { 'tower-azure-keep': 1 } }));
    await assertFails(setDoc(book('bob'), { cards: { 'tower-iron-spire': 1 } }, { merge: true }));
    const many = Object.fromEntries(Array.from({ length: 201 }, (_, index) => [`card-${index}`, 1]));
    await assertFails(setDoc(book('ann'), { cards: many }, { merge: true }));
    await assertFails(deleteDoc(book('ann')));
    await assertSucceeds(getDoc(book('bob')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'spellbooks/ann')));
    await assertFails(getDocs(collection(as('bob'), 'spellbooks')));
  });

  it('lets only the player who was asked accept a friend request', async () => {
    await createProfile(as('ann'), 'ann');
    await createProfile(as('bob'), 'bob');
    const request = { members: ['ann', 'bob'], requestedBy: 'ann', status: 'pending', createdAt: 1 };
    const path = 'friendships/ann_bob';
    await assertFails(setDoc(doc(as('ann'), path), { ...request, status: 'accepted' }));
    await assertFails(setDoc(doc(as('ann'), path), { ...request, requestedBy: 'bob' }));
    await assertFails(setDoc(doc(as('ann'), 'friendships/ann_cat'), { ...request, members: ['ann', 'cat'] }));
    await assertSucceeds(setDoc(doc(as('ann'), path), request));
    await assertFails(updateDoc(doc(as('ann'), path), { status: 'accepted' }));
    await assertFails(updateDoc(doc(as('cat'), path), { status: 'accepted' }));
    await assertSucceeds(updateDoc(doc(as('bob'), path), { status: 'accepted' }));
    await assertFails(getDoc(doc(as('cat'), path)));
    const mine = db => query(collection(db, 'friendships'), where('members', 'array-contains', 'ann'));
    await assertSucceeds(getDocs(mine(as('ann'))));
    await assertFails(getDocs(mine(as('cat'))));
    await assertFails(deleteDoc(doc(as('cat'), path)));
    await assertSucceeds(deleteDoc(doc(as('ann'), path)));
  });
});

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('firestore rules for public and private games', () => {
  let env;
  const as = uid => env.authenticatedContext(uid).firestore();
  const player = (uid, kingdomId = null) => ({ uid, displayName: uid, kingdomId, kingdomName: kingdomId });
  const room = (code, visibility, players = [player('ann')]) => ({
    code, hostUid: 'ann', status: 'lobby', ...(visibility ? { visibility } : {}),
    createdAt: 1, updatedAt: 1, players, gameState: null,
  });
  const gameState = { players: [{ id: 'ann' }], currentPlayerIndex: 0 };
  const seed = (path, data) => env.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), path), data));
  const update = (uid, code, data) => updateDoc(doc(as(uid), 'games_test', code), data);
  const list = (db, ...filters) => getDocs(query(collection(db, 'games_test'), ...filters));
  const isPublic = where('visibility', '==', 'public');
  const isLobby = where('status', '==', 'lobby');

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-warthog-room-rules', firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    });
  });
  beforeEach(() => env.clearFirestore());
  afterAll(() => env?.cleanup());

  it('accepts public, private and older rooms, and nothing else', async () => {
    await assertSucceeds(setDoc(doc(as('ann'), 'games_test/PUB'), room('PUB', 'public')));
    await assertSucceeds(setDoc(doc(as('ann'), 'games_test/PRV'), room('PRV', 'private')));
    await assertSucceeds(setDoc(doc(as('ann'), 'games_test/OLD'), room('OLD')));
    await assertFails(setDoc(doc(as('ann'), 'games_test/BAD'), room('BAD', 'secret')));
  });

  it('lists only public lobbies, but opens a private one by its code', async () => {
    await seed('games_test/PRV', room('PRV', 'private'));
    await assertSucceeds(list(as('bob'), isPublic, isLobby));
    await assertFails(list(as('bob'), isLobby));
    await assertFails(list(as('bob'), where('visibility', '==', 'private'), isLobby));
    await assertFails(list(env.unauthenticatedContext().firestore(), isPublic, isLobby));
    await assertSucceeds(getDoc(doc(as('bob'), 'games_test/PRV')));
  });

  it('lets guests change only their own place in the lobby', async () => {
    await seed('games_test/PUB', room('PUB', 'public'));
    await assertSucceeds(update('bob', 'PUB', { players: [player('ann'), player('bob')] }));
    await assertSucceeds(update('bob', 'PUB', { players: [player('ann'), player('bob', 'k')] }));
    await assertFails(update('bob', 'PUB', { players: [player('ann', 'z'), player('bob', 'k')] }));
    await assertFails(update('cat', 'PUB', { players: [player('ann'), player('cat')] }));
    await assertFails(update('cat', 'PUB', { players: [player('ann'), player('bob', 'k'), player('dee')] }));
    await assertFails(update('bob', 'PUB', { visibility: 'private' }));
    await assertFails(update('bob', 'PUB', { friendly: true }));
    await assertSucceeds(update('bob', 'PUB', { players: [player('ann')] }));
  });

  it('lets only the host change who can join, remove players and close the lobby', async () => {
    await seed('games_test/OLD', room('OLD', undefined, [player('ann'), player('bob')]));
    await assertSucceeds(update('ann', 'OLD', { visibility: 'public' }));
    await assertFails(update('ann', 'OLD', { friendly: 'yes' }));
    await assertSucceeds(update('ann', 'OLD', { friendly: true }));
    // Guests can still come and go once it is set.
    await assertSucceeds(update('bob', 'OLD', { players: [player('ann'), player('bob', 'k')] }));
    await assertSucceeds(update('ann', 'OLD', { players: [player('ann')] }));
    await assertFails(deleteDoc(doc(as('bob'), 'games_test/OLD')));
    await assertSucceeds(deleteDoc(doc(as('ann'), 'games_test/OLD')));
  });

  it('lets only the host choose the house rules', async () => {
    await seed('games_test/PUB', room('PUB', 'public', [player('ann'), player('bob')]));
    await assertFails(update('bob', 'PUB', { houseRules: ['wildNights'] }));
    await assertFails(update('ann', 'PUB', { houseRules: 'wildNights' }));
    await assertSucceeds(update('ann', 'PUB', { houseRules: ['wildNights'] }));
    await assertFails(update('bob', 'PUB', { houseRules: [] }));
    await assertSucceeds(update('bob', 'PUB', { players: [player('ann'), player('bob', 'k')] }));
  });

  it('keeps started games playable and undeletable', async () => {
    await seed('games_test/PRV', room('PRV', 'private'));
    await assertSucceeds(update('ann', 'PRV', { status: 'playing', gameState }));
    await assertSucceeds(update('ann', 'PRV', { updatedAt: 2 }));
    await assertFails(deleteDoc(doc(as('ann'), 'games_test/PRV')));
  });

  it('delivers invites only between friends, from someone in the lobby', async () => {
    await seed('games_test/PRV', room('PRV', 'private'));
    await seed('friendships/ann_bob', { members: ['ann', 'bob'], status: 'accepted' });
    await seed('friendships/ann_cat', { members: ['ann', 'cat'], status: 'pending' });
    await seed('friendships/bob_dee', { members: ['bob', 'dee'], status: 'accepted' });
    const send = (sender, from, to, friendshipId) => setDoc(doc(as(sender), 'gameInvites', `PRV_${to}`), {
      collection: 'games_test', code: 'PRV', from, to, friendshipId, createdAt: 1,
    });
    await assertSucceeds(send('ann', 'ann', 'bob', 'ann_bob'));
    await assertSucceeds(send('ann', 'ann', 'bob', 'ann_bob'));
    await assertFails(send('ann', 'ann', 'cat', 'ann_cat'));
    await assertFails(send('ann', 'ann', 'dee', 'ann_bob'));
    await assertFails(send('dee', 'ann', 'bob', 'ann_bob'));
    await assertFails(send('dee', 'dee', 'bob', 'bob_dee'));

    const invitesFor = (reader, to) => getDocs(query(
      collection(as(reader), 'gameInvites'), where('to', '==', to), where('collection', '==', 'games_test')));
    await assertSucceeds(invitesFor('bob', 'bob'));
    await assertFails(invitesFor('cat', 'bob'));
    await assertSucceeds(deleteDoc(doc(as('bob'), 'gameInvites/PRV_bob')));

    await update('ann', 'PRV', { status: 'playing', gameState });
    await assertFails(send('ann', 'ann', 'bob', 'ann_bob'));
  });

  it('opens the chat only to players in the room', async () => {
    await seed('games_test/PRV', { ...room('PRV', 'private', [player('ann'), player('bob')]), status: 'playing', gameState });
    const send = (uid, id, extra = {}) => setDoc(doc(as(uid), 'games_test/PRV/messages', id), {
      uid, text: 'Hello', createdAt: serverTimestamp(), ...extra,
    });
    await assertSucceeds(send('ann', 'm1'));
    await assertSucceeds(send('bob', 'm2'));
    await assertFails(send('cat', 'm3'));
    await assertFails(send('bob', 'm3', { uid: 'ann' }));
    await assertFails(send('bob', 'm3', { text: ' ' }));
    await assertFails(send('bob', 'm3', { text: 'x'.repeat(301) }));
    await assertFails(send('bob', 'm3', { createdAt: 1 }));
    await assertFails(updateDoc(doc(as('ann'), 'games_test/PRV/messages/m1'), { text: 'Changed' }));
    await assertFails(deleteDoc(doc(as('ann'), 'games_test/PRV/messages/m1')));
    await assertSucceeds(getDocs(collection(as('bob'), 'games_test/PRV/messages')));
    await assertFails(getDocs(collection(as('cat'), 'games_test/PRV/messages')));
  });

  it('opens the chat in the lobby, and lets only the host clear it', async () => {
    await seed('games_test/PRV', room('PRV', 'private', [player('ann'), player('bob')]));
    const message = (uid, id) => doc(as(uid), 'games_test/PRV/messages', id);
    const send = (uid, id) => setDoc(message(uid, id), { uid, text: 'Hello', createdAt: serverTimestamp() });
    await assertSucceeds(send('ann', 'm1'));
    await assertSucceeds(send('bob', 'm2'));
    await assertFails(send('cat', 'm3'));
    await assertSucceeds(getDocs(collection(as('bob'), 'games_test/PRV/messages')));
    await assertFails(getDocs(collection(as('cat'), 'games_test/PRV/messages')));
    await assertFails(deleteDoc(message('bob', 'm2')));
    await assertFails(deleteDoc(message('cat', 'm2')));
    await assertSucceeds(deleteDoc(message('ann', 'm2')));
  });
});

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)("firestore rules for wizard's duels", () => {
  let env;
  const players = ['ann', 'bob', 'cat'].map(uid => ({ uid }));
  const duel = {
    wizardId: 'wizard1', starterId: 'ann', bidderId: 'bob', leaderId: 'ann', highestBid: 2, bids: { ann: 2 }, passedIds: [],
  };
  const bobPassed = { ...duel, bidderId: 'cat', passedIds: ['bob'] };
  const game = (extra = {}) => ({
    currentPlayerIndex: 0, players: players.map(({ uid }) => ({ id: uid })), resources: { mandrake: 1 }, ...extra,
  });
  const seed = (gameState, secondsSinceMove) => env.withSecurityRulesDisabled(context =>
    setDoc(doc(context.firestore(), 'games_test/ROOM01'), {
      code: 'ROOM01', hostUid: 'ann', status: 'playing', players, gameState,
      ...(secondsSinceMove === undefined ? {} : { movedAt: Timestamp.fromMillis(Date.now() - secondsSinceMove * 1000) }),
    }));
  const move = (uid, gameState) => updateDoc(doc(env.authenticatedContext(uid).firestore(), 'games_test/ROOM01'), {
    gameState, movedAt: serverTimestamp(),
  });

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-warthog-duel-rules', firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    });
  });
  beforeEach(() => env.clearFirestore());
  afterAll(() => env?.cleanup());

  it('lets only the player whose turn it is move outside a duel', async () => {
    await seed(game());
    await assertFails(move('bob', game({ duel: null })));
    await assertSucceeds(move('ann', game({ duel: null })));
    await assertFails(move('bob', game({ duel: null })));
  });

  it('lets only the next bidder move during a duel', async () => {
    await seed(game({ duel }), 1);
    await assertFails(move('ann', game({ duel: bobPassed })));
    await assertFails(move('cat', game({ duel: bobPassed })));
    await assertSucceeds(move('bob', game({ duel: { ...duel, bidderId: 'cat', leaderId: 'bob', highestBid: 3 } })));
  });

  it('lets other players pass for a bidder who ran out of time, and do nothing else', async () => {
    await seed(game({ duel }), 40);
    await assertFails(move('cat', game({ duel: bobPassed })));
    await seed(game({ duel }), 46);
    await assertFails(move('zed', game({ duel: bobPassed })));
    await assertFails(move('cat', game({ duel: { ...bobPassed, highestBid: 9 } })));
    await assertFails(move('cat', game({ duel: bobPassed, resources: { mandrake: 9 } })));
    await assertSucceeds(move('cat', game({ duel: bobPassed })));
    // The last pass ends the duel.
    await seed(game({ duel }), 46);
    await assertSucceeds(move('ann', game({ duel: null, lastDuel: { id: 'x' }, wizardDeck: [], wizardsOnOffer: [] })));
  });
});

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('firestore rules for players who are away', () => {
  let env;
  const players = ['ann', 'bob', 'cat'].map(uid => ({ uid }));
  const ago = seconds => Timestamp.fromMillis(Date.now() - seconds * 1000);
  const game = (extra = {}) => ({ currentPlayerIndex: 0, players: players.map(({ uid }) => ({ id: uid })), ...extra });
  // Seconds since the last move, and since ann and bob were last there. Without a number they never were.
  const seed = ({ gameState = game(), moved, ann, bob }) => env.withSecurityRulesDisabled(async context => {
    const room = doc(context.firestore(), 'games_test/ROOM01');
    await setDoc(room, {
      code: 'ROOM01', hostUid: 'ann', status: 'playing', players, gameState,
      ...(moved === undefined ? {} : { movedAt: ago(moved) }),
    });
    for (const [uid, seconds] of Object.entries({ ann, bob })) {
      if (seconds !== undefined) await setDoc(doc(room, 'presence', uid), { seenAt: ago(seconds) });
    }
  });
  const dbOf = uid => env.authenticatedContext(uid).firestore();
  const move = (uid, gameState = game({ currentPlayerIndex: 1 })) =>
    updateDoc(doc(dbOf(uid), 'games_test/ROOM01'), { gameState, movedAt: serverTimestamp() });
  const presence = (reader, uid) => doc(dbOf(reader), 'games_test/ROOM01/presence', uid);

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-warthog-away-rules', firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    });
  });
  beforeEach(() => env.clearFirestore());
  afterAll(() => env?.cleanup());

  it('lets only players in the room move for someone who is away', async () => {
    await seed({ moved: 300, ann: 80 });
    await assertFails(move('bob'));
    await seed({ moved: 1, ann: 95 });
    await assertFails(move('zed'));
    await assertSucceeds(move('bob'));
    // Now it is bob's turn, and bob has never been there. The last move was just now.
    await assertFails(move('cat'));
  });

  it('gives the seat back as soon as the player returns', async () => {
    await seed({ moved: 300, ann: 300 });
    await assertSucceeds(setDoc(presence('ann', 'ann'), { seenAt: serverTimestamp() }));
    await assertFails(move('bob'));
    await assertSucceeds(move('ann'));
  });

  it('goes by the last move for a player who never showed up', async () => {
    await seed({ moved: 80 });
    await assertFails(move('bob'));
    await seed({ moved: 95 });
    await assertSucceeds(move('bob'));
    await env.clearFirestore();
    await seed({});
    await assertFails(move('bob'));
  });

  it('looks at the bidder during a duel, not at the player whose turn it is', async () => {
    const duel = { bidderId: 'bob', highestBid: 1, passedIds: [] };
    const outbid = game({ duel: { bidderId: 'cat', highestBid: 2, passedIds: [] } });
    await seed({ gameState: game({ duel }), moved: 1, ann: 300, bob: 5 });
    await assertFails(move('cat', outbid));
    await seed({ gameState: game({ duel }), moved: 1, ann: 5, bob: 300 });
    await assertSucceeds(move('cat', outbid));
  });

  it('lets players say only that they are there themselves, right now', async () => {
    await seed({ moved: 1 });
    await assertSucceeds(setDoc(presence('ann', 'ann'), { seenAt: serverTimestamp() }));
    await assertFails(setDoc(presence('bob', 'ann'), { seenAt: serverTimestamp() }));
    await assertFails(setDoc(presence('zed', 'zed'), { seenAt: serverTimestamp() }));
    await assertFails(setDoc(presence('ann', 'ann'), { seenAt: ago(-3600) }));
    await assertFails(setDoc(presence('ann', 'ann'), { seenAt: serverTimestamp(), note: 'x' }));
    await assertSucceeds(getDoc(presence('bob', 'ann')));
    await assertFails(getDoc(presence('zed', 'ann')));
  });

  it('shows only the others in the room what a player is looking at', async () => {
    await seed({ moved: 1 });
    const glance = (reader, uid) => doc(dbOf(reader), 'games_test/ROOM01/glances', uid);
    const data = { turn: '5-1-0', action: 'researchSpell', cardId: 'spell7' };
    await assertSucceeds(setDoc(glance('ann', 'ann'), data));
    await assertSucceeds(setDoc(glance('ann', 'ann'), { ...data, action: '', cardId: '' }));
    await assertFails(setDoc(glance('bob', 'ann'), data));
    await assertFails(setDoc(glance('zed', 'zed'), data));
    await assertFails(setDoc(glance('ann', 'ann'), { ...data, bid: 12 }));
    await assertFails(setDoc(glance('ann', 'ann'), { ...data, cardId: 'x'.repeat(81) }));
    await assertSucceeds(getDoc(glance('bob', 'ann')));
    await assertFails(getDoc(glance('zed', 'ann')));
  });
});

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('firestore rules for pausing, leaving and ending', () => {
  let env;
  const players = ['ann', 'bob', 'cat'].map(uid => ({ uid }));
  const ago = seconds => Timestamp.fromMillis(Date.now() - seconds * 1000);
  const gameState = { currentPlayerIndex: 0, gameEnded: false, turnNumber: 3, players: players.map(({ uid }) => ({ id: uid })) };
  const proposal = (kind, agreed, seconds = 5) => ({ kind, by: 'ann', agreed, at: ago(seconds) });
  // Presence is the seconds since each player was last there, or 'left'. Everyone is there unless it says otherwise.
  const seed = ({ presence = {}, ...room } = {}) => env.withSecurityRulesDisabled(async context => {
    const ref = doc(context.firestore(), 'games_test/ROOM01');
    await setDoc(ref, { code: 'ROOM01', hostUid: 'ann', status: 'playing', players, gameState, movedAt: ago(5), ...room });
    for (const [uid, seen] of Object.entries({ ann: 5, bob: 5, cat: 5, ...presence })) {
      await setDoc(doc(ref, 'presence', uid), seen === 'left' ? { seenAt: ago(1), left: true } : { seenAt: ago(seen) });
    }
  });
  const change = (uid, changes) => updateDoc(doc(env.authenticatedContext(uid).firestore(), 'games_test/ROOM01'), changes);
  const ask = (uid, kind, extra = {}) => change(uid, { proposal: { kind, by: uid, agreed: [uid], at: serverTimestamp(), ...extra } });
  const pause = uid => change(uid, { proposal: null, paused: { by: 'ann', at: serverTimestamp() } });
  const end = (uid, extra = {}) => change(uid, {
    proposal: null, paused: null, 'gameState.gameEnded': true, 'gameState.endedEarly': true, lastMoveId: 'x', moveNumber: 9, updatedAt: 1, ...extra,
  });
  const move = uid => change(uid, { 'gameState.currentPlayerIndex': 1, movedAt: serverTimestamp() });
  const paused = { by: 'ann', at: ago(60) };

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-warthog-table-rules', firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    });
  });
  beforeEach(() => env.clearFirestore());
  afterAll(() => env?.cleanup());

  it('lets any player ask, but only in their own name and one question at a time', async () => {
    await seed();
    await assertFails(ask('zed', 'pause'));
    await assertFails(ask('bob', 'pause', { agreed: ['ann', 'bob', 'cat'] }));
    await assertFails(ask('bob', 'pause', { by: 'ann' }));
    await assertFails(ask('bob', 'win'));
    await assertSucceeds(ask('bob', 'pause'));
    await assertFails(ask('cat', 'end'));
  });

  it('lets players agree only for themselves, and anyone decline', async () => {
    await seed({ proposal: proposal('end', ['ann']) });
    await assertFails(change('bob', { 'proposal.agreed': ['ann', 'bob', 'cat'] }));
    await assertFails(change('bob', { 'proposal.agreed': ['ann', 'cat'] }));
    await assertFails(change('bob', { 'proposal.agreed': ['ann', 'bob'], 'proposal.kind': 'pause' }));
    await assertSucceeds(change('bob', { 'proposal.agreed': ['ann', 'bob'] }));
    await assertFails(change('zed', { proposal: null }));
    await assertSucceeds(change('cat', { proposal: null }));
  });

  it('pauses only once everyone who is there agrees', async () => {
    await seed({ proposal: proposal('pause', ['ann', 'bob']) });
    await assertFails(pause('ann'));
    await assertFails(end('ann'));
    await seed({ proposal: proposal('pause', ['ann', 'bob']), presence: { cat: 'left' } });
    await assertSucceeds(pause('bob'));
    await seed({ proposal: proposal('pause', ['ann', 'bob']), presence: { cat: 95 } });
    await assertSucceeds(pause('ann'));
    await seed({});
    await assertFails(pause('ann'));
  });

  it('works at a full table where the others are gone', async () => {
    const four = [...players, { uid: 'dan' }];
    const state = { ...gameState, players: four.map(({ uid }) => ({ id: uid })) };
    const presence = { bob: 'left', cat: 300, dan: 300 };
    await seed({ players: four, gameState: state, presence, proposal: proposal('pause', ['ann']) });
    await assertSucceeds(pause('ann'));
    await seed({ players: four, gameState: state, presence, proposal: proposal('end', ['ann']) });
    await assertSucceeds(end('ann'));
    await seed({ players: four, gameState: state, presence: { dan: 'left' }, proposal: proposal('end', ['ann']) });
    await assertFails(end('ann'));
    await seed({ players: four, gameState: { ...state, currentPlayerIndex: 3 }, presence });
    await assertSucceeds(change('cat', { 'gameState.currentPlayerIndex': 0, movedAt: serverTimestamp() }));
  });

  it('stops every move during a pause, until any player goes on', async () => {
    await seed({ paused, presence: { ann: 300 } });
    await assertFails(move('ann'));
    await assertFails(move('bob'));
    await assertFails(change('ann', { 'gameState.currentPlayerIndex': 1, paused: null, movedAt: serverTimestamp() }));
    await assertFails(change('cat', { paused: null }));
    await assertFails(change('zed', { paused: null, movedAt: serverTimestamp() }));
    await assertSucceeds(change('cat', { paused: null, movedAt: serverTimestamp() }));
    await assertSucceeds(move('bob'));
  });

  it('ends a game only together, without changing anything else', async () => {
    await seed({ proposal: proposal('end', ['ann', 'bob']) });
    await assertFails(end('ann'));
    await seed({ proposal: proposal('end', ['ann', 'bob', 'cat']), paused });
    await assertFails(end('ann', { 'gameState.turnNumber': 99 }));
    await assertFails(end('ann', { hostUid: 'bob' }));
    await assertSucceeds(end('ann'));
    await assertFails(move('ann'));
  });

  it('never lets a move end the game early, or turn a finished game into one that does not count', async () => {
    await seed({});
    await assertFails(change('ann', { 'gameState.endedEarly': true, 'gameState.gameEnded': true, movedAt: serverTimestamp() }));
    await seed({ gameState: { ...gameState, gameEnded: true }, proposal: proposal('end', ['ann', 'bob', 'cat']) });
    await assertFails(end('bob'));
  });

  it('lets others move right away for a player who left, until they are back', async () => {
    const presence = doc(env.authenticatedContext('ann').firestore(), 'games_test/ROOM01/presence/ann');
    await seed();
    await assertFails(move('bob'));
    await assertSucceeds(setDoc(presence, { seenAt: serverTimestamp(), left: true }));
    await assertSucceeds(move('bob'));
    await seed({ presence: { ann: 'left' } });
    await assertSucceeds(setDoc(presence, { seenAt: serverTimestamp() }));
    await assertFails(move('bob'));
  });

  it('does not count a game that was ended early', async () => {
    const record = async () => {
      const db = env.authenticatedContext('ann').firestore();
      const batch = writeBatch(db);
      batch.set(doc(db, 'players/ann/games/ROOM01-5'), onlineGame);
      batch.set(doc(db, 'playerStats/ann'), statsDoc(mode(1), mode(0), 'ROOM01-5'));
      return batch.commit();
    };
    await seed({ gameState: { ...gameState, gameEnded: true, endedEarly: true, startedAt: 5 } });
    await assertFails(record());
    await seed({ gameState: { ...gameState, gameEnded: true, startedAt: 5 } });
    await assertSucceeds(record());
  });
});
