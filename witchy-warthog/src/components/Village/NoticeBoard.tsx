import React, { useState } from 'react';
import PublicGames, { useOpenGames } from '../JoinGame/PublicGames';
import Dialog from '../ui/Dialog';
import { painted } from '../ui/painted';
import { SEASON } from './season';
import { Way } from './Way';

const MOST_NOTES = 3;

interface NoticeBoardProps {
  uid: string;
  busy: boolean;
  error: string;
  onJoin: (code: string) => void;
}

// The board in the village has a note for each public game. The games open in a window.
const NoticeBoard: React.FC<NoticeBoardProps> = ({ uid, busy, error, onJoin }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  // The page can still show an older message, about something else.
  const [hasTried, setHasTried] = useState(false);
  const games = useOpenGames(uid);
  const count = games.rooms?.length ?? 0;

  const open = () => {
    setHasTried(false);
    setIsOpen(true);
  };

  // The buttons aren't disabled meanwhile, because a disabled button loses the focus, and then Escape doesn't close the window.
  const join = (code: string) => {
    if (busy) return;
    setHasTried(true);
    onJoin(code);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    join(codeInput.trim());
  };

  return (
    <>
      <Way
        place="board"
        picture={(
          <span className="village-board">
            <img src={painted('noticeboard-board')} alt="" />
            {SEASON === 'winter' && <img src={painted('noticeboard-snow')} alt="" />}
            <img src={painted('noticeboard-note1')} alt="" />
            {Array.from({ length: Math.min(count, MOST_NOTES) }, (_, index) => <img key={index} className="village-note" src={painted(`noticeboard-note${index + 2}`)} alt="" />)}
          </span>
        )}
        name="Join a game"
        note={count > 0 && `${count} open ${count === 1 ? 'game' : 'games'}`}
        onOpen={open}
      />
      {isOpen && (
        <Dialog title="Join a game" size="medium" tone="valley" behind="village" onClose={() => setIsOpen(false)}>
          <div className="hall">
            {hasTried && error && <p className="hall-error" role="alert">{error}</p>}
            <div className="hall-panel notice-board">
              <form className="hall-code" onSubmit={handleSubmit}>
                <label htmlFor="game-code">Have a code from a friend?</label>
                <div className="hall-code-row">
                  <input
                    id="game-code"
                    type="text"
                    placeholder="ABC123"
                    value={codeInput}
                    onChange={event => setCodeInput(event.target.value.toUpperCase())}
                    maxLength={6}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    required
                  />
                  <button type="submit" className="hall-btn" disabled={codeInput.trim().length < 4}>Join</button>
                </div>
              </form>
              <PublicGames uid={uid} games={games} onJoin={join} />
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
};

export default NoticeBoard;
