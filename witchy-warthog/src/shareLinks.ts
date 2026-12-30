// Shared links look like /join/ABC123 and /friend/ABCD2345. In production, vercel.json sends
// both to api/share.js, which adds the preview that message apps show.

export const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const gameLinkPath = (code: string) => `/join/${cleanCode(code)}`;
export const friendLinkPath = (code: string) => `/friend/${cleanCode(code)}`;

// Carried through the sign-in page, so a signed-out player still ends up where the link points.
export const returnState = (returnPath: string) => ({ returnPath });

export const returnPathOf = (state: unknown): string => {
  const path = (state as { returnPath?: unknown } | null)?.returnPath;
  return typeof path === 'string' && /^\/(daily|holiday|(join|friend)\/[A-Z0-9]+)$/.test(path) ? path : '/join';
};
