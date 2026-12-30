// Everything the rules leave to chance goes through here, so that a daily challenge can be the same for everyone.
let source: (() => number) | null = null;

export const random = (): number => (source ? source() : Math.random());

const hashOf = (text: string) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash | 0;
};

// Mulberry32. The same text always gives the same numbers.
const seededBy = (text: string) => {
  let seed = hashOf(text);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mix = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mix = (mix + Math.imul(mix ^ (mix >>> 7), 61 | mix)) ^ mix;
    return ((mix ^ (mix >>> 14)) >>> 0) / 4294967296;
  };
};

export const withSeed = <T,>(text: string, run: () => T): T => {
  const before = source;
  source = seededBy(text);
  try {
    return run();
  } finally {
    source = before;
  }
};
