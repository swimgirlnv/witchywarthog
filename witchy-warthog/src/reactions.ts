// Quick reactions that players toss at each other in online games.
// Each one travels as a chat message such as "/hex <player id>", so it needs no database rules of its own.

export const REACTIONS = [
  { kind: 'sparkle', icon: 'sparkle', label: 'Sparkle', verb: 'tossed a sparkle at', shout: 'Lovely!' },
  { kind: 'hex', icon: 'toad', label: 'Hex', verb: 'cast a hex on', shout: 'Ribbit!' },
  { kind: 'cackle', icon: 'cackle', label: 'Cackle', verb: 'cackled at', shout: 'Hee hee hee!' },
] as const;

export type Reaction = (typeof REACTIONS)[number];
export type ReactionKind = Reaction['kind'];

export const writeReaction = (kind: ReactionKind, toId: string) => `/${kind} ${toId}`;

// Anything that isn't a reaction to someone else in this game is an ordinary message.
export const readReaction = (
  { uid, text }: { uid: string; text: string }, names: Record<string, string>,
): { reaction: Reaction; toId: string } | null => {
  const [, kind, toId] = /^\/(\w+) (\S+)$/.exec(text) ?? [];
  const reaction = REACTIONS.find(other => other.kind === kind);
  return reaction && toId !== uid && Object.hasOwn(names, toId) ? { reaction, toId } : null;
};

export const describeReaction = (
  { verb }: Reaction, fromId: string, toId: string, viewerId: string, names: Record<string, string>,
) => `${fromId === viewerId ? 'You' : names[fromId] ?? 'A player'} ${verb} ${toId === viewerId ? 'you' : names[toId]}`;
