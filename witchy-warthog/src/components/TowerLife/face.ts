import type { Wizard } from '../../contexts/GameStateContext';
import { avatarPicture } from '../Profile/Avatar';

// The heads cut from the wizard cards are named after the wizards.
export const wizardFace = ({ name }: Wizard) => avatarPicture(name.toLowerCase().replace(/ /g, '-'));
