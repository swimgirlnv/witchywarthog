import React from 'react';
import type { HouseRule, HouseRuleId } from '../../houseRules';
import { iconPicture } from '../ui/Icon';
import { painted } from '../ui/painted';

const PICTURES: Record<HouseRuleId, string | undefined> = {
  secretQuests: painted('wax-plain'),
  wildNights: painted('moon-full'),
  cursedDungeon: painted('cast-skull-bone'),
  restlessMarket: painted('cast-swirl-pink'),
  freeResearch: iconPicture('research'),
  openDungeon: iconPicture('key'),
  duelPrize: iconPicture('swords'),
  familiarGifts: iconPicture('summon'),
  storm: iconPicture('bolt'),
  richHarvest: iconPicture('gather'),
  manyMedals: iconPicture('medal'),
  shortGame: painted('cast-flame-tall'),
  wildHat: iconPicture('sparkle'),
  fireworks: painted('firework-gold'),
  quickGame: iconPicture('bolt'),
};

const RuleText: React.FC<{ rule: HouseRule }> = ({ rule }) => (
  <>
    <img src={PICTURES[rule.id]} alt="" />
    <span><strong>{rule.name}</strong><span>{rule.description}</span></span>
  </>
);

export default RuleText;
