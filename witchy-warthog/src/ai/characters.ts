import { shuffleArray } from '../cardLists/shuffle';
import type { Player } from '../contexts/GameStateContext';
import type { AiAction } from './aiPlayer';

// The AI rivals, two for each kingdom. Only one of the two plays in a game, because the kingdom gives a player their color.
// An AI player's character is looked up by their name, so it needs nothing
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
  // Whether a turn brought them something to boast about.
  isProud: (was: Player, is: Player) => boolean;
  lines: Record<Occasion, string[]>;
}

const summonsFor = (...powers: string[]) => ({ action, payload }: AiAction) =>
  action === 'summonFamiliar' && powers.includes(payload.action as string);

const gathered = (was: Player, is: Player) => is.resourceCards.some(card => !was.resourceCards.some(old => old.id === card.id));
const gained = (kind: 'wizards' | 'towers' | 'familiars' | 'spells') => (was: Player, is: Player) => is[kind].length > was[kind].length;
const gainedGold = (was: Player, is: Player) => is.resources.gold > was.resources.gold;
const spellsCast = ({ spells }: Player) => spells.filter(spell => spell.isCast).length;

export const CHARACTERS: Character[] = [
  {
    id: 'grumbleroot',
    name: 'Old Grumbleroot',
    shortName: 'Grumbleroot',
    kingdom: 'The Emerald Enclave',
    title: 'The Grumpy Gardener',
    style: 'Loves gathering reagents and selling them at a good price',
    likes: ({ action }) => action === 'gatherResources' || action === 'convertResourcesToMana',
    isProud: (was, is) => is.reagentsConverted > was.reagentsConverted || gathered(was, is),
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
    isProud: gained('wizards'),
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
    isProud: gained('spells'),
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
    isProud: gainedGold,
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
    isProud: gained('familiars'),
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
    isProud: gained('towers'),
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
  {
    id: 'bramble',
    name: 'Bramble',
    shortName: 'Bramble',
    kingdom: 'The Emerald Enclave',
    title: 'The Light-Fingered Raccoon',
    style: 'Builds towers out of reagents that were "borrowed" last night',
    likes: ({ action, payload }) => action === 'createTower' && payload.paymentMethod === 'reagents',
    isProud: (was, is) => gathered(was, is) || gained('towers')(was, is),
    lines: {
      hello: ['I was never here. Also, hello.', 'Nice cauldron. Is it heavy? Just asking.'],
      duelWon: ['Finders keepers! I found him in your hand.', 'He followed me home. Can I keep him?', 'Quick, into the sack!'],
      duelLost: ['Fine. I already have his hat.', 'I will be back. At night. Through the bin.'],
      bid: ['I bid this mana I just found. In your pocket.', 'More! It is borrowed anyway.', 'Paws up, everybody. I raise!'],
      pride: ['Borrowed it. I will bring it back. Ha!', 'These mushrooms were just lying there. In a locked box.', 'Tiny paws, big pockets.'],
      treasure: ['Somebody threw out perfectly good gold!', 'One dungeon\'s trash is my treasure.'],
      defeat: ['They turned the lights on! I froze!', 'I got my head stuck in a chest.'],
      medal: ['Shiny! I am going to wash it in the river.', 'I did not steal this one. Weird feeling.'],
      rivalMedal: ['Lovely medal. Where do you keep it at night?', 'Ooh. Can I hold it? With both paws?'],
      finalRound: ['Bins close soon! Grab what you can!', 'Last round. Check your pockets. I did.'],
      victory: ['I won! Nobody count the reagents, please.', 'Victory! And I only borrowed half of it.'],
      loss: ['You win. You are also missing a spoon.', 'Good game. I will let myself out the window.'],
    },
  },
  {
    id: 'hexwick',
    name: 'Granny Hexwick',
    shortName: 'Hexwick',
    kingdom: 'The Crimson Citadel',
    title: 'The Sweet Old Witch',
    style: 'Bakes you cookies, then shows no mercy in a Wizard\'s Duel',
    likes: ({ action }) => action === 'recruitWizard',
    isProud: gained('wizards'),
    lines: {
      hello: ['Come in, dearie. Have a cookie. Only one is cursed.', 'Look how you have grown! Such a pity.'],
      duelWon: ['Granny always gets the last wizard, sweetie.', 'Oh, did that hurt? Good.', 'There, there. Cry into this doily.'],
      duelLost: ['How nice for you, dear. I will remember this.', 'Enjoy him, sweetheart. Do check your tea.'],
      bid: ['Granny has been saving up, poppet.', 'I knitted this bid just for you.', 'Oh, sweetie. You thought you had a chance.'],
      pride: ['Such a polite young wizard. He will carry my cauldron.', 'Another one for the gingerbread house.', 'He reminds me of my third husband. The newt.'],
      treasure: ['That will buy a lot of yarn.', 'Granny still has it, dearies.'],
      defeat: ['Oh, my hip! You will all pay for that.', 'I went in for a nap. That was all.'],
      medal: ['For me? You shouldn\'t have. You really shouldn\'t.', 'I will put it next to the shrunken heads.'],
      rivalMedal: ['Well done, dear! I baked you something special.', 'So proud of you. Eat up, now.'],
      finalRound: ['Nearly bedtime, dearies. Say goodnight.', 'Last round. Who wants a tiny sip of potion?'],
      victory: ['Granny wins. Now who is doing the dishes?', 'Don\'t pout, dear. Your face will stay like that. I made sure.'],
      loss: ['Beating an old lady. Your mother will hear of this.', 'Well played, dear. Have the big cookie.'],
    },
  },
  {
    id: 'zephyra',
    name: 'Zephyra',
    shortName: 'Zephyra',
    kingdom: 'The Azure Arcanum',
    title: 'The Moody Storm Witch',
    style: 'Hoards mana like a cloud about to burst',
    likes: ({ action }) => action === 'convertResourcesToMana',
    isProud: (was, is) => is.reagentsConverted > was.reagentsConverted,
    lines: {
      hello: ['Ugh. People. I felt the pressure drop.', 'Partly cloudy. Mostly annoyed.'],
      duelWon: ['Struck. Next.', 'Did you hear that thunder? That was you losing.', 'He is mine now. Bring an umbrella.'],
      duelLost: ['Whatever. I wasn\'t even raining yet.', 'Fine. Enjoy the sunshine while it lasts.'],
      bid: ['Forecast: more mana than you.', 'I am in a mood. Double it.', 'Do not make me thunder.'],
      pride: ['More mana. No, you can\'t have any.', 'The sky is full, and so am I.', 'Feel that tingle? Mine. All of it.'],
      treasure: ['Gold conducts lightning. Neat.', 'Okay. That was slightly fun. Slightly.'],
      defeat: ['It was damp down there. I hate that I liked it.', 'I am not crying. It is drizzle.'],
      medal: ['Finally, a silver lining.', 'Shiny. I guess. Thanks. Ugh.'],
      rivalMedal: ['Wow. Great. I am so happy for you. Sunny, even.', 'Hold it up high. Higher. On that hill.'],
      finalRound: ['Storm warning. One round.', 'Finally. Something dramatic.'],
      victory: ['I won. This is my happy face.', 'A hundred percent chance of me.'],
      loss: ['I am going to go and rain on something.', 'You won. I will allow one rainbow.'],
    },
  },
  {
    id: 'clankalot',
    name: 'Sir Clankalot',
    shortName: 'Clankalot',
    kingdom: 'The Golden Griffin',
    title: 'The Haunted Knight',
    style: 'Charges into the dungeon and narrates his own bravery',
    likes: move => move.action === 'enterDungeon' || summonsFor('enterDungeon')(move),
    isProud: gainedGold,
    lines: {
      hello: ['And lo, the hero entered! That is me. I am the hero.', 'Hark! A squeak! Fear not, it is my knee.'],
      duelWon: ['With one mighty clank, he won the day!', 'The crowd went wild! It was mostly me.', 'Thus did Sir Clankalot triumph. Write that down.'],
      duelLost: ['He let the wizard go, for he was noble. And broke.', 'The hero paused. For dramatic effect.'],
      bid: ['Boldly, he reached into his empty helmet!', 'Our hero raised! The orchestra swelled!', 'He did not tremble. That was a loose screw.'],
      pride: ['Gold! He filled both boots, having no feet.', 'Another brave deed! Chapter nine!', 'The coins rattled. So did he.'],
      treasure: ['The hero emerged, only slightly dented!', 'Behold! Loot! And a very small spider!'],
      defeat: ['He retreated bravely. Very, very quickly.', 'His head went one way. The rest went another.'],
      medal: ['They pinned it on him! It went clink!', 'A medal! He wept, and began to rust.'],
      rivalMedal: ['The hero clapped. CLANG. CLANG. CLANG.', 'Sidekicks deserve medals too, he said kindly.'],
      finalRound: ['The final chapter! Somebody oil the hero!', 'He stood tall for the last stand. Squeak.'],
      victory: ['And they sang of him forever! Go on. Sing.', 'The end! Starring Sir Clankalot!'],
      loss: ['The hero fell. In several pieces.', 'To be continued, he whispered from under a chair.'],
    },
  },
  {
    id: 'mirabel',
    name: 'Madame Mirabel',
    shortName: 'Mirabel',
    kingdom: 'The Shadow Sanctum',
    title: 'The All-Seeing Fortune Teller',
    style: 'Knows which spell to cast, and says she saw your move coming',
    likes: ({ action, payload }) => action === 'researchSpell' && Boolean(payload.castNow),
    isProud: (was, is) => spellsCast(is) > spellsCast(was),
    lines: {
      hello: ['You are late. I foresaw that.', 'I see a board game in your future.'],
      duelWon: ['I saw this coming. You didn\'t? How sad.', 'The cards said he was mine. I wrote the cards.', 'As foretold! By me. Just now.'],
      duelLost: ['I knew I would lose. I was only being polite.', 'The crystal ball needs dusting.'],
      bid: ['You are about to sigh. There it is.', 'The spirits say higher. They are not paying.', 'I foresee you passing.'],
      pride: ['The stars told me to. The stars are very chatty.', 'I cast it yesterday, in my mind.', 'Exactly as I predicted. Don\'t check.'],
      treasure: ['I predicted gold. I also predicted spiders.', 'Fortune favors the fortune teller.'],
      defeat: ['I saw it coming. I just didn\'t move.', 'Mercury is in retrograde. And so was I.'],
      medal: ['I cleared a shelf for this last week.', 'A tall, shiny stranger enters my life.'],
      rivalMedal: ['I foresaw this. I hoped I was wrong.', 'Enjoy it. I have seen what happens next.'],
      finalRound: ['The end is near. I say that a lot, but look!', 'I know who wins. My lips are sealed.'],
      victory: ['I would act surprised, but why?', 'As it was written. On my hand. In ink.'],
      loss: ['I predicted this. Nobody asked me.', 'Two out of three? I already know your answer.'],
    },
  },
  {
    id: 'pip',
    name: 'Pip Thistledown',
    shortName: 'Pip',
    kingdom: 'The Ivory Spire',
    title: 'The Tiny Apprentice',
    style: 'Thrilled by every new card and wants one of each',
    likes: ({ action }) => action === 'createTower' || action === 'researchSpell' || action === 'summonFamiliar',
    isProud: (was, is) => gained('towers')(was, is) || gained('spells')(was, is) || gained('familiars')(was, is),
    lines: {
      hello: ['Hi! Hi! I\'m Pip! Is this a real board?!', 'My first game! Well, my first today!'],
      duelWon: ['I won?! I WON! Did everybody see?!', 'A real wizard! Can he reach the top shelf for me?', 'Best! Day! Ever!'],
      duelLost: ['Wow, you\'re SO good at this!', 'That was amazing! Can we do it again?!'],
      bid: ['Ooh! Ooh! Me! I bid!', 'That\'s all my pocket money! Worth it!', 'Is this enough? I can\'t see over the table!'],
      pride: ['A NEW ONE! Look! Look at it!', 'It\'s bigger than me! Everything is bigger than me!', 'I\'m going to name it Pip Two!'],
      treasure: ['I found a coin! It\'s as big as my head!', 'The dungeon was SO scary! Let\'s go again!'],
      defeat: ['I tripped on my robe! It\'s a hand-me-down!', 'The monster said I was cute! Then it chased me!'],
      medal: ['For ME? I\'m never taking it off! Ever!', 'It\'s so heavy! I love it! Help!'],
      rivalMedal: ['Congratulations! Can I touch it? Please?', 'Yay! I made you a card! It has glitter!'],
      finalRound: ['Last round? Nooo! Five more minutes!', 'This is the exciting part! They\'re ALL the exciting part!'],
      victory: ['I won! I have to write to my mum!', 'Me?! Tiny ME?! Eeeee!'],
      loss: ['That was the best game of my life! Again!', 'You won! Can I be YOUR apprentice?'],
    },
  },
];

// The villain of the story. She only plays in its last chapter, see campaign.ts.
export const QUEEN: Character = {
  id: 'glitterhoof',
  name: 'Queen Glitterhoof',
  shortName: 'Glitterhoof',
  kingdom: 'The Stolen Throne',
  title: 'The Unicorn Usurper',
  style: 'Takes what sparkles, and calls it a gift',
  likes: ({ action }) => action === 'recruitWizard' || action === 'createTower',
  isProud: (was, is) => gained('wizards')(was, is) || gained('towers')(was, is),
  lines: {
    hello: ['You may look at the hat. You may not touch the hat.', 'Oh, good. An audience. Curtsy.'],
    duelWon: ['He bowed to me first. They all do.', 'Mine. Like the hat. Like everything.', 'Did you bid? I heard a small noise.'],
    duelLost: ['I was finished with that one.', 'Guards! Take a note. I am displeased.'],
    bid: ['I shall pay with your taxes.', 'Glitter is expensive, darling. So am I.', 'A queen does not haggle. She sighs, and pays more.'],
    pride: ['Another subject. Kneel over there, by the plants.', 'It needs more gold. And my face on it.', 'The hat approves. I made it nod.'],
    treasure: ['The dungeon is mine as well. It simply forgot.', 'Rubies! At last, something my color.'],
    defeat: ['There was mud. On my hooves. MUD.', 'We do not speak of the stairs.'],
    medal: ['I award it to myself. I accept.', 'It goes on the crown. Under the hat.'],
    rivalMedal: ['How sweet. I shall have it melted down.', 'Enjoy it. I am raising the tax on medals.'],
    finalRound: ['The hat is purring. That is not a good sign for you.', 'Finish quickly. I have a portrait at noon.'],
    victory: ['The hat stays. Do close the gate on your way out.', 'Long live me!'],
    loss: ['Take it, then! It never suited my mane!', 'This is treason! Beautifully played treason!'],
  },
};

// An AI that plays under a kingdom's own name gets the first of its two characters.
export const characterNamed = (name?: string): Character | undefined =>
  [...CHARACTERS, QUEEN].find(character => character.name === name || character.kingdom === name);

export const characterById = (id: string): Character => [...CHARACTERS, QUEEN].find(character => character.id === id)!;

export const characterOf = (player?: { name: string; aiDifficulty?: unknown }): Character | undefined =>
  (player?.aiDifficulty ? characterNamed(player.name) : undefined);

// Everyone in random order, but only one of the two from each kingdom.
export const inviteGuests = (): Character[] =>
  shuffleArray(CHARACTERS).filter((guest, index, all) => all.findIndex(({ kingdom }) => kingdom === guest.kingdom) === index);
