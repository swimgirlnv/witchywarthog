import React from 'react';
import ReactModal from 'react-modal';

ReactModal.setAppElement('#root');

interface DialogProps {
  title: string;
  hint?: React.ReactNode;
  size?: 'small' | 'medium' | 'large';
  tone?: 'parchment' | 'dungeon' | 'forest';
  // Leave out when the player has to finish before they can leave.
  onClose?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const Dialog: React.FC<DialogProps> = ({
  title, hint, size = 'large', tone = 'parchment', onClose, footer, children,
}) => (
  <ReactModal
    isOpen
    onRequestClose={onClose}
    shouldCloseOnOverlayClick={Boolean(onClose)}
    shouldCloseOnEsc={Boolean(onClose)}
    contentLabel={title}
    className={`ww-dialog ww-dialog-${size} ww-dialog-${tone}`}
    overlayClassName="ww-dialog-overlay"
    bodyOpenClassName="ww-dialog-open"
  >
    <header className="ww-dialog-header">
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
