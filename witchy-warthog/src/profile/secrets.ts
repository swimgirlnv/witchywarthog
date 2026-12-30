// Hidden trophies, found by playing with the village on the join page. They are saved on the profile and give no Renown.
export interface Secret {
  // Also names its relic, and must be allowed in isValidProfile in firestore.rules.
  id: string;
  name: string;
  description: string;
  // Shown until it is found.
  riddle: string;
}

export const SECRETS: Secret[] = [
  { id: 'secret-cat', name: 'Purrfect Company', description: 'Pet the village cat three times.', riddle: 'She walks the high plank and pretends not to care.' },
  { id: 'secret-firefly', name: 'Bottled Starlight', description: 'Catch a firefly in the village.', riddle: 'It writes its name in the dark and never finishes.' },
  { id: 'secret-snow', name: 'Hog in the Snow', description: 'Build a snow warthog in winter.', riddle: 'He wears a hat, though he hates the warm.' },
  { id: 'secret-pumpkin', name: 'Grinning Gourd', description: 'Carve and light a pumpkin in autumn.', riddle: 'It only smiles once it has lost its insides.' },
  { id: 'secret-blossom', name: 'First Bloom', description: 'Coax a little tree into blossom in spring.', riddle: 'A bare twig dreams in pink.' },
];
