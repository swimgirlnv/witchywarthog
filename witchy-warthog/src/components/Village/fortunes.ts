export const FORTUNES = [
  'Beware of toads bearing gold.',
  'A warthog in a hat will soon ask you for a favor.',
  'Your next potion will taste of regret and turnips.',
  'Trust the owl. Never trust the owl’s accountant.',
  'Someone nearby is wearing your other sock.',
  'Great power awaits you, right after snacks.',
  'The dragon only wants to talk. Bring a bucket anyway.',
  'You will meet a tall, dark mushroom.',
  'Do not lend your broom to anyone named Gerald.',
  'A black cat will judge you. The verdict is final.',
  'Your tower will be tall. Your stairs will be many.',
  'Tonight the moon is full, and so is the bathtub of newts.',
  'Fortune favors the bold, and also the well moisturized.',
  'An old enemy returns, mostly to collect a casserole dish.',
  'The answer you seek is under the third gnome.',
  'You will cast a mighty spell and sneeze halfway through.',
  'Riches are coming. So is the tax goblin.',
  'A frog will call you “Your Majesty”. Let it.',
  'That noise in the attic is a raven practicing the flute.',
  'Avoid soup that whispers.',
  'Your familiar has been reading your diary, and has notes.',
  'Victory smells faintly of wet warthog.',
  'Beware the ides of Marsh. Bring boots.',
  'I see a great wizard. Oh, wait, that is my reflection.',
];

// Any fortune but the one before.
export const nextFortune = (last: number, random = Math.random): number => {
  if (last < 0 || last >= FORTUNES.length) return Math.floor(random() * FORTUNES.length);
  return (last + 1 + Math.floor(random() * (FORTUNES.length - 1))) % FORTUNES.length;
};
