import React from 'react';
import type { Holiday } from '../../holidays';
import { CARD_BACK_STYLES, CIRCLE_STYLES } from '../../profile/flair';
import MagicStar from '../Flair/MagicStar';
import { CARD_BACKS } from '../ui/art';
import Icon from '../ui/Icon';
import Relic from '../WizardRoom/Relic';

// Everything that winning a holiday's challenge brings.
const HolidayPrize: React.FC<{ holiday: Holiday; isWon: boolean }> = ({ holiday, isWon }) => {
  const isPrize = ({ unlockedBy }: { unlockedBy?: string }) => unlockedBy === holiday.badge;
  return (
    <section className="hall-panel holiday-prize" aria-labelledby="holiday-prize-heading">
      <Relic badgeId={`holiday-${holiday.id}`} isEarned />
      <h2 id="holiday-prize-heading">{holiday.badge}</h2>
      <p>{isWon ? <><Icon name="unlocked" /> Yours to keep</> : 'Trophy, badge and title'}</p>
      <ul>
        {CARD_BACK_STYLES.filter(isPrize).map(({ id, name, filter }) => (
          <li key={id}>
            <span className="flair-cards" style={{ filter }}><img src={CARD_BACKS.wizard} alt="" /><img src={CARD_BACKS.tower} alt="" /></span>
            {name} card back
          </li>
        ))}
        {CIRCLE_STYLES.filter(isPrize).map(({ id, name, colors }) => (
          <li key={id}><MagicStar colors={colors} />{name} magic circle</li>
        ))}
      </ul>
    </section>
  );
};

export default HolidayPrize;
