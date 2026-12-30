import React, { useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import { GIFT_MANA, GIFT_REAGENTS, TEAM_ROUNDS, isTeamGame } from '../../team';
import { TRACK_MAX } from '../ui/gameInfo';
import WeatherCredit from '../Backdrop/WeatherCredit';
import Dialog from '../ui/Dialog';
import Icon, { type IconName } from '../ui/Icon';

const ACTION_ICONS: IconName[] = ['gather', 'convert', 'recruit', 'research', 'build', 'summon'];

const RULES_SECTIONS: { heading: string; icons?: IconName[]; items: string[] }[] = [
  {
    heading: 'Goal',
    items: [
      'Earn the most Victory Points (VP) when the game ends.',
    ],
  },
  {
    heading: 'Before the first turn',
    items: [
      'Everyone starts with 20 mana and 3 gather cards, and picks 2 different reagents.',
    ],
  },
  {
    heading: 'On your turn, choose one action',
    // One for each item.
    icons: ACTION_ICONS,
    items: [
      'Gather: play one of your gather cards, take 3 of the reagents it shows and raise the values it lists. Each of your wizards brings 1 more of their school\'s reagent. Then you can cast one spell. You can store 10 reagents, plus 1 for each tower you own.',
      'Convert: turn in one kind of reagent for its current value in mana each, or any mix of reagents for 1 mana each.',
      'Recruit: start a duel for a wizard. Wizards score best next to a tower of the same school.',
      'Research: pay 5 mana for a spell. You can cast it right away if you have its reagents, or later, after you gather or with a familiar.',
      'Build: pay gold or reagents for a tower.',
      'Summon: pay mana for a familiar, then use one of its four powers right away.',
    ],
  },
  {
    heading: 'Wizard\'s Duel',
    items: [
      'The player who starts the duel bids first. Then everyone bids more or passes, in turn order.',
      'You can\'t bid more mana than you have. Once you pass, you are out of that duel.',
      'The highest bid wins the wizard. Only the winner pays.',
      'If you win a duel you started, your turn ends. If you lose it, choose another action.',
      'With two players, the one who starts the duel may only bid once.',
    ],
  },
  {
    heading: 'Familiar powers (choose one)',
    items: [
      'Score a school: 1 gold for each card you own of the same school as the familiar, counting the familiar.',
      'Gather and cast: take the reagents on the familiar, then cast any number of your spells.',
      'New research: replace the spells on offer, then take one for free.',
      'Enter the dungeon: draw cards one at a time. Stop when you like and keep the gold and items. A second hit means you leave with nothing.',
    ],
  },
  {
    heading: 'Reagent values',
    items: [
      `Each reagent is worth 1 to ${TRACK_MAX} mana.`,
      'Its value drops by 1 for each one converted. A mix sold for 1 mana each doesn\'t change any values.',
      'Its value rises by 1 when a gather card lists it under "Value goes up".',
    ],
  },
  {
    heading: 'Scoring (VP)',
    items: [
      '1 VP per Gold coin',
      '10 VP per Wizard and Tower pair of the same school',
      '5 VP per Wizard and Tower pair of different schools',
      '1 VP per Wizard or Tower left without a pair',
      '5 VP per Cast Spell that shares a school with one of your same-school pairs',
      'Any bonus effect on your Cast Spells',
      '10 VP for the most dungeon items, and 5 VP for the second most. Ties all score.',
      '10 VP per Achievement. The first player to meet one on their turn claims it.',
      'Ties go to the player with the most Mana.',
    ],
  },
  {
    heading: 'Spells',
    items: [
      'There are three ways to cast a spell. After you gather, cast one of your spells. When you research a spell, cast that spell. With a familiar\'s Gather and cast, cast as many of your spells as you like.',
      'You always need the reagents on the spell card.',
      'There are 65 spell cards. Some work for the rest of the game, and some do one thing when you cast them.',
      'A few are harmful. They steal or destroy cards, mana or gold. A cast Spell Shield blocks the next one aimed at you. A friendly game leaves these spells out.',
      'Every cast spell can still match a pair at the end, even if its effect is used up.',
    ],
  },
  {
    heading: 'Game End',
    items: [
      'When every Wizard, Tower, Spell or Familiar card has been taken, including the face-up ones, finish the round. Then the game ends.',
      'Everyone adds up their score, and the most VP wins.',
    ],
  },
];

const teamSection = (lastRound: number): (typeof RULES_SECTIONS)[number] => ({
  heading: 'Together against Queen Glitterhoof',
  items: [
    'You win if all your points together are at least as many as hers. You win or lose as a team.',
    'She plays after all of you, with 2 actions in a turn. Against 4 friends she has 3. In a quick game she has as many as there are friends.',
    `Once a turn, before your action, you can give a friend up to ${GIFT_REAGENTS} reagents and ${GIFT_MANA} mana.`,
    'Friends don\'t bid against each other, and harmful spells only hit the Queen.',
    `The game ends after round ${lastRound}, or earlier if a deck runs out.`,
  ],
});

export const HelperSidekick: React.FC = () => {
  const { gameState } = useGameState();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className="ww-help" onClick={() => setIsOpen(true)}>
        <img src="/witchy-warthog-face-right.png" alt="" />
        <span>How to play</span>
      </button>
      {isOpen && (
        <Dialog title="How to play" size="medium" tone="study" onClose={() => setIsOpen(false)}>
          {(isTeamGame(gameState) ? [teamSection(gameState.roundLimit ?? TEAM_ROUNDS), ...RULES_SECTIONS] : RULES_SECTIONS).map(section => (
            <section key={section.heading} className="ww-rules">
              <h3>{section.heading}</h3>
              <ul className={section.icons && 'with-icons'}>
                {section.items.map((item, index) => <li key={item}>{section.icons && <Icon name={section.icons[index]} />}<span>{item}</span></li>)}
              </ul>
            </section>
          ))}
          <WeatherCredit />
        </Dialog>
      )}
    </>
  );
};

export default HelperSidekick;
