import { characterOf } from '../../ai/characters';
import { art } from '../ui/art';
import { kingdomOf } from './kingdom';
import croak from '../../assets/rivals/croak.svg';
import clankalot from '../../assets/rivals/clankalot.svg';
import hexwick from '../../assets/rivals/hexwick.svg';
import mirabel from '../../assets/rivals/mirabel.svg';
import pip from '../../assets/rivals/pip.svg';
import zephyra from '../../assets/rivals/zephyra.svg';

// Pictures of the AI rivals: art from elsewhere in the game, or a simple drawing until there is something better.
export const PORTRAITS: Record<string, string> = {
  grumbleroot: art('https://i.imgur.com/OBRVBHq.png'),
  croak,
  wisp: art('https://i.imgur.com/zvjzhBr.png'),
  snaggle: art('https://i.imgur.com/aM39ntn.png'),
  nocturne: art('https://i.imgur.com/uH2NLzg.png'),
  grimm: art('https://i.imgur.com/56UpjaA.png'),
  bramble: art('https://i.imgur.com/0zqogTq.png'),
  hexwick,
  zephyra,
  clankalot,
  mirabel,
  pip,
};

// The picture next to a player's name: an AI rival's face, or the emblem of a person's kingdom.
export const playerPicture = (player: { name: string; aiDifficulty?: unknown }): { src: string; className: string } | null => {
  const character = characterOf(player);
  if (character) return { src: PORTRAITS[character.id], className: 'ww-portrait' };
  const kingdom = kingdomOf(player.name);
  return kingdom ? { src: kingdom.emblem, className: '' } : null;
};
