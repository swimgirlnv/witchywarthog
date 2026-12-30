// Every sound in the game is made here, note by note, so there are no audio files to download or license.
// This file is only loaded once a player has clicked something, see sound.ts.

export type SoundName =
  | 'conjuring' | 'sorcery' | 'alchemy' | 'enchantment' | 'druidry' | 'thaumaturgy' | 'necromancy' | 'wild'
  | 'turn' | 'nudge' | 'take' | 'confirm' | 'achievement' | 'finalRound'
  | 'duel' | 'bid' | 'duelWon' | 'duelOver'
  | 'dungeon' | 'torch' | 'growl' | 'treasure' | 'hit' | 'defeat'
  | 'owl' | 'letter'
  | 'gameOver' | 'victory'
  | 'page'
  // One for each kind of reaction in reactions.ts.
  | 'sparkle' | 'hex' | 'cackle' | 'cheer' | 'gasp' | 'sparkles' | 'goodgame';

interface Tone {
  at: number;
  // In hertz. It glides to `to` when that is set.
  pitch: number;
  to?: number;
  length: number;
  volume: number;
  type?: OscillatorType;
  // Seconds until it is at its loudest. Short is a pluck, long is a swell.
  attack?: number;
  // Takes the edge off the brighter waves.
  soften?: number;
  vibrato?: number;
}

interface Wind {
  at: number;
  length: number;
  volume: number;
  // The band of noise that is let through moves between these.
  from: number;
  to: number;
  attack?: number;
  // Higher is narrower, more like a whistle.
  focus?: number;
}

const SILENCE = 0.0001;

// The few building blocks that all sounds and the music are made of.
const createKit = (context: BaseAudioContext, output: AudioNode, noise: AudioBuffer) => {
  const envelope = (at: number, length: number, volume: number, attack: number) => {
    const gain = context.createGain();
    gain.gain.setValueAtTime(SILENCE, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(SILENCE, at + length);
    gain.connect(output);
    return gain;
  };

  const tone = ({ at, pitch, to, length, volume, type = 'sine', attack = 0.008, soften, vibrato }: Tone) => {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(pitch, at);
    if (to) oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
    if (vibrato) {
      const wobble = context.createOscillator();
      const depth = context.createGain();
      wobble.frequency.value = 5;
      depth.gain.value = vibrato;
      wobble.connect(depth).connect(oscillator.frequency);
      wobble.start(at);
      wobble.stop(at + length);
    }
    const shape = envelope(at, length, volume, attack);
    if (soften) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = soften;
      oscillator.connect(filter).connect(shape);
    } else {
      oscillator.connect(shape);
    }
    oscillator.start(at);
    oscillator.stop(at + length);
  };

  const wind = ({ at, length, volume, from, to, attack = length * 0.4, focus = 1 }: Wind) => {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = focus;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    source.connect(filter).connect(envelope(at, length, volume, attack));
    source.start(at, Math.random() * noise.duration);
    source.stop(at + length);
  };

  // Overtones that don't line up are what makes a bell sound like metal.
  const bell = (at: number, pitch: number, volume: number, length = 1.6) => {
    tone({ at, pitch, length, volume });
    tone({ at, pitch: pitch * 2.76, length: length * 0.5, volume: volume * 0.35 });
    tone({ at, pitch: pitch * 5.4, length: length * 0.2, volume: volume * 0.15 });
  };

  const harp = (at: number, pitch: number, volume: number, length = 1.4) => {
    tone({ at, pitch, length, volume, type: 'triangle', attack: 0.005 });
    tone({ at, pitch: pitch * 2, length: length * 0.4, volume: volume * 0.3, attack: 0.005 });
  };

  const drum = (at: number, volume: number, pitch = 110) => {
    tone({ at, pitch, to: pitch * 0.4, length: 0.4, volume });
    wind({ at, length: 0.09, volume: volume * 0.5, from: 700, to: 200, attack: 0.004 });
  };

  return { tone, wind, bell, harp, drum };
};

type Kit = ReturnType<typeof createKit>;

// Pitches by how many half steps they are above the A below middle C.
const note = (steps: number) => 220 * 2 ** (steps / 12);

