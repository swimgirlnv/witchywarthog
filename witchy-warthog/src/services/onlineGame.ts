import type { GameState } from '../contexts/GameStateContext';
import { MoveRefused, onWake, roomVersion, saveMove, type GameRoom, type Move } from './gameRooms';

type Update<T> = (state: GameState) => { nextState: GameState; result: T };

interface Options {
  code: string;
  // Fills in what games saved by an older version lack.
  upgrade: (saved: GameState) => GameState;
  onState: (state: GameState) => void;
  // Whether some of this player's moves still have to reach the server.
  onUnsaved: (unsaved: boolean) => void;
  onRefused: () => void;
}

const RETRY_MS = 3 * 1000;
// A request sent over a dead connection may never answer.
const SAVE_TIMEOUT_MS = 10 * 1000;
// The server answered no, so sending the same move again would not help.
const FINAL_ERRORS = ['permission-denied', 'not-found', 'invalid-argument', 'unauthenticated', 'failed-precondition'];

// One player's view of an online game. Their own moves show right away and are saved in the background, in order.
export class OnlineGame {
  private server: GameRoom | null = null;
  private shown: GameState | null = null;
  private shownVersion = '';
  private queue: Move[] = [];
  private stopped = false;
  private skipWait = () => {};
  private readonly stopWaking: () => void;

  constructor(private readonly options: Options) {
    this.stopWaking = onWake(() => this.skipWait());
  }

  stop() {
    this.stopped = true;
    this.stopWaking();
    this.skipWait();
  }

  // Takes in the room as the server has it.
  receive(room: GameRoom) {
    if (this.stopped || !room.gameState) return;
    // The live listener and a save can answer in either order, so never go back to an older move.
    if (this.server && (room.moveNumber ?? 0) < (this.server.moveNumber ?? 0)) return;
    this.server = room;
    // While a move is being saved, what is shown is ahead of the server.
    if (this.queue.length === 0) this.showServer();
  }

  act<T>(update: Update<T>): T {
    if (!this.shown) throw new Error('The game has not loaded yet.');
    const { nextState, result } = update(this.shown);
    if (nextState === this.shown) return result;

    const move: Move = {
      id: crypto.randomUUID(),
      at: Date.now(),
      basedOn: this.shownVersion,
      nextState,
      apply: saved => {
        const current = this.options.upgrade(saved);
        const redone = update(current).nextState;
        return redone === current ? null : redone;
      },
    };
    this.show(nextState, roomVersion({ lastMoveId: move.id, updatedAt: move.at }));
    this.queue.push(move);
    if (this.queue.length === 1) this.saveQueue();
    return result;
  }

  // For passing in place of a bidder who ran out of time. The server decides, so nothing shows until it agrees.
  async actForOther(update: Update<unknown>) {
    const room = await saveMove(this.options.code, {
      id: crypto.randomUUID(),
      at: Date.now(),
      basedOn: null,
      apply: saved => {
        const current = this.options.upgrade(saved);
        const next = update(current).nextState;
        return next === current ? null : next;
      },
    });
    this.receive(room);
  }

  private show(state: GameState, version: string) {
    this.shown = state;
    this.shownVersion = version;
    this.options.onState(state);
  }

  private showServer() {
    if (!this.server || roomVersion(this.server) === this.shownVersion) return;
    this.show(this.options.upgrade(this.server.gameState), roomVersion(this.server));
  }

  private async saveQueue() {
    this.options.onUnsaved(true);
    let refusals = 0;
    while (this.queue.length > 0 && !this.stopped) {
      const move = this.queue[0];
      try {
        const room = await this.orGiveUp(saveMove(this.options.code, move));
        refusals = 0;
        this.queue.shift();
        if (!this.server || (room.moveNumber ?? 0) >= (this.server.moveNumber ?? 0)) this.server = room;
        if (room.gameState !== move.nextState) {
          // The game had changed, so the move came out differently. The moves after it have to be worked out again.
          this.shownVersion = '';
          if (this.queue[0]) this.queue[0].basedOn = null;
        }
      } catch (error: any) {
        const isFinal = error instanceof MoveRefused || FINAL_ERRORS.includes(error?.code);
        // Two moves at the same moment can be refused once and then go through.
        if (isFinal && (error instanceof MoveRefused || refusals > 0)) {
          console.error('A move was refused:', error);
          this.queue = [];
          this.shownVersion = '';
          if (!this.stopped) this.options.onRefused();
        } else {
          if (isFinal) refusals += 1;
          await this.wait();
        }
      }
    }
    if (this.stopped) return;
    this.showServer();
    this.options.onUnsaved(false);
  }

  // Stops waiting after a while, or when the page wakes up. The move is then sent again, which is safe to do twice.
  private orGiveUp<T>(save: Promise<T>) {
    return new Promise<T>((resolve, reject) => {
      const giveUp = () => reject(new Error('No answer from the server.'));
      const timer = setTimeout(giveUp, SAVE_TIMEOUT_MS);
      this.skipWait = giveUp;
      save.then(resolve, reject).finally(() => clearTimeout(timer));
    });
  }

  private wait() {
    return new Promise<void>(resolve => {
      const timer = setTimeout(resolve, RETRY_MS);
      this.skipWait = () => { clearTimeout(timer); resolve(); };
    });
  }
}
