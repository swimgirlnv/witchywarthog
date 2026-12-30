import { characterOf } from '../../ai/characters';
import { art } from '../ui/art';
import { kingdomOf } from './kingdom';
import croak from '../../assets/rivals/croak.svg';
import bramble from '../../assets/rivals/bramble.webp';
import glitterhoof from '../../assets/avatars/unicorn-usurper.webp';
import clankalot from '../../assets/rivals/clankalot.webp';
import hexwick from '../../assets/rivals/hexwick.webp';
import mirabel from '../../assets/rivals/mirabel.webp';
import pip from '../../assets/rivals/pip.webp';
import zephyra from '../../assets/rivals/zephyra.webp';

// Pictures of the AI rivals. All but the toad are art from elsewhere in the game, and the .webp files are faces cut from the wizard cards.
export const PORTRAITS: Record<string, string> = {
  grumbleroot: art('https://i.imgur.com/OBRVBHq.png'),
  croak,
  wisp: art('https://i.imgur.com/zvjzhBr.png'),
  snaggle: art('https://i.imgur.com/aM39ntn.png'),
  nocturne: art('https://i.imgur.com/uH2NLzg.png'),
  grimm: art('https://i.imgur.com/56UpjaA.png'),
  bramble,
  hexwick,
  zephyra,
  clankalot,
  mirabel,
  pip,
  glitterhoof,
};

// The picture next to a player's name: an AI rival's face, or the emblem of a person's kingdom.
export const playerPicture = (player: { name: string; aiDifficulty?: unknown }): { src: string; className: string } | null => {
  const character = characterOf(player);
  if (character) return { src: PORTRAITS[character.id], className: 'ww-portrait' };
  const kingdom = kingdomOf(player.name);
  return kingdom ? { src: kingdom.emblem, className: '' } : null;
};
