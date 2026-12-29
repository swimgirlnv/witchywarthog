import React, { useEffect, useMemo, useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import Dialog from '../ui/Dialog';
import { drawRecap } from './recapPicture';

const FILE_NAME = 'witchy-warthog-recap.png';

// Shows the picture before anything is sent. It is ready before the player taps Share,
// because phones only open their share sheet straight after a tap.
const ShareRecap: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { gameState } = useGameState();
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    let url: string | null = null;
    let current = true;
    drawRecap(gameState).then(blob => {
      if (!current) return;
      url = URL.createObjectURL(blob);
      setPicture({ blob, url });
    }).catch(() => { if (current) setNote('The picture could not be made. Close this window and try again.'); });
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [gameState]);

  const file = useMemo(() => picture && new File([picture.blob], FILE_NAME, { type: 'image/png' }), [picture]);
  const canShare = Boolean(file && navigator.canShare?.({ files: [file] }));
  const canCopy = typeof ClipboardItem !== 'undefined' && Boolean(navigator.clipboard?.write);

  const share = async () => {
    try {
      await navigator.share({ files: [file!], title: 'Our Witchy Warthog game' });
    } catch (error: any) {
      // The player closed the share sheet.
      if (error?.name !== 'AbortError') setNote('Sharing didn\'t work. You can save the picture instead.');
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture!.blob })]);
      setNote('Copied! Paste it into a message.');
    } catch {
      setNote('Copying didn\'t work. You can save the picture instead.');
    }
  };

  return (
    <Dialog
      title="Share your game"
      hint="The picture shows kingdoms, never anyone's own name."
      size="medium"
      onClose={onClose}
      footer={(
        <>
          <span className="ww-recap-note" role="status">{note}</span>
          {canCopy && <button type="button" className="ww-confirm" disabled={!picture} onClick={copy}>Copy picture</button>}
          {picture
            ? <a className="ww-confirm ww-recap-save" href={picture.url} download={FILE_NAME}>Save picture</a>
            : <button type="button" className="ww-confirm" disabled>Save picture</button>}
          {canShare && <button type="button" className="ww-confirm" onClick={share}>Share</button>}
        </>
      )}
    >
      {picture
        ? <img className="ww-recap-picture" src={picture.url} alt="A picture with the final scores and the best moments of this game" />
        : !note && <p>Painting your picture…</p>}
    </Dialog>
  );
};

export default ShareRecap;
