import React, { useState } from 'react';
import { TRACK_MAX } from '../ui/gameInfo';
import Dialog from '../ui/Dialog';

const RULES_SECTIONS = [
  {
    heading: 'Goal',
    items: [
      'Earn the most Victory Points (VP) when the game ends.',
    ],
  },
  {
    heading: 'On your turn, choose one action',
    items: [
      '🌿 Gather: play one of your 3 gather cards, take the reagents it shows and raise the values it lists. You can store 10 reagents, plus 1 for each tower you own.',
      '✨ Convert: turn in one kind of reagent for its current value in mana each.',
      '🧙 Recruit: start a duel for a wizard. Wizards score best next to a tower of the same school.',
      '📜 Research: pay 5 mana for a spell. You can cast it right away if you have its reagents. A familiar can cast it later.',
      '🏰 Build: pay gold or reagents for a tower.',
      '🦎 Summon: pay mana or reagents for a familiar, then use one of its four powers right away.',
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
      'Enter the dungeon: draw cards one at a time. Stop when you like and keep the gold. A second monster means you leave with nothing.',
    ],
  },
  {
    heading: 'Reagent values',
    items: [
      `Each reagent is worth 1 to ${TRACK_MAX} mana.`,
      'Its value drops by 1 for each one converted.',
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
      '10 VP per Achievement. The first player to meet one on their turn claims it.',
      'Ties go to the player with the most Mana.',
    ],
  },
  {
    heading: 'Spell Bonus Examples',
    items: [
      '+1 VP per card of a matching school',
      '+1 VP per 10 Mana remaining',
      '+1 VP per 5 Gold remaining',
      '+2 VP per Wizard or Familiar you own',
      '+3 VP if you have the most Towers or Wizards',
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

export const HelperSidekick: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className="ww-help" onClick={() => setIsOpen(true)}>
        <img src="/witchy-warthog-face-right.png" alt="" />
        <span>How to play</span>
      </button>
      {isOpen && (
        <Dialog title="How to play" hint="The short version of the rules." size="medium" onClose={() => setIsOpen(false)}>
          {RULES_SECTIONS.map(section => (
            <section key={section.heading} className="ww-rules">
              <h3>{section.heading}</h3>
              <ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul>
            </section>
          ))}
        </Dialog>
      )}
    </>
  );
};

export default HelperSidekick;
