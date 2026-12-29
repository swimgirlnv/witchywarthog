import React from 'react';
import ReactModal from 'react-modal';
import { kingdomTint } from '../Kingdom/kingdom';
import WindowMagic from '../Progress/WindowMagic';

ReactModal.setAppElement('#root');

interface DialogProps {
  title: string;
  // A small picture beside the title.
  icon?: string;
  hint?: React.ReactNode;
  size?: 'small' | 'medium' | 'large';
  tone?: 'parchment' | 'dungeon' | 'forest';
  // The player it is about, when that is someone else. Windows take the color of whoever looks at them.
  kingdom?: string;
  // Leave out when the player has to finish before they can leave.
  onClose?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const Dialog: React.FC<DialogProps> = ({
  title, icon, hint, size = 'large', tone = 'parchment', kingdom, onClose, footer, children,
}) => (
  <ReactModal
    isOpen
    onRequestClose={onClose}
    shouldCloseOnOverlayClick={Boolean(onClose)}
    shouldCloseOnEsc={Boolean(onClose)}
    contentLabel={title}
    className={`ww-dialog ww-dialog-${size} ww-dialog-${tone}`}
    overlayClassName="ww-dialog-overlay"
    bodyOpenClassName={null}
    data={{ kingdom: kingdomTint(kingdom)['data-kingdom'] }}
    style={{ content: kingdomTint(kingdom).style }}
  >
    <WindowMagic />
    <header className="ww-dialog-header">
      {icon && <img className="ww-dialog-icon" src={icon} alt="" />}
      <div>
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </div>
      {onClose && (
        <button type="button" className="ww-dialog-close" onClick={onClose} aria-label="Close">✕</button>
      )}
    </header>
    <div className="ww-dialog-body">{children}</div>
    {footer && <footer className="ww-dialog-footer">{footer}</footer>}
  </ReactModal>
);

export default Dialog;
