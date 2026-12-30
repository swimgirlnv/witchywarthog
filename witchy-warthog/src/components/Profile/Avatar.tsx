import React from 'react';
import './Avatar.css';

// Faces cut from the cards by art/avatars.py, named after the avatar.
const pictures = import.meta.glob('../../assets/avatars/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const avatarPicture = (id: string): string | undefined => pictures[`../../assets/avatars/${id}.webp`];

// Fills whatever it is put in.
const Avatar: React.FC<{ id: string }> = ({ id }) => <img className="avatar-picture" src={avatarPicture(id)} alt="" />;

export default Avatar;
