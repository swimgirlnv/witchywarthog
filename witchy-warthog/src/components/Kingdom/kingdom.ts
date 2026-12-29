import { useLayoutEffect } from 'react';
import type React from 'react';
import { KINGDOMS } from '../JoinGame/kingdoms';
import './Kingdom.css';

// Players in a game are named after their kingdom. Older games may have other names, and those stay untinted.
export const kingdomOf = (name?: string) => KINGDOMS.find(kingdom => kingdom.name === name);

type Kingdom = (typeof KINGDOMS)[number];

const variablesOf = ({ color, emblem }: Kingdom) => ({ '--kingdom': color, '--kingdom-emblem': `url("${emblem}")` });

// Spread onto an element that belongs to a player. Kingdom.css makes all the shades from the one color.
export const kingdomTint = (name?: string): { 'data-kingdom'?: string; style?: React.CSSProperties } => {
  const kingdom = kingdomOf(name);
  return kingdom ? { 'data-kingdom': kingdom.id, style: variablesOf(kingdom) as React.CSSProperties } : {};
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
