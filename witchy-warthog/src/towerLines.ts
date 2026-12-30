// What the wizards in the towers mutter about. In every line, {tower} is where the speaker lives and {other} is
// the neighbor they talk to.

// A few thoughts that only this wizard would have. By the names in cardLists/wizards.ts.
export const MUTTERS: Record<string, string[]> = {
  'Salmon Sorcerer': ['I came all the way upstream for this?', 'Stairs. Why is it always stairs?', 'It is far too dry in here.'],
  'Bear Battlemage': ['Who touched my honey?', 'I fight best after breakfast. And second breakfast.', 'Is it winter yet? Asking for a nap.'],
  'Dragon Druid': ['I sneezed. The curtains are gone.', 'My ferns are doing so well.', 'I only breathe fire on birthdays now.'],
  'Giraffe Geomancer': ['Who builds a ceiling this low?', 'I can see your house from here.', 'My scarf costs more than this tower.'],
  'Elephant Enchanter': ['I never forget a spell. Or an insult.', 'The floor creaked. It was not me.', 'Somebody hid the peanuts. I remember who.'],
  'Kangaroo Kinetist': ['Bouncing helps me think!', 'I lost my wand. Oh. It was in my pocket.', 'I skipped the stairs. All of them.'],
  'Lion Luminator': ['The light in here does nothing for my mane.', 'I glow. It is a gift.', 'Nobody told me it was bath day.'],
  'Monkey Mesmerist': ['You are getting sleepy. No? Pity.', 'I hypnotized myself again.', 'A banana is just a wand you can eat.'],
  'Narwhal Necromancer': ['My hat keeps sliding down my horn.', 'The skeletons and I had a lovely tea.', 'I poked a hole in the ceiling. Again.'],
  'Owl Oracle': ['I foresee soup.', 'I knew you would look over here.', 'Whoooo left the window open?'],
  'Penguin Pyrotechnician': ['It was a small explosion.', 'Fire is just spicy snow.', 'Does anyone smell fuse?'],
  'Quokka Quantumist': ['I am both here and at lunch.', 'Everything is lovely! Also not!', 'I left the cat in a box. Or did I?'],
  'Raccoon Runemaster': ['One wizard\'s trash is my entire library.', 'I washed the runes. Now they are blank.', 'That was in the bin when I found it.'],
  'Sloth Sorcerer': ['I started this spell on Tuesday.', 'Almost... done... blinking.', 'What\'s the hurry?'],
  'Tiger Telekinetic': ['I could get up. Or the tea could come to me.', 'That chair moved by itself. I moved it by itself.', 'My stripes are perfectly straight today.'],
  'Unicorn Usurper': ['This would make a fine throne room.', 'When I am in charge, more glitter.', 'I am not plotting. I am planning.'],
  'Vulture Vexer': ['I\'m not circling. I\'m strolling.', 'Is anyone going to finish that?', 'Lovely gloomy weather we\'re having.'],
  'Walrus Warlock': ['My mustache is the source of my power.', 'In my day we carried our own towers.', 'Who shrank this robe?'],
  'Xerus Xenomancer': ['They answered. They want nuts too.', 'I buried a star map somewhere here.', 'The moon is following me again.'],
  'Yak Yeller': ['THIS IS MY INDOOR VOICE.', 'DID SOMEBODY SAY SOMETHING?', 'I LOVE THE ECHO IN HERE.'],
  'Zebra Zapper': ['White with black stripes. Obviously.', 'I touched the doorknob. Bzzt.', 'My hair is supposed to look like this.'],
};

// For everyone who has a tower.
export const HOME_MUTTERS = [
  'Something in {tower} is dripping.', 'The view from {tower} is mostly fog.', '{tower} could use a carpet.',
  'I count 212 steps. Yesterday it was 211.', 'Who keeps rearranging my potions?', 'There is a draft in {tower}.',
];
// Their own school built it.
export const PROUD_MUTTERS = [
  '{tower} just gets me.', 'Even the bricks here know good {school}.', 'I may never leave {tower}.',
];
// Somebody else's school built it.
export const PICKY_MUTTERS = [
  '{tower} smells of {towerSchool}.', '{towerSchool} wallpaper. Everywhere.', 'It\'s no {school} tower, but it has a roof.',
];
export const HOMELESS_MUTTERS = [
  'I was promised a tower.', 'I\'ll just sleep on my hat, then.', 'Is that a raindrop? Lovely.', 'A shed. I would settle for a shed.',
];

