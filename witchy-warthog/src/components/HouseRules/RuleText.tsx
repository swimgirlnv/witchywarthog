import React from 'react';
import type { HouseRule, HouseRuleId } from '../../houseRules';
import { iconPicture } from '../ui/Icon';
import { painted } from '../ui/painted';

const PICTURES: Partial<Record<HouseRuleId, string>> = {
  wildNights: painted('moon-full'),
  cursedDungeon: painted('cast-skull-bone'),
  restlessMarket: painted('cast-swirl-pink'),
};

const RuleText: React.FC<{ rule: HouseRule }> = ({ rule }) => (
  <>
    <img src={PICTURES[rule.id] ?? iconPicture('sparkle')} alt="" />
    <span><strong>{rule.name}</strong><span>{rule.description}</span></span>
  </>
);

export default RuleText;