export const SOUNDS: Record<SoundName, (kit: Kit, at: number) => void> = {
  // Wingbeats that come closer, then two hoots.
  owl: ({ tone, wind }, at) => {
    [0, 0.26, 0.52, 0.78].forEach((wait, beat) => wind({ at: at + wait, length: 0.2, volume: 0.12 + beat * 0.05, from: 500, to: 190, attack: 0.05 }));
    [1.05, 1.6, 1.82].forEach(wait => tone({ at: at + wait, pitch: 392, to: 345, length: wait > 1.8 ? 0.45 : 0.3, volume: 0.15, attack: 0.07 }));
  },
  // The seal snaps and the paper unfolds.
  letter: ({ wind, drum }, at) => {
    drum(at + 0.25, 0.2, 260);
    wind({ at: at + 0.25, length: 0.04, volume: 0.4, from: 3000, to: 1800, attack: 0.002 });
    [0.75, 0.9, 1.08].forEach(wait => wind({ at: at + wait, length: 0.13, volume: 0.14, from: 2600, to: 4200, attack: 0.03 }));
  },
  // Something appears: a rising rush that ends in a bright pop.
  conjuring: ({ tone, wind, bell }, at) => {
    wind({ at, length: 0.8, volume: 0.5, from: 250, to: 3200, attack: 0.6 });
    tone({ at, pitch: 180, to: 720, length: 0.7, volume: 0.16, type: 'triangle', attack: 0.5 });
    [12, 19, 24, 31].forEach((steps, index) => bell(at + 0.62 + index * 0.05, note(steps), 0.14, 1.2));
  },
  // A ball of fire with crackling embers.
  sorcery: ({ tone, wind }, at) => {
    wind({ at, length: 1.3, volume: 0.9, from: 1400, to: 160, attack: 0.12, focus: 0.7 });
    tone({ at, pitch: 520, to: 70, length: 0.6, volume: 0.2, type: 'sawtooth', soften: 1400 });
    for (let ember = 0; ember < 14; ember += 1) {
      wind({ at: at + 0.25 + Math.random() * 1.1, length: 0.03, volume: 0.35, from: 3500, to: 2200, attack: 0.003, focus: 3 });
    }
  },
  // A bubbling cauldron, then the clink of gold.
  alchemy: ({ tone, wind, bell }, at) => {
    wind({ at, length: 0.7, volume: 0.2, from: 400, to: 1200 });
    for (let bubble = 0; bubble < 11; bubble += 1) {
      const pitch = 220 + Math.random() * 380;
      tone({ at: at + bubble * 0.075 + Math.random() * 0.03, pitch, to: pitch * 2.1, length: 0.11, volume: 0.2 });
    }
    bell(at + 0.95, note(36), 0.12, 0.9);
    bell(at + 1.04, note(41), 0.12, 1.1);
  },
  // A dreamy run up the harp.
  enchantment: ({ tone, wind, harp }, at) => {
    wind({ at, length: 1.1, volume: 0.14, from: 2400, to: 5200 });
    [5, 9, 11, 12, 16, 17, 21, 24, 28].forEach((steps, index) => harp(at + index * 0.075, note(steps), 0.17));
    tone({ at: at + 0.6, pitch: note(29), length: 1.3, volume: 0.09, attack: 0.3, vibrato: 9 });
  },
  // Leaves in the wind, a wooden flute and a bird that answers.
  druidry: ({ tone, wind }, at) => {
    wind({ at, length: 1.6, volume: 0.35, from: 500, to: 1500, focus: 0.6 });
    [[0, 12], [0.24, 15], [0.48, 19]].forEach(([wait, steps]) =>
      tone({ at: at + wait, pitch: note(steps), length: 0.6, volume: 0.2, type: 'triangle', attack: 0.06, soften: 1600, vibrato: 4 }));
    [1.05, 1.2, 1.32].forEach(wait => tone({ at: at + wait, pitch: 2300, to: 3300, length: 0.09, volume: 0.07, attack: 0.02 }));
  },
  // Gears wind up, clank into place and let off steam.
  thaumaturgy: ({ tone, wind, bell }, at) => {
    for (let tooth = 0; tooth < 8; tooth += 1) {
      const click = at + 0.6 * Math.sqrt(tooth / 8);
      tone({ at: click, pitch: 900 + tooth * 60, length: 0.035, volume: 0.13, type: 'square', attack: 0.002, soften: 2600 });
    }
    bell(at + 0.64, 311, 0.26, 0.6);
    bell(at + 0.64, 437, 0.16, 0.5);
    wind({ at: at + 0.72, length: 0.8, volume: 0.35, from: 5200, to: 2600, attack: 0.04 });
  },
  // A cold breath, voices from below and a far-off bell.
  necromancy: ({ tone, wind, bell }, at) => {
    wind({ at, length: 1.8, volume: 0.45, from: 900, to: 260, focus: 4 });
    [0, 1, 6].forEach(steps => tone({
      at, pitch: note(steps - 12), to: note(steps - 17), length: 1.8, volume: 0.16, type: 'sawtooth', attack: 0.5, soften: 620, vibrato: 3,
    }));
    bell(at + 0.35, note(-9), 0.24, 2.2);
  },
  // The Arch-Mage's spell calls on every school at once.
  wild: ({ wind, harp, bell }, at) => {
    wind({ at, length: 1.2, volume: 0.45, from: 200, to: 4200, attack: 0.9 });
    [0, 4, 7, 12, 16, 19, 24].forEach((steps, index) => harp(at + index * 0.1, note(steps), 0.18));
    [12, 16, 19, 24].forEach(steps => bell(at + 0.85, note(steps), 0.1, 2));
  },

  turn: ({ bell }, at) => {
    bell(at, note(19), 0.24);
    bell(at + 0.16, note(24), 0.24, 2);
  },
  // Asks a player who has gone quiet to come back: the chime of their turn, twice and higher.
  nudge: ({ bell }, at) => {
    [0, 0.7].forEach(wait => {
      bell(at + wait, note(24), 0.26);
      bell(at + wait + 0.16, note(31), 0.26, 2);
    });
  },
  take: ({ wind, harp }, at) => {
    wind({ at, length: 0.55, volume: 0.28, from: 500, to: 1900 });
    harp(at + 0.6, note(15), 0.16, 0.9);
  },
  // Stiff paper that swings over and lands.
  page: ({ wind }, at) => {
    wind({ at, length: 0.42, volume: 0.22, from: 1100, to: 4200, attack: 0.28, focus: 0.8 });
    wind({ at: at + 0.4, length: 0.12, volume: 0.2, from: 1500, to: 500, attack: 0.01, focus: 0.7 });
  },
  confirm: ({ tone }, at) => {
    [24, 31].forEach((steps, index) => tone({ at: at + index * 0.05, pitch: note(steps), length: 0.25, volume: 0.07 }));
  },
  achievement: ({ harp, bell }, at) => {
    [12, 16, 19].forEach((steps, index) => harp(at + index * 0.11, note(steps), 0.24));
    [24, 28, 31].forEach(steps => bell(at + 0.36, note(steps), 0.12, 2));
  },
  finalRound: ({ bell }, at) => {
    [0, 0.75, 1.5].forEach(wait => bell(at + wait, note(-5), 0.28, 2.6));
  },

  duel: ({ drum, tone }, at) => {
    drum(at, 0.5);
    drum(at + 0.18, 0.5);
    [3, 10].forEach(steps => tone({ at: at + 0.36, pitch: note(steps), length: 0.9, volume: 0.13, type: 'sawtooth', attack: 0.05, soften: 1100 }));
  },
  bid: ({ harp }, at) => {
    harp(at, note(12), 0.2, 0.6);
    harp(at + 0.12, note(15), 0.2, 0.8);
  },
  duelWon: ({ tone, bell }, at) => {
    [[0, 7], [0.13, 12], [0.26, 16], [0.42, 19]].forEach(([wait, steps]) =>
      tone({ at: at + wait, pitch: note(steps), length: 0.6, volume: 0.15, type: 'sawtooth', attack: 0.02, soften: 1800 }));
    bell(at + 0.42, note(31), 0.12, 1.6);
  },
  duelOver: ({ harp }, at) => {
    [12, 8, 5].forEach((steps, index) => harp(at + index * 0.15, note(steps), 0.18, 1));
  },

  dungeon: ({ tone, wind }, at) => {
    wind({ at, length: 1.7, volume: 0.5, from: 130, to: 420, focus: 2 });
    tone({ at, pitch: 62, to: 48, length: 1.6, volume: 0.35, type: 'triangle', attack: 0.3 });
    tone({ at: at + 0.2, pitch: 330, to: 410, length: 0.7, volume: 0.05, type: 'sawtooth', attack: 0.3, soften: 900, vibrato: 14 });
  },
  // A torch that sweeps past and crackles.
  torch: ({ wind }, at) => {
    wind({ at, length: 0.6, volume: 0.4, from: 260, to: 900, attack: 0.2, focus: 0.8 });
    for (let spark = 0; spark < 7; spark += 1) {
      wind({ at: at + 0.15 + Math.random() * 0.8, length: 0.03, volume: 0.25, from: 3200, to: 2000, attack: 0.003, focus: 3 });
    }
  },
  growl: ({ tone, wind }, at) => {
    [0, 0.5].forEach(steps => tone({ at, pitch: note(steps - 15), to: note(steps - 24), length: 1, volume: 0.3, type: 'sawtooth', attack: 0.3, soften: 520, vibrato: 16 }));
    wind({ at: at + 0.2, length: 0.75, volume: 0.45, from: 380, to: 1100, attack: 0.3, focus: 2 });
  },
  treasure: ({ bell }, at) => {
    [31, 36, 34, 41].forEach((steps, index) => bell(at + index * 0.07, note(steps), 0.13, 0.7));
  },
  hit: ({ drum, tone }, at) => {
    drum(at, 0.8, 130);
    tone({ at, pitch: 190, to: 80, length: 0.45, volume: 0.24, type: 'sawtooth', soften: 800 });
  },
  defeat: ({ drum, tone }, at) => {
    drum(at, 0.8, 110);
    [7, 6, 5, 0].forEach((steps, index) =>
      tone({ at: at + 0.2 + index * 0.28, pitch: note(steps - 12), length: index === 3 ? 1.4 : 0.4, volume: 0.24, type: 'triangle', attack: 0.03, vibrato: 3 }));
  },

  sparkle: ({ bell }, at) => {
    [36, 43, 40, 48].forEach((steps, index) => bell(at + index * 0.07, note(steps), 0.09, 0.9));
  },
  // A puff of magic, then a toad: each croak is a row of quick, low pulses.
  hex: ({ tone, wind }, at) => {
    wind({ at, length: 0.35, volume: 0.3, from: 2400, to: 300, attack: 0.03 });
    [0.22, 0.62].forEach(wait => {
      for (let pulse = 0; pulse < 9; pulse += 1) {
        const pitch = 150 + pulse * (pulse < 5 ? 6 : 16);
        tone({ at: at + wait + pulse * 0.026, pitch, length: 0.04, volume: 0.42, type: 'sawtooth', attack: 0.004, soften: 1100 });
      }
    });
  },
  // Hee hee hee: a cracked voice that jumps up and tumbles down.
  cackle: ({ tone, wind }, at) => {
    [15, 19, 17, 15, 12, 10].forEach((steps, index) => {
      const start = at + index * 0.14;
      const pitch = note(steps + 7);
      tone({ at: start, pitch: pitch * 1.18, to: pitch * 0.86, length: 0.13, volume: 0.36, type: 'sawtooth', attack: 0.012, soften: 2300, vibrato: 22 });
      wind({ at: start, length: 0.07, volume: 0.16, from: 2600, to: 1700, attack: 0.01, focus: 2 });
    });
  },
  // Mugs knock together and the whole table shouts.
  cheer: ({ tone, wind, bell, drum }, at) => {
    drum(at, 0.35, 240);
    bell(at, 1180, 0.12, 0.4);
    bell(at + 0.05, 1420, 0.1, 0.4);
    [0, 4, 7, 12].forEach((steps, voice) => tone({
      at: at + 0.16 + voice * 0.015, pitch: note(steps), to: note(steps + 3), length: 0.75, volume: 0.15, type: 'sawtooth', attack: 0.07, soften: 1300, vibrato: 5,
    }));
    wind({ at: at + 0.16, length: 0.9, volume: 0.3, from: 750, to: 1300, attack: 0.12, focus: 1.5 });
  },
  // A sharp breath in, then an owl that can't believe it.
  gasp: ({ tone, wind }, at) => {
    wind({ at, length: 0.36, volume: 0.45, from: 600, to: 2800, attack: 0.28, focus: 1.6 });
    tone({ at: at + 0.42, pitch: 330, to: 620, length: 0.6, volume: 0.34, attack: 0.08, vibrato: 6 });
  },
  sparkles: ({ wind, bell }, at) => {
    wind({ at, length: 0.9, volume: 0.1, from: 3000, to: 6500 });
    [24, 28, 31, 36, 40, 43, 48, 43, 52].forEach((steps, index) => bell(at + index * 0.075, note(steps), 0.08, 1.1));
  },
  // A tip of the hat: a short, warm close.
  goodgame: ({ harp, bell }, at) => {
    [[0, 5], [0.14, 9], [0.28, 12]].forEach(([wait, steps]) => harp(at + wait, note(steps), 0.2, 1));
    [0, 7, 12, 16].forEach(steps => harp(at + 0.5, note(steps), 0.08, 1.8));
    bell(at + 0.5, note(28), 0.08, 1.6);
  },

  // Plays while the scores are being counted.
  gameOver: ({ bell, drum }, at) => {
    bell(at, note(-5), 0.4, 2.8);
    for (let beat = 0; beat < 14; beat += 1) drum(at + 0.5 + beat * 0.07, 0.08 + beat * 0.015, 150);
  },
  victory: ({ tone, bell, harp }, at) => {
    [[0, 7], [0.15, 7], [0.3, 7], [0.45, 12], [0.8, 10], [1, 12]].forEach(([wait, steps]) =>
      [0, 4].forEach(third => tone({
        at: at + wait, pitch: note(steps + third), length: wait === 1 ? 1.8 : 0.4, volume: 0.13, type: 'sawtooth', attack: 0.02, soften: 1700,
      })));
    [12, 16, 19, 24, 28, 31, 36].forEach((steps, index) => harp(at + 1.05 + index * 0.07, note(steps), 0.14, 1.8));
    bell(at + 1.55, note(36), 0.12, 2.4);
  },
};

