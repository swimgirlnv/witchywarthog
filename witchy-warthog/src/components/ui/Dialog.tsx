import React from 'react';
import ReactModal from 'react-modal';
import { kingdomWindow } from '../Kingdom/kingdom';
import NextStep from '../Learning/NextStep';
import WindowMagic from '../Progress/WindowMagic';
import Icon from './Icon';
import { useMovableWindow } from './useMovableWindow';
import './MovableWindow.css';

ReactModal.setAppElement('#root');

// The place shown behind a window. Its picture is set in GameBoard.css.
export type DialogTone = 'parchment' | 'dungeon' | 'forest' | 'garden' | 'laboratory' | 'library' | 'valley' | 'circle' | 'study';

interface DialogProps {
  title: string;
  // A small picture beside the title.
  icon?: string;
  hint?: React.ReactNode;
  size?: 'small' | 'medium' | 'large';
  tone?: DialogTone;
  // The player it is about, such as whoever started a duel. Other windows take the color of whoever looks at them.
  kingdom?: string;
  // Leave out when the player has to finish before they can leave.
  onClose?: () => void;
  // When this changes to something new, the player has to see it, so the window comes back if it was moved out of view.
  recall?: string | boolean;
  // What the player sees when the window is moved out of view.
  behind?: 'board' | 'village' | 'room';
  // Set while closing would lose something, so that a press beside the window doesn't close it.
  isUnsaved?: boolean;
  // Set while the game is still showing what just happened, so that advice doesn't give it away.
  isHushed?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const Dialog: React.FC<DialogProps> = ({
  title, icon, hint, size = 'large', tone = 'parchment', kingdom, onClose, recall, behind = 'board', isUnsaved, isHushed, footer, children,
}) => {
  const { setDialog, isTucked, placeClass, toggleTucked, handle } = useMovableWindow(title, recall);
  const eyeLabel = isTucked ? 'Bring the window back' : `Look at the ${behind}`;
  return (
    <ReactModal
      isOpen
      onRequestClose={onClose}
      shouldCloseOnOverlayClick={Boolean(onClose) && !isUnsaved}
      shouldCloseOnEsc={Boolean(onClose)}
      contentLabel={title}
      className={`ww-dialog ww-dialog-${size} ww-dialog-${tone} ${tone === 'parchment' ? '' : 'ww-dialog-scene'}`}
      overlayClassName={`ww-dialog-overlay ${placeClass}`}
      contentRef={setDialog}
      bodyOpenClassName={null}
      {...kingdomWindow(kingdom)}
    >
      <WindowMagic />
      <header className="ww-dialog-header" {...handle}>
        {icon && <img className="ww-dialog-icon" src={icon} alt="" />}
        <div>
          <h2>{title}</h2>
          {hint && <p>{hint}</p>}
        </div>
        {size !== 'small' && (
          <button type="button" className="ww-dialog-close ww-dialog-eye" onClick={toggleTucked} aria-pressed={isTucked} aria-label={eyeLabel} title={eyeLabel}>
            <Icon name="eye" />
          </button>
        )}
        {onClose && (
          <button type="button" className="ww-dialog-close" onClick={onClose} aria-label="Close">✕</button>
        )}
      </header>
      {!isHushed && <NextStep />}
      <div className="ww-dialog-body">{children}</div>
      {footer && <footer className="ww-dialog-footer">{footer}</footer>}
    </ReactModal>
  );
};

export default Dialog;
