import React, { useState } from 'react';

interface Props {
  path: string;
  title: string;
}

// Phones and tablets open their share sheet. Computers copy the link.
const ShareLinkButton: React.FC<Props> = ({ path, title }) => {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = `${window.location.origin}${path}`;

  const handleShare = async () => {
    setFailed(false);
    if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error: any) {
        // The player closed the share sheet.
        if (error?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  };

  return (
    <>
      <button type="button" className="copy-btn" onClick={handleShare}>
        {copied ? '✓ Link copied!' : 'Share link'}
      </button>
      {failed && <span className="share-link-fallback" role="alert">Copy this link: {url}</span>}
    </>
  );
};

export default ShareLinkButton;