// Forest music: slow chords, a harp that picks its notes from them and now and then a flute, a cricket or an owl.
// It chooses as it goes, so it never repeats itself exactly.
const BAR = 4.8;
const CHORDS = [
  [-7, 5, 8, 12, 15],
  [-11, 1, 5, 8, 12],
  [-4, 3, 8, 12, 15],
  [-9, 3, 7, 10, 15],
  [-7, 5, 8, 12, 17],
  [-2, 1, 5, 10, 13],
  [-11, 1, 5, 8, 15],
  [-9, 3, 7, 10, 14],
];
const FLUTE_NOTES = [12, 15, 17, 20, 22, 24];

const playBar = ({ tone, wind, harp }: Kit, bar: number, at: number) => {
  const chord = CHORDS[bar % CHORDS.length];
  // Each chord fades in while the last one fades out.
  chord.slice(0, 4).forEach((steps, index) => tone({
    at, pitch: note(steps), length: BAR * 1.6, volume: index === 0 ? 0.16 : 0.07, type: 'triangle', attack: BAR * 0.5, soften: 700,
  }));
  for (let step = 0; step < 8; step += 1) {
    // The first beat always sounds, so that the music keeps its pulse.
    if (step > 0 && Math.random() < 0.4) continue;
    const steps = step === 0 ? chord[1] : chord[1 + Math.floor(Math.random() * 4)] + (Math.random() < 0.35 ? 12 : 0);
    harp(at + (step * BAR) / 8 + Math.random() * 0.02, note(steps), 0.09 + Math.random() * 0.05, 2.4);
  }
  // Leaves in the wind.
  wind({ at, length: BAR * 1.5, volume: 0.07 + Math.random() * 0.06, from: 350 + Math.random() * 250, to: 350 + Math.random() * 500, focus: 0.7 });

  if (bar % 4 >= 2 && Math.random() < 0.7) {
    let position = Math.floor(Math.random() * FLUTE_NOTES.length);
    for (let beat = 0; beat < 3; beat += 1) {
      tone({
        at: at + (beat * BAR) / 4, pitch: note(FLUTE_NOTES[position]), length: beat === 2 ? 2.2 : 1.3, volume: 0.075, type: 'triangle', attack: 0.15, soften: 1300, vibrato: 3,
      });
      position = Math.max(0, Math.min(position + (Math.random() < 0.5 ? -1 : 1), FLUTE_NOTES.length - 1));
    }
  }
  const visitor = Math.random();
  if (visitor < 0.3) {
    for (let chirp = 0; chirp < 6; chirp += 1) {
      tone({ at: at + 1.5 + chirp * 0.07 + (chirp > 2 ? 0.35 : 0), pitch: 4300, length: 0.05, volume: 0.02, attack: 0.015 });
    }
  } else if (visitor < 0.42) {
    [0, 0.55, 0.75].forEach(wait => tone({ at: at + 2 + wait, pitch: 392, to: 350, length: wait ? 0.3 : 0.45, volume: 0.05, attack: 0.08 }));
  }
};

