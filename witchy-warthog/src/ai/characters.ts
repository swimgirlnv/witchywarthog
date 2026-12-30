import type { AiAction } from './aiPlayer';

// The AI rivals, one for each kingdom. An AI player's character is looked up by their name, so it needs nothing
// in the saved game, and an AI that plays for a kingdom by its own name gets the character too.

// When a character says something. remarks.ts decides which of these a turn calls for.
export type Occasion =
  | 'hello' | 'duelWon' | 'duelLost' | 'bid' | 'pride' | 'treasure' | 'defeat' | 'medal' | 'rivalMedal' | 'finalRound'
  | 'victory' | 'loss';

export interface Character {
  id: string;
  name: string;
  // For the small tiles at the top of the board.
  shortName: string;
  // The name of the kingdom they play for.
  kingdom: string;
  title: string;
  // How they like to play, for the player to read.
  style: string;
  // The kind of move they have a soft spot for.
  likes: (move: AiAction) => boolean;
  lines: Record<Occasion, string[]>;
}

const summonsFor = (...powers: string[]) => ({ action, payload }: AiAction) =>
  action === 'summonFamiliar' && powers.includes(payload.action as string);

export const CHARACTERS: Character[] = [
  {
    id: 'grumbleroot',
    name: 'Old Grumbleroot',
    shortName: 'Grumbleroot',
    kingdom: 'The Emerald Enclave',
    title: 'The Grumpy Gardener',
    style: 'Loves gathering reagents and selling them at a good price',
    likes: ({ action }) => action === 'gatherResources' || action === 'convertResourcesToMana',
    lines: {
      hello: ['Wipe your boots before you step on my moss.', 'Hmph. Visitors. Again.'],
      duelWon: ['Another wizard. Mind the seedlings.', 'Fine, you can stay. Grab a shovel.', 'I outgrew the lot of you.'],
      duelLost: ['Keep that wizard. It would only trample my beds.', 'Bah! I was only here for the compost.'],
      bid: ['That much. And not a leaf more. Probably.', 'I dug this out of the garden for you.', 'You will pry it from my cold, damp roots.'],
      pride: ['Fresh from the garden. Paws off.', 'You can\'t rush a good mushroom.', 'Ahh. Smell that? Profit and manure.'],
      treasure: ['Dug it up myself. Finders keepers.', 'Shiny. It will scare the crows.'],
      defeat: ['Dungeons. No sun, no soil, no manners.', 'Ow, my good root!'],
      medal: ['Best in show. As every year.', 'Hang it on the scarecrow.'],
      rivalMedal: ['A medal? In my day we got a turnip.', 'Very nice. Now get off my lawn.'],
      finalRound: ['Harvest time. Let\'s see who grew what.', 'Last round. My tea is getting cold.'],
      victory: ['Slow and grumpy wins the race.', 'Told you. Never bet against a root.'],
      loss: ['Next season. You just wait for next season.', 'Fine. You won. Now help me water these.'],
    },
  },
  {
    id: 'croak',
    name: 'Baron von Croak',
    shortName: 'Baron Croak',
    kingdom: 'The Crimson Citadel',
    title: 'The Smug Duelist',
    style: 'Never lets a Wizard\'s Duel go by, and bids a little too high',
    likes: ({ action }) => action === 'recruitWizard',
    lines: {
      hello: ['Do bow before you lose. It is only polite.', 'Ah, my audience has arrived.'],
      duelWon: ['Ribbit. That is toad for "too slow".', 'Was that a duel? I thought you were stretching.', 'Snapped up like a fly, darling.'],
      duelLost: ['I let you win. Toads are generous like that.', 'Croak! My cape was in my eyes!'],
      bid: ['Pocket change, dear.', 'I have warts worth more than your bid.', 'Go on, raise me. I dare you.'],
      pride: ['Another wizard for my collection of admirers.', 'They always choose the toad.', 'A wizard with taste. How refreshing.'],
      treasure: ['Send someone to carry my gold, would you?', 'Even the dungeon pays me tribute.'],
      defeat: ['I was not running. I was hopping. Strategically.', 'We shall never speak of this.'],
      medal: ['One more medal and my chest will need a bigger me.', 'Applause is permitted.'],
      rivalMedal: ['How sweet, a participation prize.', 'I have that one in gold. Two of them.'],
      finalRound: ['The finale! Everyone, eyes on me.', 'Last round. Polish my trophy, please.'],
      victory: ['Kiss the toad. You have earned the honor.', 'Victory! It goes so well with my cape.'],
      loss: ['I demand a recount. And a fainting couch.', 'Enjoy it, darling. I hop back quickly.'],
    },
  },
  {
    id: 'wisp',
    name: 'Professor Wisp',
    shortName: 'Prof. Wisp',
    kingdom: 'The Azure Arcanum',
    title: 'The Forgetful Scholar',
    style: 'Always researching one more spell',
    likes: move => move.action === 'researchSpell' || summonsFor('newResearch')(move),
    lines: {
      hello: ['Welcome, class! Wait, is this the right century?', 'I had a plan for this. I wrote it down somewhere.'],
      duelWon: ['Excellent! A new assistant. What was your name?', 'I won? I thought we were counting sheep.', 'And that is why we do the reading.'],
      duelLost: ['No matter. I have already forgotten who that was.', 'Fascinating. Losing feels a little chilly.'],
      bid: ['According to my notes, more is more.', 'I bid the number on this napkin.', 'Is this an auction or an exam? I raise!'],
      pride: ['Ooh, footnotes! My favorite kind of magic.', 'One more spell. For science.', 'I have read this one! Or did I write it?'],
      treasure: ['Look what I floated into!', 'Gold! I shall buy bookmarks.'],
      defeat: ['I walked through the wrong wall.', 'Good thing I was already a ghost.'],
      medal: ['An award! I would like to thank my, erm, thingy.', 'Full marks for me.'],
      rivalMedal: ['Well done! Have a gold star. I ate the others.', 'I would clap, but my hands go right through.'],
      finalRound: ['Pencils down in one round, everyone!', 'The end already? I was still on chapter two.'],
      victory: ['I won? I won! What did I win?', 'Class dismissed.'],
      loss: ['A splendid lesson. For me, it seems.', 'I haunt this board, you know. See you again.'],
    },
  },
  {
    id: 'snaggle',
    name: 'Snaggle Goldgrab',
    shortName: 'Snaggle',
    kingdom: 'The Golden Griffin',
    title: 'The Treasure Hunter',
    style: 'Sends familiars into the dungeon at the smell of gold',
    likes: move => move.action === 'enterDungeon' || summonsFor('enterDungeon', 'scoreSchool')(move),
    lines: {
      hello: ['Nice pockets you got there. Deep, are they?', 'Snaggle plays fair. Mostly. Sometimes.'],
      duelWon: ['Sold! To the goblin with the big ears!', 'Hee hee! Mine! All mine!', 'Bargain. Snaggle would have paid double.'],
      duelLost: ['Too pricey. Snaggle smells a rip-off.', 'Fine! Snaggle keeps the coins!'],
      bid: ['Snaggle has shinies. You have shinies?', 'More! And Snaggle bites the mana to check it.', 'Raise! Don\'t ask where Snaggle got it.'],
      pride: ['Sniff, sniff. Gold. Down there.', 'In and out. Easy peasy goblin squeezy.', 'What is yours is Snaggle\'s.'],
      treasure: ['Ooh, shiny! Finders keepers!', 'Snaggle\'s pockets are jingling!'],
      defeat: ['The door bit Snaggle!', 'Snaggle dropped it all. Nobody look.'],
      medal: ['Is it real gold? Snaggle bit it. It is!', 'Shiny circle! Snaggle melts it later.'],
      rivalMedal: ['Snaggle will hold that for you. Forever.', 'How much for the medal? Asking for a goblin.'],
      finalRound: ['Closing time! Grab everything!', 'Last round! Snaggle checks your pockets now.'],
      victory: ['Snaggle wins! Snaggle takes the table too!', 'Pay up! Snaggle accepts buttons.'],
      loss: ['You win? Snaggle wants to see a receipt.', 'Bah. Snaggle already stole the spoons.'],
    },
  },
  {
    id: 'nocturne',
    name: 'Count Nocturne',
    shortName: 'Nocturne',
    kingdom: 'The Shadow Sanctum',
    title: 'The Dramatic Vampire',
    style: 'Has a soft spot for familiars and adopts every one',
    likes: ({ action }) => action === 'summonFamiliar',
    lines: {
      hello: ['At last! Company! I mean, prey. Fearsome prey.', 'Welcome. Please admire my entrance.'],
      duelWon: ['Another soul for my castle! It has very nice guest rooms.', 'Mwahaha! Sorry. Mwahaha!', 'Eternal night suits you, wizard.'],
      duelLost: ['Curses! And I had already made the bed!', 'The betrayal! The drama! The draft in here!'],
      bid: ['I vant that vizard!', 'I bid with the fury of a thousand bats.', 'Raise me again and I shall sigh loudly.'],
      pride: ['Who is a good little creature of darkness? You are!', 'This one sleeps in my coffin tonight.', 'I have named it Sir Fluffington.'],
      treasure: ['Gold! My babies will have velvet cushions.', 'The darkness provides.'],
      defeat: ['There was a mirror! I panicked!', 'Somebody left the curtains open!'],
      medal: ['Finally, something as shiny as my fangs.', 'I shall wear it to every funeral.'],
      rivalMedal: ['I am not jealous. I am simply hissing.', 'Your triumph wounds me. Do go on.'],
      finalRound: ['The dawn approaches! Hurry, hurry!', 'One last dance before sunrise.'],
      victory: ['Victory is mine! Quick, somebody play the organ!', 'I would like to thank the night. And my bats.'],
      loss: ['Defeated! I shall brood on the roof for a century.', 'You were magnificent. I hate it.'],
    },
  },
  {
    id: 'grimm',
    name: 'Mortimer Grimm',
    shortName: 'Mr. Grimm',
    kingdom: 'The Ivory Spire',
    title: 'The Polite Reaper',
    style: 'Builds towers, patiently, one after another',
    likes: ({ action }) => action === 'createTower',
    lines: {
      hello: ['Good evening. I am early. I usually am.', 'Please, don\'t get up. Not yet.'],
      duelWon: ['Nothing personal. It never is.', 'Come along now. Mind the step.', 'Everyone comes with me in the end.'],
      duelLost: ['I can wait. I am very good at waiting.', 'Take your wizard. I have the address.'],
      bid: ['I would like to make a final offer.', 'Your time is running out. Figuratively.', 'A modest raise. The rest is grave.'],
      pride: ['A lovely view. You can see everyone\'s house from here.', 'One more floor. For the filing.', 'It is not a tomb. It is a tower. Mostly.'],
      treasure: ['Nobody down there was using it.', 'You can\'t take it with you. I can.'],
      defeat: ['How embarrassing. I know everyone down there.', 'I believe I have just met myself.'],
      medal: ['How kind. I will put it with the scythe.', 'An honor. I am dying to tell someone.'],
      rivalMedal: ['Congratulations. I will note it on your stone.', 'Well done. Truly. See you soon.'],
      finalRound: ['All things must end. This one, quite soon.', 'Last round. Do finish your drinks.'],
      victory: ['It was inevitable. Good game.', 'Rest in pieces, as they say.'],
      loss: ['You cheated me. That is rarer than you think.', 'Well played. I will be in touch.'],
    },
  },
];

export const characterNamed = (name?: string): Character | undefined =>
  CHARACTERS.find(character => character.name === name || character.kingdom === name);

export const characterOf = (player?: { name: string; aiDifficulty?: unknown }): Character | undefined =>
  (player?.aiDifficulty ? characterNamed(player.name) : undefined);
