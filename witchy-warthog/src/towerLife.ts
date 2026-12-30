import type { Player, Tower, Wizard } from './contexts/GameStateContext';
import {
  HOMELESS_MUTTERS, HOME_MUTTERS, JUST_ARRIVED, LODGER_SQUABBLES, MOVED_IN, MOVED_IN_PICKY, MOVED_IN_PROUD, MUTTERS,
  PICKY_MUTTERS, POKED, POKED_AWAKE, PROUD_MUTTERS, SCHOOL_SQUABBLES, SLEEP_TALK, SNORE_SQUABBLES, SQUABBLES,
  TWIN_SQUABBLES, WELCOMES,
} from './towerLines';

// The small lives of the wizards in a player's towers. Only for fun: nothing here is saved or changes the game.

export interface Resident {
  wizard: Wizard;
  tower?: Tower;
}

type Household = Pick<Player, 'wizards' | 'towers'>;

// Who lives where, in the order of the towers. Whoever fits a tower's school moves in first, which is also how pairs score.
// Wizards without a tower come last.
export const residentsOf = ({ wizards, towers }: Household): Resident[] => {
  const waiting = [...wizards];
  const move = (fits: (wizard: Wizard) => boolean) => {
    const index = waiting.findIndex(fits);
    return index < 0 ? undefined : waiting.splice(index, 1)[0];
  };
  const matched = towers.map(tower => move(wizard => wizard.power.name === tower.power.name));
  const housed = towers.flatMap((tower, index) => {
    const wizard = matched[index] ?? move(() => true);
    return wizard ? [{ wizard, tower }] : [];
  });
  return [...housed, ...waiting.map(wizard => ({ wizard }))];
};

export interface Beat {
  wizardId: string;
  line: string;
}

export interface Scene {
  beats: Beat[];
  // Falls asleep once everything is said.
  sleeperId?: string;
  // Wakes up with their last line.
  wakesId?: string;
}

export type Random = () => number;

// Remembers what was said, so that a line only comes back once all others like it were heard.
export class Storyteller {
  private heard = new Set<string>();

  constructor(private random: Random = Math.random) {}

  private any<T>(options: T[]): T { return options[Math.floor(this.random() * options.length)]; }

  private fresh<T>(options: T[]): T {
    const key = (option: T) => JSON.stringify(option);
    if (options.every(option => this.heard.has(key(option)))) options.forEach(option => this.heard.delete(key(option)));
    const choice = this.any(options.filter(option => !this.heard.has(key(option))));
    this.heard.add(key(choice));
    return choice;
  }

  private beat({ wizard, tower }: Resident, line: string, other?: Resident): Beat {
    const words: Record<string, string | undefined> = {
      tower: tower?.name,
      towerSchool: tower?.power.name,
      school: wizard.power.name,
      other: other?.wizard.name.split(' ')[0],
    };
    return { wizardId: wizard.id, line: line.replace(/\{(\w+)\}/g, (_, word) => words[word] ?? 'this place') };
  }

  private squabble(first: Resident, second: Resident, scripts: string[][]): Beat[] {
    return this.fresh(scripts).map((line, index) => (index % 2 === 0 ? this.beat(first, line, second) : this.beat(second, line, first)));
  }

  private mutter(resident: Resident): Beat {
    const { wizard, tower } = resident;
    const place = !tower ? HOMELESS_MUTTERS
      : [...HOME_MUTTERS, ...(tower.power.name === wizard.power.name ? PROUD_MUTTERS : PICKY_MUTTERS)];
    return this.beat(resident, this.fresh([...(MUTTERS[wizard.name] ?? []), ...place]));
  }

  // What happens next when nothing else is going on.
  next(residents: Resident[], sleeperId: string | null): Scene | null {
    if (residents.length === 0) return null;
    const sleeper = residents.find(({ wizard }) => wizard.id === sleeperId);
    const awake = residents.filter(resident => resident !== sleeper);
    const mood = this.random();

    if (sleeper) {
      const at = residents.indexOf(sleeper);
      const neighbors = [residents[at - 1], residents[at + 1]].filter(Boolean);
      if (mood < 0.35 && neighbors.length > 0) {
        return { beats: this.squabble(sleeper, this.any(neighbors), SNORE_SQUABBLES), wakesId: sleeper.wizard.id };
      }
      if (mood < 0.6 || awake.length === 0) return { beats: [this.beat(sleeper, this.fresh(SLEEP_TALK))] };
      return { beats: [this.mutter(this.any(awake))] };
    }

    if (mood < 0.35 && residents.length > 1) {
      const at = Math.floor(this.random() * (residents.length - 1));
      const [left, right] = [residents[at], residents[at + 1]];
      if (left.tower && !right.tower) return { beats: this.squabble(right, left, LODGER_SQUABBLES) };
      const [first, second] = this.random() < 0.5 ? [left, right] : [right, left];
      if (first.wizard.name === second.wizard.name) return { beats: this.squabble(first, second, TWIN_SQUABBLES) };
      return { beats: this.squabble(first, second, [...SQUABBLES, ...(SCHOOL_SQUABBLES[first.wizard.power.name] ?? [])]) };
    }
    const resident = this.any(residents);
    if (mood > 0.75) return { beats: [], sleeperId: resident.wizard.id };
    return { beats: [this.mutter(resident)] };
  }

  // Somebody new arrived, or somebody got a tower.
  news(before: Resident[], after: Resident[]): Scene | null {
    const homeBefore = new Map(before.map(({ wizard, tower }) => [wizard.id, tower?.id]));
    const isNews = ({ wizard, tower }: Resident) => (tower ? !homeBefore.get(wizard.id) : !homeBefore.has(wizard.id));
    const star = after.find(isNews);
    if (!star) return null;
    const { wizard, tower } = star;
    const lines = !tower ? JUST_ARRIVED
      : [...MOVED_IN, ...(tower.power.name === wizard.power.name ? MOVED_IN_PROUD : MOVED_IN_PICKY)];
    const beats = [this.beat(star, this.fresh(lines))];
    const at = after.indexOf(star);
    const neighbor = after[at - 1] ?? after[at + 1];
    if (neighbor) beats.push(this.beat(neighbor, this.fresh(WELCOMES), star));
    return { beats, wakesId: neighbor?.wizard.id };
  }

  poke(resident: Resident, isAsleep: boolean): Scene {
    return { beats: [this.beat(resident, this.fresh(isAsleep ? POKED_AWAKE : POKED))], wakesId: isAsleep ? resident.wizard.id : undefined };
  }
}
