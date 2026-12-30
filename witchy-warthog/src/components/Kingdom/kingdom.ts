import { useLayoutEffect } from 'react';
import { ownName, type Named } from '../../names';
import type React from 'react';
import { QUEEN, characterNamed } from '../../ai/characters';
import queenArt from '../../assets/avatars/unicorn-usurper.webp';
import { KINGDOMS } from '../JoinGame/kingdoms';
import './Kingdom.css';

// Nobody can choose this one.
const STOLEN_THRONE = { id: 'stolen-throne', name: QUEEN.kingdom, emblem: queenArt, color: '#a8327f', description: '' };

// People in a game are named after their kingdom, and AI rivals have a character who belongs to one. Older games may have other names, and those stay untinted.
export const kingdomOf = (name?: string) => {
  const kingdomName = characterNamed(name)?.kingdom ?? name;
  return [...KINGDOMS, STOLEN_THRONE].find(kingdom => kingdom.name === kingdomName);
};

// The kingdom to show beside a player's name. Undefined when the player goes by the kingdom's name already.
export const kingdomBeside = (player: Named) => {
  const kingdom = kingdomOf(player.name)?.name;
  return kingdom === ownName(player) ? undefined : kingdom;
};

// How lists show a player: "Bonk · The Emerald Enclave".
export const fullName = (player: Named) => [ownName(player), kingdomBeside(player)].filter(Boolean).join(' · ');

type Kingdom = (typeof KINGDOMS)[number];

// Ivory itself is too pale for buttons and lines, so that kingdom is slate there and only large areas are ivory.
const AREA_COLORS: Record<string, string> = { 'ivory-spire': '#f3e6c4' };
const areaColorOf = ({ id, color }: Kingdom) => AREA_COLORS[id] ?? color;

const variablesOf = ({ color, emblem }: Kingdom) => ({ '--kingdom': color, '--kingdom-emblem': `url("${emblem}")` });

// Spread onto an element that belongs to a player. Kingdom.css makes all the shades from the one color.
export const kingdomTint = (name?: string): { 'data-kingdom'?: string; style?: React.CSSProperties } => {
  const kingdom = kingdomOf(name);
  return kingdom ? { 'data-kingdom': kingdom.id, style: variablesOf(kingdom) as React.CSSProperties } : {};
};

// For a window about one player: the window, and the dimmed board behind it.
export const kingdomWindow = (name?: string) => {
  const kingdom = kingdomOf(name);
  if (!kingdom) return {};
  const area = areaColorOf(kingdom);
  return {
    data: { kingdom: kingdom.id },
    style: {
      content: { ...variablesOf(kingdom), '--kingdom-area': area } as React.CSSProperties,
      overlay: { '--kingdom': area } as React.CSSProperties,
    },
  };
};

// Tints the whole page, because windows and banners are drawn outside the board.
export const useKingdomPage = (name?: string) => {
  useLayoutEffect(() => {
    const kingdom = kingdomOf(name);
    if (!kingdom) return;
    const { body } = document;
    const variables = Object.entries(variablesOf(kingdom));
    body.dataset.kingdom = kingdom.id;
    variables.forEach(([key, value]) => body.style.setProperty(key, value));
    return () => {
      delete body.dataset.kingdom;
      variables.forEach(([key]) => body.style.removeProperty(key));
    };
  }, [name]);
};
