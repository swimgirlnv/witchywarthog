import React, { useEffect, useRef, useState } from 'react';
import { REAGENTS, type Reagent } from '../../cardLists/reagents';
import { brew, INGREDIENTS_NEEDED, mutter, POTIONS, potionOf, timeLeft } from '../../potions';
import { playSound } from '../../sound/sound';
import { REAGENT_INFO } from '../ui/gameInfo';
import Dialog from '../ui/Dialog';
import { painted } from '../ui/painted';
import CauldronDrawing from '../Village/CauldronDrawing';
import { erupt, glitter } from '../Village/sparks';
import { drink, takeAntidote, useActivePotion } from './activePotion';
import { toss } from './toss';
import { useFoundPotions } from './useFoundPotions';
import TrophyWon from '../WizardRoom/TrophyWon';

const STIR_MS = 1500;

// How far each one turns the green of the brew, in degrees.
const HUES: Record<Reagent, number> = { mandrake: -70, eyeOfNewt: 0, nightshade: 160, sulphur: -45, foxglove: 205, toadstool: -110, horn: 80 };

const DRINK_COLORS = ['#fff6d0', '#8cf070', '#ff9ad8', '#8fdcff'];

interface Props {
  uid: string;
  isStill: boolean;
  onClose: () => void;
}

const BrewDialog: React.FC<Props> = ({ uid, isStill, onClose }) => {
  const { found, find } = useFoundPotions(uid);
  const active = useActivePotion();
  const [picked, setPicked] = useState<Reagent[]>([]);
  const [isStirring, setIsStirring] = useState(false);
  const [hue, setHue] = useState(0);
  // What came of the last brew. The count starts its animation again.
  const [outcome, setOutcome] = useState<{ count: number; potionId?: string; line?: string; isLastOne?: boolean } | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(active?.id ?? null);
  const surface = useRef<SVGEllipseElement>(null);
  const details = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  // On phones a new potion lands below the cauldron.
  useEffect(() => {
    if (outcome?.potionId) details.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [outcome]);

  const finish = (reagents: Reagent[]) => {
    const potion = brew(reagents);
    setIsStirring(false);
    setPicked([]);
    if (surface.current && !isStill) erupt(surface.current.getBoundingClientRect());
    if (potion) {
      find(potion.id);
      setChosenId(potion.id);
      playSound('treasure');
    } else {
      setHue(0);
      playSound('hex');
    }
    setOutcome({ count: (outcome?.count ?? 0) + 1, ...(potion ? { potionId: potion.id, isLastOne: !found.includes(potion.id) && found.length === POTIONS.length - 1 } : { line: mutter(reagents, found) }) });
  };

  const add = (reagent: Reagent, from: HTMLElement) => {
    if (isStirring || picked.length === INGREDIENTS_NEEDED) return;
    const next = [...picked, reagent];
    setPicked(next);
    setHue(HUES[reagent]);
    if (picked.length === 0 && outcome) setOutcome({ count: outcome.count });
    playSound('take');
    if (surface.current && !isStill) toss(REAGENT_INFO[reagent].icon, from.getBoundingClientRect(), surface.current.getBoundingClientRect());
    if (next.length < INGREDIENTS_NEEDED) return;
    setIsStirring(true);
    playSound('alchemy', 1, 300);
    timer.current = setTimeout(() => finish(next), STIR_MS);
  };

  const takeOut = (index: number) => setPicked(picked.filter((_, place) => place !== index));

  const handleDrink = (id: string, event: React.MouseEvent<HTMLButtonElement>) => {
    glitter(event.currentTarget.getBoundingClientRect(), DRINK_COLORS);
    playSound('sparkles');
    drink(uid, id);
  };

  // Until one is chosen, the riddle of the next one to find.
  const chosen = potionOf(chosenId ?? undefined) ?? POTIONS.find(({ id }) => !found.includes(id)) ?? POTIONS[0];
  const isFound = found.includes(chosen.id);
  const isActive = active?.id === chosen.id;

  return (
    <Dialog title="Brew a potion" icon={painted('cauldron-pot')} tone="laboratory" behind="village" isHushed onClose={onClose}>
      <div className={`brew ${isStill ? 'still' : ''}`}>
        <section className="brew-side" aria-label="Cauldron">
          <div className={`brew-pot ${isStirring ? 'stirring' : ''}`}>
            <CauldronDrawing surface={surface} hue={hue} />
            {outcome?.potionId && <img key={outcome.count} className="brew-risen" src={painted(`potion-${outcome.potionId}`)} alt="" />}
            <div role="status">
              {outcome?.potionId && <span className="ww-visually-hidden">{potionOf(outcome.potionId)?.name}</span>}
              {outcome?.line && <p key={outcome.count} className="brew-mutter">{outcome.line}</p>}
            </div>
          </div>
          <div className="brew-slots">
            {Array.from({ length: INGREDIENTS_NEEDED }, (_, index) => {
              const reagent = picked[index];
              return reagent
                ? <button key={index} type="button" disabled={isStirring} onClick={() => takeOut(index)} aria-label={`Take out ${REAGENT_INFO[reagent].label}`}><img src={REAGENT_INFO[reagent].icon} alt="" /></button>
                : <i key={index} />;
            })}
          </div>
          <div className="brew-reagents">
            {REAGENTS.map(reagent => (
              <button key={reagent} type="button" disabled={isStirring} onClick={event => add(reagent, event.currentTarget)}>
                <img src={REAGENT_INFO[reagent].icon} alt="" />
                <span>{REAGENT_INFO[reagent].label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="brew-side" aria-label="Potions">
          <article ref={details} className="brew-details">
            <img key={chosen.id} className={isFound ? undefined : 'unknown'} src={painted(`potion-${chosen.id}`)} alt="" />
            <div>
              <h3>{isFound ? chosen.name : 'Undiscovered'}</h3>
              <p className={isFound ? undefined : 'brew-riddle'}>{isFound ? chosen.effect : chosen.riddle}</p>
              {isFound && (
                <p className="brew-recipe">
                  {chosen.recipe.map((reagent, index) => <img key={index} src={REAGENT_INFO[reagent].icon} alt={REAGENT_INFO[reagent].label} title={REAGENT_INFO[reagent].label} />)}
                </p>
              )}
              {isFound && !isActive && <button type="button" className="ww-confirm" onClick={event => handleDrink(chosen.id, event)}>Drink it</button>}
              {isActive && <button type="button" className="ww-secondary" onClick={() => takeAntidote(uid)}>Take the antidote</button>}
              {isActive && <small>{timeLeft(active.until - Date.now())}</small>}
            </div>
          </article>
          {outcome?.isLastOne && <div className="brew-trophy"><TrophyWon id="all-potions" /></div>}
          <h3 className="brew-count">{found.length} of {POTIONS.length} discovered</h3>
          <div className="brew-shelf">
            {POTIONS.map(({ id, name }, index) => (
              <button
                key={id}
                type="button"
                className={`${found.includes(id) ? '' : 'unknown'} ${active?.id === id ? 'working' : ''}`}
                aria-pressed={chosen.id === id}
                aria-label={found.includes(id) ? name : `Undiscovered potion ${index + 1}`}
                onClick={() => setChosenId(id)}
              >
                <img src={painted(`potion-${id}`)} alt="" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </Dialog>
  );
};

export default BrewDialog;
