import React from 'react';
import { icon } from './art';
import { avatarPicture } from '../Profile/Avatar';
import { painted } from './painted';
import './Icon.css';

// Pictures cut from the card art, and trophies from the wizard's room, that are used as icons too.
const BORROWED = {
  gather: icon('gather'),
  convert: icon('convert'),
  recruit: icon('recruit'),
  research: icon('research'),
  build: icon('build'),
  summon: icon('summon'),
  trophy: painted('relic-online-win-still'),
  cackle: avatarPicture('vulture-vexer'),
  medal: painted('relic-tiles-20-still'),
  moon: painted('cast-moon-gold'),
};

// The rest are painted by art/paint.py from art/painted/icon.svg, one for each group in it.
export type IconName = keyof typeof BORROWED
  | 'bolt' | 'broken' | 'chat' | 'cheer' | 'eye' | 'gasp' | 'globe' | 'hat' | 'heart' | 'key' | 'lock' | 'music' | 'muted' | 'pause' | 'sound' | 'sparkle' | 'swords' | 'toad' | 'unlocked';

export const iconPicture = (name: IconName): string => (name in BORROWED ? BORROWED[name as keyof typeof BORROWED] : painted(`icon-${name}`)) ?? '';

// A small picture as tall as the text around it. Use it in place of emoji, which look different on every device.
const Icon: React.FC<{ name: IconName }> = ({ name }) => <img className="ww-icon" src={iconPicture(name)} alt="" />;

export default Icon;
