import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Banner, Note } from './useProgressEffects';
import Quote from '../Rival/Quote';
import { kingdomTint } from '../Kingdom/kingdom';
import './Progress.css';

const EDGE = 8;
const MIN_WIDTH = 190;
const MIN_QUOTE_WIDTH = 220;
const MAX_WIDTH = 250;

const PinnedNote: React.FC<{ note: Note; onNext?: () => void }> = ({ note, onNext }) => {
  const ref = useRef<HTMLDivElement>(null);
  const tint = kingdomTint(note.kingdom);
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });

  // The page can scroll while a note is up, so the note follows its anchor.
  useLayoutEffect(() => {
    const place = () => {
      const box = ref.current;
      const anchor = document.querySelector(`[data-progress="${CSS.escape(note.anchor)}"]`)?.getBoundingClientRect();
      if (!anchor || !box) return;
      const isAbove = anchor.bottom < 0;
      const isInView = !isAbove && anchor.top < window.innerHeight && anchor.right > 0 && anchor.left < window.innerWidth;
      // A note about a deck names the deck, and a remark has a face, so they still make sense at the top edge
      // once their anchor is scrolled away.
      if (!isInView && !(isAbove && (note.text || note.quote))) {
        setStyle({ visibility: 'hidden' });
        return;
      }
      // No wider than the rival it belongs to, so that notes for neighbors don't cover each other.
      box.style.maxWidth = `${Math.max(note.quote ? MIN_QUOTE_WIDTH : MIN_WIDTH, Math.min(anchor.width, MAX_WIDTH))}px`;
      const { offsetWidth: width, offsetHeight: height } = box;
      const centered = anchor.left + anchor.width / 2 - width / 2;
      // Under a rival or a deck's name, and on top of the player's own area at the bottom.
      const below = anchor.bottom + 6;
      const top = below + height < window.innerHeight ? below : anchor.top - height - 6;
      setStyle({
        left: Math.max(EDGE, Math.min(centered, window.innerWidth - width - EDGE)),
        top: Math.max(EDGE, top),
      });
    };
    place();
    // Capturing also catches the row of rivals, which scrolls by itself on small screens.
    window.addEventListener('scroll', place, { capture: true, passive: true });
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, { capture: true });
      window.removeEventListener('resize', place);
    };
  }, [note, onNext]);

  return (
    <div ref={ref} className={`ww-note ${note.quote ? 'ww-note-quote' : ''}`} data-kingdom={tint['data-kingdom']} style={{ ...tint.style, ...style }}>
      {note.quote && <Quote player={note.quote.player} line={note.quote.line} onNext={onNext} />}
      {note.title && <strong>{note.title}</strong>}
      {note.text && <span>{note.text}</span>}
      {note.pieces && <span className="ww-note-pieces">{note.pieces.map(piece => <span key={piece}>{piece}</span>)}</span>}
    </div>
  );
};

// The line that the game is waiting for, while a rival speaks.
interface HeldLine {
  line: string;
  onNext: () => void;
}

// Drawn over everything, but never in the way: clicks go through to what is underneath.
const ProgressEffects: React.FC<{ banner: Banner | null; notes: Note[]; held?: HeldLine }> = ({ banner, notes, held }) => createPortal(
  <div className="ww-progress">
    {notes.map(note => <PinnedNote key={note.id} note={note} onNext={held && note.quote?.line === held.line ? held.onNext : undefined} />)}
    <div role="status">
      {banner && (
        <div key={banner.id} className={`ww-banner ${banner.tone}`} {...kingdomTint(banner.kingdom)}>
          <strong>{banner.title}</strong>
          <span>{banner.text}</span>
        </div>
      )}
    </div>
  </div>,
  document.body,
);

export default ProgressEffects;
