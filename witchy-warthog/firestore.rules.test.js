/* eslint-env node */
// Runs only against the Firestore emulator. Use: npm run test:rules
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where,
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

  it('lets a player create and edit only their own profile', async () => {
    await assertSucceeds(createProfile(as('ann'), 'ann'));
    await assertFails(createProfile(as('ann'), 'bob'));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { displayName: 'Ann the Bold' }));
    await assertFails(updateDoc(doc(as('bob'), 'players/ann'), { displayName: 'Pwned' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { displayName: 'x'.repeat(25) }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'players/ann'), { cardBack: 'moss', circle: 'gold' }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { cardBack: 'x'.repeat(41) }));
    await assertFails(updateDoc(doc(as('ann'), 'players/ann'), { circle: 7 }));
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
    await assertSucceeds(update('bob', 'PUB', { players: [player('ann')] }));
  });

  it('lets only the host change who can join, remove players and close the lobby', async () => {
    await seed('games_test/OLD', room('OLD', undefined, [player('ann'), player('bob')]));
    await assertSucceeds(update('ann', 'OLD', { visibility: 'public' }));
    await assertSucceeds(update('ann', 'OLD', { players: [player('ann')] }));
    await assertFails(deleteDoc(doc(as('bob'), 'games_test/OLD')));
    await assertSucceeds(deleteDoc(doc(as('ann'), 'games_test/OLD')));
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
