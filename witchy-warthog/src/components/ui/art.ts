// Small copies of the card art, named after the Imgur picture each one came from. The originals are 1 to 4 MB each.
const localArt = import.meta.glob('../../assets/art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const byImgurId = Object.fromEntries(
  Object.entries(localArt).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]),
);

// Cards keep their Imgur address, because games that are already saved have it too.
// Art without a small copy still loads from Imgur.
export const art = (image: string): string => {
  const id = image.match(/^https:\/\/i\.imgur\.com\/(\w+)\./)?.[1];
  return (id && byImgurId[id]) || image;
};

// Small pictures for buttons, tiles and emblems, cut from the card art.
const icons = import.meta.glob('../../assets/icons/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const icon = (name: string): string => icons[`../../assets/icons/${name}.webp`];

// The backs of the four decks on the board.
export const CARD_BACKS = {
  tower: art('https://i.imgur.com/CpSDZCN.png'),
  wizard: art('https://i.imgur.com/178eULE.png'),
  familiar: art('https://i.imgur.com/VxxrBB8.png'),
  spell: art('https://i.imgur.com/cqW5vls.png'),
};
