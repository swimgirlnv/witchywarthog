import { useEffect, useState } from 'react';
import type { Step } from '../../replay/course';
import { reviewStep, type Review } from '../../replay/review';

// Goes through the player's turns one at a time, so that the page stays quick meanwhile.
export const useReviews = (steps: Step[]): { reviews: Review[]; isDone: boolean } => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isDone, setIsDone] = useState(false);
  useEffect(() => {
    setReviews([]);
    setIsDone(false);
    const todo = steps.flatMap(({ decisions }, index) => (decisions.length > 0 ? [index] : []));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const goOn = () => {
      const step = todo.shift();
      if (step === undefined) { setIsDone(true); return; }
      try {
        const review = reviewStep(steps, step);
        setReviews(current => [...current, review]);
      } catch (error) {
        console.error('Could not review a turn:', error);
      }
      timer = setTimeout(goOn, 0);
    };
    timer = setTimeout(goOn, 0);
    return () => clearTimeout(timer);
  }, [steps]);
  return { reviews, isDone };
};
