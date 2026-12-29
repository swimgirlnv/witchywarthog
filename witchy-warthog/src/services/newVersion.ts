import { useEffect, useState } from 'react';
import { onWake } from './connection';

const CHECK_MS = 5 * 60 * 1000;

// vite.config.js puts the same id in the page and in version.json, so they differ once a newer version is live.
const isOutdated = async () => {
  const response = await fetch('/version.json', { cache: 'no-store' });
  const { id } = await response.json();
  return typeof id === 'string' && id !== __BUILD_ID__;
};

export const useNewVersion = () => {
  const [hasNewVersion, setHasNewVersion] = useState(false);
  useEffect(() => {
    // There is no version.json in development.
    if (hasNewVersion || !import.meta.env.PROD) return;
    // Offline, or in the middle of a deploy. The next check tries again.
    const check = () => { isOutdated().then(setHasNewVersion).catch(() => {}); };
    const timer = setInterval(check, CHECK_MS);
    const stopWaking = onWake(check);
    return () => {
      clearInterval(timer);
      stopWaking();
    };
  }, [hasNewVersion]);
  return hasNewVersion;
};