const MUSIC_VOLUME = 0.3;
const ECHO_SECONDS = 2.2;
// Bars are planned a little ahead, so that a busy page doesn't leave a gap.
const PLAN_AHEAD = 1.5;

const createNoise = (context: BaseAudioContext, seconds: number, channels: number, loudness: (progress: number) => number) => {
  const buffer = context.createBuffer(channels, Math.ceil(context.sampleRate * seconds), context.sampleRate);
  for (let channel = 0; channel < channels; channel += 1) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < samples.length; index += 1) {
      samples[index] = (Math.random() * 2 - 1) * loudness(index / samples.length);
    }
  }
  return buffer;
};

export const createSynth = (context: BaseAudioContext) => {
  // Keeps many sounds at once from getting harsh.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  const master = context.createGain();
  limiter.connect(master).connect(context.destination);

  // An echo, as if among tall trees.
  const echo = context.createConvolver();
  echo.buffer = createNoise(context, ECHO_SECONDS, 2, progress => (1 - progress) ** 3);
  const echoVolume = context.createGain();
  echoVolume.gain.value = 0.3;
  echo.connect(echoVolume).connect(limiter);

  const noise = createNoise(context, 2, 1, () => 1);
  const channel = (volume: number) => {
    const gain = context.createGain();
    gain.gain.value = volume;
    gain.connect(limiter);
    gain.connect(echo);
    return gain;
  };
  const fade = (gain: GainNode, volume: number, seconds: number) => gain.gain.setTargetAtTime(volume, context.currentTime, seconds / 3);

  const music = channel(0);
  const musicKit = createKit(context, music, noise);
  let bar = 0;
  let nextBarAt = 0;
  let planner: ReturnType<typeof setInterval> | undefined;
  const planBars = () => {
    while (nextBarAt < context.currentTime + PLAN_AHEAD) {
      playBar(musicKit, bar, nextBarAt);
      bar += 1;
      nextBarAt += BAR;
    }
  };

  return {
    play: (name: SoundName, volume = 1, wait = 0) => {
      const output = channel(volume);
      SOUNDS[name](createKit(context, output, noise), context.currentTime + 0.02 + wait);
      // Nothing lasts longer than this, and what stays connected keeps costing battery.
      setTimeout(() => output.disconnect(), (wait + 8) * 1000);
    },
    setMusic: (isOn: boolean) => {
      if (isOn === (planner !== undefined)) return;
      clearInterval(planner);
      planner = undefined;
      fade(music, isOn ? MUSIC_VOLUME : 0, isOn ? 3 : 1);
      if (!isOn) return;
      // What is left of the bar from before a short pause still sounds, so wait for its end.
      nextBarAt = Math.max(nextBarAt, context.currentTime + 0.1);
      planBars();
      planner = setInterval(planBars, 400);
    },
    setMuted: (isMuted: boolean) => fade(master, isMuted ? 0 : 1, 0.15),
  };
};

export type Synth = ReturnType<typeof createSynth>;