export const MOVED_IN = ['{tower}! I call the top floor.', 'Finally, somewhere to hang my hat.', 'Careful with those boxes!'];
export const MOVED_IN_PROUD = ['A real {school} tower! Pinch me.', '{tower}! It\'s perfect.'];
export const MOVED_IN_PICKY = ['A {towerSchool} tower? Well. It has a door.', '{tower}. We\'ll repaint.'];
export const JUST_ARRIVED = ['Hello! Which tower is mine?', 'I brought nine suitcases. Where do I sleep?'];
export const WELCOMES = ['There goes the neighborhood.', 'Welcome, {other}! Don\'t touch my ladder.', 'Oh good. {other}.', 'Keep it down after eight, {other}.'];

export const SLEEP_TALK = ['Zzz... no, the other cauldron...', 'Mmm... five more centuries...', 'Zzz... abra... ca... zzz...', 'Not the frogs... zzz...'];
export const POKED = ['Hey! Mind the robe.', 'Do I poke you?', 'Yes? What? I was busy.', 'That tickles.', 'Careful. I know spells.', 'I\'m telling {tower} about this.'];
export const POKED_AWAKE = ['I was resting my eyes!', 'Wha... who... is it morning?', 'I was winning that dream!'];

// Squabbles between neighbors. They take turns, and the first one starts.
export const SQUABBLES = [
  ['Your tower is blocking my sun.', 'Your hat is blocking my tower.'],
  ['Was that you humming?', 'That was a powerful incantation.', 'It was off key.'],
  ['You still have my ladle.', 'It is our ladle now.'],
  ['My tower is taller.', 'Mine has better stairs.', 'Nobody has better stairs.'],
  ['Did you turn my cat green?', 'It was already a bit green.'],
  ['Stop reading over my shoulder.', 'Then turn the page.'],
  ['Your smoke is in my laundry.', 'Your laundry is in my smoke.'],
  ['I bet I could out-wizard you, {other}.', 'You can\'t even spell wizard.', 'W... I... never mind.'],
  ['Nice robe, {other}.', 'Thank you!', 'I was being mean.'],
];
// By the school of the one who starts.
export const SCHOOL_SQUABBLES: Record<string, string[][]> = {
  Conjuring: [['I summoned us a cake!', 'That is a goat.', 'A cake-shaped goat.']],
  Sorcery: [['I foresaw this argument.', 'Did you foresee losing it?']],
  Alchemy: [['I turned your spoon into gold.', 'I was using that spoon.']],
  Enchantment: [['You will give me your biscuits...', 'That won\'t work on me. Here, have a biscuit.']],
  Druidry: [['My ivy likes your tower.', 'Your ivy is eating my tower.']],
  Thaumaturgy: [['Don\'t press that lever.', 'Which... oh.', 'That one.']],
  Necromancy: [['Have you seen a skeleton?', 'It is doing my dishes.', 'Traitor.']],
};
// The same character lives next door.
export const TWIN_SQUABBLES = [
  ['Stop copying me.', 'Stop copying me.'],
  ['You look terrible today.', 'We look terrible today.'],
];
// The first one is asleep.
export const SNORE_SQUABBLES = [
  ['ZZZZZ.', 'Would you stop snoring?', 'I was casting. Quietly.'],
  ['Zzz... mine... all mine...', 'Wake up, {other}!', 'I was awake.'],
];
// The first one has no tower.
export const LODGER_SQUABBLES = [
  ['Any room in there, {other}?', 'I just sold the couch.', 'You never had a couch.'],
  ['It is cold out here.', 'You have a robe. Wear it.'],
];
