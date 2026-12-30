// Quick reactions in online games. Each one travels as a chat message, so it needs no database rules of its own:
// "/hex <player id>" is tossed at one player, and "/cheer" goes to the whole table.

export const REACTIONS = [
  { kind: 'sparkle', icon: 'sparkle', label: 'Sparkle', verb: 'tossed a sparkle at', shout: 'Lovely!' },
  { kind: 'hex', icon: 'toad', label: 'Hex', verb: 'cast a hex on', shout: 'Ribbit!' },
  { kind: 'cackle', icon: 'cackle', label: 'Cackle', verb: 'cackled at', shout: 'Hee hee hee!' },
] as const;

export const TABLE_REACTIONS = [
  { kind: 'cheer', icon: 'cheer', label: 'Cheer', verb: 'cheered', shout: 'Hooray!' },
  { kind: 'cackle', icon: 'cackle', label: 'Cackle', verb: 'cackled', shout: 'Hee hee hee!' },
  { kind: 'gasp', icon: 'gasp', label: 'Gasp', verb: 'gasped', shout: 'Whooo?!' },
  { kind: 'sparkles', icon: 'sparkle', label: 'Sparkles', verb: 'threw sparkles', shout: 'Ooh, shiny!' },
  { kind: 'goodgame', icon: 'hat', label: 'Good game', verb: 'said good game', shout: 'Good game!' },
] as const;

export type Reaction = (typeof REACTIONS)[number];
export type ReactionKind = Reaction['kind'];
export type TableReaction = (typeof TABLE_REACTIONS)[number];
export type TableReactionKind = TableReaction['kind'];

// Who it is for is null when it is for everyone.
export type FoundReaction = { reaction: Reaction; toId: string } | { reaction: TableReaction; toId: null };

export const writeReaction = (kind: ReactionKind, toId: string) => `/${kind} ${toId}`;
export const writeTableReaction = (kind: TableReactionKind) => `/${kind}`;

// Anything that isn't a reaction to someone else in this game is an ordinary message.
export const readReaction = (
  { uid, text }: { uid: string; text: string }, names: Record<string, string>,
): FoundReaction | null => {
  const forAll = TABLE_REACTIONS.find(({ kind }) => text === writeTableReaction(kind));
  if (forAll) return { reaction: forAll, toId: null };
  const [, kind, toId] = /^\/(\w+) (\S+)$/.exec(text) ?? [];
  const reaction = REACTIONS.find(other => other.kind === kind);
  return reaction && toId !== uid && Object.hasOwn(names, toId) ? { reaction, toId } : null;
};

export const describeReaction = (
  { reaction: { verb }, toId }: FoundReaction, fromId: string, viewerId: string, names: Record<string, string>,
) => {
  const from = fromId === viewerId ? 'You' : names[fromId] ?? 'A player';
  if (toId === null) return `${from} ${verb}`;
  return `${from} ${verb} ${toId === viewerId ? 'you' : names[toId]}`;
};
