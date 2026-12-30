import { createContext, useContext, useEffect } from 'react';

// What the parts of an action window need to know about it.
export const ActionWindow = createContext<{
  // The player is waiting for their turn, so confirming only lines the move up.
  isPlan: boolean;
  // The turn has only just begun, so a press may still have been meant for the plan.
  isSettling: boolean;
  // Told which card on offer is picked.
  onLook: (cardId: string) => void;
}>({ isPlan: false, isSettling: false, onLook: () => {} });

export const useLook = (cardId: string | null) => {
  const { onLook } = useContext(ActionWindow);
  useEffect(() => { onLook(cardId ?? ''); }, [cardId, onLook]);
};
