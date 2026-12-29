import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Banner, Note } from './useProgressEffects';
import './Progress.css';

const EDGE = 8;
const MIN_WIDTH = 190;
const MAX_WIDTH = 250;

const PinnedNote: React.FC<{ note: Note }> = ({ note }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });

  useLayoutEffect(() => {
    const anchor = document.querySelector(`[data-progress="${CSS.escape(note.anchor)}"]`)?.getBoundingClientRect();
    // No wider than the rival it belongs to, so that notes for neighbors don't cover each other.
    if (anchor && ref.current) ref.current.style.maxWidth = `${Math.max(MIN_WIDTH, Math.min(anchor.width, MAX_WIDTH))}px`;
    const box = ref.current?.getBoundingClientRect();
    const isInView = anchor && anchor.bottom > 0 && anchor.top < window.innerHeight && anchor.right > 0 && anchor.left < window.innerWidth;
    if (!anchor || !box || !isInView) return;
    const centered = anchor.left + anchor.width / 2 - box.width / 2;
    // Under a rival or a deck's name, and on top of the player's own area at the bottom.
    const below = anchor.bottom + 6;
    setStyle({
      left: Math.max(EDGE, Math.min(centered, window.innerWidth - box.width - EDGE)),
      top: below + box.height < window.innerHeight ? below : Math.max(EDGE, anchor.top - box.height - 6),
    });
  }, [note]);

  return (
    <div ref={ref} className="ww-note" style={style}>
      <strong>{note.title}</strong>
      {note.text && <span>{note.text}</span>}
      {note.pieces && <span className="ww-note-pieces">{note.pieces.map(piece => <span key={piece}>{piece}</span>)}</span>}
    </div>
  );
};

// Drawn over everything, but never in the way: clicks go through to what is underneath.
const ProgressEffects: React.FC<{ banner: Banner | null; notes: Note[] }> = ({ banner, notes }) => createPortal(
  <div className="ww-progress">
    {notes.map(note => <PinnedNote key={note.id} note={note} />)}
    <div role="status">
      {banner && (
        <div key={banner.id} className={`ww-banner ${banner.tone}`}>
          <strong>{banner.title}</strong>
          <span>{banner.text}</span>
        </div>
      )}
    </div>
  </div>,
  document.body,
);

export default ProgressEffects;
