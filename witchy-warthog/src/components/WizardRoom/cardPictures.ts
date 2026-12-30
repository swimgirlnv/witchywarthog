import type { CompanionId } from '../../profile/familiars';

// The familiars that are cut out of their cards. The rest are painted by art/paint.py.
const pictures = import.meta.glob('../../assets/familiars/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const cardPicture = (id: CompanionId): string | undefined => pictures[`../../assets/familiars/${id}.webp`];
